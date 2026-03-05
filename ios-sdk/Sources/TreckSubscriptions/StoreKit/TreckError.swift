import Foundation

/// SDK errors
public enum TreckError: LocalizedError {
    case notInitialized
    case productNotFound(String)
    case purchaseFailed(String)
    case verificationFailed(String)
    case networkError(Error)
    case serverError(Int, String)

    public var errorDescription: String? {
        switch self {
        case .notInitialized:
            return "TreckSDK not initialized. Call TreckSDK.shared.start() first."
        case .productNotFound(let id):
            return "Product not found: \(id)"
        case .purchaseFailed(let reason):
            return "Purchase failed: \(reason)"
        case .verificationFailed(let reason):
            return "Transaction verification failed: \(reason)"
        case .networkError(let error):
            return "Network error: \(error.localizedDescription)"
        case .serverError(let code, let message):
            return "Server error (\(code)): \(message)"
        }
    }
}
