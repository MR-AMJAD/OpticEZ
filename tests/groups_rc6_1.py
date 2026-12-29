"""Test group added for 1.0.0-rc.6.1 (the publication blocker of the independent rc.6 review):
58 a picture that is still being read holds every way out of the report back; what the preview shows is what every
export of it holds; replaced, cancelled, unreadable and late pictures never reach a report.
Imported by run_tests.py, which sets check, skip, na and has3d.

How it judges. The pictures are PNG files written here in Python with random pixels, so two of the same size differ
only in content. The page reads them with the browser's own decoder; the test only holds its answer back and lets it
go in the order it wants (no fixed waiting times). What comes out is taken from the real buttons: the Blob handed to
the download, the text handed to the clipboard, and in some cases the file the browser really saved. The pictures in it are
decoded here in Python and compared pixel by pixel."""
check = skip = na = has3d = None  # set by run_tests.py
import base64, hashlib, json, re, shutil, struct, tempfile, time, zlib
from pathlib import Path

import numpy as np

import groups_rc6

ROOT = Path(__file__).resolve().parent.parent
PAGE = ROOT / "dist" / "AlignmentTrainer.html"
W, H = 64, 48


# ---------- Pictures: written and read here, not by the page ----------
def pixels(seed, w=W, h=H):
    return np.random.default_rng(seed).integers(0, 256, (h, w, 3), dtype=np.uint8)


