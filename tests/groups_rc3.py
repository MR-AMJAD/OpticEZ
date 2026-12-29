"""Test groups added after the third independent review (of 1.0.0-rc.2). Imported by run_tests.py."""
check = skip = None  # set by run_tests.py
import contextlib, csv, importlib.util, io, re, sys, tempfile, time, types
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class PortFile:
    """Stands in for DevToolsActivePort: each read gives the next step, an error or a text."""
    def __init__(self, *steps):
        self.steps, self.reads = list(steps), 0

    def read_text(self):
        self.reads += 1
        x = self.steps.pop(0) if len(self.steps) > 1 else self.steps[0]
        if isinstance(x, Exception):
            raise x
        return x


def waiting(Chrome, Failure, code=None):
    """A browser object that has not started, so that only the waiting for its port is tried."""
    c = Chrome.__new__(Chrome)
    c.proc = types.SimpleNamespace(poll=lambda: code, returncode=code)
    def stop(why):
        raise Failure(why)
    c._fail_start = stop
    return c


def tool(name, *args):
    """Run a script of tools/playtest; returns (what it printed, the message it stopped with)."""
    d = str(ROOT / "tools" / "playtest")
    if d not in sys.path:
        sys.path.insert(0, d)
    m = importlib.import_module(name); buf, end = io.StringIO(), None
    with contextlib.redirect_stdout(buf):
        try:
            m.main([str(a) for a in args])
        except SystemExit as e:
            end = str(e.code)
    return buf.getvalue(), end


def rows_of(text):
    """The rows of all Markdown tables in a text, as lists of cells."""
    return [[c.strip() for c in l.strip("|").split("|")] for l in text.splitlines() if l.startswith("|") and not l.startswith("|---")]


def write(path, rows):
    with open(path, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, list(rows[0])); w.writeheader(); w.writerows(rows)


