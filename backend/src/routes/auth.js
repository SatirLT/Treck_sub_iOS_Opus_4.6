const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const JWT_SECRET = process.env.JWT_SECRET || 'default-secret-change-me';

/**
 * Dashboard login endpoint
 */
module.exports = function login(req, res) {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password required' });
  }

  const db = req.db;
  const passwordHash = crypto.createHash('sha256').update(password).digest('hex');

  const user = db.prepare(
    'SELECT id, email, role FROM dashboard_users WHERE email = ? AND password_hash = ?'
  ).get(email, passwordHash);

  if (!user) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  res.json({ token, user: { id: user.id, email: user.email, role: user.role } });
};
