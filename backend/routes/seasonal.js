const express = require('express');
const requireAdmin = require('../middleware/adminAuth');
const sectionStore = require('../config/sectionStore');

const router = express.Router();

const TEXT_FIELDS = ['kicker', 'title', 'subtitle', 'message', 'percentage', 'description', 'image', 'imageAlt'];

// Dates are optional YYYY-MM-DD strings; anything else is stored as empty.
function cleanDate(value) {
  const text = String(value || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : '';
}

function clean(data) {
  const src = data && typeof data === 'object' ? data : {};
  const out = { updatedAt: new Date().toISOString() };
  TEXT_FIELDS.forEach((field) => {
    out[field] = String(src[field] || '').replace(/\s+/g, ' ').trim();
  });
  out.from = cleanDate(src.from);
  out.to = cleanDate(src.to);
  return out;
}

// GET /api/seasonal - public
router.get('/', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const data = await sectionStore.getSection('seasonal', 'seasonal.json', clean({}));
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load the offer' });
  }
});

// PUT /api/seasonal - admin only - replace the whole section copy
router.put('/', requireAdmin, async (req, res) => {
  try {
    const data = clean(req.body);
    if (!data.title) {
      return res.status(400).json({ error: 'Add a title for the offer' });
    }
    if (data.from && data.to && data.from > data.to) {
      return res.status(400).json({ error: 'The "from" date must be before the "to" date' });
    }
    await sectionStore.setSection('seasonal', 'seasonal.json', data);
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save the offer' });
  }
});

module.exports = router;
