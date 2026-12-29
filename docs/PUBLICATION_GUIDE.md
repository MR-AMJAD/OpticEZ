# Publishing OpticEZ: guide for the maintainer

How a version is published. The decision to publish belongs to the owner, each time.

## What the public repository contains

Exactly the contents of `OpticEZ_<version>_public.zip` (made by `tools/make_packages.py` from an explicit
list): the standalone page in `dist/`, the sources in `src/`, the Python launcher in `python/` with `pyproject.toml`, the
tests, the tools, the documents and screenshots in `docs/`, the issue forms and two workflows in `.github/`, and the
documents at the top. Working notes, review material, logs and backups are not in it; `tools/verify_release.py` checks
this.

## The order

1. [RELEASE_PROCEDURE.md](RELEASE_PROCEDURE.md) up to and including the owner's authorisation.
2. The contents of the public ZIP are committed to `main` and pushed. In the repository settings: Issues on, private
   vulnerability reporting on. The *tests* workflow must pass on GitHub before anyone says it passes.
3. The tag `v<version>` on that commit, and a GitHub release marked as a pre-release, with the standalone HTML, the wheel,
   the source distribution and a list of their SHA-256 values. The release starts no upload to PyPI.
4. PyPI, by hand, through the workflow *publish to PyPI* (below).
5. An installation from PyPI in a clean environment on another computer. Only after that may any text or film show
   `pip install OpticEZ` as something that was done.

The public documents are written so that they are true before and after the upload: they give the commands, and say what
to do if `pip` finds no package. Nothing in them has to be changed at publication.

## Where the address stands

| File | What |
|---|---|
| `src/ui/owner_settings.js` | `repository: 'MR-AMJAD/OpticEZ'`: the Feedback preview's button "Open the issue form on GitHub" |
| `CITATION.cff` | `repository-code` |
| `pyproject.toml` | `[project.urls]` |
| `python/README_PYPI.md`, `README.md`, `QUICK_START.md`, `RELEASE_NOTES.md`, `FEEDBACK.md`, `PRIVACY.md`, `SECURITY.md`, `CONTRIBUTING.md` | links |
| `.github/ISSUE_TEMPLATE/config.yml` | the private route for security problems |

Test group 60 fails if a public file names another one. A changed address changes the page, so the page is built and
everything is tested again.

## PyPI with trusted publishing

`.github/workflows/publish-pypi.yml` never starts by itself, not from a push, a tag, a pull request or a release: a
maintainer runs it by hand on the release tag, types the version, and a reviewer approves the upload. PyPI then accepts
a short-lived identity of that workflow; no password or token exists. Set up once:

1. On PyPI, with two-factor authentication on the account: *Your projects*, *Publishing*, *Add a new pending publisher*:
   project `OpticEZ`, owner `MR-AMJAD`, repository `OpticEZ`, workflow `publish-pypi.yml`, environment `pypi`.
   **A pending publisher does not reserve the name.** The project exists only after the first upload.
2. On GitHub: *Settings*, *Environments*, new environment `pypi`, with the owner as required reviewer and deployment
   limited to tags `v*`. Without the required reviewer the upload would follow the build without a stop.
3. *Actions*, *publish to PyPI*, *Run workflow*, on the tag `v<version>`, the version typed. Compare the SHA-256 values in the
   run's summary with those of the release, then approve.

A version uploaded to PyPI can never be replaced, not even after deleting it. If something is wrong, *yank* it and publish
the next number.

## What the application does with the address

The Feedback preview shows "Open the issue form on GitHub", with the note that GitHub issues may be publicly visible.
Pressing it opens the empty issue form in a new tab. The application sends nothing and attaches nothing: the person
pastes the copied report and submits it themselves.
