/**
 * Database migration script
 * Creates tables and initial admin user
 */
const path = require('path');
const crypto = require('crypto');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { initDatabase } = require('./models/database');

const dbPath = process.env.DATABASE_PATH || './data/treck.db';
console.log(`Initializing database at ${dbPath}...`);

const db = initDatabase(dbPath);

// Create default admin user
const adminEmail = 'admin@treck.local';
const adminPassword = 'admin'; // Change this!
const passwordHash = crypto.createHash('sha256').update(adminPassword).digest('hex');

const existing = db.prepare('SELECT id FROM dashboard_users WHERE email = ?').get(adminEmail);
if (!existing) {
  db.prepare('INSERT INTO dashboard_users (email, password_hash, role) VALUES (?, ?, ?)').run(
    adminEmail,
    passwordHash,
    'admin'
  );
  console.log(`Created admin user: ${adminEmail} / ${adminPassword}`);
} else {
  console.log('Admin user already exists');
}

console.log('Migration complete!');
process.exit(0);
