# OpticEZ: known limitations

Translations are preliminary. Check technical terminology against English. The optional fiber return model assumes a planar facet and excludes laser feedback dynamics.

> **Status of this release: OpticEZ 0.9.1, Public Preview**.
> OpticEZ is an educational optical alignment simulator. It uses documented physical models and
> approximations, and its numerical calculations have been checked against independent references. It has not yet
> been experimentally compared with a complete physical optical bench, and human learning effectiveness has not yet
> been established. Scoring and star thresholds are provisional. Automated expert solvability does not establish human
> usability. The reviews so far were AI-assisted, which is not academic peer review. OpticEZ does not replace
> institutional laser safety training or supervised laboratory instruction, and completing it does not establish
> that anyone is qualified to operate a real laser system independently.

What has not been established, what has not been tested, and where to find the limits of the optical model.
MODEL_LIMITATIONS.md lists every simplification of the physics and of the instrument pictures, level by level.

## Not established

* **Agreement with laboratory measurements.** No comparison with a physical bench has been made. The optics are
  checked against independent numerical calculations (SCIENTIFIC_VALIDATION.md), which shows the code computes what
  its models say, not that the models match a particular real bench.
* **Learning effectiveness.** No study with learners has been made. The play-test protocol (docs/PLAYTEST_PROTOCOL.md)
  is prepared, not run. Questionnaire answers are self-reported impressions and do not measure learning outcomes.
* **Scoring.** Par values, time references and star thresholds come from simulated players and are provisional until
  people have played (docs/SCORING_CALIBRATION.md).
* **Peer review.** None. The release candidates were checked by AI-assisted reviews of the files, calculations and
  test logs. That is not peer review and not independent experimental validation.

## Not tested

* **Browsers:** tested in Chrome and Edge on Windows 11 only. Firefox and Safari have not been tested. Other operating
  systems have not been tested.
* **Devices:** phone and tablet layouts were checked by emulation in Chrome (screen size, pixel density, touch
  emulation), not on physical phones or tablets. Browser zoom at 200% was simulated by halving the window's CSS
  size, not by the browser's own zoom command.
* **Graphics:** one NVIDIA graphics card, Chrome's software renderer (SwiftShader) and WebGL turned off. Other
  graphics hardware and drivers have not been tested.
* **Assistive technology:** accessible names, roles, focus order and keyboard use are checked by the tests. No real
  screen reader program (NVDA, JAWS, VoiceOver, Narrator) has read the app aloud.
* **PyPI:** the wheel and the source distribution were installed from local files, in new environments on Windows 11 only.
  On macOS and Linux the launcher has not been run by the maintainer.
* **GitHub:** the button to the issue forms was tested with the browser's opening of the address intercepted. The forms
  themselves were checked as files, not by submitting an issue.

## Display and interface

* The 3D bench needs WebGL. Without it the app says so and shows the top view; every experiment can be played there.
* The schematic top view on a phone is wider than the screen and scrolls sideways, so that its labels stay at
  least 12 px tall.
* Speed was measured on one Windows PC with a desktop graphics card (docs/PERFORMANCE.md). While the page starts, the
  knobs are on the screen before the first key press was recorded as accepted: about 1.3 to 2.4 s later in the test
  runs on that PC. A key pressed very early may therefore show its effect with a delay. With software WebGL (no graphics card) the 3D view is slow at large
  window sizes; the Low quality or the top view helps there.
* On a narrow phone the experiment button may cut the experiment's name; its tooltip, its accessible name and the
  bench heading give the whole name.
* Results are kept in the browser's local storage. Another browser or another profile starts empty, a private window
  forgets them, and clearing the site data removes them. Another person using the same browser profile can see them
  (PRIVACY.md). Chrome and Edge keep them for all local files together, so a newer version opened from another folder
  still finds them (checked in Chrome). Other browsers may keep them per file address: there, a page moved to another
  folder starts empty. *Progress*, *Export CSV* keeps a copy; a CSV cannot be read back into OpticEZ.

* A picture chosen for a feedback report has to be read by the browser first. Until it is ready, Preview, Save
  locally and Copy are off and the window says so; **Cancel image** goes on without the picture. If a browser never
  finished reading a file, the window would wait until the person cancels, chooses another file or closes it.
* Text and pictures in a feedback draft are kept only while its window is open. Closing the window ends the draft.

## The Python package

* It opens the page with the program that the system has for `.html` files (Windows) or the default browser as Python
  finds it. If `.html` files are linked to an editor, that editor opens: use `opticez --no-open` and open the shown file.
* On Linux, a browser installed as a Snap or Flatpak may not be allowed to read hidden folders such as `~/.local`.
  Set `OPTICEZ_HOME` to a visible folder. This comes from how such browsers are packaged; it was not tried here.
* `pip uninstall OpticEZ` leaves the page and its record `OpticEZ.install.json` in the user's folder (`opticez --no-open`
  shows where, before removing it).
* The launcher replaces a page only if its content is known from that record. Without the record, for example after it
  was deleted, an unchanged page of an *earlier* version cannot be told from a file of yours and is refused; move it away
  and start again. The launcher looks at a file again just before it replaces it, but a change that another program makes
  in the instant between that look and the replacement cannot be noticed.
* A start that is cut off by a power failure can leave a file `.opticez-….tmp` in the folder. It can be deleted.

## Safety

OpticEZ does not replace institutional laser safety training or supervised laboratory instruction. The beam colours
and powers on the screen are not a guide to the hazards of a real laser.
