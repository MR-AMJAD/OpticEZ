"""Run on the compiled development page using isolated browser storage."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',args=['--disable-webgl'])
    page=browser.new_page(viewport={'width':1366,'height':768})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto((root/'dist/AlignmentTrainer.html').as_uri())
    result={}
    for code in ['en','de','fr','es','zh-Hans','ja','ko','fa','ar','ur']:
        page.select_option('#quickLang',code)
        result[code]=page.evaluate("""code=>{
          const A=AT.app,T=AT.T,by=id=>document.getElementById(id), report=[];
          for(const [key,item] of Object.entries(AT.strings.en.fb.q)){
            if(!Array.isArray(item)||!item[1]) continue;
            if(JSON.stringify(item[1].map(x=>x[0]))!==JSON.stringify(T.fb.q[key][1].map(x=>x[0])))throw Error(code+' response IDs '+key);
          }
          for(let i=1;i<=13;i++){
            A.begin(i,'assess',43);
            const b=A.bench, qs=(T.questions||AT.questions)[i];
            for(const kind of [...AT.feedback.KINDS,'questionnaire']){
              const F=AT.feedback;
              F.open(kind);
              const lines=F.build();
              if(!F.state.snap.exam || lines.some(x=>!['about','written'].includes(x.group)) ||
                 !lines.some(x=>x.id==='about.experiment' && x.value===i))throw Error(code+' exam feedback '+kind);
              F.close();
            }
            AT.expert.play(b,'right',1500);
            for(let j=0;j<600&&!b.state().done;j++)b.tick();
            A.render();
            if(!b.state().done||by('quiz').hidden)throw Error(code+' unsolved '+i);
            const order=[];
            for(let j=0;j<3;j++){
              const q=qs.findIndex(z=>z.q===by('quizQ').textContent);
              const src=AT.questions[i][q],tr=qs[q];
              const buttons=[...by('quizChoices').querySelectorAll('button')];
              const idx=buttons.map(el=>+el.dataset.k);
              if(q<0||tr.answer!==src.answer||buttons.length!==4||new Set(tr.choices.map(s=>s.trim())).size!==4)throw Error(code+' choices '+i+' '+q+' '+JSON.stringify(tr.choices));
              if(by('quizWhy').textContent||by('quizSource').textContent.includes(src.why))throw Error('early explanation');
              if(code!=='en' && (!by('quizSource').textContent.startsWith(src.q)||!idx.every((k,n)=>by('quizSource').textContent.includes(String.fromCharCode(65+n)+'. '+src.choices[k])))) throw Error('English order');
              order.push([q,idx]);
              buttons.find(el=>+el.dataset.k===src.answer).click();
              if(!by('quizWhy').textContent.endsWith(tr.why)||!by('quizWhy').textContent.startsWith(T.quiz.right)) throw Error('grading');
              by('quizNext').click();
            }
            if(new Set(order.map(o=>o[0])).size!==3)throw Error('repeat');
            A.render();A.closeBanner();
            A.openExplain();A.closeExplain();
            report.push([order,b.score({quiz:{right:3,asked:3}}).total]);
          }
          return report;
        }""",code)
        assert result[code]==result['en'],code
        print(code,'39 questions, scoring, option order and explanations passed',flush=True)
    browser.close()
    assert not errors,errors[:3]
    (root/'build/localization_checks').mkdir(exist_ok=True)
    (root/'build/localization_checks'/'exam_results.json').write_text(json.dumps(result),'utf8')

