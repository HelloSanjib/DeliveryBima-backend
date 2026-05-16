const mongoose = require('mongoose');

const ClaimSchema = new mongoose.Schema(
  {
    worker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Worker',
      required: true,
    },
    policy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Policy',
    },
    eventType: {
      type: String,
      enum: ['Heavy Rainfall', 'Extreme AQI', 'Flood Alert', 'Zone Lockdown', 'Extreme Heat'],
      required: true,
    },
    autoTriggered: { type: Boolean, default: false },
    triggerValue: { type: String }, // e.g. "52mm/hr" or "AQI 310"
    zone: { type: String, required: true },
    amount: { type: Number, required: true },
    status: {
      type: String,
      enum: ['pending', 'paid', 'rejected', 'flagged'],
      default: 'pending',
    },
    paidAt: { type: Date },
    notes: { type: String },

    // ── Phase 3: Fraud Detection ───────────────────────────
    fraudScore:   { type: Number, default: 0, min: 0, max: 100 },
    fraudFlags:   { type: [String], default: [] },
    fraudChecked: { type: Boolean, default: false },

    // ── Phase 3: Instant Payout ────────────────────────────
    payoutRef:       { type: String },          // e.g. "rzp_sim_XXXX"
    payoutGateway:   { type: String, enum: ['razorpay', 'upi', 'stripe', 'imps', null], default: null },
    payoutTimestamp: { type: Date },
    payoutStatus:    { type: String, enum: ['pending', 'processing', 'success', 'failed'], default: 'pending' },

    // ── Phase 5: Claim Appeal (IRDA Grievance Redressal) ───
    appealStatus: { type: String, enum: ['none', 'pending', 'under_review', 'upheld', 'dismissed'], default: 'none' },
    appealNote:   { type: String },
    appealId:     { type: String },
    appealFiled:  { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Claim', ClaimSchema);
