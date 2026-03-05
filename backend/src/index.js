const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');

// Load env
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { initDatabase } = require('./models/database');
const eventsRouter = require('./routes/events');
const analyticsRouter = require('./routes/analytics');
const dashboardRouter = require('./routes/dashboard');
const authMiddleware = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize database
const db = initDatabase(process.env.DATABASE_PATH || './data/treck.db');

// Middleware
app.use(helmet());
app.use(cors());
app.use(morgan('combined'));
app.use(express.json({ limit: '5mb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

// Make db available to routes
app.use((req, res, next) => {
  req.db = db;
  next();
});

// API routes
app.use('/api/v1/events', authMiddleware.apiKey, eventsRouter);
app.use('/api/v1/analytics', authMiddleware.apiKey, analyticsRouter);
app.use('/api/v1/dashboard', authMiddleware.jwt, dashboardRouter);

// Auth endpoint for dashboard login
app.post('/api/v1/auth/login', require('./routes/auth'));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Serve dashboard static files in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '..', '..', 'dashboard', 'build')));
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '..', '..', 'dashboard', 'build', 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Treck Backend running on port ${PORT}`);
});

module.exports = app;
