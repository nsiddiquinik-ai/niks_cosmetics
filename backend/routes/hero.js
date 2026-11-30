const express = require('express');
const requireAdmin = require('../middleware/adminAuth');
const sectionStore = require('../config/sectionStore');

const router = express.Router();


function clean(data) {
  const src = data && typeof data === 'object' ? data : {};
  const text = (value) => String(value || '').replace(/\s+/g, ' ').trim();
  return {
    updatedAt: new Date().toISOString(),
    kicker: text(src.kicker),
    titleTop: text(src.titleTop),
    titleBottom: text(src.titleBottom),
    cta: text(src.cta),
    image: String(src.image || '').trim(),
    imageAlt: text(src.imageAlt),
  };
}

// GET /api/hero - public
router.get('/', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const data = await sectionStore.getSection('hero', 'hero.json', clean({}));
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load the home section' });
  }
});

// PUT /api/hero - admin only - replace the three hero lines and the hero photo
router.put('/', requireAdmin, async (req, res) => {
  try {
    const data = clean(req.body);
    if (!data.titleTop) return res.status(400).json({ error: 'Add the main heading line' });
    await sectionStore.setSection('hero', 'hero.json', data);
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save the home section' });
  }
});

module.exports = router;
