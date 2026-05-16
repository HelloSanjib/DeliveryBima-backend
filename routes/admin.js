const express = require('express');
const router  = express.Router();
const Claim   = require('../models/Claim');
const Worker  = require('../models/Worker');
const Policy  = require('../models/Policy');

// ── Zone predictive risk data (would come from AI service in production) ──────
const ZONE_PREDICTIONS = {
  'Bangalore South':   { rainfallProb: 0.72, aqiProb: 0.10, floodProb: 0.55, lockdownProb: 0.05, heatProb: 0.08, expectedClaims: 4 },
  'Bangalore North':   { rainfallProb: 0.28, aqiProb: 0.22, floodProb: 0.08, lockdownProb: 0.04, heatProb: 0.06, expectedClaims: 2 },
  'Bangalore East':    { rainfallProb: 0.18, aqiProb: 0.15, floodProb: 0.05, lockdownProb: 0.03, heatProb: 0.05, expectedClaims: 1 },
  'Bangalore West':    { rainfallProb: 0.45, aqiProb: 0.28, floodProb: 0.12, lockdownProb: 0.45, heatProb: 0.07, expectedClaims: 3 },
  'Mumbai Central':    { rainfallProb: 0.85, aqiProb: 0.90, floodProb: 0.70, lockdownProb: 0.10, heatProb: 0.20, expectedClaims: 7 },
  'Mumbai North':      { rainfallProb: 0.65, aqiProb: 0.52, floodProb: 0.30, lockdownProb: 0.08, heatProb: 0.18, expectedClaims: 4 },
  'Mumbai South':      { rainfallProb: 0.90, aqiProb: 0.92, floodProb: 0.78, lockdownProb: 0.65, heatProb: 0.22, expectedClaims: 9 },
  'Delhi North':       { rainfallProb: 0.08, aqiProb: 0.78, floodProb: 0.05, lockdownProb: 0.08, heatProb: 0.85, expectedClaims: 5 },
  'Delhi South':       { rainfallProb: 0.06, aqiProb: 0.82, floodProb: 0.04, lockdownProb: 0.05, heatProb: 0.90, expectedClaims: 6 },
  'Delhi East':        { rainfallProb: 0.09, aqiProb: 0.80, floodProb: 0.04, lockdownProb: 0.55, heatProb: 0.88, expectedClaims: 7 },
  'Delhi West':        { rainfallProb: 0.07, aqiProb: 0.75, floodProb: 0.03, lockdownProb: 0.06, heatProb: 0.82, expectedClaims: 5 },
  'Pune Central':      { rainfallProb: 0.35, aqiProb: 0.12, floodProb: 0.10, lockdownProb: 0.04, heatProb: 0.15, expectedClaims: 2 },
  'Hyderabad Central': { rainfallProb: 0.25, aqiProb: 0.48, floodProb: 0.12, lockdownProb: 0.06, heatProb: 0.60, expectedClaims: 4 },
  'Chennai Central':   { rainfallProb: 0.42, aqiProb: 0.34, floodProb: 0.20, lockdownProb: 0.05, heatProb: 0.40, expectedClaims: 3 },
};

