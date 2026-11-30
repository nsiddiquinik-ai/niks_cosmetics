// Only saved public storefront copy enters this queue. Never translate request
// bodies, accounts, orders, addresses, reviews, URLs, or uploaded files.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const LANGUAGES = ['ta', 'te', 'hi', 'bn', 'mr'];
const SECTIONS = ['catalog', 'ingredients', 'about', 'marquee', 'offer', 'interaction', 'seasonal', 'contact', 'footer', 'hero'];
const COPY_FIELDS = new Set(['type', 'name', 'size', 'description', 'taxNote', 'shippingNote', 'shipping', 'benefits', 'howToUse', 'cautions', 'alt', 'imageAlt', 'topic', 'subtitle', 'title', 'text', 'words', 'badgeLeft', 'badgeRight', 'cta', 'heading', 'whatsappLabel', 'emailLabel', 'instagramLabel', 'label', 'kicker', 'titleTop', 'titleBottom', 'message', 'lead', 'accent']);
const normalize = value => String(value).replace(/\s+/g, ' ').trim();

function collectCopy(data, section) {
  const copy = new Set();
  const preserve = new Set(['NikS', 'NIKS', 'Razorpay', 'iThink Logistics', 'GSTIN']);
  function add(value) {
    const text = normalize(value);
    if (text && /\p{L}/u.test(text) && !/^(https?:|mailto:|tel:|@)|^[^\s]+@[^\s]+$/.test(text)) copy.add(text);
  }
  function walk(value, key = '', parent = null) {
    if (Array.isArray(value)) return value.forEach(item => walk(item, key, value));
    if (value && typeof value === 'object') {
      if (section === 'catalog' && value.name) preserve.add(normalize(value.name));
      for (const [field, child] of Object.entries(value)) walk(child, field, value);
    } else if (typeof value === 'string' && COPY_FIELDS.has(key)) {
      if (key === 'type' && ['image', 'video', 'slider'].includes(value)) return;
      if (section === 'catalog' && key === 'name') return;
      if (section === 'footer' && parent && parent.href && key === 'text') return;
      add(value);
      // The offer strip adds an arrow to its saved call-to-action.
      if (section === 'offer' && key === 'cta') add(value + ' →');
    }
  }
  walk(data);
  return { copy, preserve };
}

async function translateText(text, language) {
  const url = new URL('https://translate.googleapis.com/translate_a/single');
  url.search = new URLSearchParams({ client: 'gtx', sl: 'auto', tl: language, dt: 't', q: text });
  const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error('Translation provider returned ' + response.status);
  const data = await response.json();
  const translated = Array.isArray(data[0]) ? data[0].map(part => part[0] || '').join('') : '';
  if (!translated.trim()) throw new Error('Translation provider returned empty text');
  return translated;
}

