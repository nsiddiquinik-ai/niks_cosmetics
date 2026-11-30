# NikS Cosmetics
Frontend website for NikS Cosmetics.

## Storefront languages

English, Tamil, Telugu, Hindi, Bengali and Marathi share `js/localization.js`.
The controller translates text and accessible labels, watches asynchronously
rendered content, synchronizes both language selectors, and restores the current
English source when switching back. It leaves inputs and customer reviews alone.
Cart records retain English source copy rather than the displayed translation.

Translations are bundled in `js/translations.js`; shoppers do not contact an
external translation service. `data/locales/legacy.json` retains the original
curated copy and formatted headings. Additional public copy was machine translated;
review wording in `data/locales/overrides.json` when refining a language.

After adding or changing public copy, run `python scripts/build-translations.py`.
The build extracts HTML, storefront script and `data/*.json` copy, reuses cached
translations, fetches only missing public strings, and rebuilds the bundle.
New admin-entered wording needs the same translation refresh before release;
unknown text remains the source text. Do not put customer or private data into
translation source files. The builder requires network access only for missing
strings. Increment the translation asset version when publishing refreshed copy.

Run `python serve.py` and open `/tests/localization.html` for browser regression
checks covering every language, delayed content, placeholders, formatted headings,
cart amounts, source restoration, and mobile/desktop selector synchronization.
