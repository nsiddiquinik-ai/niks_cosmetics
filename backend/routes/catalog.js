const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const requireAdmin = require('../middleware/adminAuth');
const catalogStore = require('../config/catalogStore');

const router = express.Router();

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'assets', 'uploads');
const TEXT_FIELDS = ['type', 'name', 'size', 'description', 'taxNote', 'shippingNote', 'howToUse', 'cautions'];
const NUMBER_FIELDS = ['price'];

function cleanBenefits(list) {
  if (!Array.isArray(list)) return null;
  return list.map((item) => String(item || '').trim()).filter(Boolean);
}

function cleanAlsoViewed(list) {
  if (!Array.isArray(list)) return null;
  return list.map((item) => {
    if (!item) return null;
    const name = String(item.name || '').trim();
    const image = safeSrc(item.image);
    if (!name || !image) return null;
    const price = Number(item.price);
    const href = String(item.href || '').trim();
    return { name, price: isFinite(price) ? Math.round(price) : 0, image, href };
  }).filter(Boolean);
}

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

function slugify(value) {
  return String(value || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function safeSrc(src) {
  const value = String(src || '').trim();
  if (!value) return '';
  if (/^(https?:\/\/|data:image\/|\/)/.test(value)) return value;
  return value.replace(/^\.\.\//, '');
}

function cleanSlides(slides) {
  if (!Array.isArray(slides)) return null;
  return slides.map((slide) => {
    const type = slide && slide.type === 'video' ? 'video' : 'image';
    const src = safeSrc(slide && slide.src);
    if (!src) return null;
    const out = { type, src };
    const alt = slide.alt ? String(slide.alt) : '';
    if (alt) out.alt = alt;
    if (type === 'video') {
      const poster = safeSrc(slide.poster);
      if (poster) out.poster = poster;
    }
    return out;
  }).filter(Boolean);
}

function cleanShipping(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function cleanHeading(heading) {
  const src = heading && typeof heading === 'object' ? heading : {};
  return {
    topic: String(src.topic || '').replace(/\s+/g, ' ').trim(),
    subtitle: String(src.subtitle || '').replace(/\s+/g, ' ').trim(),
  };
}

// ---- Uploads land in assets/uploads and are served by the site itself ----
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const ext = (path.extname(file.originalname) || '').toLowerCase().slice(0, 10);
    cb(null, crypto.randomUUID().slice(0, 8) + '-' + Date.now() + (ext || '.jpg'));
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 60 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (IMAGE_TYPES.includes(file.mimetype) || VIDEO_TYPES.includes(file.mimetype)) return cb(null, true);
    cb(new Error('Only image or video files can be uploaded'));
  },
});

// GET /api/catalog - public - every product as the client pages should display it
// Backed by the "Products" + "Settings" Google Sheets tabs (see ../config/catalogStore.js),
// not a local file — data/catalog.json is only an auto-written offline fallback copy now.
router.get('/', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const data = await catalogStore.loadCatalog();
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load catalog' });
  }
});

// PUT /api/catalog/shipping - admin only - the shipping line shown under every product
router.put('/shipping', requireAdmin, async (req, res) => {
  try {
    const shipping = cleanShipping(req.body && req.body.shipping);
    if (!shipping) return res.status(400).json({ error: 'Add the shipping line' });

    await catalogStore.writeSettingValue('catalogShipping', shipping);
    await catalogStore.touchUpdatedAt();
    catalogStore.invalidate();
    res.json({ shipping });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save the shipping line' });
  }
});

// PUT /api/catalog/heading - admin only - the shop section's topic and subtitle
router.put('/heading', requireAdmin, async (req, res) => {
  try {
    const heading = cleanHeading(req.body);
    if (!heading.topic) return res.status(400).json({ error: 'Add a topic for the section' });

    await catalogStore.writeSettingValue('catalogHeadingTopic', heading.topic);
    await catalogStore.writeSettingValue('catalogHeadingSubtitle', heading.subtitle);
    await catalogStore.touchUpdatedAt();
    catalogStore.invalidate();
    res.json(heading);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save the section heading' });
  }
});

