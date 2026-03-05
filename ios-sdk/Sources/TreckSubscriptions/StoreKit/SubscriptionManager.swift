import Foundation
import StoreKit

/// Manages all StoreKit 2 interactions for subscriptions
@available(iOS 15.0, macOS 12.0, *)
public final class SubscriptionManager {

    private let productIds: Set<String>
    private let analyticsTracker: AnalyticsTracker
    private var products: [String: Product] = [:]
    private var transactionListener: Task<Void, Error>?
    private var activeSubscriptions: [SubscriptionInfo] = []

    public init(productIds: Set<String>, analyticsTracker: AnalyticsTracker) {
        self.productIds = productIds
        self.analyticsTracker = analyticsTracker
    }

    deinit {
        transactionListener?.cancel()
    }

    // MARK: - Product Loading

    /// Load products from App Store
    public func loadProducts() async {
        do {
            let storeProducts = try await Product.products(for: productIds)
            for product in storeProducts {
                products[product.id] = product
            }
            TreckLogger.info("Loaded \(storeProducts.count) products")
        } catch {
            TreckLogger.error("Failed to load products: \(error)")
        }
    }

    /// Get loaded products
    public func getProducts() -> [Product] {
        Array(products.values)
    }

    /// Get a specific product
    public func getProduct(_ productId: String) -> Product? {
        products[productId]
    }

    // MARK: - Purchasing

    /// Purchase a product
    public func purchase(_ productId: String) async throws -> StoreKit.Transaction? {
        guard let product = products[productId] else {
            throw TreckError.productNotFound(productId)
        }

        let result = try await product.purchase()

        switch result {
        case .success(let verification):
            let transaction = try checkVerification(verification)
            await handlePurchaseSuccess(transaction: transaction, product: product)
            await transaction.finish()
            return transaction

        case .userCancelled:
            analyticsTracker.trackEvent(
                type: .paywallPaymentCanceled,
                productId: productId
            )
            return nil

        case .pending:
            TreckLogger.info("Purchase pending for \(productId)")
            return nil

        @unknown default:
            return nil
        }
    }

    // MARK: - Transaction Observation

    /// Start observing StoreKit transactions (call at app launch)
    public func startObservingTransactions() async {
        transactionListener = Task.detached { [weak self] in
            for await result in StoreKit.Transaction.updates {
                guard let self else { return }
                do {
                    let transaction = try self.checkVerification(result)
                    await self.handleTransactionUpdate(transaction)
                    await transaction.finish()
                } catch {
                    TreckLogger.error("Transaction verification failed: \(error)")
                }
            }
        }
    }

    // MARK: - Subscription Status

    /// Refresh subscription status from StoreKit
    public func refreshSubscriptionStatus() async {
        var subscriptions: [SubscriptionInfo] = []

        for await result in StoreKit.Transaction.currentEntitlements {
            guard case .verified(let transaction) = result else { continue }

            if let product = products[transaction.productID],
               product.type == .autoRenewable {
                let info = await buildSubscriptionInfo(from: transaction, product: product)
                subscriptions.append(info)
            }
        }

        activeSubscriptions = subscriptions
    }

    /// Get current active subscriptions
    public func getActiveSubscriptions() async -> [SubscriptionInfo] {
        await refreshSubscriptionStatus()
        return activeSubscriptions
    }

    // MARK: - Private Methods

    private func checkVerification<T>(_ result: VerificationResult<T>) throws -> T {
        switch result {
        case .unverified(_, let error):
            throw TreckError.verificationFailed(error.localizedDescription)
        case .verified(let item):
            return item
        }
    }

    private func handlePurchaseSuccess(transaction: StoreKit.Transaction, product: Product) async {
        let eventType = determineEventType(for: transaction, product: product)

        analyticsTracker.trackTransactionEvent(
            type: eventType,
            transaction: transaction,
            product: product
        )
    }

    private func handleTransactionUpdate(_ transaction: StoreKit.Transaction) async {
        guard let product = products[transaction.productID] else {
            TreckLogger.warning("Received transaction for unknown product: \(transaction.productID)")
            return
        }

        let eventType = determineEventType(for: transaction, product: product)

        analyticsTracker.trackTransactionEvent(
            type: eventType,
            transaction: transaction,
            product: product
        )

        await refreshSubscriptionStatus()
    }

    private func determineEventType(for transaction: StoreKit.Transaction, product: Product) -> SubscriptionEventType {
        if transaction.revocationDate != nil {
            return .subscriptionRefunded
        }

        let isTrialOffer = transaction.offerType == .introductory
        let isPromoOffer = transaction.offerType == .promotional

        if product.type == .nonRenewable {
            return .nonRenewingPurchase
        }

        if isTrialOffer {
            if transaction.originalID == transaction.id {
                return .trialStarted
            } else {
                return .introRenewed
            }
        }

        if isPromoOffer {
            if transaction.originalID == transaction.id {
                return .promoStarted
            } else {
                return .promoRenewed
            }
        }

        // Regular subscription
        if transaction.originalID == transaction.id {
            return .subscriptionStarted
        } else {
            return .subscriptionRenewed
        }
    }

    private func buildSubscriptionInfo(
        from transaction: StoreKit.Transaction,
        product: Product
    ) async -> SubscriptionInfo {
        var isInTrial = false
        var isInIntro = false
        var autoRenewEnabled = true
        var renewalState: SubscriptionInfo.RenewalState = .subscribed
        var isInGracePeriod = false

        if let status = try? await product.subscription?.status.first {
            switch status.state {
            case .subscribed:
                renewalState = .subscribed
            case .expired:
                renewalState = .expired
            case .inBillingRetryPeriod:
                renewalState = .inBillingRetry
            case .inGracePeriod:
                renewalState = .inGracePeriod
                isInGracePeriod = true
            case .revoked:
                renewalState = .revoked
            default:
                break
            }

            if case .verified(let renewalInfo) = status.renewalInfo {
                autoRenewEnabled = renewalInfo.willAutoRenew
            }
        }

        isInTrial = transaction.offerType == .introductory
        isInIntro = transaction.offerType == .introductory

        #if os(iOS)
        let environment: AppEnvironment = transaction.environment == .sandbox ? .sandbox : .production
        #else
        let environment: AppEnvironment = .production
        #endif

        return SubscriptionInfo(
            productId: transaction.productID,
            originalTransactionId: String(transaction.originalID),
            latestTransactionId: String(transaction.id),
            purchaseDate: transaction.purchaseDate,
            expiresDate: transaction.expirationDate,
            isActive: transaction.expirationDate.map { $0 > Date() } ?? true,
            isInTrial: isInTrial,
            isInIntroOffer: isInIntro,
            isInGracePeriod: isInGracePeriod,
            autoRenewEnabled: autoRenewEnabled,
            isFamilyShared: transaction.ownershipType == .familyShared,
            environment: environment,
            renewalState: renewalState
        )
    }
}
