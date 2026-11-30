(function () {
  'use strict';
  const script = document.currentScript;
  const rootURL = new URL('../', script ? script.src : location.href);
  const apiBase = window.NIKS_API_BASE || ((location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? 'http://localhost:5000' : 'https://REPLACE-WITH-YOUR-RENDER-URL.onrender.com');
  const catalog = window.NiksTranslations;
  if (!catalog) return;
  const normalize = value => String(value).replace(/\s+/g, ' ').trim();
  const originals = new WeakMap();
  const attributeOriginals = new WeakMap();
  const richOriginals = new WeakMap();
  const ignored = 'script,style,svg,textarea,option,[translate="no"],.notranslate,.brand-niks,.language-code,.account-email,.pdp-review-name,.pdp-review-date,.pdp-review > p,#checkout-saved-name,#checkout-saved-address,#payment-name,#payment-address';
  const attributes = ['placeholder', 'aria-label', 'title', 'alt'];

  // Keep brand identifiers and product shade names intact (original names preserved across all languages)
  const preserve = new Set(catalog.preserve || []);
  ['NikS', 'NIKS', 'NikS Cosmetics', 'Cosmetics', 'MozhiTech Solutions', 'Razorpay', 'iThink Logistics', 'GSTIN', 'EN', '09AGRPF2836L1ZW'].forEach(id => preserve.add(id));

  function preserveName(name) {
    if (name) preserve.add(normalize(name));
  }

  let language = 'en';
  let scheduled = false;
  const escape = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const templates = catalog.templates.map(source => {
    const slots = [];
    const pattern = source.split(/(\{\d\})/).map(part => {
      if (/^\{\d\}$/.test(part)) { slots.push(part); return '(.+?)'; }
      return escape(part);
    }).join('');
    return { source, slots, regex: new RegExp('^' + pattern + '$') };
  });

  // Load dynamically fetched translations from storage
  const DYNAMIC_CACHE_KEY = 'niks_dynamic_translations_v2';
  try {
    const cached = JSON.parse(localStorage.getItem(DYNAMIC_CACHE_KEY) || '{}');
    if (cached && typeof cached === 'object') {
      for (const lang of Object.keys(catalog.languages)) {
        if (cached[lang] && typeof cached[lang] === 'object') {
          Object.assign(catalog.languages[lang], cached[lang]);
        }
      }
    }
  } catch (e) {}

  function saveToDynamicCache(lang, text, translated) {
    try {
      const cached = JSON.parse(localStorage.getItem(DYNAMIC_CACHE_KEY) || '{}');
      if (!cached[lang]) cached[lang] = {};
      cached[lang][text] = translated;
      localStorage.setItem(DYNAMIC_CACHE_KEY, JSON.stringify(cached));
    } catch (e) {}
  }

  // Live on-the-fly translation for admin additions
  const pendingBatch = new Set();
  let batchTimer = null;

  function shouldTranslateDynamically(text) {
    if (!text || language === 'en') return false;
    const norm = normalize(text);
    if (!norm || norm.length < 2) return false;
    if (preserve.has(norm)) return false;
    if (/^(https?:|mailto:|tel:|@)|^[^\s]+@[^\s]+$|^[\d\s.,₹$%*+—–\-_/\\:;!?()"'[\]{}|<>]+$/.test(norm)) return false;
    if (!/\p{L}/u.test(norm)) return false;
    return true;
  }

  async function fetchDynamicTranslation(text, lang) {
    // 1. Try backend translation API
    try {
      const res = await fetch(new URL('/api/translations/translate', apiBase).href, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, lang }),
        signal: AbortSignal.timeout(3000)
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.translated) return data.translated;
      }
    } catch (e) {}

    // 2. Direct browser Google Translate API (CORS enabled)
    try {
      const url = new URL('https://translate.googleapis.com/translate_a/single');
      url.search = new URLSearchParams({ client: 'gtx', sl: 'auto', tl: lang, dt: 't', q: text });
      const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
      if (res.ok) {
        const data = await res.json();
        const translated = Array.isArray(data[0]) ? data[0].map(part => part[0] || '').join('') : '';
        if (translated && translated.trim()) return translated.trim();
      }
    } catch (e) {}

    return null;
  }

  function queueDynamicTranslation(source) {
    const text = normalize(source);
    if (!shouldTranslateDynamically(text)) return;
    if (catalog.languages[language] && Object.hasOwn(catalog.languages[language], text)) return;
    pendingBatch.add(text);
    if (!batchTimer) {
      batchTimer = setTimeout(processPendingBatch, 60);
    }
  }

  async function processPendingBatch() {
    batchTimer = null;
    const items = [...pendingBatch];
    pendingBatch.clear();
    const activeLang = language;
    if (activeLang === 'en' || !items.length) return;

    let changed = false;
    for (const text of items) {
      if (catalog.languages[activeLang] && catalog.languages[activeLang][text]) continue;
      const translated = await fetchDynamicTranslation(text, activeLang);
      if (translated) {
        if (!catalog.languages[activeLang]) catalog.languages[activeLang] = {};
        catalog.languages[activeLang][text] = translated;
        saveToDynamicCache(activeLang, text, translated);
        changed = true;
      }
    }
    if (changed && language === activeLang) {
      refresh();
    }
  }

  function translate(source, code = language) {
    const text = normalize(source);
    if (code === 'en' || preserve.has(text)) return source;
    const dictionary = catalog.languages[code];
    if (!dictionary) return source;
    let translated = Object.hasOwn(dictionary, text) ? dictionary[text] : null;
    if (!translated) {
      for (const template of templates) {
        const match = text.match(template.regex);
        if (!match || !dictionary[template.source]) continue;
        translated = dictionary[template.source].replace(/\{\d\}/g, slot => {
          const value = match[template.slots.indexOf(slot) + 1];
          // Labels may themselves be translated; identifiers and amounts stay intact.
          return Object.hasOwn(dictionary, value) ? dictionary[value] : value;
        });
        break;
      }
    }
    if (!translated) {
      queueDynamicTranslation(source);
      return source;
    }
    return source.match(/^\s*/)[0] + translated + source.match(/\s*$/)[0];
  }

  function updateText(node) {
    if (!node.parentElement || node.parentElement.closest(ignored)) return;
    const richParent = node.parentElement.closest('[data-i18n-html],[data-i18n-source]');
    if (richParent && richOriginals.get(richParent)?.active) return;
    const current = node.nodeValue;
    let record = originals.get(node);
    // Async content updates become the new English source. Our own output does not.
    if (!record || current !== record.rendered) record = { source: current, rendered: current };
    const next = translate(record.source);
    if (current !== next) node.nodeValue = next;
    record.rendered = next;
    originals.set(node, record);
  }

  function updateAttributes(element) {
    if (element.closest(ignored.replace('textarea,', ''))) return;
    let records = attributeOriginals.get(element);
    if (!records) { records = {}; attributeOriginals.set(element, records); }
    for (const attribute of attributes) {
      if (!element.hasAttribute(attribute)) continue;
      const current = element.getAttribute(attribute);
      let record = records[attribute];
      if (!record || current !== record.rendered) record = { source: current, rendered: current };
      const next = translate(record.source);
      if (current !== next) element.setAttribute(attribute, next);
      record.rendered = next;
      records[attribute] = record;
    }
  }

  function updateRichText(element) {
    const current = element.innerHTML;
    let record = richOriginals.get(element);
    if (!record || current !== record.rendered) {
      record = { source: current, rendered: current, text: normalize(element.textContent) };
    }
    const explicitSource = element.getAttribute('data-i18n-source');
    const key = element.getAttribute('data-i18n-html');
    const entry = catalog.richText[key];
    const curated = !!entry && record.text === entry.text;
    record.active = curated || explicitSource !== null;
    let next = record.source;
    if (language !== 'en' && curated) next = entry[language];
    else if (language !== 'en' && explicitSource !== null) {
      const translated = translate(explicitSource);
      if (translated !== explicitSource) {
        const safe = document.createElement('span');
        safe.textContent = translated;
        next = safe.innerHTML;
      }
    }
    if (record.active && current !== next) element.innerHTML = next;
    record.rendered = element.innerHTML;
    richOriginals.set(element, record);
  }

  const observer = new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    queueMicrotask(() => { scheduled = false; refresh(); });
  });

  function refresh() {
    observer.disconnect();
    document.querySelectorAll('[data-i18n-html],[data-i18n-source]').forEach(updateRichText);
    const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) updateText(walker.currentNode);
    document.querySelectorAll('[placeholder],[aria-label],[title],[alt]').forEach(updateAttributes);
    observer.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...attributes, 'data-i18n-source'] });
  }

  function setLanguage(code, persist = true) {
    language = Object.hasOwn(catalog.languages, code) ? code : 'en';
    document.documentElement.lang = language;
    document.querySelectorAll('.language-select,.mobile-language-select').forEach(select => { select.value = language; });
    document.querySelectorAll('.language-code').forEach(label => { label.textContent = language.toUpperCase(); });
    if (persist) { try { localStorage.setItem('niks_language', language); } catch {} }
    refresh();
    document.dispatchEvent(new CustomEvent('niks:language-change', { detail: { language } }));
  }

  function savedLanguage() { try { return localStorage.getItem('niks_language') || 'en'; } catch { return 'en'; } }

  function sourceText(element) {
    if (!element) return '';
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let text = '';
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const record = originals.get(node);
      text += record && node.nodeValue === record.rendered ? record.source : node.nodeValue;
    }
    return text;
  }

  let liveVersion = null;
  let liveTimer;
  let liveRequest = null;

  async function fetchLive(url) {
    const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(3000) });
    if (!response.ok) throw new Error('Translation cache unavailable');
    return response.json();
  }

  function applyLive(data) {
    if (!data || typeof data.version !== 'string' || !data.languages) return;
    for (const code of Object.keys(catalog.languages)) {
      const incoming = data.languages[code];
      if (!incoming || typeof incoming !== 'object') continue;
      for (const [source, text] of Object.entries(incoming)) {
        if (typeof text === 'string' && text.trim()) {
          Object.defineProperty(catalog.languages[code], source, { value: text, enumerable: true, configurable: true, writable: true });
        }
      }
    }
    if (Array.isArray(data.preserve)) data.preserve.forEach(name => { if (typeof name === 'string') preserve.add(normalize(name)); });
    refresh();
    if (liveVersion !== null && liveVersion !== data.version) {
      document.dispatchEvent(new CustomEvent('niks:content-change'));
    }
    liveVersion = data.version;
  }

  function syncLive() {
    if (liveRequest) return liveRequest;
    clearTimeout(liveTimer);
    let pending = false;
    liveRequest = fetchLive(new URL('/api/translations', apiBase).href)
      .catch(() => fetchLive(new URL('data/locales/live.json', rootURL).href))
      .then(data => { pending = data.pending === true; applyLive(data); })
      .catch(() => { /* Keep the last successful dictionary while offline. */ })
      .finally(() => {
        liveRequest = null;
        liveTimer = setTimeout(() => {
          if (document.visibilityState === 'visible') syncLive();
        }, pending ? 3000 : 15000);
      });
    return liveRequest;
  }

  document.addEventListener('DOMContentLoaded', syncLive);
  window.addEventListener('focus', syncLive);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncLive(); });
  window.niksI18n = { setLanguage, refresh, translate, sourceText, syncLive, applyLive, preserveName, get language() { return language; } };
  document.addEventListener('change', event => {
    if (event.target.matches('.language-select,.mobile-language-select')) setLanguage(event.target.value);
  });
  window.addEventListener('storage', event => { if (event.key === 'niks_language' || event.key === null) setLanguage(savedLanguage(), false); });
  window.addEventListener('pageshow', () => setLanguage(savedLanguage(), false));
  document.addEventListener('DOMContentLoaded', () => setLanguage(savedLanguage(), false));
})();
