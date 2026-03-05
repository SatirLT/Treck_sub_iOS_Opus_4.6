import Foundation

/// Stores analytics events locally for offline access and retry
final class LocalAnalyticsStorage {

    private let fileManager = FileManager.default
    private let queue = DispatchQueue(label: "com.treck.analytics.storage")
    private var events: [SubscriptionEvent] = []

    private var storageURL: URL {
        let documents = fileManager.urls(for: .documentDirectory, in: .userDomainMask).first!
        return documents.appendingPathComponent("treck_events.json")
    }

    init() {
        loadFromDisk()
    }

    /// Store a new event
    func store(_ event: SubscriptionEvent) {
        queue.async { [weak self] in
            self?.events.append(event)
            self?.saveToDisk()
        }
    }

    /// Get all stored events
    func getAll() -> [SubscriptionEvent] {
        queue.sync { events }
    }

    /// Get events by type
    func getEvents(ofType type: SubscriptionEventType) -> [SubscriptionEvent] {
        queue.sync { events.filter { $0.eventType == type } }
    }

    /// Get events in a date range
    func getEvents(from startDate: Date, to endDate: Date) -> [SubscriptionEvent] {
        queue.sync {
            events.filter { $0.timestamp >= startDate && $0.timestamp <= endDate }
        }
    }

    /// Remove sent events older than a certain date
    func pruneEvents(olderThan date: Date) {
        queue.async { [weak self] in
            self?.events.removeAll { $0.timestamp < date }
            self?.saveToDisk()
        }
    }

    // MARK: - Persistence

    private func saveToDisk() {
        do {
            let data = try JSONEncoder().encode(events)
            try data.write(to: storageURL)
        } catch {
            TreckLogger.error("Failed to save events: \(error)")
        }
    }

    private func loadFromDisk() {
        guard fileManager.fileExists(atPath: storageURL.path) else { return }
        do {
            let data = try Data(contentsOf: storageURL)
            events = try JSONDecoder().decode([SubscriptionEvent].self, from: data)
        } catch {
            TreckLogger.error("Failed to load events: \(error)")
        }
    }
}
