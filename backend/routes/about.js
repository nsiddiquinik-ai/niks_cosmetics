const express = require('express');
const requireAdmin = require('../middleware/adminAuth');
const sectionStore = require('../config/sectionStore');

const router = express.Router();


function clean(data) {
  const items = (data && Array.isArray(data.items)) ? data.items : [];
  return {
    updatedAt: new Date().toISOString(),
    topic: String((data && data.topic) || '').replace(/\s+/g, ' ').trim(),
    items: items
      .map((item) => ({
        icon: String((item && item.icon) || '').trim().toLowerCase().replace(/[^a-z]/g, ''),
        title: String((item && item.title) || '').trim(),
        text: String((item && item.text) || '').trim(),
      }))
      .filter((item) => item.title),
  };
}

// GET /api/about - public
router.get('/', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const data = await sectionStore.getSection('about', 'about.json', { topic: '', items: [] });
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load the about section' });
  }
});

// PUT /api/about - admin only - replace the whole section
router.put('/', requireAdmin, async (req, res) => {
  try {
    const data = clean(req.body);
    if (!data.topic) {
      return res.status(400).json({ error: 'Add a topic for the section' });
    }
    if (!data.items.length) {
      return res.status(400).json({ error: 'Add at least one card' });
    }
    await sectionStore.setSection('about', 'about.json', data);
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save the about section' });
  }
});

module.exports = router;
