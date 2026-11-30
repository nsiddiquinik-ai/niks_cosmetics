// Product reviews — stored in the "Reviews" tab of the same Google Sheet so
// every visitor sees the same reviews, not just whoever posted them.

const express = require('express');
const { getReviewsSheet } = require('../config/googleSheets');

const router = express.Router();

const MAX_TEXT_LENGTH = 2000;

// Indian Standard Time, same formatting used elsewhere in the sheet.
const IST_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit', month: 'short', year: 'numeric',
  hour: 'numeric', minute: '2-digit', hour12: true,
});
function formatIST(date) {
  return IST_FORMATTER.format(date).replace(/\b(am|pm)\b/i, (m) => m.toUpperCase());
}

function displayName(email, name) {
  const trimmed = String(name || '').trim();
  if (trimmed) return trimmed;
  const local = String(email || '').split('@')[0].replace(/[._-]+/g, ' ').trim();
  if (!local) return 'NikS customer';
  return local.replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

// GET /api/reviews?product=slug — everyone sees the same list, newest first.
router.get('/', async (req, res) => {
  try {
    const product = String(req.query.product || '').trim();
    if (!product) {
      return res.status(400).json({ error: 'Missing product' });
    }

    const sheet = await getReviewsSheet();
    const rows = await sheet.getRows();

    const reviews = rows
      .filter((r) => String(r.get('product') || '').trim() === product)
      .map((r) => ({
        name: r.get('name') || 'NikS customer',
        rating: Number(r.get('rating')) || 0,
        text: r.get('text') || '',
        date: r.get('createdAt') || '',
      }))
      .reverse(); // sheet rows are oldest-first; show newest-first

    res.json({ reviews });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not load reviews. Please try again.' });
  }
});

// GET /api/reviews/summary?products=slug-a,slug-b,slug-c
// Lightweight: just { count, average } per product, for star ratings shown
// on listing/grid cards, without sending every review's full text down.
router.get('/summary', async (req, res) => {
  try {
    const wanted = String(req.query.products || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!wanted.length) {
      return res.json({ summary: {} });
    }

    const sheet = await getReviewsSheet();
    const rows = await sheet.getRows();

    const summary = {};
    wanted.forEach((slug) => { summary[slug] = { count: 0, average: 0 }; });

    rows.forEach((r) => {
      const product = String(r.get('product') || '').trim();
      if (!summary[product]) return;
      const rating = Number(r.get('rating')) || 0;
      summary[product]._sum = (summary[product]._sum || 0) + rating;
      summary[product].count += 1;
    });

    wanted.forEach((slug) => {
      const s = summary[slug];
      s.average = s.count ? Math.round((s._sum / s.count) * 10) / 10 : 0;
      delete s._sum;
    });

    res.json({ summary });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not load ratings. Please try again.' });
  }
});

// POST /api/reviews — body: { product, email, name, rating, text }
router.post('/', async (req, res) => {
  try {
    const product = String(req.body.product || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const rating = Math.round(Number(req.body.rating));
    const text = String(req.body.text || '').replace(/\s+/g, ' ').trim();

    if (!product) {
      return res.status(400).json({ error: 'Missing product' });
    }
    if (!email) {
      return res.status(401).json({ error: 'Please log in to post a review.' });
    }
    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Choose a star rating first.' });
    }
    if (text.length < 3) {
      return res.status(400).json({ error: 'Write a few words about the product.' });
    }
    if (text.length > MAX_TEXT_LENGTH) {
      return res.status(400).json({ error: 'That review is too long.' });
    }

    const sheet = await getReviewsSheet();
    const now = new Date();
    const name = displayName(email, req.body.name);

    await sheet.addRow({
      product, name, email, rating, text,
      createdAt: "'" + formatIST(now),
    });

    res.json({ success: true, review: { name, rating, text, date: formatIST(now) } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not post your review. Please try again.' });
  }
});

module.exports = router;
