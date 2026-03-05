const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

let db;

function initDatabase(dbPath) {
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  db = new Database(dbPath);

  // Enable WAL mode for better concurrency
  db.pragma('journal_mode = WAL');

  // Create tables
  db.exec(`
    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      user_id TEXT NOT NULL,
      device_id TEXT,
      product_id TEXT,
      transaction_id TEXT,
      original_transaction_id TEXT,
      price_usd REAL,
      price_local REAL,
      currency TEXT,
      country_code TEXT,
      environment TEXT DEFAULT 'production',
      app_version TEXT,
      os_version TEXT,
      device_model TEXT,
      idfa TEXT,
      idfv TEXT,
      paywall_id TEXT,
      placement_id TEXT,
      subscription_duration TEXT,
      is_family_shared INTEGER DEFAULT 0,
      cancellation_reason TEXT,
      custom_properties TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      forwarded_to TEXT DEFAULT '[]'
    );

    CREATE INDEX IF NOT EXISTS idx_events_type ON events(event_type);
    CREATE INDEX IF NOT EXISTS idx_events_user ON events(user_id);
    CREATE INDEX IF NOT EXISTS idx_events_product ON events(product_id);
    CREATE INDEX IF NOT EXISTS idx_events_timestamp ON events(timestamp);
    CREATE INDEX IF NOT EXISTS idx_events_environment ON events(environment);

    CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      original_transaction_id TEXT UNIQUE,
      status TEXT DEFAULT 'active',
      started_at TEXT,
      expires_at TEXT,
      cancelled_at TEXT,
      is_trial INTEGER DEFAULT 0,
      is_intro INTEGER DEFAULT 0,
      auto_renew INTEGER DEFAULT 1,
      environment TEXT DEFAULT 'production',
      total_revenue_usd REAL DEFAULT 0,
      renewal_count INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_subs_user ON subscriptions(user_id);
    CREATE INDEX IF NOT EXISTS idx_subs_status ON subscriptions(status);
    CREATE INDEX IF NOT EXISTS idx_subs_product ON subscriptions(product_id);

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      first_seen_at TEXT DEFAULT (datetime('now')),
      last_seen_at TEXT DEFAULT (datetime('now')),
      country_code TEXT,
      device_model TEXT,
      app_version TEXT,
      total_revenue_usd REAL DEFAULT 0,
      custom_properties TEXT DEFAULT '{}',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS daily_metrics (
      date TEXT NOT NULL,
      metric_name TEXT NOT NULL,
      metric_value REAL NOT NULL,
      product_id TEXT,
      country_code TEXT,
      PRIMARY KEY (date, metric_name, product_id, country_code)
    );

    CREATE TABLE IF NOT EXISTS tracker_configs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tracker_name TEXT NOT NULL,
      enabled INTEGER DEFAULT 1,
      config TEXT NOT NULL,
      event_mappings TEXT DEFAULT '{}',
      filters TEXT DEFAULT '{}',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS dashboard_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT DEFAULT 'viewer',
      created_at TEXT DEFAULT (datetime('now'))
    );
  `);

  return db;
}

function getDb() {
  return db;
}

module.exports = { initDatabase, getDb };
