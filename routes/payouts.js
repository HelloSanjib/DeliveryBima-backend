const express = require('express');
const router  = express.Router();
const Claim   = require('../models/Claim');
const Worker  = require('../models/Worker');
const Policy  = require('../models/Policy');
const notify  = require('../services/notifications');

// ─────────────────────────────────────────────────────────────────────────────
// SETTLEMENT ENGINE — based on DEVTrails "Payout Strategies and Channels" spec
// 5-Step flow: Trigger → Eligibility → Calculate → Transfer → Record
// Fraud check BEFORE payment (not after)
// Channel priority: UPI → IMPS (fallback) → Razorpay sandbox
// ─────────────────────────────────────────────────────────────────────────────

// ── Daily rate per event type (fixed amount per trigger day) ──────────────────
const DAILY_RATES = {
  'Heavy Rainfall': 350,
  'Extreme AQI':    200,
  'Flood Alert':    500,
  'Zone Lockdown':  300,
  'Extreme Heat':   250,
};
const DEFAULT_DAILY_RATE = 200;

// ── Gateway processing speed (ms) ────────────────────────────────────────────
const GATEWAY_SPEED = { upi: 420, imps: 1800, razorpay: 800, stripe: 600 };

function generateRef(gateway) {
  const rand = Math.random().toString(36).slice(2, 10).toUpperCase();
  if (gateway === 'upi')      return `UPI${Date.now().toString().slice(-8)}${rand.slice(0, 4)}`;
  if (gateway === 'imps')     return `IMPS${Date.now().toString().slice(-10)}`;
  if (gateway === 'razorpay') return `rzp_sim_${rand}`;
  if (gateway === 'stripe')   return `pi_${rand}_live_sim`;
  return `PAY_${rand}`;
}

// ── Worker's preferred channel (derived from phone availability) ──────────────
function preferredChannel(worker) {
  // Workers with a phone number → UPI (primary)
  // Without phone → IMPS direct bank (fallback)
  // For demo zone workers whose phone ends in 0/5 → simulate UPI failure → IMPS fallback
  if (!worker?.phone) return { primary: 'imps', fallback: 'razorpay', reason: 'No UPI linked — using IMPS to bank' };
  const lastDigit = parseInt(worker.phone.slice(-1), 10);
  if (lastDigit === 0 || lastDigit === 5) {
    // Simulate UPI failure for demo realism
    return { primary: 'imps', fallback: 'razorpay', reason: 'UPI transfer failed — IMPS fallback activated', upiAttempted: true };
  }
  return { primary: 'upi', fallback: 'imps', reason: 'UPI preferred — worker already uses it' };
}

