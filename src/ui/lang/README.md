# Adding a language

All the words on screen are in `src/ui/strings.js`, in the object `AT.strings.en`. To add a language:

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

4. Open the app, press P for the Progress page, and pick the language under Settings. The choice is kept
   in the browser. The language list only appears once there are two or more languages.

Physics symbols and units (λ, µm, mrad, mW) stay as they are in every language.
