const express = require('express');
const router  = express.Router();
const Claim   = require('../models/Claim');
const Worker  = require('../models/Worker');
const Policy  = require('../models/Policy');

// ── Mock hyper-local risk data per zone ─────────────────────────────────────
const ZONE_PROFILES = {
  'Bangalore South':  { rainfall: 52, aqi: 95,  flood: true,  lockdown: false, tempC: 36, waterloggingSafe: false },
  'Bangalore North':  { rainfall: 18, aqi: 135, flood: false, lockdown: false, tempC: 34, waterloggingSafe: true  },
  'Bangalore East':   { rainfall: 10, aqi: 112, flood: false, lockdown: false, tempC: 33, waterloggingSafe: true  },
  'Bangalore West':   { rainfall: 35, aqi: 155, flood: false, lockdown: true,  tempC: 35, waterloggingSafe: false },
  'Mumbai Central':   { rainfall: 68, aqi: 320, flood: true,  lockdown: false, tempC: 37, waterloggingSafe: false },
  'Mumbai North':     { rainfall: 30, aqi: 180, flood: false, lockdown: false, tempC: 36, waterloggingSafe: false },
  'Mumbai South':     { rainfall: 75, aqi: 340, flood: true,  lockdown: true,  tempC: 38, waterloggingSafe: false },
  'Delhi North':      { rainfall: 5,  aqi: 280, flood: false, lockdown: false, tempC: 41, waterloggingSafe: true  },
  'Delhi South':      { rainfall: 8,  aqi: 305, flood: false, lockdown: false, tempC: 43, waterloggingSafe: true  },
  'Delhi East':       { rainfall: 4,  aqi: 290, flood: false, lockdown: true,  tempC: 42, waterloggingSafe: true  },
  'Delhi West':       { rainfall: 6,  aqi: 270, flood: false, lockdown: false, tempC: 40, waterloggingSafe: true  },
  'Pune Central':     { rainfall: 22, aqi: 100, flood: false, lockdown: false, tempC: 35, waterloggingSafe: true  },
  'Hyderabad Central':{ rainfall: 15, aqi: 210, flood: false, lockdown: false, tempC: 40, waterloggingSafe: false },
  'Chennai Central':  { rainfall: 28, aqi: 170, flood: false, lockdown: false, tempC: 38, waterloggingSafe: false },
};

const getProfile = (zone) =>
  ZONE_PROFILES[zone] || { rainfall: 12, aqi: 112, flood: false, lockdown: false, tempC: 34, waterloggingSafe: true };

// Add small random variation to simulate live API polling
const jitter = (val, pct = 0.08) =>
  Math.round(val * (1 + (Math.random() * 2 - 1) * pct));

// ── Thresholds ───────────────────────────────────────────────────────────────
const THRESHOLDS = {
  rainfall: 40,   // mm/hr
  aqi:      300,
  tempC:    42,   // °C
};

// ── GET /api/triggers/rainfall?zone=X ────────────────────────────────────────
router.get('/rainfall', (req, res) => {
  const zone    = req.query.zone || 'Bangalore South';
  const profile = getProfile(zone);
  const value   = jitter(profile.rainfall);
  const fired   = value > THRESHOLDS.rainfall;
  res.json({
    trigger: 'Heavy Rainfall',
    zone,
    value,
    unit: 'mm/hr',
    threshold: THRESHOLDS.rainfall,
    fired,
    severity: value > 70 ? 'critical' : value > 40 ? 'high' : 'normal',
    timestamp: new Date().toISOString(),
    message: fired
      ? `⚠️ Heavy rainfall of ${value}mm/hr detected. Claim auto-triggered.`
      : `Rainfall at ${value}mm/hr — below ${THRESHOLDS.rainfall}mm/hr trigger threshold.`,
  });
});

// ── GET /api/triggers/aqi?zone=X ─────────────────────────────────────────────
router.get('/aqi', (req, res) => {
  const zone    = req.query.zone || 'Bangalore South';
  const profile = getProfile(zone);
  const value   = jitter(profile.aqi);
  const fired   = value > THRESHOLDS.aqi;
  const category =
    value <= 100 ? 'Good'
    : value <= 200 ? 'Moderate'
    : value <= 300 ? 'Poor'
    : 'Hazardous';
  res.json({
    trigger: 'Extreme AQI',
    zone,
    value,
    unit: 'AQI',
    threshold: THRESHOLDS.aqi,
    fired,
    severity: value > 350 ? 'critical' : fired ? 'high' : 'normal',
    category,
    timestamp: new Date().toISOString(),
    message: fired
      ? `⚠️ Hazardous AQI ${value} detected. Outdoor work unsafe. Claim auto-triggered.`
      : `AQI ${value} (${category}) — below ${THRESHOLDS.aqi} trigger threshold.`,
  });
});

// ── GET /api/triggers/flood?zone=X ───────────────────────────────────────────
router.get('/flood', (req, res) => {
  const zone    = req.query.zone || 'Bangalore South';
  const profile = getProfile(zone);
  const fired   = profile.flood;
  res.json({
    trigger: 'Flood Alert',
    zone,
    fired,
    severity: fired ? 'critical' : 'normal',
    alertLevel: fired ? 'Red' : 'Green',
    source: 'IMD Flood Monitoring (Mock)',
    timestamp: new Date().toISOString(),
    message: fired
      ? `🚨 IMD Red Flood Alert issued for ${zone}. Deliveries suspended. Claim auto-triggered.`
      : `No active flood advisory for ${zone}.`,
  });
});

