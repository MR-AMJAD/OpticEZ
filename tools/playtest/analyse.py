"""Summarise a play test: python tools/playtest/analyse.py EXPORT_DIR SESSION_LOG [QUESTION_SCORES.csv]
EXPORT_DIR holds the CSV files exported from the Progress page (the trainee name is the participant's code).
SESSION_LOG is one filled-in log or a folder of them (docs/playtest/SESSION_LOG_TEMPLATE.csv).
Prints Markdown: how every planned task ended, medians with quartiles per group and level, the questions.
It fits nothing and changes nothing in the game. With no data it says so and prints no numbers."""
import csv, math, statistics as st, sys
from collections import Counter, defaultdict
from pathlib import Path

STATUSES = ("completed", "timed_out", "not_reached", "technical", "withdrawn")
LEFT_OUT = STATUSES[2:]  # reported, but neither finished nor failed


def read(p):
    with open(p, encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def files(p):
    return sorted(Path(p).glob("*.csv")) if Path(p).is_dir() else [Path(p)]


def num(x):
    try:
        x = float(x)
        return x if math.isfinite(x) else None
    except (TypeError, ValueError):
        return None


def key(code, level, mode, start):
    return code.strip(), int(level), mode.strip().lower(), int(start)


def load(exports, logs):
    """The log rows with a code (key added), the exported attempts by key, and what does not fit."""
    log, wrong, blank = [], [], 0
    for f in files(logs):
        for i, r in enumerate(read(f), 2):
            if not (r.get("code") or "").strip():
                blank += 1; continue
            r["status"] = (r.get("status") or "").strip().lower()
            if r["status"] not in STATUSES:
                wrong.append(f"{Path(f).name} line {i}: status is {r['status'] or 'empty'}, must be one of {', '.join(STATUSES)}"); continue
            try:
                r["key"] = key(r["code"], r["level"], r["mode"], r["start"])
            except (TypeError, ValueError, AttributeError):
                wrong.append(f"{Path(f).name} line {i}: level, mode or start is not filled in"); continue
            log.append(r)
    twice = [k for k, n in Counter(r["key"] for r in log).items() if n > 1]
    wrong += [f"{' '.join(map(str, k))}: more than one row; a repeated attempt needs another start number" for k in twice]
    if wrong:
        sys.exit("The session log is not complete, nothing analysed:\n  " + "\n  ".join(wrong))
    runs = defaultdict(list)
    for f in files(exports):
        for r in read(f):
            runs[key(r["name"], r["level"], "exam" if r["exam"] else r["difficulty"], r["start"])].append(r)
    notes = [f"{blank} log rows without a code were ignored."] if blank else []
    done = {r["key"] for r in log if r["status"] == "completed"}
    notes += [f"**Missing from the export:** {' '.join(map(str, k))} is logged as completed." for k in sorted(done - set(runs))]
    notes += [f"**Left out:** {' '.join(map(str, k))} was exported but is not logged as completed." for k in sorted(set(runs) - done)]
    notes += [f"**Exported {len(v)} times, the first is used:** {' '.join(map(str, k))}." for k, v in sorted(runs.items()) if k in done and len(v) > 1]
    first = {k: min(v, key=lambda r: r["date"]) for k, v in runs.items() if k in done}
    return log, first, notes


def mid(v, more=0, digits=3):
    """Median (quartiles). 'more' values lie above all others at an unknown place: tasks stopped at the limit."""
    v = sorted(x for x in v if x is not None) + [math.inf] * more
    if not v:
        return "no data"
    show = lambda x: "more than measured" if x == math.inf else f"{x:.{digits}g}"
    if len(v) < 4:
        return " / ".join(show(x) for x in v)
    def q(p):
        i = p * (len(v) - 1); a, b = v[math.floor(i)], v[math.ceil(i)]
        return a if a == b else math.inf if b == math.inf else a + (b - a) * (i - math.floor(i))
    return f"{show(q(.5))} ({show(q(.25))} to {show(q(.75))})"


def main(a):
    if len(a) < 2:
        sys.exit(__doc__)
    log, runs, notes = load(a[0], a[1])
    if not log:
        print("No play-test data: nothing to report."); return
    print("\n".join(notes) + ("\n" if notes else ""))
    cells = defaultdict(list)
    for r in log:
        cells[r["group"], r["key"][1], r["key"][2], r.get("block") or ""].append(r)
    print("## How every planned task ended\n\nRate: completed out of completed and timed out. The last three are never counted as failures.\n")
    print("| Group | Level | Mode | Block | Planned | Completed | Timed out | Rate | Not reached | Technical | Withdrawn |\n|" + "---|" * 11)
    for k, rows in sorted(cells.items()):
        n = Counter(r["status"] for r in rows); tried = n["completed"] + n["timed_out"]
        print(f"| {' | '.join(map(str, k))} | {len(rows)} | {n['completed']} | {n['timed_out']} | {str(n['completed']) + '/' + str(tried) if tried else 'nobody tried'} | " + " | ".join(str(n[s]) for s in LEFT_OUT) + " |")
    print("\n## Measurements\n\nMedian (quartiles); under four values, the values themselves. Time, adjustments and their ratio to par include timed-out attempts as "
          "\"more than measured\"; the other columns are completed attempts only.\n")
    print("| Group | Level | Mode | Block | Active time (s) | Counted adjustments | against par | Moves shown when timed out (at least) | Excess travel (turns) | Reversals | Worst error | Score | 3 stars |\n|" + "---|" * 13)
    for k, rows in sorted(cells.items()):
        d = [runs[r["key"]] for r in rows if r["key"] in runs]; late = [r for r in rows if r["status"] == "timed_out"]
        col = lambda c: [num(r.get(c)) for r in d]
        ratio = [x / y if x is not None and y else None for x, y in zip(col("counted adjustments"), col("par"))]
        print(f"| {' | '.join(map(str, k))} | {mid(col('time (s)'), len(late))} | {mid(col('counted adjustments'), len(late))} | {mid(ratio, len(late))} | {mid([num(r.get('moves_shown_at_stop')) for r in late])} | "
              f"{mid(col('excess travel (turns)'))} | {mid(col('reversals'))} | {mid(col('worst error'))} | {mid(col('score'), digits=4)} | {sum(r['stars'] == '3' for r in d)}/{len(d)} |")
    if len(a) > 2:
        questions([r for r in read(a[2]) if (r.get("code") or "").strip()])


def questions(rows):
    size, kinds, wrong = {"pre": 12, "post": 12, "new": 6}, ("right", "wrong", "dont_know", "blank"), []
    for r in rows:
        for s, n in size.items():
            v = [num(r.get(f"{s}_{k}")) for k in kinds]
            r[s] = None if all(x is None for x in v) else v  # nothing entered: the sheet was not given
            if r[s] and (None in v or sum(v) != n):
                wrong.append(f"{r['code']}: {s} right + wrong + dont_know + blank must be {n}")
    if wrong:
        sys.exit("The question scores do not add up:\n  " + "\n  ".join(wrong))
    print("\n## Questions\n\nThe repeated 12 were seen before; the 6 on Levels 9 and 11 have no first answer to compare with.\n")
    print("| Group | People | Sheet 1 right (of 12) | Sheet 2 right (of 12) | Change per person | Levels 9, 11 right (of 6) | Unanswered (sheet 1, repeated, new) | \"I do not know\" (same order) | Sheets missing |\n|" + "---|" * 9)
    for g in sorted({r["group"] for r in rows}):
        q = [r for r in rows if r["group"] == g]; f = lambda s: [r[s][0] if r[s] else None for r in q]
        ch = [y - x if None not in (x, y) else None for x, y in zip(f("pre"), f("post"))]
        tot = lambda i: ", ".join(f"{sum(r[s][i] for r in q if r[s]):.0f}" for s in size)
        print(f"| {g} | {len(q)} | {mid(f('pre'))} | {mid(f('post'))} | {mid(ch)} | {mid(f('new'))} | {tot(3)} | {tot(2)} | {sum(r['pre'] is None for r in q)} + {sum(r['post'] is None for r in q)} |")


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    main(sys.argv[1:])
