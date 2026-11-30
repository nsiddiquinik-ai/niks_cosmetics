const express = require('express');
const { getSettingsSheet } = require('../config/googleSheets');
const requireAdmin = require('../middleware/adminAuth');

const router = express.Router();

// GET /api/settings - public - returns all key/value settings as an object
// e.g. { hero_image: "https://res.cloudinary.com/..." }
router.get('/', async (req, res) => {
  try {
    const sheet = await getSettingsSheet();
    const rows = await sheet.getRows();
    const settings = {};
    rows.forEach((r) => { settings[r.get('key')] = r.get('value'); });
    res.json(settings);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load settings' });
  }
});

// PUT /api/settings/:key - admin only - upsert a single setting
// body: { value: "..." }
router.put('/:key', requireAdmin, async (req, res) => {
  try {
    const { key } = req.params;
    const { value } = req.body;
    const sheet = await getSettingsSheet();
    const rows = await sheet.getRows();
    const now = new Date().toISOString();
    const existing = rows.find((r) => r.get('key') === key);
    if (existing) {
      existing.set('value', value || '');
      existing.set('updatedAt', now);
      await existing.save();
    } else {
      await sheet.addRow({ key, value: value || '', updatedAt: now });
    }
    res.json({ key, value: value || '' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save setting' });
  }
});

// DELETE /api/settings/:key - admin only - clear a setting (site falls back to its default)
router.delete('/:key', requireAdmin, async (req, res) => {
  try {
    const { key } = req.params;
    const sheet = await getSettingsSheet();
    const rows = await sheet.getRows();
    const existing = rows.find((r) => r.get('key') === key);
    if (existing) await existing.delete();
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete setting' });
  }
});

module.exports = router;
