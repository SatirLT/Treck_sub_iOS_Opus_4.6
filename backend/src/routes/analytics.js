const express = require('express');
const router = express.Router();

/**
 * GET /api/v1/analytics/overview
 * Get overview metrics for date range
 */
router.get('/overview', (req, res) => {
  try {
    const db = req.db;
    const { from, to, product_id, environment } = req.query;

    const fromDate = from || new Date(Date.now() - 30 * 86400000).toISOString().substring(0, 10);
    const toDate = to || new Date().toISOString().substring(0, 10);

    let envFilter = '';
    const params = [fromDate, toDate];

    if (environment && environment !== 'all') {
      envFilter = ' AND environment = ?';
      params.push(environment);
    }

    // Total revenue
    const revenue = db.prepare(`
      SELECT COALESCE(SUM(price_usd), 0) as total
      FROM events WHERE timestamp >= ? AND timestamp <= ?
      AND price_usd > 0 ${envFilter}
    `).get(...params);

    // Active subscriptions
    const activeSubs = db.prepare(`
      SELECT COUNT(*) as total FROM subscriptions
      WHERE status = 'active' ${environment ? ' AND environment = ?' : ''}
    `).get(...(environment && environment !== 'all' ? [environment] : []));

    // New trials
    const trials = db.prepare(`
      SELECT COUNT(*) as total FROM events
      WHERE event_type = 'trial_started' AND timestamp >= ? AND timestamp <= ? ${envFilter}
    `).get(...params);

    // Trial conversion rate
    const trialConversions = db.prepare(`
      SELECT COUNT(*) as total FROM events
      WHERE event_type = 'trial_converted' AND timestamp >= ? AND timestamp <= ? ${envFilter}
    `).get(...params);

    // Cancellations
    const cancellations = db.prepare(`
      SELECT COUNT(*) as total FROM events
      WHERE event_type LIKE '%cancelled%' AND timestamp >= ? AND timestamp <= ? ${envFilter}
    `).get(...params);

    // Refunds
    const refunds = db.prepare(`
      SELECT COUNT(*) as total FROM events
      WHERE event_type LIKE '%refunded%' AND timestamp >= ? AND timestamp <= ? ${envFilter}
    `).get(...params);

    // Total users
    const totalUsers = db.prepare('SELECT COUNT(*) as total FROM users').get();

    const trialConversionRate = trials.total > 0
      ? ((trialConversions.total / trials.total) * 100).toFixed(1)
      : 0;

    res.json({
      period: { from: fromDate, to: toDate },
      metrics: {
        total_revenue_usd: revenue.total,
        active_subscriptions: activeSubs.total,
        new_trials: trials.total,
        trial_conversions: trialConversions.total,
        trial_conversion_rate: parseFloat(trialConversionRate),
        cancellations: cancellations.total,
        refunds: refunds.total,
        total_users: totalUsers.total,
      },
    });
  } catch (error) {
    console.error('Analytics overview error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/v1/analytics/chart
 * Get time-series data for charts
 */
router.get('/chart', (req, res) => {
  try {
    const db = req.db;
    const { from, to, metric, group_by } = req.query;

    const fromDate = from || new Date(Date.now() - 30 * 86400000).toISOString().substring(0, 10);
    const toDate = to || new Date().toISOString().substring(0, 10);
    const metricName = metric || 'revenue_usd';
    const groupBy = group_by || 'date';

    let query, params;

    if (groupBy === 'product') {
      query = `
        SELECT date, product_id, SUM(metric_value) as value
        FROM daily_metrics
        WHERE metric_name = ? AND date >= ? AND date <= ?
        GROUP BY date, product_id
        ORDER BY date
      `;
      params = [metricName, fromDate, toDate];
    } else if (groupBy === 'country') {
      query = `
        SELECT date, country_code, SUM(metric_value) as value
        FROM daily_metrics
        WHERE metric_name = ? AND date >= ? AND date <= ?
        GROUP BY date, country_code
        ORDER BY date
      `;
      params = [metricName, fromDate, toDate];
    } else {
      query = `
        SELECT date, SUM(metric_value) as value
        FROM daily_metrics
        WHERE metric_name = ? AND date >= ? AND date <= ?
        GROUP BY date
        ORDER BY date
      `;
      params = [metricName, fromDate, toDate];
    }

    const data = db.prepare(query).all(...params);
    res.json({ metric: metricName, data });
  } catch (error) {
    console.error('Analytics chart error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/v1/analytics/events
 * Get recent events with filtering
 */
router.get('/events', (req, res) => {
  try {
    const db = req.db;
    const { event_type, user_id, product_id, limit, offset, environment } = req.query;

    let query = 'SELECT * FROM events WHERE 1=1';
    const params = [];

    if (event_type) {
      query += ' AND event_type = ?';
      params.push(event_type);
    }
    if (user_id) {
      query += ' AND user_id = ?';
      params.push(user_id);
    }
    if (product_id) {
      query += ' AND product_id = ?';
      params.push(product_id);
    }
    if (environment && environment !== 'all') {
      query += ' AND environment = ?';
      params.push(environment);
    }

    query += ' ORDER BY timestamp DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit) || 50);
    params.push(parseInt(offset) || 0);

    const events = db.prepare(query).all(...params);

    const countQuery = query.replace('SELECT *', 'SELECT COUNT(*) as total').replace(/ ORDER BY.*$/, '');
    const countParams = params.slice(0, -2);
    const count = db.prepare(countQuery).get(...countParams);

    res.json({ events, total: count.total });
  } catch (error) {
    console.error('Analytics events error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/v1/analytics/products
 * Get metrics broken down by product
 */
router.get('/products', (req, res) => {
  try {
    const db = req.db;

    const products = db.prepare(`
      SELECT
        product_id,
        COUNT(DISTINCT user_id) as total_users,
        SUM(CASE WHEN event_type = 'subscription_started' THEN 1 ELSE 0 END) as total_starts,
        SUM(CASE WHEN event_type = 'trial_started' THEN 1 ELSE 0 END) as total_trials,
        SUM(CASE WHEN event_type = 'trial_converted' THEN 1 ELSE 0 END) as total_conversions,
        SUM(CASE WHEN price_usd > 0 THEN price_usd ELSE 0 END) as total_revenue
      FROM events
      WHERE product_id IS NOT NULL
      GROUP BY product_id
      ORDER BY total_revenue DESC
    `).all();

    res.json({ products });
  } catch (error) {
    console.error('Analytics products error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
