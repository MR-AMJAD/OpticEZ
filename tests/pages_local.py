"""Local GitHub Pages rehearsal. Requires Playwright and Chrome."""
import json
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from tools.stage_pages import stage, SITE

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kw):
        super().__init__(*args, directory=str(SITE.parent), **kw)

    def log_message(self, *args):
        pass

def check(pw, url, gpu, index):
    browser = pw.chromium.launch(channel='chrome', args=[] if gpu else ['--disable-webgl'])
    ctx = browser.new_context(service_workers='block')
    errors, requests = [], []
    def guard(route):
        r = route.request
        requests.append((r.method, r.url))
        if r.method == 'GET' and r.url == url:
            route.continue_()
        else:
            errors.append(r.url)
            route.abort()
    ctx.route('**/*', guard)
    p = ctx.new_page()
    p.set_default_timeout(6000)
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('websocket', lambda ws: errors.append(ws.url))
    res = p.goto(url)
    assert res.status == 200 and res.body() == index.read_bytes()
    p.select_option('#quickLang','ur')
    p.reload()
    assert p.input_value('#quickLang') == 'ur'
    assert p.evaluate('!!AT.app.view') == gpu
    for lang in 'fr de zh-Hans ja es fa ko ar ur en'.split():
        p.select_option('#quickLang',lang)
        assert p.evaluate('document.documentElement.lang') == lang
    for i in range(1,14):
        assert p.evaluate("""i=>{
            const a=AT.app;
            a.begin(i,'guided',43);
            a.act(a.bench.KNOBS[0],0.01,true);
            a.render();
            return +document.querySelector('#levelSel').value;
        }""",i) == i
        p.wait_for_timeout(90)
    p.click('#feedbackBtn')
    p.locator('[data-kind]').first.click()
    for field in p.locator('textarea[data-f]').all():
        field.fill('Pages local test')
    p.check('[data-part=screenshot]')
    shot = p.screenshot()
    p.set_input_files('#fbFile', dict(name='local.png',mimeType='image/png',buffer=shot))
    p.click('[data-do=preview]')
    with p.expect_download() as event:
        p.click('[data-do=json]')
    data = event.value.path().read_text(encoding='utf-8-sig')
    assert json.loads(data) and 'Pages local test' in data and 'data:image/' in data
    assert not errors, errors[:3]
    assert requests == [('GET',url)] * 2, requests[:3]
    print('PASS WebGL',gpu,'reload, 10 languages, 13 Guided levels, attached image JSON, only two page GETs')
    browser.close()

if __name__ == '__main__':
    index = stage()
    assert list(SITE.iterdir()) == [index]
    with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            for gpu in [False,True]:
                check(pw, 'http://127.0.0.1:%s/OpticEZ/' % server.server_port, gpu, index)
        finally:
            server.shutdown()
