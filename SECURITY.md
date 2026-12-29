# Security policy

## Supported versions

| version | supported |
|---|---|
| 0.9.x | yes |
| 1.0.0-rc.x | no: internal development builds, never published |

## Reporting a vulnerability

Please do not open a public issue. Use the private reporting of the repository:
https://github.com/MR-AMJAD/OpticEZ/security/advisories/new (*Security*, then *Report a vulnerability*). Describe the problem, how to reproduce it and the version you used. You should get an
answer within 14 days.

## Scope

OpticEZ is one HTML file that runs in the browser. It makes no network connections and keeps only its settings
and results in the browser's local storage. The Python package only copies that file to
a folder of the user and opens it in the browser; it replaces nothing there but a page that it put there itself and
that is unchanged (SHA-256). The page itself, the CSV export and the feedback reports (JSON, CSV,
copied text, pictures) are in scope, in particular anything that could put personal data into a report without
the person seeing it, or make the page send anything over the network.
