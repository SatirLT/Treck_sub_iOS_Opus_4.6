const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { forwardToTrackers } = require('../services/trackerForwarder');

const router = express.Router();

/**
 * POST /api/v1/events
 * Receive events from the iOS SDK
 */
router.post('/', async (req, res) => {
  try {
    const { events, sent_at } = req.body;

    if (!events || !Array.isArray(events)) {
      return res.status(400).json({ error: 'events array required' });
    }

    const db = req.db;
    const insertEvent = db.prepare(`
      INSERT OR IGNORE INTO events (
        id, event_type, timestamp, user_id, device_id, product_id,
        transaction_id, original_transaction_id, price_usd, price_local,
        currency, country_code, environment, app_version, os_version,
        device_model, idfa, idfv, paywall_id, placement_id,
        subscription_duration, is_family_shared, cancellation_reason,
        custom_properties
      ) VALUES (
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?,
        ?
      )
    `);

    const upsertUser = db.prepare(`
      INSERT INTO users (id, country_code, device_model, app_version)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        last_seen_at = datetime('now'),
        country_code = COALESCE(excluded.country_code, country_code),
        device_model = COALESCE(excluded.device_model, device_model),
        app_version = COALESCE(excluded.app_version, app_version)
    `);

    const upsertSubscription = db.prepare(`
      INSERT INTO subscriptions (id, user_id, product_id, original_transaction_id, status, started_at, environment)
      VALUES (?, ?, ?, ?, 'active', ?, ?)
      ON CONFLICT(original_transaction_id) DO UPDATE SET
        status = excluded.status,
        updated_at = datetime('now')
    `);

    const insertTransaction = db.transaction((eventList) => {
      for (const event of eventList) {
        // Insert event
        insertEvent.run(
          event.id || uuidv4(),
          event.event_type,
          event.timestamp,
          event.user_id,
          event.device_id,
          event.product_id,
          event.transaction_id,
          event.original_transaction_id,
          event.price_usd,
          event.price_local,
          event.currency,
          event.country_code,
          event.environment || 'production',
          event.app_version,
          event.os_version,
          event.device_model,
          event.idfa,
          event.idfv,
          event.paywall_id,
          event.placement_id,
          event.subscription_duration,
          event.is_family_shared ? 1 : 0,
          event.cancellation_reason,
          event.custom_properties ? JSON.stringify(event.custom_properties) : null
        );

        // Upsert user
        upsertUser.run(
          event.user_id,
          event.country_code,
          event.device_model,
          event.app_version
        );

        // Update subscription state for subscription events
        if (event.original_transaction_id && isSubscriptionEvent(event.event_type)) {
          const status = getSubscriptionStatus(event.event_type);
          upsertSubscription.run(
            uuidv4(),
            event.user_id,
            event.product_id,
            event.original_transaction_id,
            status,
            event.timestamp,
            event.environment || 'production'
          );
        }

        // Update revenue
        if (event.price_usd) {
          db.prepare('UPDATE users SET total_revenue_usd = total_revenue_usd + ? WHERE id = ?')
            .run(event.price_usd, event.user_id);

          if (event.original_transaction_id) {
            db.prepare(`
              UPDATE subscriptions SET total_revenue_usd = total_revenue_usd + ?, renewal_count = renewal_count + 1
              WHERE original_transaction_id = ?
            `).run(event.price_usd, event.original_transaction_id);
          }
        }

        // Update daily metrics
        const date = event.timestamp ? event.timestamp.substring(0, 10) : new Date().toISOString().substring(0, 10);
        updateDailyMetrics(db, date, event);
      }
    });

    insertTransaction(events);

    // Forward to trackers asynchronously
    forwardToTrackers(db, events).catch(err => {
      console.error('Tracker forwarding error:', err);
    });

    res.json({
      success: true,
      processed: events.length,
    });
  } catch (error) {
    console.error('Event processing error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

function isSubscriptionEvent(eventType) {
  return [
    'trial_started', 'trial_converted', 'trial_cancelled', 'trial_expired',
    'subscription_started', 'subscription_renewed', 'subscription_cancelled',
    'subscription_expired', 'subscription_refunded',
    'intro_started', 'intro_converted', 'intro_expired', 'intro_refunded',
    'promo_started', 'promo_converted', 'promo_expired', 'promo_refunded',
  ].includes(eventType);
}

function getSubscriptionStatus(eventType) {
  if (eventType.includes('expired') || eventType.includes('refunded')) return 'expired';
  if (eventType.includes('cancelled')) return 'cancelled';
  return 'active';
}

function updateDailyMetrics(db, date, event) {
  const upsertMetric = db.prepare(`
    INSERT INTO daily_metrics (date, metric_name, metric_value, product_id, country_code)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(date, metric_name, product_id, country_code) DO UPDATE SET
      metric_value = metric_value + excluded.metric_value
  `);

  const productId = event.product_id || 'unknown';
  const country = event.country_code || 'unknown';

  // Count events
  upsertMetric.run(date, `event_count_${event.event_type}`, 1, productId, country);

  // Revenue
  if (event.price_usd) {
    upsertMetric.run(date, 'revenue_usd', event.price_usd, productId, country);
  }

  // New trials
  if (event.event_type === 'trial_started') {
    upsertMetric.run(date, 'new_trials', 1, productId, country);
  }

  // Trial conversions
  if (event.event_type === 'trial_converted') {
    upsertMetric.run(date, 'trial_conversions', 1, productId, country);
  }

  // New subscriptions
  if (event.event_type === 'subscription_started') {
    upsertMetric.run(date, 'new_subscriptions', 1, productId, country);
  }

  // Cancellations
  if (event.event_type.includes('cancelled')) {
    upsertMetric.run(date, 'cancellations', 1, productId, country);
  }

  // Refunds
  if (event.event_type.includes('refunded')) {
    upsertMetric.run(date, 'refunds', 1, productId, country);
  }
}

module.exports = router;
