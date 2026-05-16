const express = require('express');
const router  = express.Router();
const Claim   = require('../models/Claim');
const Worker  = require('../models/Worker');

// ── Zone → rough geo bounding box (lat/lon ranges) for GPS spoofing check ────
const ZONE_GEO = {
  'Bangalore South':   { latMin: 12.85, latMax: 12.95, lonMin: 77.55, lonMax: 77.65 },
  'Bangalore North':   { latMin: 13.00, latMax: 13.10, lonMin: 77.55, lonMax: 77.65 },
  'Bangalore East':    { latMin: 12.95, latMax: 13.05, lonMin: 77.65, lonMax: 77.75 },
  'Bangalore West':    { latMin: 12.95, latMax: 13.05, lonMin: 77.45, lonMax: 77.55 },
  'Mumbai Central':    { latMin: 18.95, latMax: 19.05, lonMin: 72.80, lonMax: 72.90 },
  'Mumbai North':      { latMin: 19.10, latMax: 19.25, lonMin: 72.80, lonMax: 72.95 },
  'Mumbai South':      { latMin: 18.85, latMax: 18.95, lonMin: 72.80, lonMax: 72.90 },
  'Delhi North':       { latMin: 28.70, latMax: 28.85, lonMin: 77.15, lonMax: 77.25 },
  'Delhi South':       { latMin: 28.52, latMax: 28.62, lonMin: 77.17, lonMax: 77.32 },
  'Delhi East':        { latMin: 28.62, latMax: 28.72, lonMin: 77.28, lonMax: 77.38 },
  'Delhi West':        { latMin: 28.62, latMax: 28.72, lonMin: 77.07, lonMax: 77.17 },
  'Pune Central':      { latMin: 18.50, latMax: 18.55, lonMin: 73.83, lonMax: 73.90 },
  'Hyderabad Central': { latMin: 17.35, latMax: 17.45, lonMin: 78.44, lonMax: 78.52 },
  'Chennai Central':   { latMin: 13.05, latMax: 13.12, lonMin: 80.25, lonMax: 80.32 },
};

// Historical trigger ranges per zone — for fake weather claim detection
const ZONE_WEATHER_NORMS = {
  'Bangalore South':   { rainfallMax: 65, aqiMax: 110,  tempMax: 38 },
  'Bangalore North':   { rainfallMax: 30, aqiMax: 155,  tempMax: 36 },
  'Bangalore East':    { rainfallMax: 20, aqiMax: 125,  tempMax: 35 },
  'Bangalore West':    { rainfallMax: 45, aqiMax: 170,  tempMax: 37 },
  'Mumbai Central':    { rainfallMax: 90, aqiMax: 360,  tempMax: 40 },
  'Mumbai North':      { rainfallMax: 55, aqiMax: 210,  tempMax: 39 },
  'Mumbai South':      { rainfallMax: 95, aqiMax: 380,  tempMax: 41 },
  'Delhi North':       { rainfallMax: 15, aqiMax: 320,  tempMax: 46 },
  'Delhi South':       { rainfallMax: 12, aqiMax: 340,  tempMax: 47 },
  'Delhi East':        { rainfallMax: 18, aqiMax: 330,  tempMax: 46 },
  'Delhi West':        { rainfallMax: 13, aqiMax: 310,  tempMax: 45 },
  'Pune Central':      { rainfallMax: 40, aqiMax: 120,  tempMax: 38 },
  'Hyderabad Central': { rainfallMax: 30, aqiMax: 250,  tempMax: 43 },
  'Chennai Central':   { rainfallMax: 50, aqiMax: 200,  tempMax: 41 },
};

const DEFAULT_NORMS = { rainfallMax: 50, aqiMax: 300, tempMax: 44 };

// ── Helper: parse numeric trigger value from string like "52mm/hr", "AQI 320", "45°C"
function parseTriggerValue(eventType, triggerStr) {
  if (!triggerStr) return null;
  const num = parseFloat(triggerStr.replace(/[^\d.]/g, ''));
  return isNaN(num) ? null : num;
}

