# Third-party notices

OpticEZ is MIT-licensed (see LICENSE, "Copyright (c) 2026 MR-AMJAD"). The standalone file
`dist/AlignmentTrainer.html` carries the OpticEZ licence and the three.js notice in a comment at its
top (the same file is inside the Python package), and both can be read in the app (Progress page, "About OpticEZ and licences").

| Component | Where | Version | Licence | Notes |
|---|---|---|---|---|
| three.js | `src/vendor/three.min.js` (bundled into the HTML) | r188 | MIT, Copyright © 2010-2026 three.js authors | Full text in `src/vendor/three-LICENSE.txt`. Includes GLTFLoader and OrbitControls from three.js `examples/jsm` (same licence). How the bundle was made: `tools/vendor_three.md`, `tools/three_entry.js`. |
| 3D bench parts | `src/ui/hardware.js`, `src/ui/optomech.js` (generated in the page from code) | made for OpticEZ | MIT (OpticEZ) | Generic geometry written for OpticEZ from typical published dimensions of each kind of part (docs/MECHANICAL_MODELS.md). No vendor CAD, meshes, logos or measured product data. Since rc.3 no model file is embedded. |
| Blender / bpy | rc.1 and rc.2 only (`tools/blender/`, kept for reference), not used by rc.3, not distributed | 5.3.1 | GPL-2.0-or-later (Blender) | |
| Fonts | none bundled | | | The page uses the system font stacks of docs/TYPOGRAPHY.md (Segoe UI, Consolas, Cambria Math, with generic fallbacks); no font is downloaded. |
| Python, NumPy, SciPy | tests and validation only, not distributed | see docs/BUILD_MANIFEST.json | PSF, BSD-3-Clause | |
| Hatchling, build | building the Python package only, not distributed and not needed to run it | see pyproject.toml | MIT | |
| Node.js | validation scripts only, optional (they also run in the test browser), not distributed | 22 | MIT | |

Physics formulas follow the textbooks cited in `docs/PHYSICS_REFERENCE.md`; no text or figures from
them are reproduced.
