/**
 * DeliveryBima Notification Service
 * Sends SMS via Twilio when configured; logs to console as fallback.
 * Supports: payout confirmation, policy activation, proactive risk alerts.
 *
 * Config (backend/.env):
 *   TWILIO_ACCOUNT_SID=ACxxxxxxxx
 *   TWILIO_AUTH_TOKEN=your_auth_token
 *   TWILIO_PHONE=+1XXXXXXXXXX   ← your Twilio number
 */

const TWILIO_SID   = process.env.TWILIO_ACCOUNT_SID;
const TWILIO_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const TWILIO_FROM  = process.env.TWILIO_PHONE;

let twilioClient = null;
if (TWILIO_SID && TWILIO_TOKEN) {
  try {
    twilioClient = require('twilio')(TWILIO_SID, TWILIO_TOKEN);
    console.log('📲  Twilio SMS: configured');
  } catch {
    console.log('⚠️  Twilio package not installed — SMS notifications disabled.');
  }
} else {
  console.log('ℹ️  Twilio not configured — SMS notifications will be logged only.');
}

/**
 * Internal send — Twilio if available, console log otherwise.
 */
async function sendSMS(to, body) {
  // Sanitise Indian numbers: ensure +91 prefix
  const phone = to.startsWith('+') ? to : `+91${to.replace(/^0/, '')}`;

  if (twilioClient && TWILIO_FROM) {
    try {
      const msg = await twilioClient.messages.create({ body, from: TWILIO_FROM, to: phone });
      console.log(`📲  SMS sent → ${phone} [SID: ${msg.sid}]`);
      return { sent: true, sid: msg.sid, channel: 'twilio' };
    } catch (err) {
      console.error(`📲  SMS failed → ${phone}:`, err.message);
      return { sent: false, error: err.message, channel: 'twilio' };
    }
  }

  // Fallback: structured console log (visible in server logs / demo)
  console.log(`\n📲  [SMS SIMULATION] → ${phone}\n${body}\n`);
  return { sent: true, simulated: true, channel: 'console', phone, body };
}

// ─────────────────────────────────────────────────────────────────────────────
// NOTIFICATION TEMPLATES
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Sent when a payout settles successfully.
 */
async function notifyPayoutSuccess({ phone, name, amount, gateway, payoutRef, zone, eventType }) {
  const gatewayLabel = gateway === 'upi' ? 'UPI' : gateway === 'imps' ? 'IMPS' : 'Razorpay';
  const body =
    `DeliveryBima: Hi ${name}! ` +
    `Your claim has been AUTO-APPROVED and ₹${amount} has been credited to your ${gatewayLabel} account. ` +
    `Event: ${eventType} in ${zone}. Ref: ${payoutRef}. ` +
    `Your income is protected. - Team DeliveryBima`;
  return sendSMS(phone, body);
}

/**
 * Sent when a payout is blocked by fraud detection.
 */
async function notifyPayoutBlocked({ phone, name, claimId, reason }) {
  const body =
    `DeliveryBima: Hi ${name}, your claim (ID: ${claimId?.slice(-6)}) was flagged for review. ` +
    `Reason: ${reason}. ` +
    `Our team will review within 24 hours and contact you. ` +
    `Sorry for the inconvenience. - Team DeliveryBima`;
  return sendSMS(phone, body);
}

/**
 * Sent when a new weekly policy is activated.
 */
async function notifyPolicyActivated({ phone, name, tier, premium, maxPayout, zone, expiryDate }) {
  const expiry = new Date(expiryDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const body =
    `DeliveryBima: Hi ${name}! ` +
    `Your ${tier} policy is ACTIVE. Coverage: ₹${maxPayout}/week for ${zone}. ` +
    `Premium: ₹${premium}. Valid till: ${expiry}. ` +
    `You will be auto-paid if a trigger fires in your zone. - Team DeliveryBima`;
  return sendSMS(phone, body);
}

/**
 * Sent 2 days before policy expiry as a renewal reminder.
 */
async function notifyPolicyExpiring({ phone, name, zone, expiryDate }) {
  const expiry = new Date(expiryDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const body =
    `DeliveryBima: Hi ${name}, your coverage for ${zone} expires on ${expiry}. ` +
    `Renew now at DeliveryBima.app/policy to stay protected. ` +
    `Just ₹39–₹79/week for up to ₹2,000 payout. - Team DeliveryBima`;
  return sendSMS(phone, body);
}

/**
 * Proactive risk alert — sent when a trigger probability crosses 60%.
 */
async function notifyRiskAlert({ phone, name, zone, threatType, probability }) {
  const body =
    `⚠️ DeliveryBima Risk Alert: Hi ${name}! ` +
    `${threatType} risk in ${zone} is HIGH (${probability}% probability in next 6 hrs). ` +
    `Make sure your policy is active. Visit DeliveryBima.app/policy. ` +
    `Stay safe! - Team DeliveryBima`;
  return sendSMS(phone, body);
}

/**
 * Sent when a claim appeal is successfully filed.
 */
async function notifyAppealFiled({ phone, name, appealId, claimId }) {
  const body =
    `DeliveryBima: Hi ${name}, your appeal (ID: ${appealId}) for claim ${claimId?.slice(-6)} ` +
    `has been received. We will review and respond within 15 business days as per IRDA guidelines. ` +
    `Track at DeliveryBima.app/claims. - Team DeliveryBima`;
  return sendSMS(phone, body);
}

module.exports = {
  notifyPayoutSuccess,
  notifyPayoutBlocked,
  notifyPolicyActivated,
  notifyPolicyExpiring,
  notifyRiskAlert,
  notifyAppealFiled,
};