// ── Core fraud analysis function ──────────────────────────────────────────────
async function analyseClaim(claim, workerDoc) {
  const flags  = [];
  let score    = 0;
  const norms  = ZONE_WEATHER_NORMS[claim.zone] || DEFAULT_NORMS;

  // ── 1. Fake Weather / Impossible Trigger Value check ──────────────────────
  const trigVal = parseTriggerValue(claim.eventType, claim.triggerValue);
  if (trigVal !== null) {
    let impossibleMax = null;
    if (claim.eventType === 'Heavy Rainfall') impossibleMax = norms.rainfallMax * 1.5;
    if (claim.eventType === 'Extreme AQI')    impossibleMax = norms.aqiMax * 1.4;
    if (claim.eventType === 'Extreme Heat')   impossibleMax = norms.tempMax * 1.1;

    if (impossibleMax !== null && trigVal > impossibleMax) {
      flags.push(`Trigger value (${claim.triggerValue}) exceeds historical maximum for ${claim.zone} — possible data fabrication`);
      score += 35;
    }
  }

  // ── 2. GPS Spoofing — worker's registered zone vs claimed zone ────────────
  if (workerDoc && workerDoc.primaryZone !== claim.zone) {
    flags.push(`Zone mismatch — worker registered in "${workerDoc.primaryZone}" but claim filed for "${claim.zone}"`);
    score += 40;
  }

  // ── 3. Velocity check — >3 claims in last 7 days from the same worker ─────
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const recentCount  = await Claim.countDocuments({
    worker:    claim.worker,
    createdAt: { $gte: sevenDaysAgo },
    _id:       { $ne: claim._id },
  });
  if (recentCount >= 3) {
    flags.push(`High-velocity claiming — ${recentCount} claims in the past 7 days (threshold: 3)`);
    score += 25;
  }

  // ── 4. Duplicate claim — same event type + zone within 6 hours ────────────
  const sixHoursAgo = new Date(Date.now() - 6 * 60 * 60 * 1000);
  const duplicate    = await Claim.findOne({
    worker:    claim.worker,
    eventType: claim.eventType,
    zone:      claim.zone,
    createdAt: { $gte: sixHoursAgo },
    _id:       { $ne: claim._id },
  });
  if (duplicate) {
    flags.push(`Duplicate claim — identical event type "${claim.eventType}" in ${claim.zone} within 6 hours`);
    score += 20;
  }

  return {
    fraudScore: Math.min(100, score),
    fraudFlags: flags,
    isSuspicious: score >= 40,
  };
}

// ── GET /api/fraud/stats ──────────────────────────────────────────────────────
router.get('/stats', async (req, res) => {
  try {
    const allClaims   = await Claim.find({ fraudChecked: true }).select('fraudScore fraudFlags status');
    const flagged     = allClaims.filter((c) => c.fraudScore >= 40);
    const totalChecked = allClaims.length;
    const avgScore    = totalChecked > 0
      ? Math.round(allClaims.reduce((s, c) => s + c.fraudScore, 0) / totalChecked)
      : 0;

    const flagReasons = {};
    for (const c of flagged) {
      for (const f of c.fraudFlags) {
        const key = f.split(' — ')[0].trim();
        flagReasons[key] = (flagReasons[key] || 0) + 1;
      }
    }

    res.json({
      totalChecked,
      flaggedCount:  flagged.length,
      cleanCount:    totalChecked - flagged.length,
      fraudRate:     totalChecked > 0 ? ((flagged.length / totalChecked) * 100).toFixed(1) : '0.0',
      avgFraudScore: avgScore,
      topFlagReasons: flagReasons,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch fraud stats.' });
  }
});

// ── GET /api/fraud/flagged ────────────────────────────────────────────────────
router.get('/flagged', async (req, res) => {
  try {
    const claims = await Claim.find({ fraudScore: { $gte: 40 } })
      .populate('worker', 'name phone platform primaryZone')
      .sort({ fraudScore: -1, createdAt: -1 })
      .limit(50)
      .select('-__v');
    res.json({ count: claims.length, claims });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch flagged claims.' });
  }
});

// ── POST /api/fraud/check ─────────────────────────────────────────────────────
// Body: { claimId }
router.post('/check', async (req, res) => {
  try {
    const { claimId } = req.body;
    if (!claimId) return res.status(400).json({ error: 'claimId is required.' });

    const claim = await Claim.findById(claimId);
    if (!claim) return res.status(404).json({ error: 'Claim not found.' });

    const worker = await Worker.findById(claim.worker);
    const result = await analyseClaim(claim, worker);

    claim.fraudScore   = result.fraudScore;
    claim.fraudFlags   = result.fraudFlags;
    claim.fraudChecked = true;
    if (result.isSuspicious) claim.status = 'flagged';
    await claim.save();

    res.json({
      claimId:      claim._id,
      fraudScore:   result.fraudScore,
      fraudFlags:   result.fraudFlags,
      isSuspicious: result.isSuspicious,
      status:       claim.status,
      message:      result.isSuspicious
        ? `⚠️ Claim flagged — fraud score ${result.fraudScore}/100. Manual review required.`
        : `✅ Claim passed fraud checks — score ${result.fraudScore}/100.`,
    });
  } catch (err) {
    console.error('Fraud check error:', err);
    res.status(500).json({ error: 'Server error during fraud check.' });
  }
});

// ── POST /api/fraud/check-batch ────────────────────────────────────────────────
// Run fraud checks on all unchecked claims (background sweep)
router.post('/check-batch', async (req, res) => {
  try {
    const unchecked = await Claim.find({ fraudChecked: false }).limit(50);
    const results   = [];

    for (const claim of unchecked) {
      const worker = await Worker.findById(claim.worker);
      const result = await analyseClaim(claim, worker);

      claim.fraudScore   = result.fraudScore;
      claim.fraudFlags   = result.fraudFlags;
      claim.fraudChecked = true;
      if (result.isSuspicious) claim.status = 'flagged';
      await claim.save();

      results.push({
        claimId:    claim._id,
        fraudScore: result.fraudScore,
        flagged:    result.isSuspicious,
      });
    }

    res.json({
      processed: results.length,
      flagged:   results.filter((r) => r.flagged).length,
      results,
    });
  } catch (err) {
    res.status(500).json({ error: 'Batch fraud check failed.' });
  }
});

module.exports = router;