// POST /api/catalog/upload - admin only - store one slide file, return its path
router.post('/upload', requireAdmin, (req, res) => {
  upload.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message || 'Upload failed' });
    if (!req.file) return res.status(400).json({ error: 'No file provided (field name: file)' });
    const type = VIDEO_TYPES.includes(req.file.mimetype) ? 'video' : 'image';
    res.json({ type, src: 'assets/uploads/' + req.file.filename });
  });
});

// POST /api/catalog - admin only - add a brand new product
router.post('/', requireAdmin, async (req, res) => {
  try {
    const { rows } = await catalogStore.getProductRows();
    const name = String(req.body.name || '').trim();
    if (!name) return res.status(400).json({ error: 'A product name is required' });

    let slug = slugify(req.body.slug || name);
    if (!slug) return res.status(400).json({ error: 'Could not build a link name from that title' });
    let base = slug;
    let n = 2;
    const existingSlugs = new Set(rows.map((r) => r.get('slug')));
    while (existingSlugs.has(slug)) slug = base + '-' + n++;

    const now = new Date().toISOString();
    const product = {
      slug,
      type: String(req.body.type || '').trim(),
      name,
      size: String(req.body.size || '').trim(),
      price: Math.round(Number(req.body.price) || 0),
      description: String(req.body.description || '').trim(),
      page: 'products/product.html?slug=' + slug,
      slides: cleanSlides(req.body.slides) || [],
      taxNote: String(req.body.taxNote || 'Inclusive of all taxes').trim(),
      shippingNote: String(req.body.shippingNote || '').trim(),
      benefits: cleanBenefits(req.body.benefits) || [],
      howToUse: String(req.body.howToUse || '').trim(),
      cautions: String(req.body.cautions || '').trim(),
      alsoViewed: cleanAlsoViewed(req.body.alsoViewed) || [],
      inStock: req.body.inStock === false ? false : true,
      createdAt: now,
      updatedAt: now,
    };

    const { sheet } = await catalogStore.getProductRows();
    await sheet.addRow(catalogStore.productToRowValues(product));
    await catalogStore.touchUpdatedAt();
    catalogStore.invalidate();
    res.status(201).json(product);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to add product' });
  }
});

// PUT /api/catalog/:slug - admin only - update one product's details and slides
router.put('/:slug', requireAdmin, async (req, res) => {
  try {
    const { rows } = await catalogStore.getProductRows();
    const row = rows.find((r) => r.get('slug') === req.params.slug);
    if (!row) return res.status(404).json({ error: 'Product not found' });

    const product = catalogStore.rowToProduct(row);

    TEXT_FIELDS.forEach((field) => {
      if (req.body[field] !== undefined) product[field] = String(req.body[field]).trim();
    });
    NUMBER_FIELDS.forEach((field) => {
      if (req.body[field] === undefined) return;
      const n = Number(req.body[field]);
      if (!isFinite(n) || n < 0) return;
      product[field] = Math.round(n * 10) / 10;
    });

    const slides = cleanSlides(req.body.slides);
    if (slides) product.slides = slides;
    const benefits = cleanBenefits(req.body.benefits);
    if (benefits) product.benefits = benefits;
    const alsoViewed = cleanAlsoViewed(req.body.alsoViewed);
    if (alsoViewed) product.alsoViewed = alsoViewed;
    if (req.body.inStock !== undefined) product.inStock = req.body.inStock !== false;

    product.updatedAt = new Date().toISOString();

    const values = catalogStore.productToRowValues(product);
    Object.keys(values).forEach((key) => row.set(key, values[key]));
    await row.save();

    await catalogStore.touchUpdatedAt();
    catalogStore.invalidate();
    res.json(product);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save product' });
  }
});

// DELETE /api/catalog/:slug - admin only - remove a product
router.delete('/:slug', requireAdmin, async (req, res) => {
  try {
    const { rows } = await catalogStore.getProductRows();
    const row = rows.find((r) => r.get('slug') === req.params.slug);
    if (!row) return res.status(404).json({ error: 'Product not found' });
    const slug = row.get('slug');
    await row.delete();

    await catalogStore.touchUpdatedAt();
    catalogStore.invalidate();
    res.json({ deleted: slug });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete product' });
  }
});

module.exports = router;