// ── GET /api/admin/overview ───────────────────────────────────────────────────
router.get('/overview', async (req, res) => {
  try {
    const [claims, workers, policies] = await Promise.all([
      Claim.find().select('amount status fraudScore fraudChecked autoTriggered createdAt eventType zone'),
      Worker.find().select('riskCategory primaryZone isActive platform'),
      Policy.find().select('weeklyPremium maxWeeklyPayout isActive tier'),
    ]);

    const paidClaims     = claims.filter((c) => c.status === 'paid');
    const totalPaid      = paidClaims.reduce((s, c) => s + c.amount, 0);
    const totalPremiums  = policies.filter((p) => p.isActive).reduce((s, p) => s + p.weeklyPremium, 0);
    const lossRatio      = totalPremiums > 0 ? ((totalPaid / totalPremiums) * 100).toFixed(1) : '0.0';

    const flaggedClaims  = claims.filter((c) => c.fraudScore >= 40);
    const fraudRate      = claims.length > 0
      ? ((flaggedClaims.length / claims.length) * 100).toFixed(1)
      : '0.0';

    // Claim frequency by event type
    const byEvent = {};
    for (const c of claims) {
      byEvent[c.eventType] = (byEvent[c.eventType] || 0) + 1;
    }

    // Risk distribution
    const riskDist = { Low: 0, Medium: 0, High: 0 };
    for (const w of workers) riskDist[w.riskCategory] = (riskDist[w.riskCategory] || 0) + 1;

    // Claims by zone (top 5)
    const byZone = {};
    for (const c of claims) byZone[c.zone] = (byZone[c.zone] || 0) + 1;
    const topZones = Object.entries(byZone)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([zone, count]) => ({ zone, count }));

    // Daily claim volume (last 7 days)
    const dailyVolume = [];
    for (let i = 6; i >= 0; i--) {
      const day     = new Date();
      day.setDate(day.getDate() - i);
      const dayStr  = day.toISOString().slice(0, 10);
      const count   = claims.filter((c) => c.createdAt.toISOString().slice(0, 10) === dayStr).length;
      const amount  = claims
        .filter((c) => c.createdAt.toISOString().slice(0, 10) === dayStr && c.status === 'paid')
        .reduce((s, c) => s + c.amount, 0);
      dailyVolume.push({ date: dayStr, claims: count, payouts: amount });
    }

    res.json({
      kpis: {
        totalClaims:      claims.length,
        totalPaid,
        totalPremiumCollected: totalPremiums,
        lossRatio:        parseFloat(lossRatio),
        fraudRate:        parseFloat(fraudRate),
        activeWorkers:    workers.filter((w) => w.isActive).length,
        activePolicies:   policies.filter((p) => p.isActive).length,
        autoTriggeredPct: claims.length > 0
          ? ((claims.filter((c) => c.autoTriggered).length / claims.length) * 100).toFixed(1)
          : '0.0',
      },
      riskDistribution: riskDist,
      claimsByEventType: byEvent,
      topZones,
      dailyVolume,
      fraudSummary: {
        totalFlagged:  flaggedClaims.length,
        totalChecked:  claims.filter((c) => c.fraudChecked).length,
      },
    });
  } catch (err) {
    console.error('Admin overview error:', err);
    res.status(500).json({ error: 'Failed to load admin overview.' });
  }
});

