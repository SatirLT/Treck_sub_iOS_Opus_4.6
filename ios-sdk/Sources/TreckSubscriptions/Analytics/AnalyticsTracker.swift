import Foundation
import StoreKit

/// Tracks and processes subscription analytics events
@available(iOS 15.0, macOS 12.0, *)
public final class AnalyticsTracker {

    private let serverSync: ServerSync
    private let deviceInfo: DeviceInfoCollector
    private var userId: String
    private var customProperties: [String: AnyCodable] = [:]

    /// Local analytics storage for offline access
    private let localStorage = LocalAnalyticsStorage()

    /// Event callback for custom handling
    public var onEvent: ((SubscriptionEvent) -> Void)?

    public init(serverSync: ServerSync, deviceInfo: DeviceInfoCollector, userId: String) {
        self.serverSync = serverSync
        self.deviceInfo = deviceInfo
        self.userId = userId
    }

    /// Update user ID
    public func updateUserId(_ userId: String) {
        self.userId = userId
    }

    /// Set a custom user property
    public func setUserProperty(key: String, value: Any) {
        customProperties[key] = AnyCodable(value)
    }

    /// Track a generic event
    public func trackEvent(
        type: SubscriptionEventType,
        productId: String?,
        paywallId: String? = nil,
        placementId: String? = nil
    ) {
        let event = SubscriptionEvent(
            eventType: type,
            userId: userId,
            deviceId: deviceInfo.deviceId,
            productId: productId,
            environment: currentEnvironment,
            appVersion: deviceInfo.appVersion,
            osVersion: deviceInfo.osVersion,
            deviceModel: deviceInfo.deviceModel,
            idfa: deviceInfo.idfa,
            idfv: deviceInfo.idfv,
            paywallId: paywallId,
            placementId: placementId,
            customProperties: customProperties.isEmpty ? nil : customProperties
        )

        processEvent(event)
    }

    /// Track a StoreKit transaction event with full details
    public func trackTransactionEvent(
        type: SubscriptionEventType,
        transaction: StoreKit.Transaction,
        product: Product
    ) {
        let priceLocal = product.price
        let currency = product.priceFormatStyle.currencyCode

        var duration: SubscriptionDuration?
        if let period = product.subscription?.subscriptionPeriod {
            duration = SubscriptionDuration(from: period)
        }

        #if os(iOS)
        let environment: AppEnvironment = transaction.environment == .sandbox ? .sandbox : .production
        #else
        let environment: AppEnvironment = .production
        #endif

        let isRefund = type == .subscriptionRefunded ||
                       type == .introRefunded ||
                       type == .promoRefunded ||
                       type == .nonRenewingPurchaseRefunded

        let event = SubscriptionEvent(
            eventType: type,
            userId: userId,
            deviceId: deviceInfo.deviceId,
            productId: product.id,
            transactionId: String(transaction.id),
            originalTransactionId: String(transaction.originalID),
            priceUSD: nil, // Server will convert
            priceLocal: isRefund ? -(priceLocal as Decimal) : priceLocal as Decimal,
            currency: currency,
            countryCode: deviceInfo.countryCode,
            environment: environment,
            appVersion: deviceInfo.appVersion,
            osVersion: deviceInfo.osVersion,
            deviceModel: deviceInfo.deviceModel,
            idfa: deviceInfo.idfa,
            idfv: deviceInfo.idfv,
            subscriptionDuration: duration,
            isFamilyShared: transaction.ownershipType == .familyShared,
            customProperties: customProperties.isEmpty ? nil : customProperties
        )

        processEvent(event)
    }

    // MARK: - Private

    private func processEvent(_ event: SubscriptionEvent) {
        // Store locally
        localStorage.store(event)

        // Notify callback
        onEvent?(event)

        // Send to server
        serverSync.enqueue(event)

        TreckLogger.info("Event tracked: \(event.eventType.rawValue) | product: \(event.productId ?? "n/a")")
    }

    private var currentEnvironment: AppEnvironment {
        #if DEBUG
        return .sandbox
        #else
        return TreckSDK.shared.config?.environment ?? .production
        #endif
    }
}
