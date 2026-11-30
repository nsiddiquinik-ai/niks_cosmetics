const express = require('express');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { sendOtpEmail } = require('../config/resend');

const router = express.Router();

// ADMIN_PASSWORD_HASH format: "salt:hash" (both hex), generated with scrypt.
function verifyPassword(password, stored) {
  const [salt, hashHex] = (stored || '').split(':');
  if (!salt || !hashHex) return false;
  const hash = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(hashHex, 'hex');
  if (hash.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(hash, storedBuf);
}

// In-memory OTP store - fine for a single admin on a single Render instance.
// { [email]: { otp, expiresAt, attempts } }
const otpStore = new Map();

function generateOtp() {
  return String(crypto.randomInt(100000, 1000000)).padStart(6, '0');
}

// STEP 1: POST /api/admin/login - check email+password, email an OTP
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (email !== process.env.ADMIN_EMAIL) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  if (!verifyPassword(password || '', process.env.ADMIN_PASSWORD_HASH)) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const otp = generateOtp();
  otpStore.set(email, { otp, expiresAt: Date.now() + 5 * 60 * 1000, attempts: 0 });

  try {
    await sendOtpEmail(email, otp);
  } catch (err) {
    console.error('Failed to send OTP email:', err);
    return res.status(500).json({ error: 'Could not send OTP email. Check RESEND_API_KEY/RESEND_FROM_EMAIL.' });
  }

  res.json({ otpRequired: true, message: 'OTP sent to your email' });
});

// STEP 2: POST /api/admin/verify-otp - check the OTP, issue the real session token
router.post('/verify-otp', (req, res) => {
  const { email, otp } = req.body;

  if (email !== process.env.ADMIN_EMAIL) {
    return res.status(401).json({ error: 'Invalid request' });
  }

  const record = otpStore.get(email);
  if (!record) {
    return res.status(400).json({ error: 'No OTP requested, or it already expired. Please log in again.' });
  }
  if (Date.now() > record.expiresAt) {
    otpStore.delete(email);
    return res.status(400).json({ error: 'OTP expired. Please log in again.' });
  }
  record.attempts += 1;
  if (record.attempts > 5) {
    otpStore.delete(email);
    return res.status(429).json({ error: 'Too many incorrect attempts. Please log in again.' });
  }
  if (otp !== record.otp) {
    return res.status(401).json({ error: 'Incorrect OTP' });
  }

  otpStore.delete(email);
  const token = jwt.sign({ email }, process.env.ADMIN_JWT_SECRET, { expiresIn: '12h' });
  res.json({ token });
});

module.exports = router;
