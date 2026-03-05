import Foundation

/// All subscription event types matching Apphud's event model
public enum SubscriptionEventType: String, Codable, CaseIterable {
    case trialStarted = "trial_started"
    case trialConverted = "trial_converted"
    case trialCancelled = "trial_cancelled"
    case trialExpired = "trial_expired"

    case subscriptionStarted = "subscription_started"
    case subscriptionRenewed = "subscription_renewed"
    case subscriptionCancelled = "subscription_cancelled"
    case subscriptionExpired = "subscription_expired"
    case subscriptionRefunded = "subscription_refunded"

    case introStarted = "intro_started"
    case introRenewed = "intro_renewed"
    case introConverted = "intro_converted"
    case introExpired = "intro_expired"
    case introRefunded = "intro_refunded"

    case promoStarted = "promo_started"
    case promoRenewed = "promo_renewed"
    case promoConverted = "promo_converted"
    case promoExpired = "promo_expired"
    case promoRefunded = "promo_refunded"

    case nonRenewingPurchase = "non_renewing_purchase"
    case nonRenewingPurchaseRefunded = "non_renewing_purchase_refunded"

    case autorenewEnabled = "autorenew_enabled"
    case autorenewDisabled = "autorenew_disabled"
    case billingIssue = "billing_issue"
    case billingIssueResolved = "billing_issue_resolved"

    case paywallShown = "paywall_shown"
    case paywallClosed = "paywall_closed"
    case paywallCheckoutInitiated = "paywall_checkout_initiated"
    case paywallPaymentCanceled = "paywall_payment_canceled"
}

/// Full subscription event payload sent to the server
public struct SubscriptionEvent: Codable {
    public let id: String
    public let eventType: SubscriptionEventType
    public let timestamp: Date
    public let userId: String
    public let deviceId: String
    public let productId: String?
    public let transactionId: String?
    public let originalTransactionId: String?
    public let priceUSD: Decimal?
    public let priceLocal: Decimal?
    public let currency: String?
    public let countryCode: String?
    public let environment: AppEnvironment
    public let appVersion: String?
    public let osVersion: String?
    public let deviceModel: String?
    public let idfa: String?
    public let idfv: String?
    public let paywallId: String?
    public let placementId: String?
    public let subscriptionDuration: SubscriptionDuration?
    public let isFamilyShared: Bool?
    public let cancellationReason: CancellationReason?
    public let customProperties: [String: AnyCodable]?

    public init(
        eventType: SubscriptionEventType,
        userId: String,
        deviceId: String,
        productId: String? = nil,
        transactionId: String? = nil,
        originalTransactionId: String? = nil,
        priceUSD: Decimal? = nil,
        priceLocal: Decimal? = nil,
        currency: String? = nil,
        countryCode: String? = nil,
        environment: AppEnvironment = .production,
        appVersion: String? = nil,
        osVersion: String? = nil,
        deviceModel: String? = nil,
        idfa: String? = nil,
        idfv: String? = nil,
        paywallId: String? = nil,
        placementId: String? = nil,
        subscriptionDuration: SubscriptionDuration? = nil,
        isFamilyShared: Bool? = nil,
        cancellationReason: CancellationReason? = nil,
        customProperties: [String: AnyCodable]? = nil
    ) {
        self.id = UUID().uuidString
        self.eventType = eventType
        self.timestamp = Date()
        self.userId = userId
        self.deviceId = deviceId
        self.productId = productId
        self.transactionId = transactionId
        self.originalTransactionId = originalTransactionId
        self.priceUSD = priceUSD
        self.priceLocal = priceLocal
        self.currency = currency
        self.countryCode = countryCode
        self.environment = environment
        self.appVersion = appVersion
        self.osVersion = osVersion
        self.deviceModel = deviceModel
        self.idfa = idfa
        self.idfv = idfv
        self.paywallId = paywallId
        self.placementId = placementId
        self.subscriptionDuration = subscriptionDuration
        self.isFamilyShared = isFamilyShared
        self.cancellationReason = cancellationReason
        self.customProperties = customProperties
    }
}

public enum AppEnvironment: String, Codable {
    case sandbox
    case production
}

public enum SubscriptionDuration: String, Codable {
    case threeDays = "3_days"
    case weekly = "weekly"
    case monthly = "monthly"
    case twoMonths = "2_months"
    case threeMonths = "3_months"
    case sixMonths = "6_months"
    case annual = "annual"
    case lifetime = "lifetime"
    case other = "other"
}

public enum CancellationReason: String, Codable {
    case userCancelled = "user_cancelled"
    case billingError = "billing_error"
    case priceIncrease = "price_increase"
    case productNotAvailable = "product_not_available"
    case unknown = "unknown"
}
