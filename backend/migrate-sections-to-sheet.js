// One-time migration: copies the current content of About, Contact, Footer,
// Hero, Ingredients, Interaction gallery, Marquee, Offer strip, and Seasonal
// offer from their data/*.json files into the "Settings" Google Sheets tab,
// so each can be edited from the Sheet (or the admin dashboard, which now
// also reads/writes through the Sheet) from now on.
//
// Run this once, from inside the backend folder:
//   node migrate-sections-to-sheet.js
//
// Safe to run more than once — it just overwrites the Settings rows for
// these sections with whatever is currently in the data/*.json files. Don't
// run it again after you've started editing these sections directly in the
// Sheet (it would overwrite those edits with the old files' content).

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { setSection } = require('./config/sectionStore');

const DATA_DIR = path.join(__dirname, '..', 'data');

const SECTIONS = [
  { key: 'about', filename: 'about.json' },
  { key: 'contact', filename: 'contact.json' },
  { key: 'footer', filename: 'footer.json' },
  { key: 'hero', filename: 'hero.json' },
  { key: 'ingredients', filename: 'ingredients.json' },
  { key: 'interaction', filename: 'interaction.json' },
  { key: 'marquee', filename: 'marquee.json' },
  { key: 'offer', filename: 'offer.json' },
  { key: 'seasonal', filename: 'seasonal.json' },
];

async function main() {
  for (const { key, filename } of SECTIONS) {
    const filePath = path.join(DATA_DIR, filename);
    let data;
    try {
      data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (err) {
      console.log(`  skipped ${filename} (couldn't read/parse it): ${err.message}`);
      continue;
    }
    await setSection(key, filename, data);
    console.log(`  migrated: ${filename} -> Settings row "${key}"`);
  }
  console.log('Done. About/Contact/Footer/Hero/Ingredients/Interaction/Marquee/Offer/Seasonal');
  console.log('now live in the Settings sheet. The data/*.json files are kept only as');
  console.log('auto-refreshed offline backups from here on — edit through the admin');
  console.log('dashboard, or the Settings sheet directly, instead of those files.');
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
