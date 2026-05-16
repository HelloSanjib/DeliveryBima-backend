const express     = require('express');
const cors        = require('cors');
const mongoose    = require('mongoose');
const helmet      = require('helmet');
const compression = require('compression');
const rateLimit   = require('express-rate-limit');
require('dotenv').config();

const app = express();

// ── Security Headers (helmet) ────────────────────────────
app.use(helmet({
  crossOriginEmbedderPolicy: false,   // allow embedding maps/SVG
  contentSecurityPolicy: {
    directives: {
      defaultSrc:  ["'self'"],
      scriptSrc:   ["'self'", "'unsafe-inline'"],   // Vite dev
      styleSrc:    ["'self'", "'unsafe-inline'"],
      imgSrc:      ["'self'", 'data:', 'https:'],
      connectSrc:  ["'self'", 'https://api.openweathermap.org', 'https://api.waqi.info'],
    },
  },
}));

// ── Compression (gzip) ───────────────────────────────────
app.use(compression());

// ── Rate Limiting ────────────────────────────────────────
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,   // 15 minutes
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again in 15 minutes.' },
});
app.use('/api', generalLimiter);

// ── CORS ────────────────────────────────────────────────
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',')
  : ['http://localhost:5173', 'http://localhost:5174'];

app.use(cors({
  origin: true,
  credentials: true,
}));
app.use(express.json({ limit: '10kb' }));

// ── MongoDB Atlas Connection ────────────────────────────
if (!process.env.MONGO_URI) {
  console.error('❌ FATAL: MONGO_URI environment variable is not set.');
  console.error('   → On Render: go to Dashboard → Your Service → Environment → Add MONGO_URI');
  console.error('   → Locally:   make sure backend/.env exists with MONGO_URI=mongodb+srv://...');
  process.exit(1);
}

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log('✅ Connected to MongoDB Atlas'))
  .catch((err) => {
    console.error('❌ MongoDB connection error:', err.message);
    process.exit(1);
  });

// ── Route Imports ───────────────────────────────────────
const workerRoutes   = require('./routes/workers');
const policyRoutes   = require('./routes/policies');
const claimRoutes    = require('./routes/claims');
const riskRoutes     = require('./routes/risk');
const triggerRoutes  = require('./routes/triggers');
const fraudRoutes    = require('./routes/fraud');
const payoutRoutes   = require('./routes/payouts');
const adminRoutes    = require('./routes/admin');
const Worker  = require('./models/Worker');
const Claim   = require('./models/Claim');

// ── Health Check ────────────────────────────────────────
app.get('/api/health', (req, res) => {
  const dbStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  res.json({
    status: 'active',
    service: 'DeliveryBima Backend',
    database: dbStatus,
    uptime: Math.floor(process.uptime()),
  });
});

// ── Mount Routes ────────────────────────────────────────
app.use('/api/workers',   workerRoutes);
app.use('/api/policies',  policyRoutes);
app.use('/api/claims',    claimRoutes);
app.use('/api/risk',      riskRoutes);
app.use('/api/triggers',  triggerRoutes);
app.use('/api/fraud',     fraudRoutes);
app.use('/api/payouts',   payoutRoutes);
app.use('/api/admin',     adminRoutes);

// ── Public Stats (no auth required) ────────────────────
app.get('/api/stats/public', async (req, res) => {
  try {
    const [workers, claims] = await Promise.all([
      Worker.countDocuments({ isActive: true }),
      Claim.aggregate([
        { $group: {
          _id: null,
          total:     { $sum: 1 },
          disbursed: { $sum: { $cond: [{ $eq: ['$status', 'paid'] }, '$amount', 0] } },
          paid:      { $sum: { $cond: [{ $eq: ['$status', 'paid'] }, 1, 0] } },
        }},
      ]),
    ]);
    const c = claims[0] || { total: 0, disbursed: 0, paid: 0 };
    res.json({
      workers,
      totalClaims:    c.total,
      claimsPaid:     c.paid,
      totalDisbursed: c.disbursed,
      avgPayoutMs:    800,
      uptime:         Math.floor(process.uptime()),
    });
  } catch (err) {
    res.status(500).json({ error: 'Stats unavailable.' });
  }
});

// ── 404 Handler ─────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found.` });
});

// ── Global Error Handler ────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'An unexpected server error occurred.' });
});

// ── Start Server ────────────────────────────────────────
const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => {
  console.log(`\n🛡️  DeliveryBima Backend → http://localhost:${PORT}\n`);
  console.log('  GET  /api/health');
  console.log('  POST /api/workers/register');
  console.log('  GET  /api/workers');
  console.log('  POST /api/policies');
  console.log('  GET  /api/policies/worker/:workerId');
  console.log('  GET  /api/claims');
  console.log('  POST /api/claims');
  console.log('  GET  /api/claims/stats');
  console.log('  GET  /api/risk/monitor?zone=<zone>');
  console.log('  POST /api/risk/premium');
  console.log('  GET  /api/triggers/rainfall?zone=<zone>');
  console.log('  GET  /api/triggers/aqi?zone=<zone>');
  console.log('  GET  /api/triggers/flood?zone=<zone>');
  console.log('  GET  /api/triggers/lockdown?zone=<zone>');
  console.log('  GET  /api/triggers/heat?zone=<zone>');
  console.log('  POST /api/triggers/simulate');
  console.log('  GET  /api/fraud/stats');
  console.log('  GET  /api/fraud/flagged');
  console.log('  POST /api/fraud/check');
  console.log('  POST /api/fraud/check-batch');
  console.log('  POST /api/payouts/process');
  console.log('  GET  /api/payouts/history/:workerId');
  console.log('  GET  /api/payouts/summary');
  console.log('  GET  /api/admin/overview');
  console.log('  GET  /api/admin/analytics');
  console.log('  GET  /api/admin/actuarial');
  console.log('  GET  /api/admin/workers');
  console.log('  PATCH /api/workers/:id/upi');
  console.log('  POST /api/workers/:id/income-premium\n');
});

// ── Graceful Shutdown ───────────────────────────────
const shutdown = (signal) => {
  console.log(`\n${signal} received — shutting down gracefully...`);
  server.close(() => {
    mongoose.connection.close(false).then(() => {
      console.log('✅ MongoDB connection closed.');
      process.exit(0);
    });
  });
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));
