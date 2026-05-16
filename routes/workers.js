const express   = require('express');
const router    = express.Router();
const Worker    = require('../models/Worker');
const rateLimit = require('express-rate-limit');

// Strict rate limiter — 10 registrations per IP per 15 minutes
const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many registration attempts. Please wait 15 minutes.' },
});

// POST /api/workers/register
router.post('/register', registerLimiter, async (req, res) => {
  try {
    const { name, phone, platform, zone, upiId } = req.body;
    if (!name || !phone || !platform || !zone) {
      return res.status(400).json({ error: 'All fields are required.' });
    }

    const existing = await Worker.findOne({ phone });
    if (existing) {
      return res.status(409).json({ error: 'A worker with this phone number is already registered.' });
    }

    // AI risk scoring: zone → risk tier
    // High: flood-prone cities/zones, monsoon corridors
    // Medium: urban residential, northern/eastern zones
    const HIGH_RISK_ZONES  = ['mumbai', 'flood', 'mumbai south', 'mumbai central', 'bangalore south', 'delhi south', 'chennai'];
    const MEDIUM_RISK_ZONES = ['bangalore north', 'bangalore east', 'bangalore west', 'delhi north', 'delhi east', 'delhi west', 'pune', 'north', 'east', 'west'];
    const zoneLower = zone.toLowerCase();

    let riskScore = 25;
    let riskCategory = 'Low';

    if (HIGH_RISK_ZONES.some((k) => zoneLower.includes(k))) {
      riskScore = 72;
      riskCategory = 'High';
    } else if (MEDIUM_RISK_ZONES.some((k) => zoneLower.includes(k))) {
      riskScore = 48;
      riskCategory = 'Medium';
    }

    const worker = await Worker.create({
      name,
      phone,
      platform,
      primaryZone: zone,
      riskScore,
      riskCategory,
      upiId: upiId?.trim() || '',
    });

    const workerId = `WKR-${worker._id.toString().slice(-4).toUpperCase()}`;

    res.status(201).json({
      message: 'Worker registered successfully',
      workerId,
      worker: {
        id: worker._id,
        name: worker.name,
        platform: worker.platform,
        primaryZone: worker.primaryZone,
        zone: worker.primaryZone,   // alias so frontend .zone works too
        riskScore: worker.riskScore,
        riskCategory: worker.riskCategory,
        upiId: worker.upiId || '',
        createdAt: worker.createdAt,
      },
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Server error. Please try again.' });
  }
});

// GET /api/workers — list all workers
router.get('/', async (req, res) => {
  try {
    const workers = await Worker.find().select('-__v').sort({ createdAt: -1 });
    res.json({ count: workers.length, workers });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch workers.' });
  }
});

// GET /api/workers/:id — single worker
router.get('/:id', async (req, res) => {
  try {
    const worker = await Worker.findById(req.params.id).select('-__v');
    if (!worker) return res.status(404).json({ error: 'Worker not found.' });
    res.json(worker);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch worker.' });
  }
});

// PATCH /api/workers/:id/upi — update UPI ID
router.patch('/:id/upi', async (req, res) => {
  try {
    const { upiId } = req.body;
    if (!upiId || !upiId.trim()) {
      return res.status(400).json({ error: 'UPI ID is required.' });
    }
    const upiPattern = /^[\w.-]+@[\w]+$/;
    if (!upiPattern.test(upiId.trim())) {
      return res.status(400).json({ error: 'Invalid UPI ID format. Expected: name@bank' });
    }
    const worker = await Worker.findByIdAndUpdate(
      req.params.id,
      { upiId: upiId.trim() },
      { new: true, select: '-__v' }
    );
    if (!worker) return res.status(404).json({ error: 'Worker not found.' });
    res.json({ message: 'UPI ID updated successfully.', upiId: worker.upiId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update UPI ID.' });
  }
});

// POST /api/workers/:id/income-premium — actuarial income-based premium
router.post('/:id/income-premium', async (req, res) => {
  try {
    const worker = await Worker.findById(req.params.id).select('primaryZone platform');
    if (!worker) return res.status(404).json({ error: 'Worker not found.' });

    const { daily_income, working_days_per_week = 6, season = 'normal' } = req.body;
    if (!daily_income || isNaN(daily_income) || daily_income <= 0) {
      return res.status(400).json({ error: 'daily_income must be a positive number (₹/day).' });
    }

    const weekly_income = Number(daily_income) * Number(working_days_per_week);

    // Determine loss probability based on zone risk
    let loss_prob = 0.03; // Low risk default
    const zoneLower = worker.primaryZone.toLowerCase();
    const HIGH_RISK_ZONES  = ['mumbai', 'flood', 'mumbai south', 'mumbai central', 'bangalore south', 'delhi south', 'chennai'];
    const MEDIUM_RISK_ZONES = ['bangalore north', 'bangalore east', 'bangalore west', 'delhi north', 'delhi east', 'delhi west', 'pune', 'north', 'east', 'west'];

    if (HIGH_RISK_ZONES.some((k) => zoneLower.includes(k))) {
      loss_prob = 0.12;
    } else if (MEDIUM_RISK_ZONES.some((k) => zoneLower.includes(k))) {
      loss_prob = 0.07;
    }

    // Seasonal multiplier
    let season_multiplier = 1.0;
    if (season === 'monsoon' || season === 'summer_extreme') season_multiplier = 1.3;
    loss_prob *= season_multiplier;

    // Actuarial Math:
    // Pure Premium = expected weekly loss
    const pure_premium = weekly_income * loss_prob;
    
    // Loaded Premium = pure premium + 30% risk margin + 15 Rs admin fee
    let loaded_premium = Math.round(pure_premium * 1.3 + 15);
    
    // Cap it between 39 and 149
    loaded_premium = Math.max(39, Math.min(149, loaded_premium));

    res.json({
      income_based_premium: loaded_premium,
      weekly_income,
      pure_premium: Math.round(pure_premium),
      loss_probability_pct: parseFloat((loss_prob * 100).toFixed(1)),
      source: 'native-actuarial'
    });
  } catch (err) {
    console.error('Income premium error:', err);
    res.status(500).json({ error: 'Failed to calculate income-based premium.' });
  }
});

module.exports = router;
