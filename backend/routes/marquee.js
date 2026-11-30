const express = require('express');
const requireAdmin = require('../middleware/adminAuth');
const sectionStore = require('../config/sectionStore');

const router = express.Router();


function clean(data) {
  const words = (data && Array.isArray(data.words)) ? data.words : [];
  return {
    updatedAt: new Date().toISOString(),
    words: words
      .map((word) => String(word || '').replace(/\s+/g, ' ').trim())
      .filter(Boolean),
  };
}

// GET /api/marquee - public
router.get('/', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const data = await sectionStore.getSection('marquee', 'marquee.json', { words: [] });
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load the running line' });
  }
});

// PUT /api/marquee - admin only - replace the whole word list
router.put('/', requireAdmin, async (req, res) => {
  try {
    const data = clean(req.body);
    if (!data.words.length) {
      return res.status(400).json({ error: 'Add at least one word' });
    }
    await sectionStore.setSection('marquee', 'marquee.json', data);
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save the running line' });
  }
});

module.exports = router;
