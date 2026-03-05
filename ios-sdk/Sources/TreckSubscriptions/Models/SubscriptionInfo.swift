import Foundation
import StoreKit

/// Represents the current state of a user's subscription
public struct SubscriptionInfo: Codable {
    public let productId: String
    public let originalTransactionId: String
    public let latestTransactionId: String
    public let purchaseDate: Date
    public let expiresDate: Date?
    public let isActive: Bool
    public let isInTrial: Bool
    public let isInIntroOffer: Bool
    public let isInGracePeriod: Bool
    public let autoRenewEnabled: Bool
    public let isFamilyShared: Bool
    public let environment: AppEnvironment
    public let renewalState: RenewalState

    public enum RenewalState: String, Codable {
        case subscribed
        case expired
        case inBillingRetry
        case inGracePeriod
        case revoked
    }
}

/// Maps StoreKit 2 Product.SubscriptionPeriod to our duration enum
@available(iOS 15.0, macOS 12.0, *)
public extension SubscriptionDuration {
    init(from period: Product.SubscriptionPeriod) {
        switch (period.unit, period.value) {
        case (.day, 3):
            self = .threeDays
        case (.day, 7), (.week, 1):
            self = .weekly
        case (.month, 1):
            self = .monthly
        case (.month, 2):
            self = .twoMonths
        case (.month, 3):
            self = .threeMonths
        case (.month, 6):
            self = .sixMonths
        case (.year, 1):
            self = .annual
        default:
            self = .other
        }
    }
}
