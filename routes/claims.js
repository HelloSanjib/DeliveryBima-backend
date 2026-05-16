const express = require('express');
const router  = express.Router();
const Claim   = require('../models/Claim');
const Policy  = require('../models/Policy');
const Worker  = require('../models/Worker');
const notify  = require('../services/notifications');

// GET /api/claims — list all claims
router.get('/', async (req, res) => {
  try {
    const claims = await Claim.find()
      .populate('worker', 'name phone platform primaryZone')
      .sort({ createdAt: -1 })
      .select('-__v');
    const totalPaid = claims
      .filter((c) => c.status === 'paid')
      .reduce((sum, c) => sum + c.amount, 0);
    res.json({ count: claims.length, total_payouts: totalPaid, claims });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch claims.' });
  }
});

// GET /api/claims/stats — aggregate stats
router.get('/stats', async (req, res) => {
  try {
    const claims = await Claim.find().select('-__v');

    const totalPaid = claims
      .filter((c) => c.status === 'paid')
      .reduce((sum, c) => sum + c.amount, 0);

    const byEventType = {};
    for (const c of claims) {
      byEventType[c.eventType] = (byEventType[c.eventType] || 0) + 1;
    }

    const autoCount = claims.filter((c) => c.autoTriggered).length;
    const pending   = claims.filter((c) => c.status === 'pending').length;
    const paid      = claims.filter((c) => c.status === 'paid').length;
    const rejected  = claims.filter((c) => c.status === 'rejected').length;

    res.json({
      total: claims.length,
      totalPaidAmount: totalPaid,
      pending, paid, rejected,
      autoTriggered: autoCount,
      byEventType,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch stats.' });
  }
});

// GET /api/claims/worker/:workerId — claims for a single worker
router.get('/worker/:workerId', async (req, res) => {
  try {
    const claims = await Claim.find({ worker: req.params.workerId })
      .sort({ createdAt: -1 })
      .select('-__v');
    const totalPaid = claims
      .filter((c) => c.status === 'paid')
      .reduce((sum, c) => sum + c.amount, 0);
    res.json({ count: claims.length, total_payouts: totalPaid, claims });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch claims.' });
  }
});

// POST /api/claims — trigger a new claim (auto or manual)
router.post('/', async (req, res) => {
  try {
    const { workerId, eventType, triggerValue, zone, amount, notes, autoTriggered } = req.body;
    if (!workerId || !eventType || !zone || !amount) {
      return res.status(400).json({ error: 'workerId, eventType, zone, and amount are required.' });
    }

    // Find active policy for this worker
    const activePolicy = await Policy.findOne({ worker: workerId, isActive: true });

    const claim = await Claim.create({
      worker:       workerId,
      policy:       activePolicy?._id || null,
      eventType,
      triggerValue,
      zone,
      amount,
      status:       'paid',
      paidAt:       new Date(),
      notes:        notes || null,
      autoTriggered: autoTriggered ?? false,
    });

    res.status(201).json({
      message: 'Claim triggered and payout processed',
      claim: {
        id:           claim._id,
        eventType:    claim.eventType,
        triggerValue: claim.triggerValue,
        zone:         claim.zone,
        amount:       claim.amount,
        status:       claim.status,
        paidAt:       claim.paidAt,
        autoTriggered: claim.autoTriggered,
      },
    });
  } catch (err) {
    console.error('Claim error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// PATCH /api/claims/:id/status — update claim status (admin)
router.patch('/:id/status', async (req, res) => {
  try {
    const { status, notes } = req.body;
    const validStatuses = ['pending', 'paid', 'rejected', 'flagged'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: `Status must be one of: ${validStatuses.join(', ')}` });
    }

    const update = { status };
    if (status === 'paid') update.paidAt = new Date();
    if (notes) update.notes = notes;

    const claim = await Claim.findByIdAndUpdate(req.params.id, update, { new: true }).select('-__v');
    if (!claim) return res.status(404).json({ error: 'Claim not found.' });

    res.json({ message: `Claim status updated to "${status}"`, claim });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update claim status.' });
  }
});
// POST /api/claims/:id/appeal — file an appeal on a rejected or flagged claim
router.post('/:id/appeal', async (req, res) => {
  try {
    const claim = await Claim.findById(req.params.id).populate('worker', 'name phone');
    if (!claim) return res.status(404).json({ error: 'Claim not found.' });

    if (!['rejected', 'flagged'].includes(claim.status)) {
      return res.status(400).json({
        error: 'Appeals can only be filed for rejected or flagged claims.',
        currentStatus: claim.status,
      });
    }
    if (claim.appealStatus && claim.appealStatus !== 'none') {
      return res.status(409).json({
        error: 'An appeal has already been filed for this claim.',
        appealId: claim.appealId,
        appealStatus: claim.appealStatus,
      });
    }

    const { reason } = req.body;
    if (!reason || reason.trim().length < 10) {
      return res.status(400).json({ error: 'Please provide a reason for the appeal (min 10 characters).' });
    }

    // Generate appeal tracking ID: APP-YYYYMMDD-XXXXXX
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randPart = Math.random().toString(36).slice(2, 8).toUpperCase();
    const appealId = `APP-${datePart}-${randPart}`;

    claim.appealStatus = 'pending';
    claim.appealNote   = reason.trim();
    claim.appealId     = appealId;
    claim.appealFiled  = new Date();
    await claim.save();

    // SMS notification (fire-and-forget)
    notify.notifyAppealFiled({
      phone:   claim.worker?.phone || '',
      name:    claim.worker?.name  || 'Worker',
      appealId,
      claimId: claim._id.toString(),
    }).catch(() => {});

    res.status(201).json({
      message:      'Appeal filed successfully. You will receive a response within 15 business days.',
      appealId,
      appealStatus: 'pending',
      claimId:      claim._id,
      slaDeadline:  new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString(),
      irda_note:    'Per IRDA Grievance Redressal Guidelines 2024, all appeals are resolved within 15 business days.',
    });
  } catch (err) {
    console.error('Appeal error:', err);
    res.status(500).json({ error: 'Failed to file appeal.' });
  }
});

// GET /api/claims/appeals/worker/:workerId — list all appeals for a worker
router.get('/appeals/worker/:workerId', async (req, res) => {
  try {
    const appeals = await Claim.find({
      worker:        req.params.workerId,
      appealStatus:  { $ne: 'none' },
    })
      .sort({ appealFiled: -1 })
      .select('eventType zone amount status appealStatus appealId appealNote appealFiled createdAt');
    res.json({ count: appeals.length, appeals });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch appeals.' });
  }
});

module.exports = router;
