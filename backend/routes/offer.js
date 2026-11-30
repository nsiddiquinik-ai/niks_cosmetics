const express = require('express');
const requireAdmin = require('../middleware/adminAuth');
const sectionStore = require('../config/sectionStore');

const router = express.Router();

const TEXT_FIELDS = ['badgeLeft', 'text', 'badgeRight', 'cta'];

function clean(data) {
  const src = data && typeof data === 'object' ? data : {};
  const out = { updatedAt: new Date().toISOString() };
  TEXT_FIELDS.forEach((field) => {
    out[field] = String(src[field] || '').replace(/\s+/g, ' ').trim();
  });
  return out;
}

// GET /api/offer - public
router.get('/', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const data = await sectionStore.getSection('offer', 'offer.json', clean({}));
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load the offer line' });
  }
});

// PUT /api/offer - admin only - replace the strip copy
router.put('/', requireAdmin, async (req, res) => {
  try {
    const data = clean(req.body);
    if (!TEXT_FIELDS.some((field) => data[field])) {
      return res.status(400).json({ error: 'Add something to show in the offer line' });
    }
    await sectionStore.setSection('offer', 'offer.json', data);
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save the offer line' });
  }
});

module.exports = router;
