# OpticEZ release checklist

Nothing is published without the owner's explicit authorisation. Before any release:

## Build and tests
- [ ] `python tools/build.py`, then `python tools/verify_build.py` reports "identical"; `python tools/build_python.py`, then
      `python -m build --outdir pydist` and `python tests/install_check.py pydist` with 0 failures.
- [ ] `python tests/run_tests.py` passes, in full and in one run, on every machine a result is claimed
      for; its summary says "full run", 0 skipped, 0 crashed. Keep the log from tests/logs/; results of
      partial reruns are reported as such, never added to a full run.
- [ ] On a PC with a graphics card: `OPTICEZ_GPU=1 python tests/run_tests.py 29` (frame timing judged).
- [ ] Validation scripts (group 30 runs them all): `python tools/validation/independent_refs.py`,
      `python tests/full_coverage.py` (6,096 of 6,096) and, with `python tests/run_js.py` or Node.js,
      `solver.js`, `regressions_rc2.js`, `light_path.js` and `properties.js` in tools/validation.
- [ ] Open the HTML from disk in Chrome and Edge (and Firefox, Safari where available; say which were not tried);
      play one level; no console errors.

## Content
- [ ] Version in `src/engine/config.js` (AT.VERSION), CHANGELOG.md, CITATION.cff, README, RELEASE_NOTES, `python/opticez/__init__.py` agree.
- [ ] `src/ui/owner_settings.js`: `repository` is the real `owner/name`; rebuild and test after changing it (groups 36,
      37, 57 and 60 check it).
- [ ] SCIENTIFIC_VALIDATION.md and *About the physics* carry this version's results.
- [ ] README states the validation status honestly (simulation only; no human play test yet unless
      docs/PLAYTEST_RESULTS.md exists); CI is not claimed to pass before it has run on GitHub.
- [ ] LICENSE and THIRD_PARTY_NOTICES.md current; the notices appear at the top of the HTML and on
      the Progress page.
- [ ] README screenshots (docs/screenshots/) made from the release build.

## Keep out of the public repository
- [ ] `docs/review/`, `docs/revision/` working files, review ZIPs, PC logs, `tests/screenshots/`,
      `tests/last_run.json`, backups (see .gitignore and tools/make_packages.py, which builds the
      public-release candidate ZIP from an explicit list).

## Publishing (when approved)
- [ ] Follow docs/PUBLICATION_GUIDE.md.
