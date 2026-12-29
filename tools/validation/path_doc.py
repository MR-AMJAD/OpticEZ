"""Write docs/OPTICAL_PATH_AUDIT.md: the table of tools/validation/light_path.js (positions and needed light, read
from the engine) with the descriptions below. First: python tests/run_js.py tools/validation/light_path.js out.json
Then: python tools/validation/path_doc.py out.json"""
import json, sys
from pathlib import Path
R = json.load(open(sys.argv[1], encoding="utf-8"))
# level: (path, {instrument: (elements before it, return path, answer when only part of the light is stopped, dark state)}, notes)
MM = "M1, M2"
D = {
1: ("laser, M1, M2, iris 1, iris 2, meter", {"iris 1": (MM, "none", "", "no spot"), "iris 2": (MM + ", iris 1", "none", "", "no spot"), "power meter": (MM + ", both irises", "none", "", "0")}, ""),
2: ("laser, M1, M2, rail iris at the near end, then at the far end", {"near end of the rail": (MM, "none", "", "no spot"), "far end of the rail": (MM, "none", "", "no spot")}, "One iris is moved between two places, so the near place never shadows the far one. No power meter: completion asks for light at the far end, not for a power."),
3: ("laser, M1, M2, iris, lens, camera", {"back-reflection on the iris": (MM + ", iris, lens face", "lens back to the iris: a card anywhere between iris and lens stops it, on the way out or back", "", "no returned spot"), "camera": (MM + ", iris, lens", "none", "", "no spot")}, "No power meter."),
4: ("laser, M1, M2, L1, L2, shear plate, camera", {"shear plate": (MM + ", L1, L2", "none", "", "no fringes, no reading"), "camera": (MM + ", L1, L2", "none", "", "no spot")}, "L2 moves with its stage; its real place is used. The shear plate is inserted for a reading and passes the beam on. No power meter."),
5: ("laser, M1, M2 (galvo), L1, L2, shear plate, pupil camera", {"pupil camera": (MM + ", L1, L2", "none", "", "no spot; the yellow scan marker is a drawing, not light"), "shear plate": (MM + ", L1, L2", "none", "", "no fringes, no reading")}, "Both lenses move; their real places are used. No power meter."),
6: ("laser, M1, M2, back aperture, objective, focus", {"aperture camera": (MM, "none", "", "no spot"), "focal spot": (MM + ", aperture, objective", "none", "", "no spot, no peak value")}, "The card between aperture and focus is allowed (0.900 to 0.945 m by default). On many real objectives this place is inside the barrel, so there it is a thought experiment. No power meter."),
7: ("laser, M1, M2, coupling lens, fiber facet on the focus stage, fiber, meter", {"cap on the coupling lens": (MM, "none", "", "no spot"), "fiber output": (MM + ", lens", "none", "", "dark"), "power meter": (MM + ", lens, fiber", "none", "", "0")}, "The facet's real place moves with the stage. A card behind it is beside the fiber and stops nothing."),
8: ("laser, M1, M2, splitter; arm 1 to its mirror and back, arm 2 to its mirror and back; splitter; screen, far card", {"screen": (MM + ", splitter, both arm mirrors", "each arm: mirror back to the splitter", "one beam, no fringes, contrast 0", "dark"), "far card": (MM + ", splitter, both arm mirrors", "each arm: mirror back to the splitter", "one spot", "dark")}, "The card can be put in arm 1 (between splitter and mirror), where it stops both passes of that arm, or before the splitter, where it stops everything. Arm 2 leaves the rail and cannot be reached by the card alone; so \"only arm 2 blocked\" does not occur. The output leg is sideways. No power meter."),
9: ("laser, M1, M2, BS1; arm A over MA, arm B over MB; BS2; near screen, far card", {"near screen": (MM + ", BS1, MA or MB, BS2", "none", "one beam, no fringes", "dark"), "far card": (MM + ", BS1, MA or MB, BS2", "none", "one spot", "dark")}, "The card can be put before BS1 (everything dark) or in arm A between BS1 and MA. No power meter."),
10: ("laser, M1, M2, input camera's pick-off, lens, pinhole, collimator, output camera's pick-off, meter", {"input camera": (MM, "none", "", "dark"), "output camera": (MM + ", lens, pinhole, collimator", "none", "", "dark"), "power meter": (MM + ", lens, pinhole, collimator", "none", "", "0")}, "The pinhole's transmission is a property of the alignment and stays known to the engine; delivered power needs the whole path to the meter."),
11: ("laser, M1, M2, mode-matching lens, entrance mirror, cavity, exit mirror, photodiode (meter and scan) with the camera's pick-off", {"cavity scan": (MM + ", lens, both cavity mirrors", "the round trips in the cavity", "", "flat trace, no peaks"), "camera behind the cavity": (MM + ", lens, both cavity mirrors", "the round trips in the cavity", "", "dark"), "power meter": (MM + ", lens, both cavity mirrors", "the round trips in the cavity", "", "0")}, "A card between the mirrors is physically possible and is allowed: it stops the resonance, so nothing is transmitted. The light reflected from the entrance mirror is not shown by any instrument. The lens moves on its rail; its real place is used."),
12: ("laser, M1, M2, quarter-wave plate, half-wave plate, polarimeter's pick-off, splitter; transmitted port to the meter, rejected port sideways", {"polarimeter": (MM + ", both plates", "none", "", "no ellipse, no values"), "port meters": (MM + ", both plates, splitter", "none", "card behind the splitter: transmitted port 0, rejected port unchanged", "both 0"), "power meter": (MM + ", both plates, splitter", "none", "", "0")}, ""),
13: ("laser, M1, M2, splitter, AOM, lens, end mirror, then back through lens and AOM to the splitter and the output", {"first-pass card": (MM + ", splitter, AOM", "none", "", "no spots"), "output camera": (MM + ", splitter, AOM, lens, end mirror", "end mirror, lens, AOM, splitter: a card anywhere behind the splitter stops it", "first-pass card still lit, output dark", "dark"), "power meter": (MM + ", splitter, AOM, lens, end mirror", "the same round trip", "first-pass card still lit, meter 0", "0")}, "The lens and end mirror move with the stage; their real places are used."),
}
o = ["# OpticEZ optical path audit (1.0.0-rc.2)", "",
"For every instrument on every level: where it stands, what the light crosses before it, and what must happen when that",
"light is stopped. The engine holds the same list (`detectors()` in each model, used by the numbers, the pictures, both",
"bench views, completion and score), and `tools/validation/light_path.js` checks it from outside. Names are the engine's; since rc.4 the app shows some of them as\nthe instrument they stand for: Level 8 \"screen\" is the interference camera, Level 9 \"near screen\" the camera 10 cm after BS2.", "",
f"Last run: {R['setups']} setups (levels, difficulties and optics) in {R['states']} states, {R['cardPositions']:,} card positions, {R['readings']:,} instrument readings,",
f"{R['completionRuns']} completion runs: **{R['failures']} failures**.", "",
"What is checked at each position: just before and just behind every component and instrument (moving ones where they",
"really are) and between them. Instruments before the card must not change; those behind it must lose exactly the light the",
"card stops; a free arm must stay; interference must vanish with one arm; the block at the laser must make everything",
f"dark; the attempt must finish only when the light arrives. {R['skippedCompletionRuns']:,} further states were not finishing states",
"to begin with, so for them only the readings were checked. Test group 31 repeats the check on the rendered pictures of all 13 levels.", "",
'**Observed and ideal values.** `bench.face(i)` is the real reading: what instrument i shows with the card and the block',
'where they are. `bench.face(i, false)` is the same call with the default written out. `bench.idealFace(i)` (the same as',
'`bench.face(i, true)`) is hypothetical: the picture as if card and block were out. Only Explain and tests of the optics use it,',
'and it is never shown as a reading. Up to rc.1 the ideal value was the default of `bench.face(i)`; rc.2 changed that. When',
'everything is dark, no instrument shows a number other than zero or "no light".', "",
"Distances are along the beam from the laser, in metres, with the default optics in one aligned state. A card at a distance",
"smaller than \"needs light up to\" darkens the instrument (or one branch of it).", ""]
for m in R["matrix"]:
    path, ins, note = D[m["level"]]
    assert {i["name"] for i in m["instruments"]} == set(ins), m["level"]
    o += [f"## Level {m['level']}", "", f"Path: {path}.", "", "Places: " + ", ".join(f"{k} {v:g}" for k, v in m["parts"].items()) + f". Card positions tried: {m['cards']}.", "",
          "| Instrument | Needs light up to | Crossed before it | Return path | Part of the light stopped | Block at the laser |", "|---|---|---|---|---|---|"]
    for i in m["instruments"]:
        a = ins[i["name"]]
        o.append(f"| {i['name']} | {', '.join((k + ': ' if len(i['needs']) > 1 or k != 'beam' else '') + f'{v:g}' for k, v in i['needs'].items())} | {a[0]} | {a[1]} | {a[2] or 'does not occur: one beam only'} | {a[3]} |")
    o += ["", note, ""] if note else [""]
(Path(__file__).resolve().parents[2] / "docs" / "OPTICAL_PATH_AUDIT.md").write_text("\n".join(o), encoding="utf-8", newline="\n")
