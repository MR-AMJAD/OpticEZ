# OpticEZ 0.9.1, Public Preview: release notes

Choose English, French, German, Spanish, Simplified Chinese, Japanese, Korean, Persian, Arabic or Urdu in the trainer. Translations are preliminary and await specialist review. Use English to check unfamiliar terminology.

In Level 7 Guided mode, expand the fiber back-reflection panel to compare bare and coated facets with optional isolation. This illustrates optical power returning in the launch mode. It does not predict laser instability. The alignment model, scoring and completion criteria are unchanged.

[Open in your browser](https://mr-amjad.github.io/OpticEZ/) or use the offline version. Visiting the hosted page contacts GitHub. Progress may differ between hosted and local copies.

> **Status of this release: OpticEZ 0.9.1, Public Preview**.
> OpticEZ is an educational optical alignment simulator. It uses documented physical models and
> approximations, and its numerical calculations have been checked against independent references. It has not yet
> been experimentally compared with a complete physical optical bench, and human learning effectiveness has not yet
> been established. Scoring and star thresholds are provisional. Automated expert solvability does not establish human
> usability. The reviews so far were AI-assisted, which is not academic peer review. OpticEZ does not replace
> institutional laser safety training or supervised laboratory instruction, and completing it does not establish
> that anyone is qualified to operate a real laser system independently.

**0.9.0 is the first public version.** Repository: https://github.com/MR-AMJAD/OpticEZ

## What OpticEZ is

An interactive optical alignment laboratory in your web browser: thirteen experiments on a 3D laser bench, from walking
a beam through two irises to fiber coupling, interferometers, a Fabry-Perot cavity, waveplates and an AOM double pass.
You align with the knobs of kinematic mounts (backlash, cross-talk, limited travel) and read instruments calculated from
the optical model. Four training modes: Guided, Bench, Hard and Exam.

## Get it

* **One file:** `OpticEZ_0.9.1.html` from https://github.com/MR-AMJAD/OpticEZ/releases, opened in Chrome or Edge. No Python, no installation.
* **With Python:** `pip install OpticEZ` installs it, `opticez` starts it. No other packages are needed.
* **Source:** the repository, with the tests and the validation scripts.

All three hold the same page, byte for byte; its SHA-256 is in `SHA256SUMS.txt` and in `docs/BUILD_MANIFEST.json`.

## In this version

* Thirteen experiments, each with its own instruments and optics settings.
* A coach in Guided, a comparison with an expert's moves, progress with CSV export and an instructor report.
* *About the physics*: models, assumptions, methods, limits, checks and references, inside the application.
* A feedback window that prepares a report on your computer. Nothing is sent by the application.
* Works without WebGL (top view) and at phone sizes (checked by emulation).

* The `opticez` command replaces only a page that it put there itself, recognised by its SHA-256. A page you edited, or
  another file of that name, is left alone, with a message that says what to do.

## About the version number

Before this release the builds were numbered 1.0.0-rc.1 to 1.0.0-rc.6.1. That was internal development numbering; none
of them was published. 0.9.0 begins the public series. Its optical engine is that of 1.0.0-rc.6.1, unchanged. Results
saved by those builds are still read. CHANGELOG.md has the details.

## What is known and what is not

* Checked: the optics against 35 independent numerical calculations, every optics setting solvable by a simulated expert
  (6,096 benches), every instrument going dark or staying lit as the light path says, the 3D beam against the engine.
* **Not established:** agreement with laboratory measurements, and whether people learn alignment with it. Difficulty,
  par and star thresholds are provisional, set from simulated players.
* Browsers: tested in Chrome and Edge on Windows 11. Firefox, Safari, macOS, Linux, physical phones and screen readers
  are **not tested**. The Python package was tested on Windows 11 only.
* The reviews so far were AI-assisted; they are not peer review (KNOWN_LIMITATIONS.md).
* OpticEZ does not replace laser safety training or supervised laboratory instruction.

## Please tell us

Scientific inaccuracies, differences from what you see on a real bench, and ideas for teaching are especially welcome:
https://github.com/MR-AMJAD/OpticEZ/issues (public), or see FEEDBACK.md.
