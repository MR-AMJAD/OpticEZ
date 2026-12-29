"""Screenshots of a built OpticEZ page, as it runs: python tools/release_screenshots.py OUTDIR [--html PAGE] [--compare OLD.html]

Everything is taken from the page itself in Chrome or Edge (tests/chrome.py; BROWSER_PATH, OPTICEZ_GPU=1 for the
graphics card). Nothing is drawn or edited afterwards. With --compare, the same Level 5, 11 and 12 instrument panels
of an earlier build are taken too, named before_*.png, beside after_*.png of this one.
"""
import argparse, base64, os, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tests"))
ap = argparse.ArgumentParser()
ap.add_argument("out")
ap.add_argument("--html", default=str(ROOT / "dist" / "AlignmentTrainer.html"))
ap.add_argument("--compare")
a = ap.parse_args()
os.environ.setdefault("OPTICEZ_GPU", "1")
import chrome  # noqa: E402
from chrome import Chrome  # noqa: E402

out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
EXPERT = (ROOT / "tests" / "expert.js").read_text(encoding="utf-8")
NAMES = {1: "beam_walk", 2: "height", 3: "lens", 4: "telescope", 5: "relay_4f", 6: "objective", 7: "fiber", 8: "michelson",
         9: "mach_zehnder", 10: "spatial_filter", 11: "fabry_perot", 12: "waveplates_pbs", 13: "aom_double_pass"}
errors = []


def open_page(c, page):
    c.open(Path(page).resolve()); time.sleep(2); c.run(EXPERT); c.run("AT.app.setView&&AT.app.setView('3d');1")


def clip(c, sel, path):
    r = c.run(f"(()=>{{const e=document.querySelector('{sel}');if(!e)return null;const b=e.getBoundingClientRect();return [b.x+scrollX,b.y+scrollY,b.width,b.height]}})()")
    if not r or r[2] < 2:
        errors.append(f"{path.name}: {sel} not shown"); return
    d = c.call("Page.captureScreenshot", format="png", clip=dict(x=r[0], y=r[1], width=r[2], height=r[3], scale=1), captureBeyondViewport=True)["data"]
    path.write_bytes(base64.b64decode(d))


def play(c, lv, diff="bench", seed=42, moves=400, finish=False):
    c.run(f"""(()=>{{const A=AT.app;A.begin({lv},'{diff}',{seed});AT.expert.play(A.bench,'right',{moves});{'for(let i=0;i<900&&!A.bench.state().done;i++)A.bench.tick();' if finish else ''}A.render();return 1}})()""")
    time.sleep(1.4); c.run("AT.app.render();1")


def laser(c, level):  # 'low' or 'full', through the page's own button
    c.run(f"(()=>{{const b=[...document.querySelectorAll('button')].find(e=>e.textContent.trim()==='{level}');if(b)b.click();AT.app.render();return 1}})()")


def panels(c, prefix, page_is_new=True):
    """The instrument panels of the special cases, enlarged."""
    c.run("AT.layout.enlarge&&AT.layout.enlarge(true);1")
    play(c, 5, "bench"); c.run("AT.app.closeBanner&&AT.app.closeBanner();1"); laser(c, "Full"); time.sleep(0.6); clip(c, "#side", out / f"{prefix}level05_full_power.png"); laser(c, "Low")
    play(c, 11, "guided", moves=0); c.run("AT.app.bench.setBlocked(true);AT.app.render();1"); time.sleep(0.6); clip(c, "#side", out / f"{prefix}level11_blocked.png")
    c.run("AT.app.bench.setBlocked(false);1")
    play(c, 12, "guided", moves=0); time.sleep(0.6); clip(c, "#side", out / f"{prefix}level12_start.png")
    c.run("AT.layout.enlarge&&AT.layout.enlarge(false);1")


