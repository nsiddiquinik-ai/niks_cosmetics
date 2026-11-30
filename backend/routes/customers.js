// Customer accounts — signup needs a password AND an emailed OTP; login
// checks the password against the Customers sheet; forgot-password re-uses
// the same OTP mechanism to let a customer set a new password.

const express = require('express');
const crypto = require('crypto');
const { getCustomersSheet } = require('../config/googleSheets');
const { sendCustomerOtpEmail } = require('../config/resend');

const router = express.Router();

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_ATTEMPTS = 5;
const MIN_PASSWORD_LENGTH = 8;

// In-memory, same pattern as the admin login's OTP store. Fine for a single
// Render instance; a lost pending code (rare free-tier restart) just means
// the customer taps "Resend code" and gets a fresh one.
// signup: { [email]: { otp, expiresAt, attempts, name, passwordHash } }
const signupOtpStore = new Map();
// password reset: { [email]: { otp, expiresAt, attempts } }
const resetOtpStore = new Map();

function generateOtp() {
  return String(crypto.randomInt(100000, 1000000)).padStart(6, '0');
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function validEmail(email) {
  return /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email);
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hashHex] = (stored || '').split(':');
  if (!salt || !hashHex) return false;
  const hash = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(hashHex, 'hex');
  if (hash.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(hash, storedBuf);
}

async function findCustomerRow(sheet, email) {
  const rows = await sheet.getRows();
  return rows.find((r) => normalizeEmail(r.get('email')) === email) || null;
}

// Indian Standard Time, 12-hour clock — same formatting already used for
// orders, so the Customers sheet reads consistently with the Orders sheet.
const IST_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit', month: 'short', year: 'numeric',
  hour: 'numeric', minute: '2-digit', hour12: true,
});
function formatIST(date) {
  return IST_FORMATTER.format(date).replace(/\b(am|pm)\b/i, (m) => m.toUpperCase());
}

