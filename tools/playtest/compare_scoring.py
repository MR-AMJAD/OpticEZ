"""Compare the game's score with one that weights travel more, on the same finished attempts, offline:
  python tools/playtest/compare_scoring.py EXPORT_DIR SESSION_LOG
  python tools/playtest/compare_scoring.py EXPORT_DIR --no-log      (no groups and no care rating)
It reads the CSV exports of the Progress page and changes nothing in the game. Only the efficiency part (150 points)
differs. The alternative was fixed before any human attempt (docs/SCORING_CALIBRATION.md, section 6); it is not fitted here.
    now           150 (0.6 min(1, par / counted adjustments) + 0.4 useful travel / total travel)
    travel-heavy  150 (0.3 min(1, par / counted adjustments) + 0.7 useful travel / total travel)
For each row the present efficiency points and stars are first worked out again from the exported numbers; a row
that does not give what the game gave is left out and named. Prints no verdict: a few people cannot decide this."""
import re, sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from analyse import files, key, load, mid, num, read  # noqa: E402

WEIGHTS = {"now": (0.6, 0.4), "travel-heavy": (0.3, 0.7)}
POINTS, STARS, MANY_HINTS = 150, (500, 750, 900), 5


def efficiency(r, name):
    counted, travel, excess, par = (num(r[c]) for c in ("counted adjustments", "knob travel (turns)", "excess travel (turns)", "par"))
    a, b = WEIGHTS[name]
    return POINTS * (a * min(1, max(1, par) / max(1, counted)) + b * (min(1, max(0, travel - excess) / travel) if travel else 1))


def stars(r, total):
    """The published rule (docs/SCORING_SYSTEM.md). The stability share is exported as whole points of 200."""
    help_ = {k: int(n) for k, n in re.findall(r"(\w+) (\d+)", r["hints"])}
    faults, n = r["faults"].split(), sum(total >= x for x in STARS)
    direct = help_.get("knob", 0) + help_.get("direction", 0)
    if help_.get("solution"):
        return 0
    if direct > MANY_HINTS:
        return min(n, 1)
    held = num(r["worst error"]) > 0.5 or num(r["stability"]) < 160 or "limit" in faults
    return min(n, 2) if direct or "earlyPower" in faults or (n == 3 and held) else n


def compare(r):
    """The attempt under both rules, or the reason why it cannot be used."""
    if r["scoring version"] != "2":
        return None, "other scoring version"
    if None in [num(r[c]) for c in ("counted adjustments", "knob travel (turns)", "excess travel (turns)", "par", "efficiency", "score", "stars", "worst error", "stability")]:
        return None, "numbers missing (exported by a version before 1.0.0-rc.2)"
    now, alt = efficiency(r, "now"), efficiency(r, "travel-heavy")
    # Travel is exported to 0.001 turn, so allow for that as well as for the rounding to whole points.
    slack = 0.51 + POINTS * 0.4 * 0.001 / max(num(r["knob travel (turns)"]), 0.001)
    if abs(now - num(r["efficiency"])) > slack:
        return None, f"efficiency works out as {now:.1f}, the game gave {r['efficiency']}"
    if stars(r, num(r["score"])) != num(r["stars"]):
        return None, f"stars work out as {stars(r, num(r['score']))}, the game gave {r['stars']}"
    total = num(r["score"]) - num(r["efficiency"]) + int(alt + 0.5)
    return dict(now=num(r["score"]), alt=total, stars_now=int(num(r["stars"])), stars_alt=stars(r, total), eff_now=num(r["efficiency"]), eff_alt=int(alt + 0.5)), None


def agreement(pairs):
    """Pairs of attempts with different care ratings: how often the more careful one has the higher score.
    (right, equal score, wrong). Counted within one level and mode only."""
    right = same = wrong = 0
    for i, (ra, sa) in enumerate(pairs):
        for rb, sb in pairs[i + 1:]:
            if ra != rb:
                d = (sa - sb) * (ra - rb); right += d > 0; same += d == 0; wrong += d < 0
    return right, same, wrong


def main(a):
    if len(a) != 2:
        sys.exit(__doc__)
    if a[1] == "--no-log":
        rows = [(("all", int(r["level"]), "exam" if r["exam"] else r["difficulty"]), key(r["name"], r["level"], "exam" if r["exam"] else r["difficulty"], r["start"]), r, None) for f in files(a[0]) for r in read(f)]
    else:
        log, runs, notes = load(a[0], a[1])
        if notes:
            print("\n".join(notes) + "\n")
        rows = [((r["group"], r["key"][1], r["key"][2]), r["key"], runs[r["key"]], num(r.get("care_rating_1_to_5"))) for r in log if r["key"] in runs]
    if not rows:
        print("No play-test data: nothing to compare."); return
    cells, out = defaultdict(list), []
    for k, who, r, care in rows:
        c, why = compare(r)
        if c:
            cells[k].append((c, care, who))
        else:
            out.append(f"{' '.join(map(str, who))}: {why}")
    used = [x for v in cells.values() for x in v]
    print(f"Finished attempts compared: {len(used)}; left out: {len(out)}" + "".join("\n- " + x for x in out) + "\n")
    print("| Group | Level | Mode | Attempts | Score now | Score travel-heavy | Change per attempt | Stars now (0, 1, 2, 3) | Stars travel-heavy | Attempts with other stars |\n|" + "---|" * 10)
    for k, v in sorted(cells.items()):
        c = [x[0] for x in v]; hist = lambda n: ", ".join(str(sum(x[n] == s for x in c)) for s in range(4))
        print(f"| {' | '.join(map(str, k))} | {len(c)} | {mid([x['now'] for x in c], digits=4)} | {mid([x['alt'] for x in c], digits=4)} | {mid([x['alt'] - x['now'] for x in c])} | {hist('stars_now')} | {hist('stars_alt')} | {sum(x['stars_now'] != x['stars_alt'] for x in c)} |")
    moved = [(who, x) for x, _, who in used if x["stars_now"] != x["stars_alt"]]
    if moved:
        print("\nAttempts whose stars would differ:\n" + "\n".join(f"- {' '.join(map(str, w))}: {x['now']:.0f} to {x['alt']:.0f} points, {x['stars_now']} to {x['stars_alt']} stars" for w, x in moved))
    both = {"now": [0, 0, 0], "alt": [0, 0, 0]}
    by_task = defaultdict(list)
    for (g, lv, m), v in cells.items():
        by_task[lv, m] += [(care, x) for x, care, _ in v if care is not None]
    for v in by_task.values():
        for n in both:
            both[n] = [p + q for p, q in zip(both[n], agreement([(care, x[n]) for care, x in v]))]
    pairs = sum(both["now"])
    print("\n## Against the care rating\n")
    if not pairs:
        print("No two attempts on the same level and mode with different ratings: nothing to compare."); return
    print(f"{pairs} pairs of attempts on the same level and mode with different ratings (groups together):\n\n| Score | More careful one scores higher | Equal | Lower |\n|---|---|---|---|")
    for n, label in (("now", "now"), ("alt", "travel-heavy")):
        print(f"| {label} | {both[n][0]} | {both[n][1]} | {both[n][2]} |")
    print("\nPairs share attempts and people, so they are not independent: describe them, do not test them for significance. Choose nothing from "
          "these people alone; a change must be confirmed with other people.")


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    main(sys.argv[1:])