c = Chrome(1600, 900)
try:
    open_page(c, a.html)
    for lv in range(1, 14):
        play(c, lv, "guided" if lv in (11, 12, 13) else "bench"); c.run("AT.app.closeBanner();1"); time.sleep(0.4)
        c.screenshot(out / f"level{lv:02d}_{NAMES[lv]}.png")
    c.run("AT.layout.enlarge(true);1")
    for lv, st in ((3, ""), (5, "full_power"), (6, ""), (7, "blocked"), (8, ""), (9, ""), (10, ""), (11, ""), (11, "blocked"), (12, ""), (12, "start"), (13, ""), (13, "blocked")):
        play(c, lv, "guided" if lv >= 11 else "bench", moves=0 if st == "start" else 400); c.run("AT.app.closeBanner();1")
        if st == "blocked": c.run("AT.app.bench.setBlocked(true);AT.app.render();1")
        if st == "full_power": laser(c, "Full")
        time.sleep(0.6); clip(c, "#side", out / f"instruments_level{lv:02d}{'_' + st if st else ''}.png")
        if st == "blocked": c.run("AT.app.bench.setBlocked(false);1")
        if st == "full_power": laser(c, "Low")
    c.run("AT.layout.enlarge(false);1")
    c.run("AT.app.setView('top');1"); play(c, 8); c.run("AT.app.closeBanner();1"); time.sleep(0.4); c.screenshot(out / "top_view_level08.png"); c.run("AT.app.setView('3d');1")
    play(c, 8, "bench", finish=True); time.sleep(0.5); c.screenshot(out / "result_banner_level08.png")
    c.run("AT.app.closeBanner();AT.feedback.open();1"); time.sleep(0.4); clip(c, "#feedback .sheet", out / "feedback_menu.png")
    c.run("""(()=>{document.querySelector('[data-kind=science]').click();const s=AT.feedback.state;s.text.observed='Example: the far card shows one spot when both arms are open.';
      s.text.expected='Example: two overlapping spots of equal brightness.';document.querySelectorAll('#feedback textarea').forEach(e=>{if(s.text[e.id.replace('fb_','')])e.value=s.text[e.id.replace('fb_','')]});
      document.querySelector('[data-part=reproduction]').click();return 1})()"""); time.sleep(0.3)
    c.run("document.getElementById('feedback').style.overflow='visible';1"); clip(c, "#feedback .sheet", out / "feedback_scientific_error.png")
    c.run("document.querySelector('[data-do=preview]').click();1"); time.sleep(0.3); clip(c, "#feedback .sheet", out / "feedback_preview.png")
    # rc.6: a line taken out in the preview, then the form after an edit: the form names what stays out.
    c.run("""(()=>{document.querySelector('[data-line="reproduction.seed"]').click();document.querySelector('[data-do=form]').click();const e=document.getElementById('fb_expected');
      e.value='Example: two overlapping spots of equal brightness (edited).';e.dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('fbOffNote').scrollIntoView();return 1})()"""); time.sleep(0.3)
    clip(c, "#feedback .sheet", out / "feedback_exclusions_after_edit.png")
    c.run("document.querySelector('[data-do=preview]').click();1"); time.sleep(0.3); clip(c, "#feedback .sheet", out / "feedback_preview_after_edit.png")
    # rc.6.1: a picture file being read (its decoding is held back for the photograph), arrived, and in the preview.
    c.run("""(async()=>{AT.feedback.close();AT.feedback.open('bug');document.querySelector('[data-part=screenshot]').click();const w=document.getElementById('fb_what');w.value='Example: the picture shows what I saw.';w.dispatchEvent(new Event('input',{bubbles:true}));
      const v=document.createElement('canvas');v.width=640;v.height=320;const x=v.getContext('2d');x.fillStyle='#22507a';x.fillRect(0,0,640,320);x.fillStyle='#fff';x.font='40px sans-serif';x.fillText('Example picture',170,175);
      const b=await new Promise(r=>v.toBlob(r)),d=new DataTransfer();d.items.add(new File([b],'example.png',{type:'image/png'}));
      const real=window.createImageBitmap;window.createImageBitmap=f=>new Promise(r=>{window.__let=async()=>{window.createImageBitmap=real;r(await real.call(window,f))}});
      const e=document.getElementById('fbFile');e.files=d.files;e.dispatchEvent(new Event('change',{bubbles:true}));return 1})()"""); time.sleep(0.4)
    clip(c, "#feedback .sheet", out / "feedback_picture_loading.png")
    c.run("window.__let().then(()=>1)"); time.sleep(0.4); clip(c, "#feedback .sheet", out / "feedback_picture_ready.png")
    c.run("document.querySelector('[data-do=preview]').click();1"); time.sleep(0.3); clip(c, "#feedback .sheet", out / "feedback_picture_preview.png")
    c.run("AT.feedback.close();AT.feedback.open('questionnaire');1"); time.sleep(0.3); clip(c, "#feedback .sheet", out / "feedback_questionnaire.png")
    c.run("AT.feedback.close();1")
    play(c, 8, "assess", moves=3); c.run("AT.feedback.open('science');1"); time.sleep(0.3); clip(c, "#feedback .sheet", out / "feedback_during_exam.png")
    c.run("AT.feedback.close();document.getElementById('feedback').style.overflow='';AT.about.open();1"); time.sleep(0.3); c.screenshot(out / "about_the_physics.png")
    c.run("AT.about.close();AT.app.openProgress();1"); time.sleep(0.3); c.screenshot(out / "progress.png"); c.run("AT.app.closeProgress&&AT.app.closeProgress();1")
    errors += c.errors[:5]
