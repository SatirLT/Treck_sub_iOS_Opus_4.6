import Foundation

/// Manages event queue and server synchronization with retry logic
public final class ServerSync {

    private let networkClient: NetworkClient
    private var pendingEvents: [SubscriptionEvent] = []
    private let queue = DispatchQueue(label: "com.treck.sync")
    private var syncTimer: Timer?
    private let maxBatchSize = 50
    private let maxRetries = 3

    /// Persistent queue storage key
    private let pendingQueueKey = "com.treck.pendingEvents"

    public init(networkClient: NetworkClient) {
        self.networkClient = networkClient
        loadPendingQueue()
    }

    /// Add an event to the send queue
    func enqueue(_ event: SubscriptionEvent) {
        queue.async { [weak self] in
            self?.pendingEvents.append(event)
            self?.savePendingQueue()
        }

        // Try to send immediately
        Task {
            await flushPendingEvents()
        }
    }

    /// Flush all pending events to server
    public func flushPendingEvents() async {
        let eventsToSend: [SubscriptionEvent] = queue.sync {
            let batch = Array(pendingEvents.prefix(maxBatchSize))
            return batch
        }

        guard !eventsToSend.isEmpty else { return }

        var attempt = 0
        while attempt < maxRetries {
            do {
                try await networkClient.sendEvents(eventsToSend)

                // Remove sent events from queue
                queue.async { [weak self] in
                    let sentIds = Set(eventsToSend.map { $0.id })
                    self?.pendingEvents.removeAll { sentIds.contains($0.id) }
                    self?.savePendingQueue()
                }

                TreckLogger.info("Sent \(eventsToSend.count) events to server")
                return

            } catch {
                attempt += 1
                TreckLogger.warning("Failed to send events (attempt \(attempt)/\(maxRetries)): \(error)")

                if attempt < maxRetries {
                    let delay = pow(2.0, Double(attempt))
                    try? await Task.sleep(nanoseconds: UInt64(delay * 1_000_000_000))
                }
            }
        }

        TreckLogger.error("Failed to send events after \(maxRetries) attempts. Events remain in queue.")
    }

    // MARK: - Persistence

    private func savePendingQueue() {
        guard let data = try? JSONEncoder().encode(pendingEvents) else { return }
        UserDefaults.standard.set(data, forKey: pendingQueueKey)
    }

    private func loadPendingQueue() {
        guard let data = UserDefaults.standard.data(forKey: pendingQueueKey),
              let events = try? JSONDecoder().decode([SubscriptionEvent].self, from: data) else {
            return
        }
        pendingEvents = events
    }
}
