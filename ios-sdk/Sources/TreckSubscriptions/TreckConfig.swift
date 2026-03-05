import Foundation

/// Configuration for TreckSDK
public struct TreckConfig {
    public let apiKey: String
    public let serverURL: URL
    public let productIds: Set<String>
    public let userId: String?
    public let enableLogging: Bool
    public let syncInterval: TimeInterval
    public let environment: AppEnvironment

    public init(
        apiKey: String,
        serverURL: URL,
        productIds: Set<String>,
        userId: String? = nil,
        enableLogging: Bool = false,
        syncInterval: TimeInterval = 30,
        environment: AppEnvironment = .production
    ) {
        self.apiKey = apiKey
        self.serverURL = serverURL
        self.productIds = productIds
        self.userId = userId
        self.enableLogging = enableLogging
        self.syncInterval = syncInterval
        self.environment = environment
    }
}
