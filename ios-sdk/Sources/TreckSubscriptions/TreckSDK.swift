import Foundation
import StoreKit

/// Main entry point for the Treck Subscriptions SDK
@available(iOS 15.0, macOS 12.0, *)
public final class TreckSDK {

    public static let shared = TreckSDK()

    /// SDK configuration
    public private(set) var config: TreckConfig?

    /// Subscription manager handles StoreKit interactions
    public private(set) var subscriptionManager: SubscriptionManager!

    /// Analytics tracker for subscription events
    public private(set) var analyticsTracker: AnalyticsTracker!

    /// Server sync for sending events to backend
    public private(set) var serverSync: ServerSync!

    /// Device info collector
    private let deviceInfo = DeviceInfoCollector()

    /// Current user ID
    public private(set) var userId: String = ""

    private var isInitialized = false

    private init() {}

    /// Initialize the SDK. Call this in AppDelegate or App init.
    /// - Parameters:
    ///   - apiKey: Your Treck API key
    ///   - serverURL: Backend server URL
    ///   - userId: Optional user ID (auto-generated if not provided)
    public func start(config: TreckConfig) {
        guard !isInitialized else {
            TreckLogger.warning("TreckSDK already initialized")
            return
        }

        self.config = config
        self.userId = config.userId ?? generateUserId()

        let networkClient = NetworkClient(
            baseURL: config.serverURL,
            apiKey: config.apiKey
        )

        self.serverSync = ServerSync(networkClient: networkClient)
        self.analyticsTracker = AnalyticsTracker(
            serverSync: serverSync,
            deviceInfo: deviceInfo,
            userId: userId
        )
        self.subscriptionManager = SubscriptionManager(
            productIds: config.productIds,
            analyticsTracker: analyticsTracker
        )

        isInitialized = true

        Task {
            await subscriptionManager.startObservingTransactions()
            await subscriptionManager.loadProducts()
            await syncSubscriptionStatus()
        }

        TreckLogger.info("TreckSDK initialized for user: \(userId)")
    }

    /// Update user ID (e.g., after login)
    public func setUserId(_ userId: String) {
        self.userId = userId
        analyticsTracker?.updateUserId(userId)
    }

    /// Set IDFA (call after ATT permission granted)
    public func setIDFA(_ idfa: String) {
        deviceInfo.idfa = idfa
    }

    /// Set custom user properties
    public func setUserProperty(key: String, value: Any) {
        analyticsTracker?.setUserProperty(key: key, value: value)
    }

    /// Track paywall shown event
    public func trackPaywallShown(paywallId: String, placementId: String? = nil) {
        analyticsTracker?.trackEvent(
            type: .paywallShown,
            productId: nil,
            paywallId: paywallId,
            placementId: placementId
        )
    }

    /// Track paywall closed event
    public func trackPaywallClosed(paywallId: String, placementId: String? = nil) {
        analyticsTracker?.trackEvent(
            type: .paywallClosed,
            productId: nil,
            paywallId: paywallId,
            placementId: placementId
        )
    }

    /// Purchase a product
    public func purchase(_ productId: String, paywallId: String? = nil) async throws -> StoreKit.Transaction? {
        if let paywallId {
            analyticsTracker?.trackEvent(
                type: .paywallCheckoutInitiated,
                productId: productId,
                paywallId: paywallId
            )
        }
        return try await subscriptionManager.purchase(productId)
    }

    /// Restore purchases
    public func restorePurchases() async throws {
        try await AppStore.sync()
        await syncSubscriptionStatus()
    }

    /// Get current active subscriptions
    public func activeSubscriptions() async -> [SubscriptionInfo] {
        await subscriptionManager.getActiveSubscriptions()
    }

    /// Check if user has active subscription
    public func hasActiveSubscription() async -> Bool {
        let subs = await activeSubscriptions()
        return !subs.isEmpty
    }

    /// Force sync with server
    public func syncWithServer() async {
        await serverSync.flushPendingEvents()
    }

    // MARK: - Private

    private func syncSubscriptionStatus() async {
        await subscriptionManager.refreshSubscriptionStatus()
    }

    private func generateUserId() -> String {
        let key = "com.treck.userId"
        if let existing = UserDefaults.standard.string(forKey: key) {
            return existing
        }
        let newId = UUID().uuidString
        UserDefaults.standard.set(newId, forKey: key)
        return newId
    }
}
