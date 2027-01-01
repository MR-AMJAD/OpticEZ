"""Exercise the offline comparison using real DOM controls in a clean Chrome profile."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
base=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from tools.build import compose
html=base/'dist/AlignmentTrainer.html'
(base/'build/facet').mkdir(parents=True, exist_ok=True)
assert html.read_bytes()==compose()[0]
with sync_playwright() as pw:
    for gpu in [False,True]:
        b=pw.chromium.launch(channel='chrome',args=[] if gpu else ['--disable-webgl'])
        p=b.new_page(viewport={'width':1440,'height':900})
        p.set_default_timeout(4000)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto(html.as_uri())
        assert p.evaluate('!!AT.app.view')==gpu
        p.evaluate("AT.app.begin(7,'guided',43)")
        p.locator('#facetLab summary').click()
        p.wait_for_function("document.getElementById('facet_reflected').textContent.length>0")
        def val(field):return p.inner_text('#facet_'+field)
        assert '3.374' in val('reflected'),val('reflected')
        start=val('returned')
        p.check('#facetIso')
        assert val('returned')!=start and '3.374' in val('reflected')
        p.check('#facetAR')
        assert '100.0' in val('reflected'),val('reflected')
        p.evaluate("AT.app.bench.setBlocked(true);AT.app.render()")
        assert all(val(k)=='0 W' for k in ['incident','reflected','guided','returned'])
        p.evaluate("AT.app.bench.setBlocked(false);AT.app.render()")
        titles=set()
        for width in [390,1440]:
            p.set_viewport_size(dict(width=width,height=900))
            for code in ['fr','es','de','fa','ar','ur','ko','zh-Hans','ja','en']:
                p.select_option('#quickLang',code)
                titles.add(p.inner_text('#facetTitle'))
                assert p.is_checked('#facetAR') and p.is_checked('#facetIso')
                assert p.evaluate("facetLab.scrollWidth<=facetLab.clientWidth+1"),(width,code)
            if not gpu:
                p.locator('#facetLab').screenshot(path=base/'build/facet'/('facet_'+str(width)+'.png'))
        assert len(titles)==10
        for mode in ('assess','hard','bench'):
            p.evaluate("m=>AT.app.begin(7,m,43)",mode)
            assert p.is_hidden('#facetLab') and not p.text_content('#facet_returned')
            assert p.evaluate('AT.facetReturn.read(AT.app.bench,false,false)===null')
        p.evaluate("AT.app.begin(8,'guided',43)")
        assert p.is_hidden('#facetLab') and not errors,errors[:2]
        b.close()
        print('WebGL',gpu,'passed, 10 languages at two widths, 4 modes, block and controls')

