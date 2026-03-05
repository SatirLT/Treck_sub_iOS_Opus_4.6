import Foundation
#if canImport(UIKit)
import UIKit
#endif

/// Collects device information for analytics
public final class DeviceInfoCollector {

    /// Advertising identifier (set externally after ATT permission)
    public var idfa: String?

    /// Vendor identifier
    public var idfv: String? {
        #if canImport(UIKit)
        return UIDevice.current.identifierForVendor?.uuidString
        #else
        return nil
        #endif
    }

    /// Device ID (persistent)
    public var deviceId: String {
        let key = "com.treck.deviceId"
        if let existing = UserDefaults.standard.string(forKey: key) {
            return existing
        }
        let newId = idfv ?? UUID().uuidString
        UserDefaults.standard.set(newId, forKey: key)
        return newId
    }

    /// App version
    public var appVersion: String? {
        Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String
    }

    /// Build number
    public var buildNumber: String? {
        Bundle.main.infoDictionary?["CFBundleVersion"] as? String
    }

    /// OS version
    public var osVersion: String {
        #if canImport(UIKit)
        return UIDevice.current.systemVersion
        #else
        return ProcessInfo.processInfo.operatingSystemVersionString
        #endif
    }

    /// Device model
    public var deviceModel: String {
        var systemInfo = utsname()
        uname(&systemInfo)
        let modelCode = withUnsafePointer(to: &systemInfo.machine) {
            $0.withMemoryRebound(to: CChar.self, capacity: 1) {
                String(validatingUTF8: $0)
            }
        }
        return modelCode ?? "Unknown"
    }

    /// Country code from locale
    public var countryCode: String? {
        Locale.current.region?.identifier
    }

    /// Language code
    public var languageCode: String? {
        Locale.current.language.languageCode?.identifier
    }

    /// Timezone
    public var timezone: String {
        TimeZone.current.identifier
    }
}
