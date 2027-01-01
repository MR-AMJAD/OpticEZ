# OpticEZ — Interactive Optical Alignment Laboratory

Choose English, French, German, Spanish, Simplified Chinese, Japanese, Korean, Persian, Arabic or Urdu in the trainer. Translations are preliminary and await specialist review. Use English to check unfamiliar terminology.

In Level 7 Guided mode, expand the fiber back-reflection panel to compare bare and coated facets with optional isolation. This illustrates optical power returning in the launch mode. It does not predict laser instability. The alignment model, scoring and completion criteria are unchanged.

[Open in your browser](https://mr-amjad.github.io/OpticEZ/) or use the offline version. Visiting the hosted page contacts GitHub. Progress may differ between hosted and local copies.

**Version 0.9.1, Public Preview** · MIT licence · simulation only

OpticEZ is an interactive, physics-based optical alignment simulator for students, instructors and optical engineers.
It provides thirteen optical experiments in a virtual laboratory that runs offline in a web browser.

## Install, then start

**Install it once** (Python 3.9 or newer; no other packages are needed):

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

| Command | What it does |
|---|---|
| `opticez` | opens the application in your default web browser |
| `opticez --no-open` | prepares the page and shows its path and address, without opening a browser |
| `opticez --list` | shows the names of the thirteen experiments |
| `opticez --version`, `opticez --help` | version, help |
| `pip install --upgrade OpticEZ` | installs the newest version; the next `opticez` opens it |
| `pip uninstall OpticEZ` | removes the package |

The package is a small launcher around one HTML file; the optics, the instruments and the scoring are inside that file and
run in your browser, on your computer. **Without Python:** download the same file, `OpticEZ_0.9.1.html`, from the
[releases page](https://github.com/MR-AMJAD/OpticEZ/releases) and open it.

## What you do in it

You align a laser bench with the knobs of kinematic mounts that have backlash, cross-talk and limited travel, and read
instruments calculated from the optical model at that moment: beam cameras, a power meter, interference cameras, a
cavity scan, a polarimeter, diffraction orders.

1. Two-pinhole beam walk
2. Height and levelling
3. Lens centring and tilt
4. Telescope collimation
5. 4f relay
6. Objective aperture
7. Fiber coupling
8. Michelson interferometer
9. Mach-Zehnder
10. Spatial filter
11. Fabry-Perot cavity
12. Waveplates and PBS
13. AOM double pass

Four training modes: **Guided** (a coach names the knob), **Bench** (no coach), **Hard** (mounts settle and drift) and
**Exam** (no hints, no beam drawn, questions at the end).

**First steps:** choose Level 1 on Guided, turn the knob the coach names, watch the two irises on the right, and take
your hands off when both targets are inside their tolerance.

## Browser

Tested in Chrome and Edge on Windows 11. Firefox, Safari, other operating systems and physical phones have not been
tested. The 3D bench needs WebGL; without it the application shows a top view in which every experiment can be played.

## Where the page and your results are kept

`opticez` keeps two files in one folder of your user account: the page `OpticEZ.html` and a small record,
`OpticEZ.install.json`, with the SHA-256 of the pages it has put there. The folder is `%LOCALAPPDATA%\OpticEZ` on
Windows, `~/Library/Application Support/OpticEZ` on macOS and `~/.local/share/opticez` on Linux;
`opticez --no-open` shows it. To use another folder, set the environment variable `OPTICEZ_HOME`.

A file is replaced only when its content is exactly a page that the command put there itself. If you edited the page,
or if another file has that name, the command changes nothing, opens nothing, ends with an error status and says what
you can do: move that file away, or choose another folder with `OPTICEZ_HOME`.

Removing the package leaves this folder; delete it yourself if you no longer want it.

Your results are kept by the browser, in the profile you used. They are not in the package and not in that folder.
Another browser, another profile or cleared site data starts empty. Use **Progress**, *Export CSV* to keep a copy.

* If another program than your browser opens, `.html` files are linked to that program: use `opticez --no-open` and
  open the shown file in your browser.
* On Linux, a browser installed as a Snap or Flatpak may not be allowed to read hidden folders. Set `OPTICEZ_HOME` to a
  visible folder, for example `OPTICEZ_HOME=~/OpticEZ opticez`.

Source, documents and screenshots: [github.com/MR-AMJAD/OpticEZ](https://github.com/MR-AMJAD/OpticEZ).

## Validation and limits

The optics are checked against 35 independent reference calculations (NumPy and SciPy), and a simulated expert solves
all 6,096 benches that the settings offer. This shows that the code computes what its models say.

OpticEZ has **not** been compared with a physical optical bench, and **no study with learners** has been made. Scores
and star thresholds are provisional. The reviews so far were AI-assisted, which is not peer review. OpticEZ does not
replace laser safety training or supervised laboratory instruction.

## Privacy and feedback

The command and the application send nothing and fetch nothing. The **Feedback** button prepares a report that stays
on your computer until you choose to share it. Scientific errors, bugs and ideas: [issues page](https://github.com/MR-AMJAD/OpticEZ/issues)
(public; needs a GitHub account).

## Licence and citation

MIT licence, copyright 2026 MR-AMJAD. The page includes three.js under its own MIT licence. To cite: *MR-AMJAD, OpticEZ
(version 0.9.1), 2026, software, https://github.com/MR-AMJAD/OpticEZ.*
