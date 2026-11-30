const express = require('express');
const requireAdmin = require('../middleware/adminAuth');
const sectionStore = require('../config/sectionStore');

const router = express.Router();

const KINDS = ['slider', 'image', 'video'];

function clean(data) {
  const slides = (data && Array.isArray(data.slides)) ? data.slides : [];
  return {
    updatedAt: new Date().toISOString(),
    slides: slides
      .map((slide) => {
        const kind = String((slide && slide.kind) || '').trim().toLowerCase();
        return {
          kind: KINDS.includes(kind) ? kind : 'image',
          src: String((slide && slide.src) || '').trim(),
          poster: String((slide && slide.poster) || '').trim(),
          alt: String((slide && slide.alt) || '').replace(/\s+/g, ' ').trim(),
        };
      })
      .filter((slide) => slide.src),
  };
}

// GET /api/interaction - public
router.get('/', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const data = await sectionStore.getSection('interaction', 'interaction.json', { slides: [] });
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load the slides' });
  }
});

// PUT /api/interaction - admin only - replace the whole slide list
router.put('/', requireAdmin, async (req, res) => {
  try {
    const data = clean(req.body);
    if (!data.slides.length) {
      return res.status(400).json({ error: 'Add at least one slide' });
    }
    await sectionStore.setSection('interaction', 'interaction.json', data);
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save the slides' });
  }
});

module.exports = router;
