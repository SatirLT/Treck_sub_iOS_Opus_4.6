import Foundation
import os.log

/// Internal logging for the SDK
public enum TreckLogger {

    private static let logger = Logger(subsystem: "com.treck.subscriptions", category: "TreckSDK")

    public static func info(_ message: String) {
        logger.info("ℹ️ [Treck] \(message)")
    }

    public static func warning(_ message: String) {
        logger.warning("⚠️ [Treck] \(message)")
    }

    public static func error(_ message: String) {
        logger.error("❌ [Treck] \(message)")
    }

    public static func debug(_ message: String) {
        #if DEBUG
        logger.debug("🔍 [Treck] \(message)")
        #endif
    }
}