finally:
    c.close()
# Close-ups of the 3D hardware, through the page's own close-up menu.
c = Chrome(1600, 900)
try:
    open_page(c, a.html)
    for lv in (1, 8, 12, 13):
        play(c, lv); c.run("AT.app.closeBanner();1")
        name = c.run("""(()=>{const s=document.getElementById('viewFocus');const o=[...s.options].find(x=>x.value&&!/^(overview|top|side)$/.test(x.value));if(!o)return null;s.value=o.value;s.dispatchEvent(new Event('change',{bubbles:true}));return o.textContent})()""")
        time.sleep(2.5); clip(c, "#stageBox", out / f"hardware_closeup_level{lv:02d}.png")
    errors += c.errors[:5]
finally:
    c.close()
for w, h, name in ((1366, 768, "laptop"), (1920, 1080, "large")):
    c = Chrome(w, h)
    try:
        open_page(c, a.html)
        for lv in ((1, 12) if name == "laptop" else (9,)):
            play(c, lv); c.run("AT.app.closeBanner();1"); time.sleep(0.5); c.screenshot(out / f"{name}_{w}x{h}_level{lv:02d}.png")
        errors += c.errors[:5]
    finally:
        c.close()
c = Chrome(390, 844)
try:
    c.size(390, 844, True); open_page(c, a.html)
    for lv in (1, 8, 12):
        play(c, lv); c.run("AT.app.closeBanner();scrollTo(0,0);1"); time.sleep(0.5); c.screenshot(out / f"phone_level{lv:02d}.png")
    c.run("AT.app.setView('top');1"); play(c, 8); c.run("AT.app.closeBanner();scrollTo(0,0);1"); time.sleep(0.4); c.screenshot(out / "phone_top_view_level08.png")
    c.run("AT.feedback.open('science');1"); time.sleep(0.3); c.screenshot(out / "phone_feedback.png")
    errors += c.errors[:5]
finally:
    c.close()
# WebGL turned off: a browser started without it.
P = chrome.subprocess.Popen
chrome.subprocess.Popen = lambda args, **k: P(args[:-1] + ["--disable-webgl", "--disable-3d-apis"] + args[-1:], **k)
try:
    c = Chrome(1366, 768)
finally:
    chrome.subprocess.Popen = P
try:
    open_page(c, a.html); play(c, 12); c.run("AT.app.closeBanner();1"); time.sleep(0.4); c.screenshot(out / "no_webgl_level12.png")
    errors += c.errors[:5]
finally:
    c.close()
# WebGL off on a 390 px phone: the Level 12 diagram (rc.6 moved its labels apart), and, with --compare, the same from the earlier page.
for page, prefix in ((a.html, ""),) + (((a.compare, "before_"), (a.html, "after_")) if a.compare else ()):
    chrome.subprocess.Popen = lambda args, **k: P(args[:-1] + ["--disable-webgl", "--disable-3d-apis"] + args[-1:], **k)
    try:
        c = Chrome(390, 844)
    finally:
        chrome.subprocess.Popen = P
    try:
        c.size(390, 844, True); open_page(c, page)
        for lv in ((12,) if not prefix else (5, 8, 10, 11, 12)):
            play(c, lv); c.run("AT.app.closeBanner();scrollTo(0,0);1"); time.sleep(0.5)
            if prefix:
                clip(c, "#benchView", out / f"{prefix}no_webgl_phone_diagram_level{lv:02d}.png")
            else:
                c.screenshot(out / f"no_webgl_phone_level{lv:02d}.png")
        errors += c.errors[:5]
    finally:
        c.close()
if a.compare:
    for page, prefix in ((a.compare, "before_"), (a.html, "after_")):
        c = Chrome(1600, 900)
        try:
            open_page(c, page); panels(c, prefix)
        finally:
            c.close()
print("pictures:", len(list(out.glob("*.png"))), "| problems:", errors or "none")