def test34(c):
    print("34. After the third review: browser start, play-test forms, analysis and offline scoring comparison (made-up test rows, no people)")
    from chrome import BrowserFailure
    Chrome = type(c)
    # The browser's port file: refused, missing and half-written files are tried again; real failures are named.
    f = PortFile(FileNotFoundError(), PermissionError(13, "in use"), "", "51", "51234\n/devtools/browser/x")
    port = waiting(Chrome, BrowserFailure)._wait_port(f, 10)
    check("browser start: a missing, refused, empty or half-written port file is read again, a complete one only once", port == 51234 and f.reads == 5, f"port {port}, {f.reads} reads")
    said = []
    for code in (None, 21):
        t = time.monotonic()
        try:
            waiting(Chrome, BrowserFailure, code)._wait_port(PortFile(PermissionError(13, "in use")), 0.4); said.append(("no failure", 0))
        except BrowserFailure as e:
            said.append((str(e), time.monotonic() - t))
    check("browser start: a file refused to the end and a browser that died are failures, each with its cause, within the limit",
          "PermissionError" in said[0][0] and 0.3 < said[0][1] < 2 and "code 21" in said[1][0] and said[1][1] < 0.3, "; ".join(x[0] for x in said))

    # The forms agree with each other and with the question bank.
    d = ROOT / "docs" / "playtest"; read = lambda p: (d / p).read_text(encoding="utf-8")
    plan = (ROOT / "docs" / "PLAYTEST_PROTOCOL.md").read_text(encoding="utf-8"); bad = []
    A = plan.split("## 4.")[1].split("## 5.")[0]
    steps = [(int(m[1]), m[2]) for m in re.finditer(r"^\| \d \| (\d+) \| (.*) \|$", A, re.M)]
    booked = re.search(r"\((\d+) minutes; book (\d+)\)", A)
    if sum(m for m, _ in steps) != int(booked[1]) or int(booked[2]) < int(booked[1]) + 10:
        bad.append(f"the steps add up to {sum(m for m, _ in steps)} minutes, the title says {booked[1]}")
    log = list(csv.DictReader(io.StringIO(read("SESSION_LOG_TEMPLATE.csv")))); L11 = list(csv.DictReader(io.StringIO(read("SESSION_LOG_L11_TEMPLATE.csv"))))
    for block, word in (("controls", "Guided Level 1"), ("practice", "Practice on Bench"), ("transfer", "Transfer in Exam")):
        room = next(m for m, t in steps if word in t); need = sum(int(r["limit_min"]) for r in log if r["block"] == block)
        if need > room:
            bad.append(f"{block}: limits of {need} minutes in a block of {room}")
    sheet = read("FACILITATOR_SHEET.md")
    for r in log + L11:
        name = f"{r['mode'].capitalize()} Level {r['level']}, start {r['start']}"
        if r["block"] != "controls" and not re.search(re.escape(name) + r"\b.*\| " + r["limit_min"] + r" \|", sheet):
            bad.append(f"facilitator sheet: {name} with limit {r['limit_min']} not found")
    if sum(int(r["limit_min"]) for r in L11) + 6 > 45 or not any(r["mode"] == "bench" for r in L11):
        bad.append("session B does not fit 45 minutes or has no Bench attempt")
    check("play-test plan: task limits fit their blocks, blocks add up to the session, forms and logs name the same tasks (Level 11 on Bench too)", not bad, "; ".join(bad) or f"{booked[1]} of {booked[2]} minutes, {len(log)} + {len(L11)} tasks")
    Q = c.run("Object.fromEntries(Object.entries(AT.questions).map(([k,v])=>[k,v.map(q=>q.q)]))")
    pre, post = read("PRE_TEST.md"), read("POST_TEST.md"); known = [q for l in ("1", "3", "7", "10") for q in Q[l]]; new = [q for l in ("9", "11") for q in Q[l]]
    count = lambda t: len(re.findall(r"^\*\*\d+\.\*\*", t, re.M))
    check("question sheets are two files: 12 questions before; the same 12 and 6 on Levels 9 and 11 after; neither sheet says which level or that questions repeat",
          count(pre) == 12 and count(post) == 18 and all(q in pre for q in known) and all(q in post for q in known + new) and not any(q in pre for q in new)
          and not re.search(r"Level \d|same 12|other order|practised", pre.split("**1.**")[0] + post.split("**1.**")[0]) and not (d / "QUESTION_SHEET.md").exists())

    # Attempts made in the app by scripted players, exported by the app, then compared offline.
    c.run("localStorage.clear()")
    n = c.run("""(async()=>{const wait=()=>new Promise(r=>setTimeout(r,0));let n=0;
      for(const lv of [1,3,7,10,11])for(const df of ['bench','hard'])for(let s=1;s<=2;s++)for(const kind of ['expert','wasteful','hinted']){
        AT.app.begin(lv,df,s*10+['expert','wasteful','hinted'].indexOf(kind));const b=AT.app.bench;
        if(kind==='wasteful')for(let i=0;i<8;i++)b.turn(b.KNOBS[i%2],i%4<2?.7:-.7,'w'+i);
        if(kind==='hinted')b.hint('knob');
        for(let k=0;k<3&&!b.state().done;k++){AT.expert.play(b,'right',400);for(let i=0;i<(b.cfg.hold+1)/b.cfg.dt&&!b.state().done;i++)b.tick();}
        AT.app.render();n+=b.state().done;console.debug('scoring trial complete',lv,df,s,kind);await wait();}
      return n})()""")
    text = c.run("AT.app.exportCsv().text")
    want = c.run("""JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>{try{const v=JSON.parse(localStorage.getItem(k));return Array.isArray(v)&&v[0]&&v[0].parts}catch(e){return false}})))
      .map(r=>[r.score,r.parts.efficiency,Math.round(150*(.3*Math.min(1,r.par/r.counted)+.7*(r.travel?(r.travel-r.excess)/r.travel:1))),r.stars])""")
    with tempfile.TemporaryDirectory(prefix="opticez_play") as tmp:
        tmp = Path(tmp); ex = tmp / "exports"; ex.mkdir()
        (ex / "app.csv").write_text(text, encoding="utf-8", newline="")
        out, end = tool("compare_scoring", ex, "--no-log")
        sys.path.insert(0, str(ROOT / "tools" / "playtest")); import compare_scoring
        got = [compare_scoring.compare(r) for r in compare_scoring.read(ex / "app.csv")]
        same = [g and abs(g["alt"] - (w[0] - w[1] + w[2])) <= 1 and g["stars_now"] == w[3] for (g, _), w in zip(got, want)]
        check("scoring comparison: from the app's own export it works out the game's present efficiency points and stars again, for every attempt, and the travel-heavy score",
              end is None and n == len(got) == len(want) == 60 and all(same), f"{n} attempts, {sum(map(bool, same))} agree; stars {sorted({w[3] for w in want})}; " + "; ".join(w for _, w in got if w)[:300])
        good = next(r for r in compare_scoring.read(ex / "app.csv") if r["stars"] in "123")
        lies = [dict(good, efficiency=str(int(good["efficiency"]) - 9)), dict(good, stars="0" if good["stars"] != "0" else "3"), dict(good, **{"counted adjustments": ""}), dict(good, **{"scoring version": "1"})]
        check("scoring comparison: rows that do not fit the present rules, or have no counts, are left out with the reason", all(compare_scoring.compare(r)[0] is None for r in lies), "; ".join(compare_scoring.compare(r)[1] for r in lies))

        # The status table, with made-up people T01 to T04.
        run = lambda who, lv, mode, start, **k: dict(good, name=who, level=lv, difficulty="hard" if mode == "exam" else mode, exam="yes" if mode == "exam" else "", start=start, **k)
        plan_rows = [r for r in log if r["block"] in ("practice", "transfer")]; people, runs = [], []
        ends = {"T01": ["completed"] * 7, "T02": ["completed", "timed_out", "timed_out", "completed", "completed", "not_reached", "not_reached"],
                "T03": ["technical", "completed", "withdrawn", "withdrawn", "withdrawn", "withdrawn", "withdrawn"], "T04": ["timed_out"] * 7}
        for who, e in ends.items():
            for i, (r, s) in enumerate(zip(plan_rows, e)):
                people.append(dict(r, code=who, group="C", status=s, care_rating_1_to_5=str(1 + (i + len(people)) % 5), moves_shown_at_stop="30" if s == "timed_out" else ""))
                if s == "completed" and not (who == "T01" and r["level"] == "10" and r["mode"] == "bench"):
                    runs.append(run(who, r["level"], r["mode"], r["start"]))
        runs.append(run("T04", "1", "bench", "999"))
        ex2 = tmp / "made_up"; ex2.mkdir(); write(ex2 / "runs.csv", runs); write(tmp / "log.csv", people)
        scores = [dict(code="T01", group="C", pre_right=5, pre_wrong=4, pre_dont_know=2, pre_blank=1, post_right=8, post_wrong=4, post_dont_know=0, post_blank=0, new_right=3, new_wrong=1, new_dont_know=1, new_blank=1)]
        write(tmp / "scores.csv", scores)
        out, end = tool("analyse", ex2, tmp / "log.csv", tmp / "scores.csv")
        T = {(r[1], r[2]): r[4:] for r in rows_of(out) if r[0] == "C" and len(r) == 11}
        check("analysis: completed, timed out, not reached, technical and withdrawn are counted apart, and only the first two make the rate",
              end is None and T.get(("1", "bench")) == ["4", "2", "1", "2/3", "0", "1", "0"] and T.get(("7", "bench")) == ["4", "1", "2", "1/3", "0", "0", "1"] and T.get(("10", "exam")) == ["4", "1", "1", "1/2", "1", "0", "1"], str(T) if end is None else end)
        check("analysis: a completed attempt missing from the export and an exported one missing from the log are both named; timed-out ones count as more than measured",
              "Missing from the export:** T01 10 bench 104" in out and "Left out:** T04 1 bench 999" in out and "more than measured" in out)
        check("analysis: unanswered questions and \"I do not know\" are shown apart from wrong ones", "| 5 | 8 | 3 | 3 | 1, 0, 1 | 2, 0, 1 |" in out)
        out2, end2 = tool("compare_scoring", ex2, tmp / "log.csv")
        check("scoring comparison with a log: groups, and pairs of attempts against the care rating, without a verdict", end2 is None and "Against the care rating" in out2 and "do not test them for significance" in out2, (end2 or "")[:200])
        write(tmp / "log2.csv", [dict(people[0], status="")] + people[1:]); write(tmp / "scores2.csv", [dict(scores[0], pre_blank=0)])
        stops = [tool("analyse", ex2, tmp / "log2.csv")[1], tool("analyse", ex2, tmp / "log.csv", tmp / "scores2.csv")[1]]
        empty = tool("analyse", ex2, d / "SESSION_LOG_TEMPLATE.csv")
        check("analysis: a row without a status, or question counts that do not add up, stop it; the empty form gives no numbers",
              "status is empty" in (stops[0] or "") and "must be 12" in (stops[1] or "") and empty[1] is None and "No play-test data" in empty[0], "; ".join(str(s).replace("\n", " ")[:120] for s in stops))
    c.run("localStorage.clear()")