// POST /api/customers/send-otp — signup only.
// body: { email, name, password }
router.post('/send-otp', async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const name = String(req.body.name || '').trim();
    const password = String(req.body.password || '');

    if (!validEmail(email)) {
      return res.status(400).json({ error: 'Enter a valid email address' });
    }

    const sheet = await getCustomersSheet();
    const existing = await findCustomerRow(sheet, email);
    if (existing) {
      return res.status(409).json({ error: 'already-registered', message: 'This email is already registered. Please login instead.' });
    }
    if (!name) return res.status(400).json({ error: 'Enter your name' });
    if (password.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ error: `Choose a password with at least ${MIN_PASSWORD_LENGTH} characters` });
    }

    const otp = generateOtp();
    const passwordHash = hashPassword(password);
    signupOtpStore.set(email, { otp, expiresAt: Date.now() + OTP_TTL_MS, attempts: 0, name, passwordHash });

    try {
      await sendCustomerOtpEmail(email, otp);
    } catch (err) {
      console.error('Failed to send customer OTP email:', err.message);
      signupOtpStore.delete(email);
      return res.status(500).json({ error: 'Could not send the verification email. Please try again in a moment.' });
    }

    res.json({ otpRequired: true, message: 'A verification code has been sent to your email.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

// POST /api/customers/verify-otp — signup only.
// body: { email, otp }
router.post('/verify-otp', async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const otp = String(req.body.otp || '').trim();
    const record = signupOtpStore.get(email);

    if (!record) {
      return res.status(400).json({ error: 'No code requested, or it already expired. Please request a new one.' });
    }
    if (Date.now() > record.expiresAt) {
      signupOtpStore.delete(email);
      return res.status(400).json({ error: 'That code expired. Please request a new one.' });
    }
    record.attempts += 1;
    if (record.attempts > MAX_ATTEMPTS) {
      signupOtpStore.delete(email);
      return res.status(429).json({ error: 'Too many incorrect attempts. Please request a new code.' });
    }
    if (otp !== record.otp) {
      return res.status(401).json({ error: 'Incorrect code. Please check and try again.' });
    }

    signupOtpStore.delete(email);
    const sheet = await getCustomersSheet();
    const now = formatIST(new Date());

    const already = await findCustomerRow(sheet, email);
    if (already) {
      // Someone else verified/signed up with this email in the meantime.
      return res.json({ success: true, email, name: already.get('name') });
    }
    await sheet.addRow({
      email, name: record.name, phone: '', password: record.passwordHash,
      createdAt: "'" + now, lastLoginAt: "'" + now,
    });
    res.json({ success: true, email, name: record.name });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

// POST /api/customers/login
// body: { email, password }
router.post('/login', async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || '');
    if (!validEmail(email)) {
      return res.status(400).json({ error: 'Enter a valid email address' });
    }
    if (!password) {
      return res.status(400).json({ error: 'Enter your password' });
    }

    const sheet = await getCustomersSheet();
    const row = await findCustomerRow(sheet, email);
    if (!row) {
      return res.status(404).json({ error: 'not-registered', message: 'No account with this email yet. Please sign up first.' });
    }
    if (!verifyPassword(password, row.get('password'))) {
      return res.status(401).json({ error: 'Incorrect email or password.' });
    }

    row.set('lastLoginAt', "'" + formatIST(new Date()));
    await row.save();

    res.json({ success: true, email, name: row.get('name') });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

// POST /api/customers/forgot-password — body: { email }
// Sends an OTP only if the email is already registered (never reveals
// whether an email exists to the outside — same "not-registered" message
// shape as login, so callers can route an unregistered email to signup).
router.post('/forgot-password', async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    if (!validEmail(email)) {
      return res.status(400).json({ error: 'Enter a valid email address' });
    }

    const sheet = await getCustomersSheet();
    const row = await findCustomerRow(sheet, email);
    if (!row) {
      return res.status(404).json({ error: 'not-registered', message: 'No account with this email yet. Please sign up first.' });
    }

    const otp = generateOtp();
    resetOtpStore.set(email, { otp, expiresAt: Date.now() + OTP_TTL_MS, attempts: 0 });

    try {
      await sendCustomerOtpEmail(email, otp);
    } catch (err) {
      console.error('Failed to send password-reset OTP email:', err.message);
      resetOtpStore.delete(email);
      return res.status(500).json({ error: 'Could not send the verification email. Please try again in a moment.' });
    }

    res.json({ otpRequired: true, message: 'A verification code has been sent to your email.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

// POST /api/customers/reset-password — body: { email, otp, newPassword }
router.post('/reset-password', async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const otp = String(req.body.otp || '').trim();
    const newPassword = String(req.body.newPassword || '');
    const record = resetOtpStore.get(email);

    if (!record) {
      return res.status(400).json({ error: 'No code requested, or it already expired. Please request a new one.' });
    }
    if (Date.now() > record.expiresAt) {
      resetOtpStore.delete(email);
      return res.status(400).json({ error: 'That code expired. Please request a new one.' });
    }
    record.attempts += 1;
    if (record.attempts > MAX_ATTEMPTS) {
      resetOtpStore.delete(email);
      return res.status(429).json({ error: 'Too many incorrect attempts. Please request a new code.' });
    }
    if (otp !== record.otp) {
      return res.status(401).json({ error: 'Incorrect code. Please check and try again.' });
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ error: `Choose a password with at least ${MIN_PASSWORD_LENGTH} characters` });
    }

    const sheet = await getCustomersSheet();
    const row = await findCustomerRow(sheet, email);
    if (!row) {
      resetOtpStore.delete(email);
      return res.status(404).json({ error: 'not-registered', message: 'No account with this email yet. Please sign up first.' });
    }

    row.set('password', hashPassword(newPassword));
    await row.save();
    resetOtpStore.delete(email);

    res.json({ success: true, message: 'Your password has been reset. Please login with your new password.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});

module.exports = router;