def png(px, text=b""):
    """A PNG file of these pixels. text goes into a tEXt chunk, as hidden data of the file."""
    h, w = px.shape[:2]
    part = lambda k, d: struct.pack(">I", len(d)) + k + d + struct.pack(">I", zlib.crc32(k + d))
    raw = b"".join(b"\0" + px[y].tobytes() for y in range(h))
    return (b"\x89PNG\r\n\x1a\n" + part(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + (part(b"tEXt", b"Comment\0" + text) if text else b"")
            + part(b"IDAT", zlib.compress(raw)) + part(b"IEND", b""))


def unpng(b):
    """The RGB pixels of an 8-bit PNG file (as browsers write them), and whether it is opaque everywhere."""
    assert b[:8] == b"\x89PNG\r\n\x1a\n", "not a PNG file"
    i, idat = 8, b""
    while i < len(b):
        n = struct.unpack(">I", b[i:i + 4])[0]; kind, data = b[i + 4:i + 8], b[i + 8:i + 8 + n]; i += 12 + n
        if kind == b"IHDR":
            w, h, depth, color, _, _, lace = struct.unpack(">IIBBBBB", data)
        elif kind == b"IDAT":
            idat += data
    assert depth == 8 and color in (2, 6) and not lace
    c = 3 if color == 2 else 4; raw = zlib.decompress(idat); out = np.zeros((h, w * c), np.int64); up = np.zeros(w * c, np.int64)
    for y in range(h):
        f = raw[y * (w * c + 1)]; line = np.frombuffer(raw, np.uint8, w * c, y * (w * c + 1) + 1).astype(np.int64)
        if f == 1:
            line = np.cumsum(line.reshape(w, c), axis=0).reshape(-1) & 255
        elif f == 2:
            line = (line + up) & 255
        elif f in (3, 4):
            line = line.copy()
            for x in range(w * c):
                a = line[x - c] if x >= c else 0; b0 = up[x]; d = up[x - c] if x >= c else 0
                if f == 3:
                    line[x] = (line[x] + ((a + b0) >> 1)) & 255
                else:
                    p = a + b0 - d; pa, pb, pd = abs(p - a), abs(p - b0), abs(p - d)
                    line[x] = (line[x] + (a if pa <= pb and pa <= pd else b0 if pb <= pd else d)) & 255
        out[y] = up = line
    px = out.reshape(h, w, c).astype(np.uint8)
    return px[..., :3], c == 3 or bool((px[..., 3] == 255).all())


def same(b, px):
    """Is this PNG file exactly these pixels?"""
    try:
        got, opaque = unpng(b)
    except Exception:
        return False
    return opaque and got.shape == px.shape and bool((got == px).all())


url_bytes = lambda u: base64.b64decode(u.split(",", 1)[1])

# ---------- In the page ----------
HELP = r"""(()=>{
  const real = window.__realCIB || (window.__realCIB = window.createImageBitmap.bind(window));
  const st = () => AT.feedback.state, $ = s => document.querySelector(s), soon = () => new Promise(r => setTimeout(r, 0));
  window.P8 = {
    q: [], opened: 0, closed: 0, soon,
    // The page's own requests wait in q until the test lets one go; the browser's real decoder then answers.
    hold() { createImageBitmap = file => new Promise((res, rej) => P8.q.push({ name: file.name, file, res, rej })); },
    restore() { createImageBitmap = real; P8.q = []; },
    async go(name) {
      const i = P8.q.findIndex(x => x.name === name); if (i < 0) throw new Error('nothing waits for ' + name);
      const d = P8.q.splice(i, 1)[0];
      try { const im = await real(d.file); P8.opened++; const shut = im.close.bind(im); im.close = () => { P8.closed++; shut(); }; d.res(im); } catch (e) { d.rej(e); }
      await soon(); await soon();
    },
    file: (name, b64, type) => new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], name, { type: type || 'image/png' }),
    pick(file) { const e = document.getElementById('fbFile'), dt = new DataTransfer(); if (file) dt.items.add(file); e.files = dt.files; e.dispatchEvent(new Event('change', { bubbles: true })); },
    form(kind) { AT.feedback.open(kind || 'science'); for (const [f] of AT.feedback.FORMS[kind || 'science']) R6.type('fb_' + f, 'typed ' + f); R6.tick('screenshot', true); },
    // The picture on a canvas, as text (width, height, all RGBA bytes): read back to Python.
    px(cv) { if (!cv || !cv.width) return null; const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let s = ''; for (let i = 0; i < d.length; i++) if (i % 4 < 3) s += String.fromCharCode(d[i]); return { w: cv.width, h: cv.height, rgb: btoa(s) }; },
    step() { const b = k => { const e = $('#feedback [data-do=' + k + ']'); return e ? !e.disabled : null; }, s = $('#fbShotState');
      return { step: st() && st().step, state: (st() && st().shotState) || null, msg: s ? s.textContent : null, role: s ? s.getAttribute('role') : null, preview: b('preview'), save: b('quicksave'), copy: b('quickcopy'), drop: $('[data-do=noshot]') ? $('[data-do=noshot]').textContent : null,
        shown: P8.px($('#fbShot canvas')), focus: document.activeElement && (document.activeElement.dataset.do || document.activeElement.id) }; },
    // Press the form's buttons although they are off, and once more with the "disabled" taken away: neither may do anything.
    async push() { const got = R6.catchAll(); try { for (const force of [false, true]) for (const k of ['quicksave', 'quickcopy', 'preview']) { const b = $('#feedback [data-do=' + k + ']'); if (!b) continue; const was = b.disabled; if (force) b.disabled = false; b.click(); await soon(); if (b.isConnected && force) b.disabled = was; }
      return { step: st().step, files: got.blobs.length, clip: got.clip.length }; } finally { got.stop(); } },
    // Everything that can be got out: from the form (Save locally, Copy) if it is open, then the preview and all its exports.
    async all() {
      const got = R6.catchAll(), o = { direct: null };
      try {
        if (st().step === 'form') { R6.click('[data-do=quicksave]'); R6.click('[data-do=quickcopy]'); await soon(); o.direct = { json: got.blobs[0] ? await got.blobs[0].text() : null, copy: got.clip[0] || null }; if (st().step === 'form') R6.click('[data-do=preview]'); }
        const n = got.blobs.length, m = got.clip.length;
        o.lines = [...document.querySelectorAll('.fbLines input')].map(e => [e.dataset.line, e.checked, e.closest('label').querySelector('b').textContent]);
        o.canvas = P8.px($('.fbLines canvas')); o.text = $('#fbText').value; const p = $('[data-do=png]'); o.pngButton = p ? !p.disabled : null;
        R6.click('[data-do=json]'); R6.click('[data-do=csv]'); R6.click('[data-do=copy]'); if (p) p.click();
        if (p && !p.disabled) for (let i = 0; i < 500 && !got.blobs.some(b => b.type === 'image/png'); i++) await R6.wait(10); else await soon();
        const mine = got.blobs.slice(n); o.json = await mine.find(b => b.type === 'application/json').text(); o.csv = await mine.find(b => b.type === 'text/csv').text(); o.copy = got.clip[m];
        const g = mine.find(b => b.type === 'image/png'); o.png = null; if (g) { let s = ''; for (const x of new Uint8Array(await g.arrayBuffer())) s += String.fromCharCode(x); o.png = btoa(s); }
      } finally { got.stop(); }
      return o;
    }
  };
  P8.hold(); return 1; })()"""


def agree(o, px=None):
    """Do the preview, its text, the JSON, the CSV, the copied text, the PNG and the form's Save and Copy hold the
    same? px: the picture they must all show, or None for no picture anywhere. Returns what does not agree."""
    bad = []; on = [(i, l) for i, t, l in o["lines"] if t]; ids = {i for i, _ in on}
    fid = lambda g, k: f"reproduction.{k}" if g == "performance" and k in ("difficulty", "seed", "optics") else f"{g}.{k}"

    def look(j, where):
        have = {fid(g, k) for g, v in j.items() if g != "schema" for k in v}
        if have != ids:
            bad.append(f"{where} holds {sorted(have - ids)} beyond the preview and lacks {sorted(ids - have)}")
        pic = j.get("screenshot", {}).get("picture")
        if bool(pic) != (px is not None) or (px is None and "data:image" in json.dumps(j)):
            bad.append(f"{where}: picture {bool(pic)}")
        elif pic and not same(url_bytes(pic), px):
            bad.append(f"{where}: another picture")
    look(json.loads(o["json"]), "Save as JSON")
    if o["direct"]:
        if not o["direct"]["json"] or not o["direct"]["copy"]:
            bad.append("Save locally or Copy gave nothing")
        else:
            look(json.loads(o["direct"]["json"]), "Save locally")
            if o["direct"]["copy"] != o["text"]:
                bad.append("the form's Copy differs from the preview text")
    import csv as _csv, io
    rows = list(_csv.reader(io.StringIO(o["csv"].lstrip("\ufeff"))))[1:]
    if {fid(r[0], r[1]) for r in rows} != ids:
        bad.append(f"CSV rows {sorted({fid(r[0], r[1]) for r in rows} ^ ids)}")
    pic = [r[3] for r in rows if r[1] == "picture"]
    if bool(pic) != (px is not None) or (pic and f"{px.shape[1]} × {px.shape[0]} pixels" not in pic[0]) or "data:image" in o["csv"]:
        bad.append(f"CSV picture row {pic}")
    if o["copy"] != o["text"]:
        bad.append("the copied text is not the preview text")
    labels = [l for l in o["text"].split("\n") if re.match(r"- .+?: |\*\*.+\*\*$", l)]
    if len(labels) != len(on) or any(not any(x.startswith(f"- {l}: ") or x == f"**{l}**" for x in labels) for _, l in on):
        bad.append(f"{len(labels)} labelled lines in the text, {len(on)} ticked in the preview")
    shown = o["canvas"] and np.frombuffer(base64.b64decode(o["canvas"]["rgb"]), np.uint8).reshape(o["canvas"]["h"], o["canvas"]["w"], 3)
    if px is not None and (shown is None or shown.shape != px.shape or not (shown == px).all()):
        bad.append("the preview does not show this picture")
    if bool(o["pngButton"]) != (px is not None) or bool(o["png"]) != (px is not None) or (o["png"] and not same(base64.b64decode(o["png"]), px)):
        bad.append(f"'Save the picture': button {o['pngButton']}, file {bool(o['png'])}")
    return bad


def test58(c):
    print("58. Attachment readiness, preview consistency and export snapshot integrity (rc.6.1)")
    c.run(groups_rc6.HELP); c.run(HELP)
    c.run("(()=>{const A=AT.app;A.begin(8,'bench',43);A.render();return 1})()")
    A, B, C = pixels(1), pixels(2), pixels(3)
    files = {"A": png(A, b"HIDDEN-GPS-51.5"), "B": png(B), "C": png(C), "junk": b"this is not a picture", "cut": png(A)[:len(png(A)) // 2]}
    c.run("P8.files=" + json.dumps({k: base64.b64encode(v).decode() for k, v in files.items()}) + ";P8.take=k=>P8.pick(P8.file(k,P8.files[k]));1")
    check("the test's own pictures: A, B and C have the same size and different pixels, and the PNG reader here gives them back exactly",
          same(files["A"], A) and same(files["B"], B) and not same(files["A"], B) and not same(files["B"], C) and A.shape == B.shape == C.shape)
    do = lambda js: c.run("(async()=>{try{" + js + "}finally{AT.feedback.close();P8.q=[];}})()")

    def case(name, js, judge):
        """One case; a page that throws, or gives something else than expected, fails it and the rest still runs."""
        try:
            r = do(js); bad = judge(r)
        except Exception as e:
            r, bad = None, [f"{type(e).__name__}: {str(e)[:200]}"]
        check(name, not bad, "; ".join(str(b) for b in bad)[:500])
        return r

    held = lambda s: [] if (s["state"] == "loading" and s["preview"] is False and s["save"] is False and s["copy"] is False and s["msg"].startswith("Preparing image") and s["role"] == "status"
                            and s["drop"] == "Cancel image" and s["shown"] is None) else [f"while reading: {dict(s, shown=bool(s['shown']))}"]
    shut = lambda p: [] if p == {"step": "form", "files": 0, "clip": 0} else [f"the held-back buttons did something: {p}"]
    free = lambda s, state: [] if s["state"] == state and s["preview"] and s["save"] and s["copy"] else [f"afterwards: {dict(s, shown=bool(s['shown']))}"]
    is_ = lambda cv, px: cv is not None and base64.b64decode(cv["rgb"]) == px.tobytes()

    # A. The defect of rc.6, as the review made it: preview while the picture is read, the picture arrives, save.
    case("A: rc.6's defect. The picture is still being read, the person asks for the preview, the picture arrives, JSON is saved: the preview lists a picture if and only if the JSON holds one",
         """P8.form();P8.take('A');R6.click('[data-do=preview]');await P8.go('A');const early=AT.feedback.state.step;if(early==='form')R6.click('[data-do=preview]');
            const got=R6.catchAll();let j;try{const line=!!document.querySelector('[data-line="screenshot.picture"]'),text=/Picture/.test(document.getElementById('fbText').value);R6.click('[data-do=json]');j=JSON.parse(await got.blobs[0].text());return {early,line,text,pic:(j.screenshot||{}).picture||null}}finally{got.stop()}""",
         lambda r: [] if r["line"] and r["text"] and r["pic"] and same(url_bytes(r["pic"]), A) else [f"preview line {r['line']}, preview text {r['text']}, picture in the JSON {bool(r['pic'])}, preview opened early {r['early'] == 'preview'}"])
    case("A: while the picture is read: 'Preparing image…' (a status message), 'Cancel image', and Preview, Save locally and Copy are off and do nothing, even if pressed by force; then the preview, its text, JSON, CSV, copied text and PNG all hold this picture, pixel for pixel",
         "P8.form();P8.take('A');const s=P8.step(),p=await P8.push();await P8.go('A');const e=P8.step();return {s,p,e,o:await P8.all()}",
         lambda r: held(r["s"]) + shut(r["p"]) + free(r["e"], "ready") + ([] if is_(r["e"]["shown"], A) else ["the form does not show A"]) + agree(r["o"], A))
    r = case("the picture that goes out is redrawn: nothing hidden in the chosen file comes along", "P8.form();P8.take('A');await P8.go('A');return await P8.all()",
             lambda o: ([] if b"HIDDEN-GPS" in files["A"] else ["the test file has no hidden text"]) + (["hidden text in the JSON picture"] if b"HIDDEN-GPS" in url_bytes(json.loads(o["json"])["screenshot"]["picture"]) or b"tEXt" in base64.b64decode(o["png"]) else []))

    # B, C. Save locally and Copy straight from the form.
    for k, nm in (("quicksave", "B: Save locally"), ("quickcopy", "C: Copy")):
        case(f"{nm} pressed while the picture is read gives no file, no text and no preview; pressed again when it is ready, the {'JSON holds exactly this picture' if k == 'quicksave' else 'copied text names it, as the preview text does'}",
             f"""P8.form();P8.take('B');const got=R6.catchAll();let n;try{{R6.click('[data-do={k}]');await P8.soon();n=[got.blobs.length,got.clip.length,AT.feedback.state.step];await P8.go('B');n.push(got.blobs.length,got.clip.length);
                R6.click('[data-do={k}]');await P8.soon();const out={{n,json:got.blobs[0]?await got.blobs[0].text():null,clip:got.clip[0]||null}};got.stop();R6.click('[data-do=preview]');out.text=document.getElementById('fbText').value;return out}}finally{{got.stop()}}""",
             lambda r, k=k: ([] if r["n"] == [0, 0, "form", 0, 0] else [f"during reading {r['n']}"]) + ([] if (k == "quicksave" and r["json"] and same(url_bytes(json.loads(r["json"])["screenshot"]["picture"]), B)) or
                                                                                                    (k == "quickcopy" and r["clip"] == r["text"] and "- Picture: PNG, 64 × 48 pixels" in r["clip"]) else ["wrong or no report afterwards"]))

    # D. Cancel.
    none = lambda s: [] if s["shown"] is None and s["drop"] is None else [f"a picture is still there: {s['drop']}"]
    case("D: 'Cancel image' ends the wait at once: the buttons are back, the window says there is no picture, and the late answer changes nothing, in the form or in any export",
         "P8.form();P8.take('A');R6.click('[data-do=noshot]');const s=P8.step();await P8.go('A');const e=P8.step();return {s,e,o:await P8.all()}",
         lambda r: free(r["s"], "removed") + free(r["e"], "removed") + none(r["e"]) + ([] if "no picture now" in r["e"]["msg"] else [r["e"]["msg"]]) + agree(r["o"]))
    case("D: cancelled, the preview opened, and only then the late answer: the open preview, its text and every export stay without a picture",
         "P8.form();P8.take('A');R6.click('[data-do=noshot]');R6.click('[data-do=preview]');const t=document.getElementById('fbText').value;await P8.go('A');return {t,o:await P8.all()}",
         lambda r: agree(r["o"]) + ([] if r["t"] == r["o"]["text"] else ["the preview text changed"]))
    try:  # The keyboard: the focus goes to 'Cancel image', and Enter presses it.
        c.run("P8.form();document.getElementById('fbFile').focus();P8.take('A');1"); f = c.run("P8.step().focus")
        for t in ("keyDown", "keyUp"):
            c.call("Input.dispatchKeyEvent", type=t, key="Enter", code="Enter", windowsVirtualKeyCode=13, **({"text": "\r"} if t == "keyDown" else {}))
        s = c.run("P8.step()"); ok = f == "noshot" and s["state"] == "removed" and s["preview"] and s["focus"] == "fbFile"
    except Exception as e:
        f, s, ok = str(e)[:200], None, False
    check("D: by keyboard: after a file is chosen the focus is on 'Cancel image', Enter cancels, and the focus goes back to choosing a picture", ok, f"{f}, {s}")
    c.run("AT.feedback.close();P8.q=[];1")

    # E. Replacing A by B: same size, other pixels.
    case("E: A is there and B is being read: A is gone from the form at once and no report can be made, so A can never go out as B; then every export holds B's pixels, not A's",
         "P8.form();P8.take('A');await P8.go('A');const a=P8.step();P8.take('B');const s=P8.step(),p=await P8.push();await P8.go('B');return {a,s,p,o:await P8.all()}",
         lambda r: ([] if is_(r["a"]["shown"], A) else ["A was not shown"]) + held(r["s"]) + shut(r["p"]) + agree(r["o"], B))
    for order in ("BA", "AB"):
        case(f"E: A chosen, then B, both being read, {order[0]} answers first: {'the wait goes on when the older A answers, and ' if order == 'AB' else ''}only B is kept and exported",
             f"P8.form();P8.take('A');P8.take('B');await P8.go('{order[0]}');const m=P8.step();await P8.go('{order[1]}');return {{m,o:await P8.all()}}",
             lambda r, order=order: (held(r["m"]) if order == "AB" else free(r["m"], "ready")) + agree(r["o"], B))
    case("E: three files in a row, answered in the order B, A, C: the older answers do not end the wait for C, and C is exported",
         "P8.form();for(const k of ['A','B','C'])P8.take(k);await P8.go('B');const m=P8.step();await P8.go('A');const n=P8.step();await P8.go('C');return {m,n,o:await P8.all()}",
         lambda r: held(r["m"]) + held(r["n"]) + agree(r["o"], C))
    case("E: the replacement is cancelled: neither the new picture nor the old one is in the report, and the window says so",
         "P8.form();P8.take('A');await P8.go('A');P8.take('B');R6.click('[data-do=noshot]');await P8.go('B');const s=P8.step();return {s,o:await P8.all()}",
         lambda r: free(r["s"], "removed") + none(r["s"]) + ([] if "no picture now" in r["s"]["msg"] else [r["s"]["msg"]]) + agree(r["o"]))
    case("E: the replacement cannot be read: the old picture does not come back, and the window says so",
         "P8.form();P8.take('A');await P8.go('A');P8.take('junk');await P8.go('junk');const s=P8.step();return {s,o:await P8.all()}",
         lambda r: free(r["s"], "failed") + none(r["s"]) + ([] if "no picture now" in r["s"]["msg"] else [r["s"]["msg"]]) + agree(r["o"]))
    case("E: the file window is closed without choosing: the picture already there stays, and is exported",
         "P8.form();P8.take('A');await P8.go('A');P8.pick(null);document.getElementById('fbFile').dispatchEvent(new Event('cancel',{bubbles:true}));const s=P8.step();return {s,o:await P8.all()}",
         lambda r: free(r["s"], "ready") + agree(r["o"], A))
    case("E: a file being read, then a picture of the instruments: the late file changes nothing, and the picture of the instruments is what goes out",
         "P8.form();P8.take('A');R6.click('[data-do=shot]');const s=P8.step();await P8.go('A');return {s,o:await P8.all()}",
         lambda r: free(r["s"], "ready") + ([] if r["s"]["shown"] else ["no picture of the instruments"]) + agree(r["o"], np.frombuffer(base64.b64decode(r["s"]["shown"]["rgb"]), np.uint8).reshape(r["s"]["shown"]["h"], r["s"]["shown"]["w"], 3)))
    case("E: 'Screenshot' turned off while a replacement is read, and on again: no picture, the old one does not come back",
         "P8.form();P8.take('A');await P8.go('A');P8.take('B');R6.tick('screenshot',false);const s=P8.step();await P8.go('B');R6.tick('screenshot',true);const e=P8.step();return {s,e,o:await P8.all()}",
         lambda r: free(r["s"], "removed") + free(r["e"], "removed") + none(r["e"]) + agree(r["o"]))

    # F. Taken out in the preview.
    case("F: the picture unticked in the preview: no image data in the JSON, no CSV row, no text line, 'Save the picture' off; back to the form, another answer, and it stays out of Save locally, Copy and every export; ticked again, it is back",
         """P8.form();P8.take('A');await P8.go('A');R6.click('[data-do=preview]');R6.line('screenshot.picture',false);const x=await P8.all();R6.click('[data-do=form]');R6.type('fb_expected','another answer');const y=await P8.all();
            R6.line('screenshot.picture',true);const z=await P8.all();return {x,y,z}""",
         lambda r: agree(r["x"]) + agree(r["y"]) + ([] if "another answer" in r["y"]["json"] and "another answer" in r["y"]["text"] else ["the edit is missing"]) + agree(r["z"], A))

    # G. Files that cannot be read.
    case("G: a file that is not a picture: the window says so in words, the buttons are back, a report without a picture can be made, and another picture can be chosen and is exported",
         "P8.form();P8.take('junk');const w=P8.step();await P8.go('junk');const s=P8.step(),o=await P8.all();R6.click('[data-do=form]');P8.take('B');await P8.go('B');const e=P8.step();return {w,s,o,e,p:await P8.all()}",
         lambda r: held(r["w"]) + free(r["s"], "failed") + none(r["s"]) + ([] if "could not be read as a picture" in r["s"]["msg"] and "without it" in r["s"]["msg"] else [r["s"]["msg"]]) + agree(r["o"]) + free(r["e"], "ready") + agree(r["p"], B))
    case("G: with only 'Screenshot' ticked, a failed picture gives no empty report: the window asks for something to include",
         "P8.form();R6.tick('written',false);P8.take('junk');await P8.go('junk');const got=R6.catchAll();try{R6.click('[data-do=quicksave]');R6.click('[data-do=preview]');return [got.blobs.length,AT.feedback.state.step,document.getElementById('fbError').textContent===AT.T.fb.emptyReport]}finally{got.stop()}",
         lambda r: [] if r == [0, "form", True] else [r])
    case("G: a picture file cut off in the middle is refused: no half-read picture is attached",
         "P8.form();P8.take('cut');await P8.go('cut');const s=P8.step();return {s,o:await P8.all()}",
         lambda r: free(r["s"], "failed") + none(r["s"]) + agree(r["o"]))

    # H, I. Another draft, kind or experiment.
    case("H: the window closed while a picture is read, a new report opened with its own picture, then the old answer: the new report holds only its own",
         "P8.form();P8.take('A');AT.feedback.close();P8.form();P8.take('B');await P8.go('A');const m=P8.step();await P8.go('B');return {m,o:await P8.all()}", lambda r: held(r["m"]) + agree(r["o"], B))
    case("H: the same with no picture in the new report: it stays without one, also when the old answer comes with the preview open",
         "P8.form();P8.take('A');AT.feedback.close();AT.feedback.open('general');R6.type('fb_what','w');R6.click('[data-do=preview]');await P8.go('A');return {o:await P8.all()}", lambda r: agree(r["o"]))
    lev = "{const s=document.getElementById('fb_level');s.value='5';s.dispatchEvent(new Event('change',{bubbles:true}));}"
    case("I: another experiment chosen while a picture is read: the wait ends, the late answer is dropped, and the report has no picture",
         f"P8.form();P8.take('A');{lev}const s=P8.step();await P8.go('A');return {{s,o:await P8.all()}}", lambda r: free(r["s"], "removed") + agree(r["o"]))
    case("I: another kind of report chosen while a picture is read: the same",
         "P8.form();P8.take('A');R6.click('[data-do=menu]');R6.click('#feedback [data-kind=bug]');R6.type('fb_what','w');const s=P8.step();await P8.go('A');return {s,o:await P8.all()}", lambda r: free(r["s"], "removed") + agree(r["o"]))
    case("I: from the questionnaire to the scientific form while a picture is read: the same",
         "AT.feedback.open('questionnaire');const y=document.querySelector('[data-q=incorrect][value=yes]');y.click();R6.tick('screenshot',true);P8.take('A');const h=P8.step();R6.click('[data-do=science]');R6.type('fb_observed','o');R6.type('fb_expected','e');const s=P8.step();await P8.go('A');return {h,s,o:await P8.all()}",
         lambda r: held(r["h"]) + free(r["s"], "removed") + agree(r["o"]))

    # J. An active Exam.
    case("J: a picture ready in one report and one still being read in another, then an Exam: its report offers no picture, takes none from the earlier ones, refuses a file by force, and no export holds one (all kinds of report)",
         """const A=AT.app,out=[];for(const kind of AT.feedback.KINDS.concat('questionnaire')){A.begin(8,'bench',43);A.render();P8.form();P8.take('A');await P8.go('A');AT.feedback.close();P8.form();P8.take('B');AT.feedback.close();
            A.begin(8,'assess',43);A.render();AT.feedback.open(kind);for(const [f] of AT.feedback.FORMS[kind]||[['improve']])R6.type('fb_'+f,'words');const e=document.querySelector('[data-part=screenshot]');e.click();
            const no=[e.disabled,e.checked,!!document.getElementById('fbFile'),!!document.querySelector('[data-do=shot]')];
            const box=document.getElementById('feedback'),i=document.createElement('input');i.type='file';i.id='fbFile';box.append(i);P8.take('C');i.remove();const asked=P8.q.some(x=>x.name==='C');await P8.go('B');
            const s=P8.step().state;out.push({kind,no,asked,s,o:await P8.all()});AT.feedback.close();}A.begin(8,'bench',43);A.render();return out""",
         lambda r: ([] if len(r) == 9 else [len(r)]) + [f"{x['kind']}: {x['no']} {x['asked']} {x['s']} {agree(x['o'])}" for x in r if x["no"] != [True, False, False, False] or x["asked"] or x["s"] != "none" or agree(x["o"])])
    c.run("(()=>{const A=AT.app;if(A.context().exam){A.begin(8,'bench',43);A.render()}return 1})()")

    # K. The preview is one frozen copy, and the files the browser really saves.
    full = "const A=AT.app;A.begin(8,'bench',43);A.act(A.bench.KNOBS[0],.1);A.render();P8.form();R6.tick('reproduction',true);R6.tick('performance',true);P8.take('A');await P8.go('A');"
    case("K: with every part and some lines taken out, the ticked lines of the preview, its text, JSON, CSV, copied text and PNG hold the same lines and the same picture",
         full + "R6.click('[data-do=preview]');for(const l of ['reproduction.seed','reproduction.readings','performance.hints','written.reference'])R6.line(l,false);return await P8.all()",
         lambda o: agree(o, A) + ([] if len(o["lines"]) > 18 and sum(not t for _, t, _ in o["lines"]) >= 4 and '"seed"' not in o["json"] else [f"{len(o['lines'])} lines"]))
    case("K: the open preview does not follow the draft: answers, choices, bench data and picture changed behind it leave its text and every export as shown; a new preview then shows the changes",
         full + """R6.click('[data-do=preview]');const S=AT.feedback.state,x=await P8.all();S.text.observed='CHANGED BEHIND';S.included.reproduction=false;S.included.screenshot=false;S.snap.readings['1']='CHANGED BEHIND';S.snap.cx.optics.beam=99;if(S.snap.cx.log[0])S.snap.cx.log[0].type='CHANGED BEHIND';
            const keep=S.shot;S.shot=document.createElement('canvas');let threw=0;try{(function(){'use strict';S.data[0].value='CHANGED BEHIND'})()}catch(e){threw=1}const y=await P8.all();S.shot=keep;S.included.screenshot=true;R6.click('[data-do=form]');const z=await P8.all();return {x,y,z,threw}""",
         lambda r: agree(r["x"], A) + agree(r["y"], A) + ([] if r["x"] == r["y"] and r["threw"] else ["an export followed the draft"]) + ([] if "CHANGED BEHIND" in r["z"]["json"] and "reproduction" not in json.loads(r["z"]["json"]) else ["the new preview is not fresh"]) + agree(r["z"], A))
    case("K: 'Take these out' (personal details) in the preview: the preview, its text and every export lose them together and keep the picture",
         "P8.form();R6.type('fb_observed','write to someone@example.com please');P8.take('A');await P8.go('A');R6.click('[data-do=quicksave]');const at=AT.feedback.state.step,w=!!document.querySelector('[data-do=clean]');R6.click('[data-do=clean]');return {at,w,o:await P8.all()}",
         lambda r: ([] if r["at"] == "preview" and r["w"] else ["no warning"]) + agree(r["o"], A) + (["the address is still there"] if "someone@" in r["o"]["json"] + r["o"]["csv"] + r["o"]["text"] else []))
    d = Path(tempfile.mkdtemp(prefix="optez_dl"))
    try:
        dirs = []

        def folder():
            """A new empty folder for the next file (nothing is deleted meanwhile: Windows marks a saved file as downloaded a moment later)."""
            dirs.append(d / str(len(dirs))); dirs[-1].mkdir()
            c.call("Browser.setDownloadBehavior", behavior="allow", downloadPath=str(dirs[-1]))

        def wait_file(name):
            f, end = dirs[-1] / name, time.monotonic() + 30  # a watchdog, not a waiting time: the file is used as soon as it is complete
            while time.monotonic() < end:
                if f.exists() and f.stat().st_size and not list(dirs[-1].glob("*.crdownload")):
                    return f.read_bytes()
                time.sleep(0.05)
            raise RuntimeError(f"{name} was not saved; there: {[x.name for x in dirs[-1].iterdir()]}")
        o = {}
        folder()
        c.run("(async()=>{P8.form();P8.take('A');R6.click('[data-do=quicksave]');await P8.go('A');R6.click('[data-do=quicksave]');return 1})()"); direct = wait_file("opticez_feedback.json").decode("utf-8")
        o = c.run("(async()=>{const got=R6.catchAll();R6.click('[data-do=quickcopy]');await P8.soon();const cp=got.clip[0];got.stop();R6.click('[data-do=preview]');return {direct:{copy:cp},lines:[...document.querySelectorAll('.fbLines input')].map(e=>[e.dataset.line,e.checked,e.closest('label').querySelector('b').textContent]),canvas:P8.px(document.querySelector('.fbLines canvas')),text:document.getElementById('fbText').value,copy:cp,pngButton:!document.querySelector('[data-do=png]').disabled}})()")
        o["direct"]["json"] = direct
        for k, name in (("json", "opticez_feedback.json"), ("csv", "opticez_feedback.csv"), ("png", "opticez_picture.png")):
            folder(); c.run(f"R6.click('[data-do={k}]');1"); b = wait_file(name); o[k] = base64.b64encode(b).decode() if k == "png" else b.decode("utf-8")
        bad = agree(o, A)
        folder(); c.run("R6.line('screenshot.picture',false);R6.click('[data-do=json]');1"); j = wait_file("opticez_feedback.json").decode("utf-8")
        if "data:image" in j or "screenshot" in json.loads(j):
            bad.append("the saved JSON holds the unticked picture")
        there = [[x.name for x in q.iterdir()] for q in dirs]
        if [len(x) for x in there] != [1] * 5:
            bad.append(f"files saved per press: {there}")
    except Exception as e:
        bad = [f"{type(e).__name__}: {str(e)[:300]}"]
    finally:
        try:
            c.call("Browser.setDownloadBehavior", behavior="default")
        except Exception:
            pass
        shutil.rmtree(d, ignore_errors=True)
    check("K: the files the browser really saved to disk (Save locally pressed once too early and once when ready, JSON, CSV, PNG, then JSON with the picture unticked) hold what the preview shows; the early press saved nothing", not bad, "; ".join(bad)[:500])
    c.run("AT.feedback.close();P8.q=[];1")

    # L. Many times over.
    n0 = len(c.requests)
    case("L: 25 rounds of choosing, replacing, cancelling, failing, previewing, unticking and closing, in changing order: every round ends in the right state with the right buttons, every decoded image is closed, every dropped picture gives its memory back, every download link is released",
         """const bad=[],old=[],cu=URL.createObjectURL,ru=URL.revokeObjectURL,open=new Set();URL.createObjectURL=b=>{const u=cu.call(URL,b);open.add(u);return u};URL.revokeObjectURL=u=>{open.delete(u);ru.call(URL,u)};const ac=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){};
            const o0=P8.opened,c0=P8.closed,F=AT.feedback,say=(i,w)=>bad.push(i+': '+w);
            try{for(let i=0;i<25;i++){P8.form();const S=F.state;P8.take('A');if(i%2)await P8.go('A');if(S.shot)old.push(S.shot);P8.take('B');if(P8.step().preview)say(i,'preview on while reading');
              if(i%3===0){R6.click('[data-do=noshot]');await P8.go('B');if(!i%2)await P8.go('A');if(S.shot||S.shotState!=='removed')say(i,'cancel '+S.shotState)}
              else if(i%3===1){P8.take('junk');await P8.go('B');await P8.go('junk');if(S.shot||S.shotState!=='failed')say(i,'fail '+S.shotState);P8.take('C');await P8.go('C')}
              else{await P8.go('B');if(i%2===0)await P8.go('A')}
              const s=P8.step(),want=i%3===0?'removed':'ready';if(s.state!==want||!s.preview||!s.save||!s.copy)say(i,JSON.stringify([s.state,s.preview]));
              R6.click('[data-do=preview]');const pic=!!document.querySelector('[data-line="screenshot.picture"]');if(pic!==(want==='ready'))say(i,'preview line '+pic);if(pic){R6.line('screenshot.picture',false);if(!document.querySelector('[data-do=png]').disabled)say(i,'png on')}
              R6.click('[data-do=json]');R6.click('[data-do=form]');if(S.shot)old.push(S.shot);F.close();for(const x of P8.q.map(x=>x.name))await P8.go(x);}
              const t=performance.now();while(open.size&&performance.now()-t<20000)await R6.wait(50);
            }finally{URL.createObjectURL=cu;URL.revokeObjectURL=ru;HTMLAnchorElement.prototype.click=ac;F.open('general')}
            return {bad,links:open.size,decoded:P8.opened-o0,closed:P8.closed-c0,held:old.filter(x=>x.width).length,n:old.length}""",
         lambda r: r["bad"] + ([] if r["links"] == 0 and r["decoded"] == r["closed"] > 40 and r["held"] == 0 and r["n"] > 15 else [{k: r[k] for k in r if k != "bad"}]))
    c.run("P8.restore();1")
    r = case("the real decoder, not held back: a file chosen and the preview asked for at once: either it waits, or the preview has the picture", "P8.form();P8.take('B');R6.click('[data-do=preview]');for(let i=0;i<1000&&AT.feedback.state.shotState==='loading';i++)await R6.wait(10);return await P8.all()", lambda o: agree(o, B))
    text = c.run("JSON.stringify(AT.strings.en.fb)")
    check("no agreement to tick, no confirmation window and no upload came with the correction", not re.search(r"I agree|I accept|I consent|terms", text, re.I) and not re.search(r"\b(confirm|alert|prompt)\(|sendBeacon|fetch\(", (ROOT / "src" / "ui" / "feedback.js").read_text(encoding="utf-8")))
    check("no network request, no console errors", len(c.requests) == n0 and not c.requests and not c.errors, "; ".join(c.errors[:3] + c.requests[:3]))
