# Contributing to OpticEZ

Thank you for your interest. OpticEZ is a public preview maintained by MR-AMJAD at https://github.com/MR-AMJAD/OpticEZ. Issues and pull requests are welcome; FEEDBACK.md says how to
report a scientific error so that it can be reproduced.

## Set up

Edit the files in `src/`, then build and test (the tests never rebuild; they check that `dist/` matches `src/` first):

```
python tools/build.py
python tools/build_python.py   # puts the built page into the Python package
pip install numpy scipy pyyaml
python tests/run_tests.py
```

## What a change needs

* **A test.** A change to the physics needs a test against an independent result: a closed-form case, a second
  calculation in the test, or a published value with its reference.
* **Engine and display stay apart.** Nothing in `src/engine/` may use the page (`document`, `window`, canvas,
  storage); the tests check this.
* **Offline, one file.** No network access, no external files at run time, no new library without discussion
  in an issue first.
* **Words in `src/ui/strings.js`.** A translation is one file in `src/ui/lang/`, see the README there.
* **Instruments come from the engine.** A picture or reading must be calculated from the engine's numbers for that
  instrument; no decorative data, and nothing that reveals the hidden start in Bench, Hard or Exam.
* **Privacy.** No telemetry, no automatic requests, nothing personal in a feedback report without the person's choice.
* **Redistributable parts only.** No vendor CAD, data sheets or anything you may not share under the MIT licence.

* **The Python package stays a launcher.** No optics in Python, no dependency, no network; `python tests/install_check.py
  PYDIST` checks a built wheel and source distribution in new environments, and `tests/launcher_cases.py` that the launcher
  never replaces a file it cannot identify by its SHA-256.

## Pull requests

Describe what changed and why, how it was tested, and in which browser. Keep a pull request to one topic. Add a
line to `CHANGELOG.md` under "Unreleased".

## Licence

By contributing you agree that your contribution is licensed under the MIT licence of this repository.
