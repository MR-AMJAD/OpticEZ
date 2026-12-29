# OpticEZ release procedure

For 0.9.0 and later versions. Each step says what to run and what must be true before the next one. Paths are relative
to the source folder. Nothing is published before step 12.

1. **Repository**: `MR-AMJAD/OpticEZ`. If it ever moves, the address changes in the places that
   [PUBLICATION_GUIDE.md](PUBLICATION_GUIDE.md) lists.
2. **Version**: `AT.VERSION.app` in `src/engine/config.js` and `__version__` in `python/opticez/__init__.py`. The physics,
   scoring and level numbers stay unless the engine changed. A version that was ever published is never used again.
3. **Documents**: CITATION.cff, CHANGELOG.md, RELEASE_NOTES.md, README.md, `python/README_PYPI.md`, QUICK_START.md,
   PRIVACY.md, FEEDBACK.md, INSTRUCTOR_GUIDE.md, KNOWN_LIMITATIONS.md, MODEL_LIMITATIONS.md, SCIENTIFIC_VALIDATION.md.
   Test groups 57 and 59 name the version they expect. Write them so that they are true before and after the upload.
4. **Build**: `python tools/build.py`, `python tools/build_python.py`; `python tools/verify_build.py` must say "identical".
5. **Performance records** of the final page: `python tools/measure_performance.py --mode gpu` in Chrome and in Edge, then
   `--mode software` and `--mode nowebgl`.
6. **Complete tests**: `OPTICEZ_GPU=1 python tests/run_tests.py` in Chrome and in Edge (`BROWSER_PATH`),
   `python tests/run_tests.py` (software WebGL) and `OPTICEZ_WEBGL=0 python tests/run_tests.py`. 0 failed, 0 skipped,
   0 crashed. Keep every log, failed runs too.
7. **Engine**: `python tools/engine_compare.py out.json dist/AlignmentTrainer.html PREVIOUS.html`; the solver and played
   digests must be equal unless a change of the physics was intended and tested.
8. **Python package**: `python -m build --outdir pydist`, `python -m twine check --strict pydist/*`,
   `python tests/install_check.py pydist`.
9. **Packages**: `python tools/make_packages.py OUTDIR`. Unpack the public ZIP into an empty folder and run the complete
   suite there.
10. **Checksums**: SHA-256 of every release file in `SHA256SUMS.txt`, then `python tools/verify_release.py OUTDIR`
    (its first lines say which folders it expects).
11. **The owner's explicit authorisation**, naming the repository, the tag and the files.
12. **Publish**: repository, tests on GitHub, tag and pre-release, then PyPI ([PUBLICATION_GUIDE.md](PUBLICATION_GUIDE.md)).
13. **Check from outside**: download the HTML and install from PyPI on another computer, compare the SHA-256, finish Level 1.
