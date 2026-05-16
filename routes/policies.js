const express = require('express');
const router  = express.Router();
const Policy  = require('../models/Policy');
const Worker  = require('../models/Worker');
const PDFDocument = require('pdfkit');
const notify  = require('../services/notifications');

// POST /api/policies — purchase a new weekly policy
router.post('/', async (req, res) => {
  try {
    const { workerId, zone, aiPremium, coverageHours } = req.body;
    if (!workerId || !zone) {
      return res.status(400).json({ error: 'workerId and zone are required.' });
    }

    const worker = await Worker.findById(workerId);
    if (!worker) return res.status(404).json({ error: 'Worker not found.' });

    // Map risk category → premium and max payout
    const tierMap = {
      Low:    { tier: 'Low Risk',    premium: 39,  maxPayout: 800  },
      Medium: { tier: 'Medium Risk', premium: 59,  maxPayout: 1200 },
      High:   { tier: 'High Risk',   premium: 79,  maxPayout: 2000 },
    };
    const { tier, premium, maxPayout } = tierMap[worker.riskCategory] || tierMap.Low;

    // Expiry = 7 days from now
    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + 7);

    // Deactivate any existing active policy for this worker
    await Policy.updateMany({ worker: workerId, isActive: true }, { isActive: false });

    const policy = await Policy.create({
      worker:          workerId,
      tier,
      weeklyPremium:   premium,
      maxWeeklyPayout: maxPayout,
      zone,
      expiryDate,
      coverageHours:   coverageHours || 40,
      aiPremium:       aiPremium || null,
    });

    // Fire-and-forget SMS notification
    notify.notifyPolicyActivated({
      phone:      worker.phone || '',
      name:       worker.name  || 'Worker',
      tier,
      premium,
      maxPayout,
      zone,
      expiryDate,
    }).catch(() => {});

    res.status(201).json({
      message: 'Policy activated successfully',
      policy: {
        id:              policy._id,
        tier:            policy.tier,
        weeklyPremium:   policy.weeklyPremium,
        maxWeeklyPayout: policy.maxWeeklyPayout,
        zone:            policy.zone,
        expiryDate:      policy.expiryDate,
        isActive:        policy.isActive,
        coverageHours:   policy.coverageHours,
        aiPremium:       policy.aiPremium,
      },
      notificationSent: !!(worker.phone),
    });
  } catch (err) {
    console.error('Policy error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// GET /api/policies/worker/:workerId — get policies for a worker
router.get('/worker/:workerId', async (req, res) => {
  try {
    const policies = await Policy.find({ worker: req.params.workerId })
      .sort({ createdAt: -1 })
      .select('-__v');
    res.json({ count: policies.length, policies });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch policies.' });
  }
});

// GET /api/policies — list all policies
router.get('/', async (req, res) => {
  try {
    const policies = await Policy.find()
      .populate('worker', 'name phone platform primaryZone')
      .sort({ createdAt: -1 })
      .select('-__v');
    res.json({ count: policies.length, policies });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch policies.' });
  }
});

// GET /api/policies/:id — single policy
router.get('/:id', async (req, res) => {
  try {
    const policy = await Policy.findById(req.params.id)
      .populate('worker', 'name phone platform primaryZone riskCategory riskScore')
      .select('-__v');
    if (!policy) return res.status(404).json({ error: 'Policy not found.' });
    res.json(policy);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch policy.' });
  }
});

// PATCH /api/policies/:id/cancel — deactivate a policy
router.patch('/:id/cancel', async (req, res) => {
  try {
    const policy = await Policy.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    ).select('-__v');
    if (!policy) return res.status(404).json({ error: 'Policy not found.' });
    res.json({ message: 'Policy cancelled successfully.', policy });
  } catch (err) {
    res.status(500).json({ error: 'Failed to cancel policy.' });
  }
});

// ── GET /api/policies/:id/certificate — generate PDF policy certificate ────────
router.get('/:id/certificate', async (req, res) => {
  try {
    const policy = await Policy.findById(req.params.id)
      .populate('worker', 'name phone platform primaryZone riskScore');
    if (!policy) return res.status(404).json({ error: 'Policy not found.' });

    const w = policy.worker;
    const issuedDate  = new Date(policy.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
    const expiryStr   = new Date(policy.expiryDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
    const policyIdStr = `GS-POL-${policy._id.toString().slice(-8).toUpperCase()}`;
    const workerIdStr = `WKR-${w?._id?.toString().slice(-4).toUpperCase() || 'XXXX'}`;

    // Build PDF
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="DeliveryBima-Policy-${policyIdStr}.pdf"`);

    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    doc.pipe(res);

    // ── Header band ─────────────────────────────────────────────────────────
    doc.rect(0, 0, doc.page.width, 110).fill('#0f172a');          // dark navy
    doc.rect(0, 108, doc.page.width, 4).fill('#6366f1');          // indigo accent bar

    doc.fill('#ffffff')
       .fontSize(26).font('Helvetica-Bold')
       .text('DeliveryBima', 50, 28);
    doc.fontSize(10).font('Helvetica')
       .fill('#94a3b8')
       .text('Parametric Income Protection Insurance', 50, 60);
    doc.fontSize(9)
       .text('IRDA Sandbox Compliant · Auto-Triggered Payouts · Instant Settlement', 50, 76);

    // Policy certificate title
    doc.rect(0, 112, doc.page.width, 40).fill('#f8fafc');
    doc.fill('#1e293b').fontSize(14).font('Helvetica-Bold')
       .text('POLICY CERTIFICATE', 50, 123, { align: 'center' });

    // ── Policy ID + Status ───────────────────────────────────────────────────
    const yStart = 175;
    doc.fill('#6366f1').fontSize(10).font('Helvetica-Bold')
       .text('POLICY ID', 50, yStart);
    doc.fill('#0f172a').fontSize(18).font('Helvetica-Bold')
       .text(policyIdStr, 50, yStart + 14);

    doc.fill('#10b981').fontSize(10).font('Helvetica-Bold')
       .text('✓  ACTIVE', 400, yStart + 14);

    doc.moveTo(50, yStart + 42).lineTo(545, yStart + 42).strokeColor('#e2e8f0').stroke();

    // ── Worker details ───────────────────────────────────────────────────────
    const col1 = 50, col2 = 310;
    let y = yStart + 58;

    function field(label, value, x, yPos) {
      doc.fill('#64748b').fontSize(8).font('Helvetica').text(label, x, yPos);
      doc.fill('#0f172a').fontSize(11).font('Helvetica-Bold').text(value || '—', x, yPos + 12);
    }

    field('INSURED NAME',     w?.name || 'Worker',           col1, y);
    field('WORKER ID',        workerIdStr,                    col2, y);
    y += 44;
    field('PLATFORM',         w?.platform || '—',             col1, y);
    field('REGISTERED ZONE',  w?.primaryZone || policy.zone,  col2, y);
    y += 44;
    field('CONTACT',          w?.phone || '—',                col1, y);
    field('RISK SCORE',       `${w?.riskScore ?? 'N/A'} / 100`, col2, y);

    doc.moveTo(50, y + 36).lineTo(545, y + 36).strokeColor('#e2e8f0').stroke();
    y += 52;

    // ── Coverage details ─────────────────────────────────────────────────────
    doc.fill('#6366f1').fontSize(11).font('Helvetica-Bold').text('COVERAGE DETAILS', col1, y);
    y += 18;

    field('POLICY TIER',        policy.tier,                    col1, y);
    field('WEEKLY PREMIUM',     `₹${policy.weeklyPremium}`,     col2, y);
    y += 44;
    field('MAX WEEKLY PAYOUT',  `₹${policy.maxWeeklyPayout}`,  col1, y);
    field('COVERAGE HOURS',     `${policy.coverageHours} hrs/week`, col2, y);
    y += 44;
    field('ISSUE DATE',         issuedDate,                     col1, y);
    field('EXPIRY DATE',        expiryStr,                      col2, y);

    doc.moveTo(50, y + 36).lineTo(545, y + 36).strokeColor('#e2e8f0').stroke();
    y += 52;

    // ── Covered events ───────────────────────────────────────────────────────
    doc.fill('#6366f1').fontSize(11).font('Helvetica-Bold').text('COVERED EVENTS (AUTO-TRIGGER)', col1, y);
    y += 18;

    const events = [
      { icon: '🌧', label: 'Heavy Rainfall',  threshold: 'Rainfall > 40 mm/hr',  rate: '₹350/day' },
      { icon: '🌫', label: 'Extreme AQI',     threshold: 'AQI > 300',            rate: '₹200/day' },
      { icon: '🌊', label: 'Flood Alert',     threshold: 'IMD Red Alert issued',  rate: '₹500/day' },
      { icon: '🔒', label: 'Zone Lockdown',   threshold: 'Govt order issued',     rate: '₹300/day' },
      { icon: '🌡', label: 'Extreme Heat',    threshold: 'Temperature > 42°C',   rate: '₹250/day' },
    ];

    events.forEach((ev) => {
      doc.fill('#0f172a').fontSize(10).font('Helvetica-Bold').text(`${ev.label}`, col1 + 4, y);
      doc.fill('#64748b').fontSize(9).font('Helvetica').text(ev.threshold, col1 + 4, y + 13);
      doc.fill('#10b981').fontSize(9).font('Helvetica-Bold').text(ev.rate, col2, y + 6);
      y += 34;
    });

    doc.moveTo(50, y + 4).lineTo(545, y + 4).strokeColor('#e2e8f0').stroke();
    y += 20;

    // ── Exclusions ───────────────────────────────────────────────────────────
    doc.fill('#dc2626').fontSize(10).font('Helvetica-Bold').text('EXCLUSIONS', col1, y);
    y += 14;
    const exclusions = [
      'Claims filed from outside registered zone (GPS mismatch)',
      'More than 3 claims per 7-day period',
      'Duplicate claims for the same event within 6 hours',
      'Trigger values exceeding historical maximums (data fabrication)',
    ];
    exclusions.forEach((ex) => {
      doc.fill('#475569').fontSize(9).font('Helvetica').text(`• ${ex}`, col1, y, { width: 495 });
      y += 14;
    });

    // ── Footer ───────────────────────────────────────────────────────────────
    const footerY = doc.page.height - 70;
    doc.rect(0, footerY, doc.page.width, 70).fill('#0f172a');
    doc.fill('#94a3b8').fontSize(8).font('Helvetica')
       .text('This certificate is auto-generated and digitally issued by DeliveryBima Insurance Platform.', 50, footerY + 10, { align: 'center' })
       .text('Disputes: support@DeliveryBima.app · IRDA Sandbox Reg. No: ISB/2025/GIG/001 (Demo)', 50, footerY + 22, { align: 'center' })
       .text(`Certificate generated: ${new Date().toLocaleString('en-IN')}`, 50, footerY + 34, { align: 'center' });

    doc.end();
  } catch (err) {
    console.error('Certificate error:', err);
    if (!res.headersSent) res.status(500).json({ error: 'Failed to generate certificate.' });
  }
});

module.exports = router;