// ── GET /api/triggers/lockdown?zone=X ────────────────────────────────────────
router.get('/lockdown', (req, res) => {
  const zone    = req.query.zone || 'Bangalore South';
  const profile = getProfile(zone);
  const fired   = profile.lockdown;
  const hours   = fired ? Math.floor(Math.random() * 4 + 2) : 0;
  res.json({
    trigger: 'Zone Lockdown',
    zone,
    fired,
    severity: fired ? 'high' : 'normal',
    estimatedDurationHours: hours,
    source: 'Municipal Traffic Authority (Mock)',
    timestamp: new Date().toISOString(),
    message: fired
      ? `🚦 Zone traffic lockdown active in ${zone} for ~${hours} hrs. Claim auto-triggered.`
      : `No active lockdowns or curfews in ${zone}.`,
  });
});

// ── GET /api/triggers/heat?zone=X ────────────────────────────────────────────
router.get('/heat', (req, res) => {
  const zone    = req.query.zone || 'Bangalore South';
  const profile = getProfile(zone);
  const value   = jitter(profile.tempC, 0.03);
  const fired   = value > THRESHOLDS.tempC;
  res.json({
    trigger: 'Extreme Heat',
    zone,
    value,
    unit: '°C',
    threshold: THRESHOLDS.tempC,
    fired,
    severity: value > 45 ? 'critical' : fired ? 'high' : 'normal',
    heatIndex: Math.round(value * 1.08),
    timestamp: new Date().toISOString(),
    message: fired
      ? `🌡️ Extreme heat of ${value}°C detected. Safe working hours reduced. Claim auto-triggered.`
      : `Temperature at ${value}°C — below ${THRESHOLDS.tempC}°C trigger threshold.`,
  });
});

// ── POST /api/triggers/simulate ──────────────────────────────────────────────
// Runs all 5 trigger checks for a zone, auto-creates claims for workers there
router.post('/simulate', async (req, res) => {
  const { zone = 'Bangalore South', workerId } = req.body;
  const profile = getProfile(zone);

  // Compute each trigger's live value once to ensure fired ↔ value string consistency
  let rainVal  = jitter(profile.rainfall);
  let aqiVal   = jitter(profile.aqi);
  let heatVal  = jitter(profile.tempC, 0.03);

  // Attempt live API fetch if keys are provided
  const city = zone.split(' ')[0]; // E.g., 'Bangalore'
  if (process.env.OWM_API_KEY) {
    try {
      const wRes = await fetch(`https://api.openweathermap.org/data/2.5/weather?q=${city},in&appid=${process.env.OWM_API_KEY}&units=metric`);
      if (wRes.ok) {
        const wData = await wRes.json();
        heatVal = wData.main?.temp || heatVal;
        rainVal = wData.rain?.['1h'] || (wData.weather?.[0]?.main === 'Rain' ? 10 : 0);
      }
    } catch (e) { console.error("OWM API Error:", e.message); }
  }
  
  if (process.env.AQI_API_TOKEN) {
    try {
      const aRes = await fetch(`https://api.waqi.info/feed/${city}/?token=${process.env.AQI_API_TOKEN}`);
      if (aRes.ok) {
        const aData = await aRes.json();
        if (aData.status === 'ok') aqiVal = aData.data.aqi || aqiVal;
      }
    } catch (e) { console.error("AQICN API Error:", e.message); }
  }

  const checks = [
    { type: 'Heavy Rainfall', value: `${rainVal}mm/hr`,   fired: rainVal > THRESHOLDS.rainfall,  base: 350 },
    { type: 'Extreme AQI',    value: `AQI ${aqiVal}`,     fired: aqiVal > THRESHOLDS.aqi,         base: 200 },
    { type: 'Flood Alert',    value: profile.flood ? 'Red Alert' : 'None', fired: profile.flood,  base: 500 },
    { type: 'Zone Lockdown',  value: profile.lockdown ? '3 hrs' : 'None',  fired: profile.lockdown, base: 300 },
    { type: 'Extreme Heat',   value: `${heatVal}°C`,       fired: heatVal > THRESHOLDS.tempC,     base: 250 },
  ];

  const firedChecks = checks.filter((c) => c.fired);
  const createdClaims = [];

  if (firedChecks.length > 0) {
    try {
      // Find workers in this zone (or a specific worker)
      const query = workerId
        ? { _id: workerId }
        : { primaryZone: zone, isActive: true };
      const workers = await Worker.find(query).limit(5);

      for (const worker of workers) {
        const activePolicy = await Policy.findOne({ worker: worker._id, isActive: true });
        for (const check of firedChecks) {
          const claim = await Claim.create({
            worker:       worker._id,
            policy:       activePolicy?._id || null,
            eventType:    check.type,
            triggerValue: check.value,
            zone,
            amount:       check.base,
            status:       'paid',
            paidAt:       new Date(),
            autoTriggered: true,
            notes:        `Auto-triggered by Phase 2 disruption monitor — ${new Date().toLocaleString('en-IN')}`,
          });
          createdClaims.push({ workerId: worker._id, workerName: worker.name, claimId: claim._id, eventType: check.type, amount: check.base });
        }
      }
    } catch (err) {
      console.error('Trigger simulate error:', err);
    }
  }

  res.json({
    zone,
    timestamp: new Date().toISOString(),
    triggerResults: checks,
    triggersActivated: firedChecks.length,
    claimsCreated: createdClaims.length,
    claims: createdClaims,
    summary: firedChecks.length > 0
      ? `${firedChecks.length} disruption(s) detected in ${zone}. ${createdClaims.length} payout(s) auto-processed.`
      : `No active disruptions in ${zone}. Workers are safe to operate.`,
  });
});

module.exports = router;
