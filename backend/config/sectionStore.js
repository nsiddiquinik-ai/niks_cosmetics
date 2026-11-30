// Generic storage for the site's "one section, one JSON object" content —
// About, Contact, Footer, Hero, Ingredients, Interaction gallery, Marquee,
// Offer strip, Seasonal offer. Each lives as one row (key + a JSON-text
// value) in the same "Settings" Google Sheets tab that the catalog heading/
// shipping lines already use, instead of its own data/*.json file.
//
// Like catalogStore.js, each section's data/*.json file is kept, but only as
// an auto-regenerated offline fallback copy — not something to hand-edit.

const fs = require('fs');
const path = require('path');
const { getSettingsSheet } = require('./googleSheets');

const CACHE_MS = 15000;
const cache = {}; // key -> { data, at }

function snapshotPath(filename) {
  return path.join(__dirname, '..', '..', 'data', filename);
}

function writeSnapshot(filename, data) {
  try {
    const target = snapshotPath(filename);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const tmp = target + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8');
    fs.renameSync(tmp, target);
  } catch (err) {
    console.error(`${filename} snapshot write failed:`, err.message);
  }
}

async function getSettingsRows() {
  const sheet = await getSettingsSheet();
  const rows = await sheet.getRows();
  return { sheet, rows };
}

// key: the Settings-sheet row key for this section (e.g. "about")
// filename: the data/*.json file to keep as an auto-refreshed fallback copy
// fallback: what to return if the Sheet has nothing saved for this key yet
async function getSection(key, filename, fallback) {
  const cached = cache[key];
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.data;

  const { rows } = await getSettingsRows();
  const row = rows.find((r) => r.get('key') === key);
  let data = fallback;
  if (row) {
    try {
      const parsed = JSON.parse(row.get('value') || 'null');
      if (parsed && typeof parsed === 'object') data = parsed;
    } catch (err) {
      data = fallback;
    }
  }

  cache[key] = { data, at: Date.now() };
  writeSnapshot(filename, data);
  return data;
}

async function setSection(key, filename, data) {
  const { sheet, rows } = await getSettingsRows();
  const existing = rows.find((r) => r.get('key') === key);
  const now = new Date().toISOString();
  const value = JSON.stringify(data);
  if (existing) {
    existing.set('value', value);
    existing.set('updatedAt', now);
    await existing.save();
  } else {
    await sheet.addRow({ key, value, updatedAt: now });
  }
  cache[key] = { data, at: Date.now() };
  writeSnapshot(filename, data);
}

module.exports = { getSection, setSection };
