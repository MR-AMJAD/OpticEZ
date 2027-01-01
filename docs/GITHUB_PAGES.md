# OpticEZ browser preview

The local build runs without an application backend. The hosted version would contact GitHub for the page. Do not assume that browser storage or progress transfers between a local file and a hosted site. Keep the downloadable file and pip launcher available.

## Local rehearsal

From the source directory, run `python tools/stage_pages.py`. It builds only `build/pages/OpticEZ/index.html` from the same sources as the offline page. It leaves dist and Python resources untouched. For interactive testing run `python -m http.server 8000 --bind 127.0.0.1 --directory build/pages` and open http://127.0.0.1:8000/OpticEZ/ . Stop the server with Ctrl+C.

Run `python tests/pages_local.py` with Chrome and Playwright. This starts a temporary loopback server, compares the response bytes, exercises all 13 Guided experiments and ten languages, checks persistence after reload and downloads a local JSON report with an attached screenshot. It checks requests in the test browser context in both WebGL modes. No CAD importer exists yet. Repeat network checks with model files when import is implemented.

## Maintainer deployment checks

The local workflow has no automatic trigger. Manual runs default to staging only. Public deployment requires an explicit deploy input on the default branch, a byte match with dist/AlignmentTrainer.html and the github-pages environment. Never replace the baseline simply to pass this check.

After explicit publication approval, review the release diff and full test results, configure GitHub Pages for GitHub Actions, protect the environment and run the manual workflow on the approved default branch. Check the actual returned URL in a fresh browser before sharing it. Recheck downloads, privacy, reload, mobile layout, languages and fallback. GitHub Actions, hosting headers and the live address cannot be verified by this local rehearsal.