// ── GET /api/admin/analytics ──────────────────────────────────────────────────
// Predictive analytics — next 7 days forecast per zone
router.get('/analytics', async (req, res) => {
  try {
    const forecast = Object.entries(ZONE_PREDICTIONS).map(([zone, pred]) => {
      const topThreat = Object.entries({
        'Heavy Rainfall': pred.rainfallProb,
        'Extreme AQI':    pred.aqiProb,
        'Flood Alert':    pred.floodProb,
        'Zone Lockdown':  pred.lockdownProb,
        'Extreme Heat':   pred.heatProb,
      }).sort((a, b) => b[1] - a[1])[0];

      const expectedPayout = Math.round(pred.expectedClaims * 350);
      const riskLevel      =
        pred.expectedClaims >= 6 ? 'High' :
        pred.expectedClaims >= 3 ? 'Medium' : 'Low';

      return {
        zone,
        probabilities: {
          rainfall:  Math.round(pred.rainfallProb * 100),
          aqi:       Math.round(pred.aqiProb * 100),
          flood:     Math.round(pred.floodProb * 100),
          lockdown:  Math.round(pred.lockdownProb * 100),
          heat:      Math.round(pred.heatProb * 100),
        },
        expectedClaims:     pred.expectedClaims,
        expectedPayoutLow:  Math.round(pred.expectedClaims * 250),
        expectedPayoutHigh: Math.round(pred.expectedClaims * 500),
        topThreat:          topThreat[0],
        topThreatProb:      Math.round(topThreat[1] * 100),
        riskLevel,
      };
    });

    // System-wide aggregate
    const totalExpectedClaims  = forecast.reduce((s, z) => s + z.expectedClaims, 0);
    const totalPayoutLow       = forecast.reduce((s, z) => s + z.expectedPayoutLow, 0);
    const totalPayoutHigh      = forecast.reduce((s, z) => s + z.expectedPayoutHigh, 0);

    res.json({
      forecastPeriod:     'Next 7 days',
      generatedAt:        new Date().toISOString(),
      systemForecast: {
        totalExpectedClaims,
        totalPayoutLow,
        totalPayoutHigh,
        highRiskZones: forecast.filter((z) => z.riskLevel === 'High').map((z) => z.zone),
      },
      zoneForecast: forecast,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate analytics.' });
  }
});

// ── GET /api/admin/workers ────────────────────────────────────────────────────
router.get('/workers', async (req, res) => {
  try {
    const workers = await Worker.find()
      .sort({ riskScore: -1 })
      .select('-__v');

    const workerIds      = workers.map((w) => w._id);
    const claimCounts    = await Claim.aggregate([
      { $match: { worker: { $in: workerIds } } },
      { $group: { _id: '$worker', count: { $sum: 1 }, totalPaid: { $sum: '$amount' } } },
    ]);

    const claimMap = {};
    for (const c of claimCounts) claimMap[c._id.toString()] = { count: c.count, totalPaid: c.totalPaid };

    const enriched = workers.map((w) => ({
      ...w.toObject(),
      claimCount: claimMap[w._id.toString()]?.count || 0,
      totalPaidOut: claimMap[w._id.toString()]?.totalPaid || 0,
    }));

    res.json({ count: enriched.length, workers: enriched });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch workers.' });
  }
});

// ── GET /api/admin/actuarial — Native Node.js calculation, 5-min cache ──────────────
let _actuarialCache = null;
let _actuarialCacheTs = 0;
const ACTUARIAL_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

router.get('/actuarial', async (req, res) => {
  try {
    const now = Date.now();
    if (_actuarialCache && (now - _actuarialCacheTs) < ACTUARIAL_CACHE_TTL) {
      return res.json({ ...(_actuarialCache), cached: true });
    }

    let total_expected_payout = 0;
    const zone_reports = [];
    let sum_loss_cost = 0;
    let sum_loaded_premium = 0;

    Object.entries(ZONE_PREDICTIONS).forEach(([zone, pred]) => {
      // Assuming avg payout is 350 INR
      const expectedPayout = pred.expectedClaims * 350;
      total_expected_payout += expectedPayout;

      // Base it on some arbitrary pool size for heuristics
      const pool_size = 100;
      const pure_premium = expectedPayout / pool_size;
      const loaded_premium = Math.max(39, Math.round(pure_premium * 1.3 + 15));

      sum_loss_cost += pure_premium;
      sum_loaded_premium += loaded_premium;

      zone_reports.push({
        zone,
        expected_claims: pred.expectedClaims,
        expected_payout: expectedPayout,
        avg_loss_cost: parseFloat(pure_premium.toFixed(1)),
        recommended_premium: loaded_premium,
        risk_level: pred.expectedClaims >= 6 ? 'High' : pred.expectedClaims >= 3 ? 'Medium' : 'Low'
      });
    });

    const num_zones = Object.keys(ZONE_PREDICTIONS).length;
    const avg_loss = sum_loss_cost / num_zones;
    const avg_loaded = sum_loaded_premium / num_zones;
    
    // loss_ratio = (claims / premiums) * 100
    const overall_loss_ratio = parseFloat(((avg_loss / avg_loaded) * 100).toFixed(1));
    const combined_ratio = overall_loss_ratio + 25; // add 25% for expenses

    const data = {
      generatedAt: new Date().toISOString(),
      model: 'native-actuarial',
      portfolio_summary: {
        overall_loss_ratio,
        combined_ratio,
        profitable: combined_ratio < 100,
        avg_weekly_loss_cost: parseFloat(avg_loss.toFixed(1)),
        avg_loaded_premium: parseFloat(avg_loaded.toFixed(1)),
        total_reserve_needed: total_expected_payout * 1.5, // 1.5x expected loss as reserve
        high_risk_zones: zone_reports.filter(z => z.risk_level === 'High').map(z => z.zone),
      },
      zone_reports: zone_reports.sort((a, b) => b.expected_claims - a.expected_claims),
    };

    _actuarialCache   = data;
    _actuarialCacheTs = now;
    res.json({ ...data, cached: false });
  } catch (err) {
    console.error('Actuarial report error:', err);
    res.status(500).json({ error: 'Failed to generate actuarial report.' });
  }
});

module.exports = router;
