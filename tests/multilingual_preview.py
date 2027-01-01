"""Run from the project root with Playwright and Chrome installed."""
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from tools.build import compose
from playwright.sync_api import sync_playwright

html = Path(__file__).resolve().parents[1] / 'dist/AlignmentTrainer.html'
assert html.read_bytes() == compose()[0]
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', args=[] if '--gpu' in sys.argv else ['--disable-webgl'])
    page = browser.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(html.as_uri())
    print(errors[:2])
    print(page.evaluate("""() => {
      const codes = 'ar de es fa fr ja ko ur zh-Hans en'.split(' ');
      const A=AT.app, menu=document.getElementById('quickLang');
      if(menu.options.length!==10) throw Error('menu');
      let n=0;
      for(const mode of ['guided','bench','hard','assess']) for(let i=1;i<=13;i++){
        A.begin(i,mode,43);
        const b=A.bench;
        A.act(b.KNOBS[0],0.01,true);
        const before=JSON.stringify(b.state());
        for(const code of codes){
          menu.value=code;
          menu.dispatchEvent(new Event('change'));
          const pack=AT.strings[code];
          if(A.bench!==b || JSON.stringify(b.state())!==before ||
             document.documentElement.lang!==code ||
             document.documentElement.dir!==(['fa','ar','ur'].includes(code)?'rtl':'ltr') ||
             document.getElementById('progLang').value!==code ||
             document.getElementById('expName').textContent!==pack.levelNames[i] ||
             document.getElementById('objective').textContent!==pack.ui3.purpose[i] ||
             +document.getElementById('levelSel').value!==i) throw Error(mode+i+code);
          n++;
        }
      }
      return n;
    }"""), 'switches')
    page.evaluate('AT.app.openProgress()')
    page.select_option('#progLang','ur',timeout=3000)
    page.reload()
    assert page.input_value('#quickLang')=='ur'
    page.set_viewport_size(dict(width=390,height=844))
    for code in ['es','ja','ko','zh-Hans','ur','fa','ar','de','fr','en']:
        page.select_option('#quickLang',code,timeout=3000)
        page.wait_for_timeout(80)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),code
    assert not errors, errors[:3]
    for code in ['ar','ur','fa','es','de','ko','fr','ja','zh-Hans','en']:
        page.select_option('#quickLang',code)
        for mode,secs in [('bench',10),('hard',15),('assess',20)]:
            page.evaluate("mode=>{AT.app.begin(12,mode,43);AT.app.render()}",mode)
            page.wait_for_timeout(60)
            assert str(secs)+' s' in page.inner_text('#noteText'),(code,mode,page.inner_text('#noteText'))
        page.evaluate("AT.app.begin(1,'bench',43)")
        page.wait_for_timeout(80)
        assert page.evaluate("""() => {
          const T=AT.T, by=id=>document.getElementById(id);
          return by('abTitle').textContent===T.about.title &&
            by('aboutBtn').title===T.about.button &&
            by('optAir').options[0].textContent===T.ui3.airs[by('optAir').options[0].value] &&
            document.querySelector('.knob b').textContent===T.ui3.short.m1h &&
            document.querySelector('.knob .dial').getAttribute('aria-label')===T.knobs.m1h;
        }"""),code
        if '--capture' in sys.argv and code in ('ur','de','zh-Hans'):
            Path('build').mkdir(exist_ok=True)
            page.screenshot(path='build/mobile_'+code+'.png',full_page=True)
    assert not errors,errors[:3]
    print('30 hold durations and 10 sets of live labels checked')
    browser.close()
    print('Preference, mobile page width and browser errors checked.')

