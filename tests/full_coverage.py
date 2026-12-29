"""The official full coverage: the expert plays every bench of every offered optics combination on all
three difficulties. Splits the work over several browsers and joins the parts.
  python tests/full_coverage.py [out.json] [--jobs 6]
About 15 s on a 28-thread PC, minutes on a small one. Test group 30 runs it; the sampled mode (one difficulty
in three, tools/validation/coverage.js without --full) is only for quick checks and says so in its output."""
import json, sys, time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tests"))


def part(i, n):
    from chrome import Chrome
    from run_js import load_engine, run_script
    c = Chrome()
    try:
        load_engine(c, ROOT)
        r = run_script(c, ROOT / "tools" / "validation" / "coverage.js", ["part.json", "--full", f"--shard={i}/{n}"])
    finally:
        c.close()
    f = next(iter(r["files"].values()))
    return r["code"], json.loads(f)


def main(argv):
    jobs = int(argv[argv.index("--jobs") + 1]) if "--jobs" in argv else 6
    out = next((a for a in argv if a.endswith(".json")), None)
    t = time.time()
    with ProcessPoolExecutor(jobs) as ex:
        parts = list(ex.map(part, range(jobs), [jobs] * jobs))
    res = dict(mode="full", version=parts[0][1]["version"], jobs=jobs, wall_seconds=round(time.time() - t, 1),
               summed_seconds=round(sum(p["seconds"] for _, p in parts), 1))
    for k in ("configurations", "benchesConstructed", "expertAttempts", "successfulCompletions", "benchesWithoutExpert", "skippedConfigurations"):
        res[k] = sum(p[k] for _, p in parts)
    res["seedsTested"] = sorted({s for _, p in parts for s in p["seedsTested"]})
    res["levels"] = {}
    for _, p in parts:
        for lv, L in p["levels"].items():
            M = res["levels"].setdefault(lv, dict(keys=L["keys"], combos=0, skippedHole=0, benches=0, expertRuns=0, expertOk=0, expertNotRun=0, rounds=[0, 0, 0], worstGoalMargin=None))
            for k in ("combos", "skippedHole", "benches", "expertRuns", "expertOk", "expertNotRun"):
                M[k] += L[k]
            M["rounds"] = [a + b for a, b in zip(M["rounds"], L["rounds"])]
            w = [x for x in (M["worstGoalMargin"], L["worstGoalMargin"]) if x is not None]
            M["worstGoalMargin"] = min(w) if w else None
    res["failures"] = [f for _, p in parts for f in p["failures"]]
    ok = not res["failures"] and res["expertAttempts"] == res["benchesConstructed"] == res["successfulCompletions"] and res["benchesWithoutExpert"] == 0
    res["ok"] = ok
    if out:
        Path(out).write_text(json.dumps(res, indent=1), encoding="utf-8")
    for lv, L in res["levels"].items():
        print(f"Level {lv}: {L['combos']} configurations, {L['benches']} benches, expert {L['expertOk']}/{L['expertRuns']}, finished in round 1/2/3: {L['rounds']}, worst goal margin {L['worstGoalMargin']}")
    print({k: v for k, v in res.items() if k not in ("levels", "failures")})
    print(f"{len(res['failures'])} failures", res["failures"][:10])
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
