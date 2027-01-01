# Privacy

This describes OpticEZ 0.9.1, the page and the Python package.

Opening the hosted version requests the page from GitHub Pages. GitHub receives ordinary web request information such as your IP address. Local storage is shared with other pages on the same origin. Use the downloaded version to run offline.

OpticEZ is one HTML file that runs in your browser. It has no account, no telemetry, no analytics, no tracking, no
automatic network requests, no uploads and no third-party scripts or remotely loaded files. The automated tests
watch the browser's network traffic while the app runs, including while a feedback report is made, and fail if a
request leaves the page.

## What stays in your browser

The browser keeps, in its local storage:

* your finished attempts (level, difficulty, start number, optics, score and its parts, stars, moves, time and the
  versions of the app), used by the Progress page, the CSV export and the instructor report;
* the trainee name or code typed on the Progress page, if any (blank means anonymous);
* your settings: language, sound, whether the beam path is drawn, the optics chosen.

None of this leaves the browser unless you export it yourself. To remove it, clear the site data for the file in
your browser's settings (OpticEZ itself has no delete button for them). Chrome and Edge keep one common storage for
all HTML files opened from the computer's disk: another local HTML file, opened in the same profile, could read these
results, and clearing the data of local files clears them for all. On a shared computer,
other people who open the same file in the same browser profile can see these results; use a private window or your
own browser profile if that matters, and clear the data when you are done.

## The Python package

The `opticez` command copies the page from the installed package to one folder of your user account and asks the system
to open it in your browser. It sends nothing, fetches nothing, collects nothing and does not stay running. The folder
holds the page and a small record of the page's SHA-256: no results and no name. `pip` itself contacts PyPI when you install or upgrade; that is pip's own
traffic, under PyPI's privacy notice. Removing the package leaves that folder and the browser's storage as they are.

## Feedback reports

OpticEZ does not automatically add your name, unrelated results, instructor records or device identifiers to a
feedback report. Information you type or include in an image may contain personal details. Review your report
before sharing it.

The Feedback window asks only what to include. Your written feedback is included at first; the other parts are
included only when you choose them:

| Part | What it holds |
|---|---|
| My written feedback | the text and answers you enter |
| Experiment configuration and reproduction details | difficulty, start number, optical configuration, physics version, what the instruments showed when you opened the window, time on the bench, the list of your knob turns with their times |
| My attempt and performance | finished or not, active time, adjustments, excess travel, reversals, hints, final accuracy, stability, score, stars, of this attempt only |
| Screenshot | the instruments (and the 3D bench) as they are now, or a picture you choose |

Every report also names the kind of report, the application version and the experiment. There is no agreement to
tick and no pop-up: your report stays on your computer until you choose to share it. **Preview report** shows every
line, and you can take any line out; **Save locally** and **Copy** give exactly those lines. A line you take out stays
out of that report until you tick it again in the preview, also when you go back and edit your text, preview again,
change an optional part, save, copy or export; the form lists the lines you took out. A new report starts with every
line in. (OpticEZ 1.0.0-rc.5, an internal development build, could put a line you had taken out back into the report after an edit; 1.0.0-rc.6 fixes
this.)

What OpticEZ can and cannot catch:

* If the text you typed contains something that looks like an e-mail address, a phone number, a file path or the
  trainee name saved in this browser, the preview points it out and offers to replace it with "[removed]". This is
  pattern matching: it misses names it does not know, addresses written in words, and anything inside a picture.
* A picture you choose is redrawn on a new canvas before it is added, so its file metadata (camera, place, date)
  is not kept. What the picture shows is kept as it is: a name, a window title or a desktop in the pixels stays
  visible. Look at the picture before you share it.
* The report never reads the browser's user agent, screen size, language setting, cookies or other sites.

### A picture you add

* **Loading.** A picture you choose is read by your browser on your computer; it is not sent anywhere. While it is
  being read, the window says "Preparing image…" and the report cannot be previewed, saved or copied yet, so no
  report can leave the window with a picture you have not been shown. **Cancel image** stops it.
* **Seeing what you share.** When the picture is ready it is shown in the window, and **Preview report** shows the same
  picture under its own line. What the preview shows is fixed at that moment: saved JSON, CSV, the picture file and the
  copied text are made from it. The JSON file holds the picture itself; the CSV and the copied text name it by its size.
  **Save locally** and **Copy** work without opening the preview, once the picture has been shown in the form.
* **Replacing it.** Choosing another file removes the earlier picture at once. If the new file cannot be read, the
  report has no picture.
* **Removing it.** Remove the picture in the form, or untick its line in the preview: it is then in none of the
  exports. Closing the window drops the picture and any file still being read.
* **Metadata.** The picture is redrawn before it is added, so the file's name, place, date and camera data are not
  kept. Everything visible in the picture is kept.

(In OpticEZ 1.0.0-rc.6 a preview opened while a file was still being read could miss a picture that the saved file
then held. 1.0.0-rc.6.1 fixes this.)

### During an Exam

While an Exam is running, a report holds only the application version, the experiment number and name, the kind of
report and what you write. The configuration, the attempt and the screenshot cannot be chosen ("Technical details
are unavailable during an active Exam."), so nothing in a report can reveal the hidden start, the tolerances, the
measurements, the score or the answers. (The JSON file also names its format, and a questionnaire keeps its fixed
note that it does not measure learning outcomes; neither depends on the attempt.) A report written during an Exam is not changed when the Exam ends; a new
report made afterwards follows the normal choices.

## GitHub

The preview of a report offers a button that opens the matching empty issue form of https://github.com/MR-AMJAD/OpticEZ
in a new tab. No connection to GitHub is made before you press it: not at the start, not when you change the
experiment, not when you open the Feedback window. From then on GitHub sees the visit as it sees any other.
OpticEZ does not add your report to the link and does not upload anything: you paste the
copied report and submit it yourself. GitHub issues may be publicly visible. Review your report before posting. On a
public project anyone can read an issue, and your GitHub account name is shown with it. Use the private route in
SECURITY.md for security problems. Saving and copying work without GitHub.

## Optional questionnaire

The questionnaire (a small link under a finished level's result, and in Feedback) is optional, question by question.
Your impressions help improve OpticEZ; the questionnaire does not measure learning outcomes. Answers are kept only if
you save or copy a report.

This page describes what the software does. It is not a statement about any law or regulation.