function createTranslationService({ dataDir = path.join(__dirname, '../../data'), translate = translateText, retryMs = 60000, concurrency = 5, logger = console } = {}) {
  const cachePath = path.join(dataDir, 'locales/live.json');
  function read(file, fallback) {
    try { return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); }
    catch (error) { if (error.code !== 'ENOENT') logger.warn('Translation cache read:', error.message); return fallback; }
  }
  const saved = read(cachePath, {});
  const dictionaries = Object.fromEntries(LANGUAGES.map(lang => [lang, {
    ...read(path.join(dataDir, 'locales', lang + '.json'), {}), ...(saved.languages?.[lang] || {})
  }]));
  let state = { version: saved.version || '', pending: true, languages: saved.languages || {}, preserve: saved.preserve || [] };
  let running = null;
  let dirty = false;
  let retryTimer;
  let stopped = false;
  let lastScan = 0;

  function publish(version, sources, names, pending) {
    const languages = Object.fromEntries(LANGUAGES.map(lang => [lang, Object.fromEntries(
      [...sources].filter(source => dictionaries[lang][source]).map(source => [source, dictionaries[lang][source]])
    )]));
    state = { version, pending, languages, preserve: [...names] };
    fs.mkdirSync(path.dirname(cachePath), { recursive: true });
    fs.writeFileSync(cachePath + '.tmp', JSON.stringify(state), 'utf8');
    fs.renameSync(cachePath + '.tmp', cachePath);

    // Persist newly discovered translations into individual locale files and translations.js
    if (!pending) {
      try {
        LANGUAGES.forEach(lang => {
          const langPath = path.join(dataDir, 'locales', lang + '.json');
          const current = read(langPath, {});
          Object.assign(current, dictionaries[lang]);
          fs.writeFileSync(langPath, JSON.stringify(current, null, 2), 'utf8');
        });
        const jsPath = path.join(dataDir, '..', 'js', 'translations.js');
        if (fs.existsSync(jsPath)) {
          let jsContent = fs.readFileSync(jsPath, 'utf8');
          const m = jsContent.match(/window\.NiksTranslations\s*=\s*(\{[\s\S]*\});?\s*$/);
          if (m) {
            const parsed = JSON.parse(m[1]);
            LANGUAGES.forEach(lang => {
              if (!parsed.languages[lang]) parsed.languages[lang] = {};
              Object.assign(parsed.languages[lang], dictionaries[lang]);
            });
            fs.writeFileSync(jsPath, '// Generated by translations service.\nwindow.NiksTranslations = ' + JSON.stringify(parsed) + ';\n', 'utf8');
          }
        }
      } catch (e) {
        logger.warn('Failed to update static dictionary files:', e.message);
      }
    }
  }

  async function scan() {
    lastScan = Date.now();
    const sources = new Set();
    const names = new Set();
    const hash = crypto.createHash('sha256');
    for (const section of SECTIONS) {
      const data = read(path.join(dataDir, section + '.json'), null);
      hash.update(JSON.stringify([section, data]));
      const result = collectCopy(data, section);
      result.copy.forEach(text => sources.add(text));
      result.preserve.forEach(text => names.add(text));
    }
    names.forEach(name => sources.delete(name));
    const version = hash.digest('hex');
    const jobs = LANGUAGES.flatMap(lang => [...sources].filter(source => !dictionaries[lang][source]).map(source => ({ lang, source })));
    publish(version, sources, names, jobs.length > 0);
    let cursor = 0;
    let failures = 0;
    await Promise.all(Array.from({ length: Math.min(concurrency, jobs.length) }, async () => {
      while (cursor < jobs.length && !stopped) {
        const { lang, source } = jobs[cursor++];
        try { dictionaries[lang][source] = await translate(source, lang); }
        catch (error) { failures++; logger.warn('Public content translation deferred:', lang, error.message); }
      }
    }));
    publish(version, sources, names, failures > 0 || stopped);
    if (failures && !stopped) {
      clearTimeout(retryTimer);
      retryTimer = setTimeout(schedule, retryMs);
      retryTimer.unref?.();
    }
  }

  function schedule() {
    if (stopped) return Promise.resolve();
    dirty = true;
    if (!running) {
      running = (async () => {
        while (dirty && !stopped) { dirty = false; await scan(); }
      })().catch(error => {
        logger.error('Translation refresh failed:', error.message);
        if (!stopped) { retryTimer = setTimeout(schedule, retryMs); retryTimer.unref?.(); }
      }).finally(() => { running = null; });
    }
    return running;
  }

  function middleware(req, res, next) {
    const section = req.path.split('/')[2];
    if (SECTIONS.includes(section) && ['PUT', 'POST', 'DELETE', 'PATCH'].includes(req.method)) {
      res.once('finish', () => { if (res.statusCode >= 200 && res.statusCode < 300) schedule(); });
    }
    next();
  }

  async function translateOne(text, lang) {
    if (dictionaries[lang] && dictionaries[lang][text]) return dictionaries[lang][text];
    const translated = await translate(text, lang);
    if (translated) {
      if (!dictionaries[lang]) dictionaries[lang] = {};
      dictionaries[lang][text] = translated;
      schedule();
    }
    return translated;
  }

  return {
    schedule, middleware, translateOne,
    snapshot: () => state,
    check: () => { if (Date.now() - lastScan > 15000) schedule(); },
    close: () => { stopped = true; clearTimeout(retryTimer); },
  };
}

module.exports = { createTranslationService, collectCopy, translateText, LANGUAGES, SECTIONS };
