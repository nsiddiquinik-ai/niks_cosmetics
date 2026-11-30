const express = require('express');
const requireAdmin = require('../middleware/adminAuth');
const sectionStore = require('../config/sectionStore');

const router = express.Router();

const TEXT_FIELDS = ['heading', 'subtitle', 'whatsappLabel', 'emailLabel', 'instagramLabel'];

function clean(data) {
  const src = data && typeof data === 'object' ? data : {};
  const out = { updatedAt: new Date().toISOString() };
  TEXT_FIELDS.forEach((field) => {
    out[field] = String(src[field] || '').replace(/\s+/g, ' ').trim();
  });
  // Numbers and handles are stored bare so links can be rebuilt safely.
  out.whatsapp = String(src.whatsapp || '').replace(/[^\d]/g, '');
  out.email = String(src.email || '').trim();
  out.instagram = String(src.instagram || '').trim().replace(/^@+/, '').replace(/\s+/g, '');
  // Uploaded QR code image (empty keeps the built-in one).
  out.qr = String(src.qr || '').trim();
  return out;
}

// GET /api/contact - public
router.get('/', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const data = await sectionStore.getSection('contact', 'contact.json', clean({}));
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load the contact details' });
  }
});

// PUT /api/contact - admin only - replace the contact details
router.put('/', requireAdmin, async (req, res) => {
  try {
    const data = clean(req.body);
    if (!data.heading) return res.status(400).json({ error: 'Add a heading for the section' });
    if (!data.whatsapp) return res.status(400).json({ error: 'Add the WhatsApp number (digits only)' });
    if (!data.email || data.email.indexOf('@') < 1) return res.status(400).json({ error: 'Add a valid email address' });
    if (!data.instagram) return res.status(400).json({ error: 'Add the Instagram handle' });
    await sectionStore.setSection('contact', 'contact.json', data);
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save the contact details' });
  }
});

module.exports = router;
