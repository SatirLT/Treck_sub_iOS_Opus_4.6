const express = require('express');
const router = express.Router();

/**
 * GET /api/v1/dashboard/summary
 * Dashboard summary with key metrics
 */
router.get('/summary', (req, res) => {
  try {
    const db = req.db;
    const today = new Date().toISOString().substring(0, 10);
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString().substring(0, 10);
    const prevThirtyDays = new Date(Date.now() - 60 * 86400000).toISOString().substring(0, 10);

    // Current period metrics
    const currentRevenue = db.prepare(`
      SELECT COALESCE(SUM(price_usd), 0) as total FROM events
      WHERE price_usd > 0 AND timestamp >= ? AND environment = 'production'
    `).get(thirtyDaysAgo);

    const prevRevenue = db.prepare(`
      SELECT COALESCE(SUM(price_usd), 0) as total FROM events
      WHERE price_usd > 0 AND timestamp >= ? AND timestamp < ? AND environment = 'production'
    `).get(prevThirtyDays, thirtyDaysAgo);

    const activeSubs = db.prepare(`
      SELECT COUNT(*) as total FROM subscriptions WHERE status = 'active' AND environment = 'production'
    `).get();

    const mrr = db.prepare(`
      SELECT COALESCE(SUM(
        CASE subscription_duration
          WHEN 'weekly' THEN price_usd * 4.33
          WHEN 'monthly' THEN price_usd
          WHEN '3_months' THEN price_usd / 3
          WHEN '6_months' THEN price_usd / 6
          WHEN 'annual' THEN price_usd / 12
          ELSE price_usd
        END
      ), 0) as total
      FROM events e
      INNER JOIN (
        SELECT user_id, product_id, MAX(timestamp) as latest
        FROM events
        WHERE event_type IN ('subscription_started', 'subscription_renewed', 'trial_converted', 'intro_converted')
        AND environment = 'production'
        GROUP BY user_id, product_id
      ) latest_sub ON e.user_id = latest_sub.user_id AND e.product_id = latest_sub.product_id AND e.timestamp = latest_sub.latest
      WHERE e.price_usd > 0
    `).get();

    // Today's events count
    const todayEvents = db.prepare(`
      SELECT COUNT(*) as total FROM events WHERE timestamp >= ?
    `).get(today);

    // Revenue change percentage
    const revenueChange = prevRevenue.total > 0
      ? (((currentRevenue.total - prevRevenue.total) / prevRevenue.total) * 100).toFixed(1)
      : 0;

    res.json({
      mrr: mrr.total,
      total_revenue_30d: currentRevenue.total,
      revenue_change_pct: parseFloat(revenueChange),
      active_subscriptions: activeSubs.total,
      today_events: todayEvents.total,
    });
  } catch (error) {
    console.error('Dashboard summary error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/v1/dashboard/users
 * List users with subscription info
 */
router.get('/users', (req, res) => {
  try {
    const db = req.db;
    const { limit, offset, search } = req.query;

    let query = `
      SELECT u.*,
        (SELECT COUNT(*) FROM subscriptions s WHERE s.user_id = u.id AND s.status = 'active') as active_subs,
        (SELECT MAX(timestamp) FROM events e WHERE e.user_id = u.id) as last_event
      FROM users u
    `;
    const params = [];

    if (search) {
      query += ' WHERE u.id LIKE ?';
      params.push(`%${search}%`);
    }

    query += ' ORDER BY u.last_seen_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit) || 50);
    params.push(parseInt(offset) || 0);

    const users = db.prepare(query).all(...params);
    res.json({ users });
  } catch (error) {
    console.error('Dashboard users error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/v1/dashboard/user/:id
 * Get detailed user info with events history
 */
router.get('/user/:id', (req, res) => {
  try {
    const db = req.db;
    const userId = req.params.id;

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const subscriptions = db.prepare(
      'SELECT * FROM subscriptions WHERE user_id = ? ORDER BY created_at DESC'
    ).all(userId);

    const events = db.prepare(
      'SELECT * FROM events WHERE user_id = ? ORDER BY timestamp DESC LIMIT 100'
    ).all(userId);

    res.json({ user, subscriptions, events });
  } catch (error) {
    console.error('Dashboard user detail error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/v1/dashboard/tracker-configs
 * Get tracker configurations
 */
router.get('/tracker-configs', (req, res) => {
  try {
    const db = req.db;
    const configs = db.prepare('SELECT * FROM tracker_configs ORDER BY tracker_name').all();
    res.json({ configs });
  } catch (error) {
    console.error('Tracker configs error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/v1/dashboard/tracker-configs
 * Create or update tracker configuration
 */
router.post('/tracker-configs', (req, res) => {
  try {
    const db = req.db;
    const { id, tracker_name, enabled, config, event_mappings, filters } = req.body;

    if (id) {
      db.prepare(`
        UPDATE tracker_configs SET
          tracker_name = ?, enabled = ?, config = ?, event_mappings = ?, filters = ?,
          updated_at = datetime('now')
        WHERE id = ?
      `).run(tracker_name, enabled ? 1 : 0, JSON.stringify(config), JSON.stringify(event_mappings), JSON.stringify(filters), id);
    } else {
      db.prepare(`
        INSERT INTO tracker_configs (tracker_name, enabled, config, event_mappings, filters)
        VALUES (?, ?, ?, ?, ?)
      `).run(tracker_name, enabled ? 1 : 0, JSON.stringify(config), JSON.stringify(event_mappings), JSON.stringify(filters));
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Tracker config save error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
