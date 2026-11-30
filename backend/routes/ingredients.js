const express = require('express');
const requireAdmin = require('../middleware/adminAuth');
const sectionStore = require('../config/sectionStore');

const router = express.Router();


// The topic is one line of text. Older saved data used { lead, accent },
// so both shapes are accepted and normalised to a single string.
function cleanTopic(topic) {
  if (typeof topic === 'string') return topic.replace(/\s+/g, ' ').trim();
  if (topic && typeof topic === 'object') {
    return [topic.lead, topic.accent].map((part) => String(part || '').trim()).filter(Boolean).join(' ').trim();
  }
  return '';
}

function clean(data) {
  const items = (data && Array.isArray(data.items)) ? data.items : [];
  return {
    updatedAt: new Date().toISOString(),
    topic: cleanTopic(data && data.topic),
    items: items
      .map((item) => ({
        name: String((item && item.name) || '').trim(),
        featured: !!(item && item.featured),
      }))
      .filter((item) => item.name),
  };
}

// GET /api/ingredients - public
router.get('/', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const data = await sectionStore.getSection('ingredients', 'ingredients.json', { topic: '', items: [] });
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load ingredients' });
  }
});

// PUT /api/ingredients - admin only - replace the whole section
router.put('/', requireAdmin, async (req, res) => {
  try {
    const data = clean(req.body);
    if (!data.topic) {
      return res.status(400).json({ error: 'Add a topic for the section' });
    }
    if (!data.items.length) {
      return res.status(400).json({ error: 'Add at least one ingredient' });
    }
    await sectionStore.setSection('ingredients', 'ingredients.json', data);
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save ingredients' });
  }
});

module.exports = router;
