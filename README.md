# OpticEZ — Interactive Optical Alignment Laboratory

Choose English, French, German, Spanish, Simplified Chinese, Japanese, Korean, Persian, Arabic or Urdu in the trainer. Translations are preliminary and await specialist review. Use English to check unfamiliar terminology.

In Level 7 Guided mode, expand the fiber back-reflection panel to compare bare and coated facets with optional isolation. This illustrates optical power returning in the launch mode. It does not predict laser instability. The alignment model, scoring and completion criteria are unchanged.

[Open in your browser](https://mr-amjad.github.io/OpticEZ/) or use the offline version. Visiting the hosted page contacts GitHub. Progress may differ between hosted and local copies.

OpticEZ is an interactive, physics-based optical alignment simulator for students, instructors and optical engineers.
It provides thirteen optical experiments in a virtual laboratory that runs offline in a web browser.

**Two ways to use it.** Both give the same application, which runs on your computer, in your browser:

1. **One file, no Python:** download `OpticEZ_0.9.1.html` from the [releases page](https://github.com/MR-AMJAD/OpticEZ/releases) and open it in
   Chrome or Edge.
2. **With Python:**

   ```
   pip install OpticEZ
   ```
   ```
   opticez
   ```

   The first command installs, once. The second starts the application, every time.

**Version 0.9.1, Public Preview** · MIT licence · simulation only: checked against independent numerical references, not
yet compared with laboratory measurements or tested with learners

![Level 9, a Mach-Zehnder interferometer: the 3D bench, the interference camera and the far card](docs/screenshots/level09_mach_zehnder.png)

> **Status of this release: OpticEZ 0.9.1, Public Preview**.
> OpticEZ is an educational optical alignment simulator. It uses documented physical models and
> approximations, and its numerical calculations have been checked against independent references. It has not yet
> been experimentally compared with a complete physical optical bench, and human learning effectiveness has not yet
> been established. Scoring and star thresholds are provisional. Automated expert solvability does not establish human
> usability. The reviews so far were AI-assisted, which is not academic peer review. OpticEZ does not replace
> institutional laser safety training or supervised laboratory instruction, and completing it does not establish
> that anyone is qualified to operate a real laser system independently.

## What it does

OpticEZ puts you in front of a laser bench and lets you align it the way you would in a lab: with the knobs of
kinematic mounts that have backlash, cross-talk and a limited screw travel, a card you can put anywhere in the beam,
a beam block, and the instruments a real setup uses. Every instrument picture and reading is calculated from the
optical model at that moment: beam profiler cameras, a power meter, an interference camera, a cavity scan, a
polarimeter, diffraction orders. An expert strategy plays the same start, so your moves can be compared with it.

**Who it is for:** students before or beside a first optics lab; university instructors who want a safe, repeatable
alignment exercise; laboratory training staff preparing people for a supervised lab; optical engineers and researchers
who want to look at how the models behave or report where they disagree with a real bench.

## Why

Alignment is learned by repetition: turn a mirror and the spot moves on both targets, correct one and the other drifts.
A real bench for that is expensive, often booked and needs supervision. OpticEZ gives a place to practise the
reasoning (which knob, which instrument, in which order) before or beside a real laboratory. Whether people learn
alignment with it has not been studied yet.

## The thirteen experiments

| Level | Experiment | What you learn |
|---|---|---|
| 1 | Two-pinhole beam walk | Walking a beam onto two irises with two mirrors |
| 2 | Height and levelling | Beam height and a level beam over the table |
| 3 | Lens centring and tilt | Centring a lens without steering the beam (back-reflection, beam camera) |
| 4 | Telescope collimation | Lens spacing for a collimated beam (shear plate) |
| 5 | 4f relay | Imaging a galvo pivot onto a pupil |
| 6 | Objective aperture | Filling an objective's back aperture, centred and square (focal spot camera) |
| 7 | Fiber coupling | Coupling into a single-mode fiber with a power meter only |
| 8 | Michelson interferometer | Overlapping two arms until wide fringes appear |
| 9 | Mach-Zehnder | Overlapping two paths in near and far planes |
| 10 | Spatial filter | Lens and pinhole for a clean Gaussian beam |
| 11 | Fabry-Perot cavity | Mode matching into a cavity (scan and mode camera) |
| 12 | Waveplates and PBS | Setting polarisation with half- and quarter-wave plates |
| 13 | AOM double pass | Bragg angle and a cat's eye retro-reflector |

Each level has an Optics panel for beam size, wavelength, mounts and the level's own parts.

## Four training modes

| Mode | What it does |
|---|---|
| **Guided** | a coach names the knob to turn |
| **Bench** | no coach; the instruments and your own plan |
| **Hard** | mounts settle and drift while you work |
| **Exam** | no hints, no beam drawn, questions at the end |

| | |
|---|---|
| ![Level 1](docs/screenshots/level01_beam_walk.png) | ![Level 8](docs/screenshots/level08_michelson.png) |
| ![Level 11](docs/screenshots/level11_fabry_perot.png) | ![Level 12](docs/screenshots/level12_waveplates_pbs.png) |

All thirteen, instrument close-ups, the feedback windows and the phone layout: [docs/screenshots](docs/screenshots/).

## Install

The application is one HTML file. The Python package is a convenient way to get that file and to open it; it contains
no optics of its own. Once the application is on your computer, both ways work without an internet connection.

### Method 1: the standalone file

1. Download `OpticEZ_0.9.1.html` from the [releases page](https://github.com/MR-AMJAD/OpticEZ/releases).
2. Open it in Chrome or Edge (double-click it, or drag it into a browser window).

No Python, no installation, no account. To remove it, delete the file. In the source folder the same file is
[`dist/AlignmentTrainer.html`](dist/AlignmentTrainer.html).

### Method 2: with Python

**Install it once.** Python 3.9 or newer; no other package is needed:

```
pip install OpticEZ
```

**Start it whenever you want:**

```
opticez
```

The application opens in your default web browser. If one of these commands is not found, use the longer forms:

```
python -m pip install OpticEZ
python -m opticez
```

If `pip` finds no package of that name, install the wheel from the [releases page](https://github.com/MR-AMJAD/OpticEZ/releases)
(`pip install opticez-0.9.1-py3-none-any.whl`) or use Method 1.

| Command | What it does |
|---|---|
| `opticez` | opens the application in your default web browser |
| `opticez --no-open` | prepares the page and shows its path and address, without opening a browser |
| `opticez --list` | shows the names of the thirteen experiments |
| `opticez --version`, `opticez --help` | version, help |
| `pip install --upgrade OpticEZ` | installs the newest version; the next `opticez` opens it |
| `pip uninstall OpticEZ` | removes the package; the folder below stays until you delete it |

The command ends after the browser has opened. Nothing keeps running and nothing is sent.

### Files that the command keeps, and what it never does

`opticez` keeps two files in one folder of your user account: the page `OpticEZ.html` and a small record,
`OpticEZ.install.json`, with the SHA-256 of the pages it has put there. The folder is `%LOCALAPPDATA%\OpticEZ` on
Windows, `~/Library/Application Support/OpticEZ` on macOS and `~/.local/share/opticez` on Linux;
`opticez --no-open` shows it. To use another folder, set the environment variable `OPTICEZ_HOME`.

A file is replaced only when its content is exactly a page that the command put there itself. If you edited the page,
or if another file has that name, the command changes nothing, opens nothing, ends with an error status and says what
you can do: move that file away, or choose another folder with `OPTICEZ_HOME`.

### Your results

Results are kept by the browser, in the profile you used, not in the HTML file, the package or the folder above.
Another browser, another profile, a private window or cleared site data starts empty, and some browsers keep results
per file address, so a page moved to another folder may start empty there. **Progress**, *Export CSV* keeps a copy.

### From the source

`python tools/build.py` joins the sources into the page (Python standard library only). `pip install .` in the source
folder installs the launcher from it.

## Quick start

1. Open OpticEZ. It starts on Level 1, the two-pinhole beam walk. Choose **Guided**.
2. Turn the knob that the coach names: drag it, use its arrow buttons, or press 1 to 5 and the arrow keys.
3. Watch the two irises on the right. When both spots are inside their tolerance, take your hands off for the hold time.
4. Read the result, then **Explain** to compare your moves with the expert's. Go on to **Bench**.

More: [QUICK_START.md](QUICK_START.md). For a class: [INSTRUCTOR_GUIDE.md](INSTRUCTOR_GUIDE.md).

## Supported browsers

| Browser | Status |
|---|---|
| Chrome (Windows 11) | Tested: complete automated suite on the graphics card, with software WebGL and with WebGL off |
| Edge (Windows 11) | Tested: complete automated suite on the graphics card |
| Firefox | **Not tested** (not available on the test machine); not claimed to work |
| Safari, macOS and iOS | Not tested |
| Phones and tablets | Layout tested by emulating phone and tablet screens in Chrome; **no physical device tested** |

WebGL is needed for the 3D bench; without it the page says so and shows the top view, where every experiment can be played.

## Scientific foundation

Paraxial Gaussian beams with ABCD matrices; exact power through round apertures; mirror reflection in 3D;
exact Gaussian overlap for fiber coupling; FFT focal spots; the focal field of a rippled beam on a pinhole;
Hermite-Gauss decomposition for cavity mode matching; Jones calculus with a finite-extinction splitter; Bragg
diffraction and a cat's eye double pass. The models, assumptions and references are in *About the physics* inside
the app, in [docs/PHYSICS_REFERENCE.md](docs/PHYSICS_REFERENCE.md) and in [MODEL_LIMITATIONS.md](MODEL_LIMITATIONS.md).

## Validation results

From [SCIENTIFIC_VALIDATION.md](SCIENTIFIC_VALIDATION.md), for this version:

* 35 independent reference calculations (NumPy and SciPy, mostly by another formulation): all within their tolerances.
* 6,096 benches, every optics setting on every difficulty, each solved by the expert.
* Obstruction checks: a card before, between and after every component, on every light path; each instrument goes
  dark or stays lit as the light path says.
* The engine gives the same numbers as the internal development builds 1.0.0-rc.2 to 1.0.0-rc.6.1 (1,404 benches of
  solver results, 468 benches played to the end).
* The complete automated suite ran on this version's page: 908 checks in Chrome and Edge (graphics card) and in
  Chrome with software WebGL, 868 with WebGL turned off (checks of the 3D view not applicable). Every check of the application
  passed; one check of a maintainer's tool failed, was corrected and passed when repeated (SCIENTIFIC_VALIDATION.md, section 2).

**Not established:** agreement with laboratory measurements and learning effectiveness. The reviews so far were
AI-assisted; they are not peer review. Difficulty levels, par and star thresholds are provisional, from simulated
players.

## Known limitations

Scalar paraxial optics; no Fresnel rings behind iris edges; typical mount values, not a product's; fixed camera
exposure (the Level 6 focal camera and the Level 11 mode camera adjust theirs, and say so); far cards add the two interferometer beams without interference; the cavity shows mode powers, not a
time-resolved signal; weak-interaction Bragg formula. The full list: [MODEL_LIMITATIONS.md](MODEL_LIMITATIONS.md); what has not been tested or established:
[KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md).
OpticEZ does not replace laser safety training or supervised laboratory instruction.

## Report a scientific error, give feedback

Press **Feedback** in the app. Choose *Scientific or physics error*, describe what you saw and what physics leads you
to expect, include *Experiment configuration and reproduction details*, look at the preview and save or copy the report. Your report stays
on your computer until you choose to share it. Nothing is sent by the
app. The place for reports is the [issues page](https://github.com/MR-AMJAD/OpticEZ/issues), which is public;
[FEEDBACK.md](FEEDBACK.md) says how, [PRIVACY.md](PRIVACY.md) what a report can contain.
Instructors: [INSTRUCTOR_GUIDE.md](INSTRUCTOR_GUIDE.md).

## Contribute

[CONTRIBUTING.md](CONTRIBUTING.md): build, test, and what a change needs (a physics change needs an independent
test). Security: [SECURITY.md](SECURITY.md). Cite: [CITATION.cff](CITATION.cff).

## How it is built

* `src/engine/`: the physics, the knobs, scoring, the expert strategies and explain mode, in plain
  JavaScript with no display code. A front end calls `AT.createBench({ level, difficulty, seed })`,
  sends `turn`, `setCard`, `setBlocked` and the like, and reads plain numbers back. The same files
  run in Node.js (`tests/engine_node.js`) or, without it, in the test browser (`tests/run_js.py`).
* `src/ui/`: the browser front end. Every word on screen is in `strings.js` (questions in
  `questions.js`, the feedback and About words in `strings_feedback.js`); a translation is one file in `src/ui/lang/`. `scene.js` draws the 3D bench with three.js; `instruments.js` draws every instrument from the engine's numbers; `feedback.js` and `about.js` are the Feedback and About windows; `layout.js` arranges the page (docs/UI_DESIGN.md, docs/TYPOGRAPHY.md).
* `src/ui/hardware.js`, `src/ui/optomech.js`: the bench parts (mirror mounts, lens and fiber mounts, stages, posts,
  instruments), generated in code; `src/ui/scene.js` builds each level's bench from them (docs/MECHANICAL_MODELS.md).
* `python/opticez/`: the Python launcher around the finished page (`tools/build_python.py` puts the page into it).
* `python tools/build.py` joins everything into `dist/AlignmentTrainer.html` and writes
  `docs/BUILD_MANIFEST.json` (SHA-256 of every input and of the output);
  `python tools/verify_build.py` checks a rebuild is byte for byte the same.

## Tests

```
pip install numpy scipy pyyaml # Node.js is not needed
python tests/run_tests.py      # all groups; or only some: python tests/run_tests.py 35 36
```

908 checks in 60 groups in headless Chrome or Edge (about 13 minutes with a graphics card). Set `BROWSER_PATH` for Edge,
`OPTICEZ_GPU=1` for the graphics card, `OPTICEZ_WEBGL=0` to run with WebGL turned off (checks of the 3D view
are then listed as not applicable, not as passed), and `OPTICEZ_RUN_NAME` to name
the log files in `tests/logs/` (each log names the page's SHA-256, the browser, the mode and the folder):
`dist/` against the sources first, the optics against independent calculations, all 6,096 benches, the card and the
block at every place on every beam path, physical and scoring properties, the instruments against the engine, the
feedback system (what a report includes, lines taken out staying out in every export, pictures reaching only
their own report and always shown in the preview before they are exported, removal of personal details, Exam limits, no network), completion on the simulation's own clock, the
interface at laptop and phone sizes with every diagram label's drawn box checked, the 3D beam geometry, keyboard use and offline behaviour. What this does and does not establish:
[docs/VALIDATION_REPORT.md](docs/VALIDATION_REPORT.md).

The Python package has its own check, which installs the built wheel and source distribution into new environments:

```
pip install build
python -m build --outdir pydist
python tests/install_check.py pydist
```

The results in this document come from one Windows PC. What GitHub's own machines report for the included workflows is on
the [Actions page](https://github.com/MR-AMJAD/OpticEZ/actions).

## Cite

If you use OpticEZ in teaching or research, cite it with the details in [CITATION.cff](CITATION.cff) (title, version,
licence): MR-AMJAD, *OpticEZ* (version 0.9.1), 2026, software, https://github.com/MR-AMJAD/OpticEZ. GitHub's "Cite this repository" box uses that file.

## Laser safety

OpticEZ does not replace institutional laser safety training or supervised laboratory instruction. Completing it does
not establish that anyone is qualified to operate a real laser system independently. Nothing on the screen is a guide
to the eyewear, enclosures or procedures a real laser needs.

## Licence

MIT, see [LICENSE](LICENSE). three.js keeps its own MIT notice (`src/vendor/three-LICENSE.txt`); both notices are
inside the HTML file. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
