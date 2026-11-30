// One-time migration: copies every product (and the heading/shipping text)
// from data/catalog.json into the "Products" and "Settings" Google Sheets
// tabs, so the catalog can be edited from the Sheet from now on instead of
// by hand-editing that file.
//
// Run this once, from inside the backend folder:
//   node migrate-catalog-to-sheet.js
//
// Safe to run more than once — it replaces the Products tab's rows each time
// with whatever is currently in data/catalog.json, so don't run it again
// after you've started editing products directly in the Sheet (it would
// overwrite those edits with the old file's content).

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { getProductsSheet, getSettingsSheet } = require('./config/googleSheets');
const { productToRowValues } = require('./config/catalogStore');

const CATALOG_PATH = path.join(__dirname, '..', 'data', 'catalog.json');

async function main() {
  const raw = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  const products = Array.isArray(raw) ? raw : (raw.products || []);
  const heading = raw.heading || {};
  const shipping = raw.shipping || '';

  console.log(`Found ${products.length} products in data/catalog.json.`);

  const productsSheet = await getProductsSheet();
  const existingRows = await productsSheet.getRows();
  if (existingRows.length) {
    console.log(`Clearing ${existingRows.length} existing row(s) in the Products tab...`);
    for (const row of existingRows) {
      await row.delete();
    }
  }

  for (const product of products) {
    await productsSheet.addRow(productToRowValues(product));
    console.log(`  added: ${product.slug}`);
  }

  const settingsSheet = await getSettingsSheet();
  const settingsRows = await settingsSheet.getRows();
  const now = new Date().toISOString();

  async function setSetting(key, value) {
    const existing = settingsRows.find((r) => r.get('key') === key);
    if (existing) {
      existing.set('value', value);
      existing.set('updatedAt', now);
      await existing.save();
    } else {
      await settingsSheet.addRow({ key, value, updatedAt: now });
    }
  }

  await setSetting('catalogHeadingTopic', heading.topic || '');
  await setSetting('catalogHeadingSubtitle', heading.subtitle || '');
  await setSetting('catalogShipping', shipping || '');
  await setSetting('catalogUpdatedAt', now);

  console.log('Done. The Products and Settings tabs now hold your catalog.');
  console.log('From now on, edit products through the admin dashboard (or directly');
  console.log('in the Products sheet) — data/catalog.json is just an auto-refreshed');
  console.log('offline backup copy from here on, not something to hand-edit.');
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