// ─────────────────────────────────────────────────────────────────────────────
// STEP-BY-STEP SETTLEMENT AUDIT LOG helper
// ─────────────────────────────────────────────────────────────────────────────
function makeTimeline(events) {
  const base = Date.now();
  return events.map((e, i) => ({
    step:     e.step,
    detail:   e.detail,
    status:   e.status || 'done',
    channel:  e.channel || null,
    time:     new Date(base + i * 320).toISOString(),
  }));
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/payouts/process
// Full 5-step settlement: eligibility → fraud → calculate → transfer → record
// ─────────────────────────────────────────────────────────────────────────────
router.post('/process', async (req, res) => {
  const { claimId } = req.body;
  if (!claimId) return res.status(400).json({ error: 'claimId is required.' });

  const settlementLog = [];

  try {
    // ── Already settled — return cached receipt ───────────────────────────────
    const claim = await Claim.findById(claimId).populate('worker', 'name phone platform primaryZone riskCategory');
    if (!claim) return res.status(404).json({ error: 'Claim not found.' });

    if (claim.payoutStatus === 'success') {
      return res.json({
        alreadySettled: true,
        message: 'Payout already processed.',
        payout: {
          claimId:         claim._id,
          amount:          claim.amount,
          currency:        'INR',
          gateway:         claim.payoutGateway,
          payoutRef:       claim.payoutRef,
          payoutTimestamp: claim.payoutTimestamp,
          recipient:       { name: claim.worker?.name, zone: claim.zone },
        },
        settlementLog: [],
      });
    }

    const worker = claim.worker;

    // ─────────────────────────────────────────────────────────────────────────
    // STEP 1 — TRIGGER CONFIRMED
    // Oracle / weather API confirmed event threshold was crossed
    // ─────────────────────────────────────────────────────────────────────────
    settlementLog.push({
      step:   'Trigger Confirmed',
      detail: `Event "${claim.eventType}" in ${claim.zone} — trigger value: ${claim.triggerValue || 'Confirmed'}. Oracle threshold crossed.`,
      icon:   '🌩️',
      status: 'done',
    });

    // ─────────────────────────────────────────────────────────────────────────
    // STEP 2 — WORKER ELIGIBILITY CHECK
    // Active policy + correct zone + no duplicate claim
    // ─────────────────────────────────────────────────────────────────────────
    const eligibilityIssues = [];

    // 2a. Active policy check
    const activePolicy = await Policy.findOne({ worker: worker._id || worker, isActive: true });
    if (!activePolicy) {
      eligibilityIssues.push('No active policy — payout blocked');
    }

    // 2b. Zone match — registered zone === claim zone
    const registeredZone = worker?.primaryZone || null;
    if (registeredZone && registeredZone !== claim.zone) {
      eligibilityIssues.push(`Zone mismatch: registered in "${registeredZone}", claim filed for "${claim.zone}"`);
    }

    // 2c. Duplicate claim check — same event type within 6 hours
    const sixHoursAgo = new Date(Date.now() - 6 * 60 * 60 * 1000);
    const duplicate    = await Claim.findOne({
      worker:    worker._id || worker,
      eventType: claim.eventType,
      zone:      claim.zone,
      createdAt: { $gte: sixHoursAgo },
      _id:       { $ne: claim._id },
    });
    if (duplicate) {
      eligibilityIssues.push(`Duplicate claim: identical "${claim.eventType}" event in ${claim.zone} within 6 hours`);
    }

    if (eligibilityIssues.length > 0) {
      settlementLog.push({
        step:   'Worker Eligibility Check',
        detail: `FAILED — ${eligibilityIssues.join('; ')}`,
        icon:   '⚠️',
        status: 'failed',
      });
      claim.status    = 'rejected';
      claim.notes     = `Eligibility failed: ${eligibilityIssues.join('; ')}`;
      claim.payoutStatus = 'failed';
      await claim.save();
      return res.status(422).json({
        error:           'Worker ineligible for payout.',
        eligibilityFail: eligibilityIssues,
        settlementLog,
      });
    }

    settlementLog.push({
      step:   'Worker Eligibility Check',
      detail: `Passed — Active policy found (${activePolicy.tier}), zone match confirmed, no duplicate claim.`,
      icon:   '✅',
      status: 'done',
    });

    // ─────────────────────────────────────────────────────────────────────────
    // FRAUD CHECK — runs BEFORE payout (per DEVTrails spec: "fraud check before, not after payment")
    // ─────────────────────────────────────────────────────────────────────────
    let fraudScore = claim.fraudScore || 0;
    const fraudFlags = [...(claim.fraudFlags || [])];

    // Quick re-evaluate if not yet checked
    if (!claim.fraudChecked) {
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const recentCount  = await Claim.countDocuments({
        worker:    worker._id || worker,
        createdAt: { $gte: sevenDaysAgo },
        _id:       { $ne: claim._id },
      });
      if (recentCount >= 3) {
        fraudScore += 25;
        fraudFlags.push(`High-velocity claiming — ${recentCount} claims in past 7 days`);
      }
      if (registeredZone && registeredZone !== claim.zone) {
        fraudScore += 40;
        fraudFlags.push(`Zone mismatch — GPS spoofing suspected`);
      }
      claim.fraudScore   = Math.min(100, fraudScore);
      claim.fraudFlags   = fraudFlags;
      claim.fraudChecked = true;
    }

    if (claim.fraudScore >= 70) {
      settlementLog.push({
        step:   'Fraud Check',
        detail: `BLOCKED — Fraud score ${claim.fraudScore}/100. Flags: ${fraudFlags.join('; ')}`,
        icon:   '🚩',
        status: 'blocked',
      });
      claim.status       = 'flagged';
      claim.payoutStatus = 'failed';
      await claim.save();
      return res.status(403).json({
        error:       'Payout blocked — high fraud score. Manual review required.',
        fraudScore:  claim.fraudScore,
        fraudFlags:  claim.fraudFlags,
        settlementLog,
      });
    }

    settlementLog.push({
      step:   'Fraud Check',
      detail: `Passed — Fraud score ${claim.fraudScore}/100. ${fraudFlags.length > 0 ? `Minor flags: ${fraudFlags.join('; ')}` : 'No flags detected.'}`,
      icon:   '🛡️',
      status: 'done',
    });

    // ─────────────────────────────────────────────────────────────────────────
    // STEP 3 — PAYOUT CALCULATED
    // Fixed daily rate × trigger days (1 trigger event = 1 day of disruption)
    // ─────────────────────────────────────────────────────────────────────────
    const dailyRate  = DAILY_RATES[claim.eventType] || DEFAULT_DAILY_RATE;
    const triggerDays = 1; // Each trigger event = 1 disruption day; extend for multi-day events
    const calcAmount  = dailyRate * triggerDays;

    // Use the existing claim amount if it was already set (from trigger simulation)
    // otherwise use the calculated amount
    const finalAmount = claim.amount || calcAmount;

    settlementLog.push({
      step:   'Payout Calculated',
      detail: `₹${dailyRate}/day × ${triggerDays} trigger day(s) = ₹${finalAmount}. Policy tier: ${activePolicy.tier}. Max weekly payout: ₹${activePolicy.maxWeeklyPayout}.`,
      icon:   '🧮',
      status: 'done',
    });

    // ─────────────────────────────────────────────────────────────────────────
    // STEP 4 — TRANSFER INITIATED
    // Channel priority: UPI → IMPS (fallback) → Razorpay sandbox
    // Rollback simulation if first channel fails
    // ─────────────────────────────────────────────────────────────────────────
    const channelPref = preferredChannel(worker);
    let   gateway     = channelPref.primary;
    let   gatewayNote = channelPref.reason;
    let   rollbackOccurred = false;

    // Simulate Razorpay sandbox as final fallback for demo
    const channelOrder = [channelPref.primary, channelPref.fallback, 'razorpay']
      .filter((v, i, a) => a.indexOf(v) === i); // deduplicate

    // Simulate occasional rollback (if primary UPI attempted but failed)
    if (channelPref.upiAttempted) {
      settlementLog.push({
        step:   'Transfer Initiated — UPI (Attempt 1)',
        detail: `UPI transfer attempted. Connection timeout after 30s. Rollback triggered — worker wallet unchanged.`,
        icon:   '🔄',
        status: 'rolled_back',
        channel: 'upi',
      });
      rollbackOccurred = true;
      gateway    = 'imps';
      gatewayNote = 'UPI failed — IMPS to bank fallback activated (under 2 minutes)';
    }

    const payoutRef    = generateRef(gateway);
    const processingMs = GATEWAY_SPEED[gateway] || 1000;

    settlementLog.push({
      step:   `Transfer Initiated — ${gateway.toUpperCase()}${rollbackOccurred ? ' (Fallback)' : ''}`,
      detail: `${gatewayNote}. Transfer ref: ${payoutRef}. Estimated settlement: ${processingMs < 1000 ? processingMs + 'ms' : (processingMs / 1000).toFixed(1) + 's'}.`,
      icon:   gateway === 'upi' ? '📱' : gateway === 'imps' ? '🏦' : '💳',
      status: 'done',
      channel: gateway,
    });

    // ─────────────────────────────────────────────────────────────────────────
    // STEP 5 — RECORD UPDATED
    // PolicyCenter logs payout, BillingCenter reconciles
    // ─────────────────────────────────────────────────────────────────────────
    claim.payoutGateway   = gateway;
    claim.payoutRef       = payoutRef;
    claim.payoutTimestamp = new Date();
    claim.payoutStatus    = 'success';
    claim.status          = 'paid';
    claim.paidAt          = new Date();
    claim.fraudScore      = Math.min(100, fraudScore);
    claim.fraudFlags      = fraudFlags;
    claim.fraudChecked    = true;
    await claim.save();

    settlementLog.push({
      step:   'Record Updated',
      detail: `PolicyCenter: payout ₹${finalAmount} logged against claim ${claim._id}. BillingCenter: reconciled. Audit trail complete.`,
      icon:   '📋',
      status: 'done',
    });

    // ── SMS notification (fire-and-forget, does not block response) ──────────
    notify.notifyPayoutSuccess({
      phone:     worker?.phone || '',
      name:      worker?.name  || 'Worker',
      amount:    finalAmount,
      gateway,
      payoutRef,
      zone:      claim.zone,
      eventType: claim.eventType,
    }).catch(() => {});

    const workerName = worker?.name || 'Worker';
    const phone      = worker?.phone ? `+91-${worker.phone.slice(-10)}` : null;

    res.json({
      success:         true,
      message:         `✅ Settlement complete — ₹${finalAmount} sent to ${workerName} via ${gateway.toUpperCase()}.`,
      rollbackOccurred,
      payout: {
        claimId:         claim._id,
        amount:          finalAmount,
        dailyRate,
        triggerDays,
        currency:        'INR',
        gateway,
        channelOrder,
        payoutRef,
        payoutTimestamp: claim.payoutTimestamp,
        processingMs,
        fraudScore:      claim.fraudScore,
        recipient: {
          name:     workerName,
          phone,
          platform: worker?.platform,
          zone:     claim.zone,
        },
      },
      settlementLog: makeTimeline(settlementLog),
      notificationSent: !!(worker?.phone),
    });

  } catch (err) {
    console.error('Settlement error:', err);
    // Record rollback on unexpected error
    settlementLog.push({ step: 'System Error', detail: err.message, status: 'failed', icon: '❌' });
    res.status(500).json({ error: 'Settlement engine error.', settlementLog });
  }
});

// ── GET /api/payouts/history/:workerId ────────────────────────────────────────
router.get('/history/:workerId', async (req, res) => {
  try {
    const payouts = await Claim.find({
      worker:       req.params.workerId,
      payoutStatus: 'success',
    })
      .sort({ payoutTimestamp: -1 })
      .select('eventType zone amount payoutRef payoutGateway payoutTimestamp createdAt');

    const total = payouts.reduce((s, p) => s + p.amount, 0);
    res.json({ count: payouts.length, totalPaid: total, payouts });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch payout history.' });
  }
});

// ── GET /api/payouts/summary ──────────────────────────────────────────────────
router.get('/summary', async (req, res) => {
  try {
    const allPayouts = await Claim.find({ payoutStatus: 'success' })
      .select('amount payoutGateway payoutTimestamp zone eventType');

    const totalDisbursed = allPayouts.reduce((s, p) => s + p.amount, 0);

    const byGateway = {};
    const byZone    = {};
    const byEvent   = {};

    for (const p of allPayouts) {
      byGateway[p.payoutGateway] = (byGateway[p.payoutGateway] || 0) + p.amount;
      byZone[p.zone]             = (byZone[p.zone] || 0) + p.amount;
      byEvent[p.eventType]       = (byEvent[p.eventType] || 0) + p.amount;
    }

    const overallAvgMs = allPayouts.length > 0
      ? Math.round(allPayouts.reduce((s, p) => s + (GATEWAY_SPEED[p.payoutGateway] || 1000), 0) / allPayouts.length)
      : 0;

    res.json({
      totalPayouts:    allPayouts.length,
      totalDisbursed,
      avgPayoutMs:     overallAvgMs,
      byGateway,
      byZone,
      byEvent,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch payout summary.' });
  }
});

module.exports = router;

