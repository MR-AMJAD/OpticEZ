# How src/vendor/three.min.js was made

The 3D view uses three.js. Browsers will not load module files from a double-clicked HTML file, so the parts
the view needs are bundled once into a plain script, which `tools/build.py` copies into the single HTML file.
This only needs repeating to update three.js. It needs Node.js, which playing or building the app does not.

```
npm install three@0.188.0 esbuild
npx esbuild tools/three_entry.js --bundle --format=iife --minify --legal-comments=inline --outfile=three.iife.js
```

Then put the two-line header from the current `src/vendor/three.min.js` on top of `three.iife.js` and save it
as `src/vendor/three.min.js`. three.js is MIT licensed; its licence text is kept in `src/vendor/three-LICENSE.txt`.
To use another part of three.js in the view, add it to both lists in `tools/three_entry.js`.
The bundle includes GLTFLoader, which reads the embedded Blender parts (`src/models/opticez.glb`).
