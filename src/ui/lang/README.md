# Adding a language

The development build loads the nine draft packs after strings.js. After the
feedback and question dictionaries load, localize.js binds each catalog to
the base data. A dotted path selects a static string. A suffix such as #2
identifies a literal fragment of a formatter. Keys beginning with @ are
shared words. Look up the surrounding English sentence in localize.js
before editing a fragment. Keep all interpolation, markup, identifiers,
equations and units intact. Never translate response IDs or answer indices.

Run `node tests/language_audit.cjs` from the project root. Check the bundled languages in Chrome with `python tests/multilingual_preview.py` and `python tests/locale_exams.py` after building the trainer. These browser tests require Playwright. Changing English formatters requires
reviewing their localized counterparts in localize.js as well.

See the [next-release language plan](../../../docs/roadmap/MULTILINGUAL_SUPPORT.md)
for target languages and review criteria.

The base dictionary is `AT.strings.en` in `src/ui/strings.js`. Questions, feedback
and some instrument text also live outside this dictionary. Use a localized
`partial` label for incomplete packs. To add a language:

1. Make a file here named after the language code, for example `de.js` or `fa.js`:

   ```js
   (function (root) {
     'use strict';
     root.AT.strings.de = {
       langName: 'Deutsch',     // shown in the language list on the Progress page
       code: 'de',              // the page's lang attribute
       dir: 'ltr',              // 'rtl' for Persian, Arabic or Hebrew
       guided: 'Geführt', bench: 'Labor', hard: 'Schwer',
       banner: { title: 'Justiert!' }
       // ... any other key of AT.strings.en, with the same name and shape
     };
   })(globalThis);
   ```

2. Copy keys from `strings.js` and translate the text. Keys you leave out stay in English, so a
   language can be added a part at a time. Some entries are small functions that put numbers into a
   sentence, for example ``line: (s, moves, par, time) => `Score ${s.total} of ${s.max} ...` ``: keep the
   function and translate only the words around the `${...}` parts. Lists (such as `prog.keys`) are
   replaced whole.

3. Run `python tools/build.py`. Every `.js` file in this folder is built in after `strings.js`.

4. Use the header or Progress settings to switch without restarting. The choice is kept
   in the browser. The language list only appears once there are two or more languages.

Physics symbols and units (λ, µm, mrad, mW) stay as they are in every language.
