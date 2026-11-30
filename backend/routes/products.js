const express = require('express');
const { randomUUID } = require('crypto');
const { getProductsSheet } = require('../config/googleSheets');
const requireAdmin = require('../middleware/adminAuth');

const router = express.Router();

function rowToProduct(row) {
  return {
    id: row.get('id'),
    name: row.get('name'),
    slug: row.get('slug'),
    price: Number(row.get('price') || 0),
    stock: Number(row.get('stock') || 0),
    images: (row.get('images') || '').split(',').filter(Boolean),
    description: row.get('description') || '',
    category: row.get('category') || '',
    createdAt: row.get('createdAt'),
    updatedAt: row.get('updatedAt'),
  };
}

// GET /api/products - public, list all
router.get('/', async (req, res) => {
  try {
    const sheet = await getProductsSheet();
    const rows = await sheet.getRows();
    res.json(rows.map(rowToProduct));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load products' });
  }
});

// GET /api/products/:id - public, single product
router.get('/:id', async (req, res) => {
  try {
    const sheet = await getProductsSheet();
    const rows = await sheet.getRows();
    const row = rows.find((r) => r.get('id') === req.params.id || r.get('slug') === req.params.id);
    if (!row) return res.status(404).json({ error: 'Product not found' });
    res.json(rowToProduct(row));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load product' });
  }
});

// POST /api/products - admin only, create
router.post('/', requireAdmin, async (req, res) => {
  try {
    const { name, slug, price, stock, images, description, category } = req.body;
    if (!name || price === undefined) {
      return res.status(400).json({ error: 'name and price are required' });
    }
    const sheet = await getProductsSheet();
    const now = new Date().toISOString();
    const row = await sheet.addRow({
      id: randomUUID(),
      name,
      slug: slug || name.toLowerCase().replace(/\s+/g, '-'),
      price,
      stock: stock || 0,
      images: Array.isArray(images) ? images.join(',') : images || '',
      description: description || '',
      category: category || '',
      createdAt: now,
      updatedAt: now,
    });
    res.status(201).json(rowToProduct(row));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create product' });
  }
});

// PUT /api/products/:id - admin only, update any field (price, stock, images, etc.)
router.put('/:id', requireAdmin, async (req, res) => {
  try {
    const sheet = await getProductsSheet();
    const rows = await sheet.getRows();
    const row = rows.find((r) => r.get('id') === req.params.id);
    if (!row) return res.status(404).json({ error: 'Product not found' });

    const fields = ['name', 'slug', 'price', 'stock', 'description', 'category'];
    fields.forEach((f) => {
      if (req.body[f] !== undefined) row.set(f, req.body[f]);
    });
    if (req.body.images !== undefined) {
      row.set('images', Array.isArray(req.body.images) ? req.body.images.join(',') : req.body.images);
    }
    row.set('updatedAt', new Date().toISOString());
    await row.save();
    res.json(rowToProduct(row));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update product' });
  }
});

// DELETE /api/products/:id - admin only
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const sheet = await getProductsSheet();
    const rows = await sheet.getRows();
    const row = rows.find((r) => r.get('id') === req.params.id);
    if (!row) return res.status(404).json({ error: 'Product not found' });
    await row.delete();
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete product' });
  }
});

module.exports = router;
