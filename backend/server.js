const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');

const ordersRouter = require('./routes/orders');
const uploadRouter = require('./routes/upload');
const adminRouter = require('./routes/admin');
const catalogRouter = require('./routes/catalog');
const ingredientsRouter = require('./routes/ingredients');
const aboutRouter = require('./routes/about');
const marqueeRouter = require('./routes/marquee');
const offerRouter = require('./routes/offer');
const interactionRouter = require('./routes/interaction');
const seasonalRouter = require('./routes/seasonal');
const contactRouter = require('./routes/contact');
const footerRouter = require('./routes/footer');
const heroRouter = require('./routes/hero');
const customersRouter = require('./routes/customers');
const reviewsRouter = require('./routes/reviews');
const settingsRouter = require('./routes/settings');

const app = express();
const translations = require('./services/translations').createTranslationService();

const allowedOrigins = (process.env.FRONTEND_URL || '').split(',').map(s => s.trim()).filter(Boolean);
if (process.env.NODE_ENV !== 'production') allowedOrigins.push('http://localhost:8000', 'http://127.0.0.1:8000');
app.use(cors({ origin: allowedOrigins }));
app.use(express.json());
// Successful admin content saves refresh every language in the background.
app.use(translations.middleware);
app.get('/api/translations', (req, res) => {
  translations.check();
  res.set('Cache-Control', 'no-store').json(translations.snapshot());
});
app.post('/api/translations/translate', async (req, res) => {
  const { text, lang } = req.body || {};
  if (!text || !lang) return res.status(400).json({ error: 'Missing text or lang' });
  try {
    const translated = await translations.translateOne(text, lang);
    res.json({ text, lang, translated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
translations.schedule();

app.get('/', (req, res) => res.json({ status: 'Niks Cosmetics backend is running' }));
app.get('/health', (req, res) => res.json({ ok: true }));

// '/api/products' removed: it was unused dead code against an old, now-replaced Products-sheet schema.
app.use('/api/orders', ordersRouter);
app.use('/api/customers', customersRouter);
app.use('/api/reviews', reviewsRouter);
app.use('/api/upload', uploadRouter);
app.use('/api/admin', adminRouter);
app.use('/api/catalog', catalogRouter);
app.use('/api/ingredients', ingredientsRouter);
app.use('/api/about', aboutRouter);
app.use('/api/marquee', marqueeRouter);
app.use('/api/offer', offerRouter);
app.use('/api/interaction', interactionRouter);
app.use('/api/seasonal', seasonalRouter);
app.use('/api/contact', contactRouter);
app.use('/api/footer', footerRouter);
app.use('/api/hero', heroRouter);
app.use('/api/settings', settingsRouter);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
