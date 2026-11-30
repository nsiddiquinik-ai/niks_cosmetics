const express = require('express');
const requireAdmin = require('../middleware/adminAuth');
const sectionStore = require('../config/sectionStore');

const router = express.Router();

const MAX_CONTACTS = 12;

function clean(data) {
  const src = data && typeof data === 'object' ? data : {};
  const rows = Array.isArray(src.contacts) ? src.contacts : [];
  const contacts = rows
    .map((row) => ({
      label: String((row && row.label) || '').replace(/\s+/g, ' ').trim(),
      text: String((row && row.text) || '').replace(/\s+/g, ' ').trim(),
      href: String((row && row.href) || '').trim(),
    }))
    .filter((row) => row.text)
    .slice(0, MAX_CONTACTS);

  return {
    updatedAt: new Date().toISOString(),
    description: String(src.description || '').replace(/\s+/g, ' ').trim(),
    contacts,
  };
}

// GET /api/footer - public
router.get('/', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const data = await sectionStore.getSection('footer', 'footer.json', clean({}));
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load the footer' });
  }
});

// PUT /api/footer - admin only - replace the footer copy and contact rows
router.put('/', requireAdmin, async (req, res) => {
  try {
    const data = clean(req.body);
    if (!data.description) return res.status(400).json({ error: 'Add the description shown under the logo' });
    if (!data.contacts.length) return res.status(400).json({ error: 'Keep at least one contact line' });
    await sectionStore.setSection('footer', 'footer.json', data);
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save the footer' });
  }
});

module.exports = router;
