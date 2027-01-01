// Run from the repository root using Node. No browser, network or learner data.
const fs = require('node:fs'), assert = require('node:assert/strict');
require('../src/ui/strings.js');
require('../src/ui/strings_feedback.js');
require('../src/ui/questions.js');
const locales = ['ar','de','es','fa','fr','ja','ko','ur','zh-Hans'];
const base = {...AT.strings.en,questions:AT.questions};
const flatten = (obj, prefix='', flat={}) => {
  for (const [k,v] of Object.entries(obj)) {
    const path=prefix ? prefix+'.'+k : k;
    if (typeof v==='function') flat[path]={kind:'function',source:String(v)};
    else if (typeof v==='string') flat[path]={kind:'string',source:v};
    else if (v && typeof v==='object') flatten(v,path,flat);
  }
  return flat;
};
for(const code of locales) require('../src/ui/lang/'+code+'.js');
const originalPacks={...AT.strings};
require('../src/ui/localize.js');
const english=flatten(base), report={};
for(const code of locales) {
  require('../src/ui/lang/'+code+'.js');
  const p=AT.strings[code], t=AT.language(code), pack=flatten(p);
  assert.equal(p.code,code);
  assert.equal(p.dir,['ar','fa','ur'].includes(code)?'rtl':'ltr');
  assert.ok(p.partial);
  assert.equal(Object.keys(p.knobs).length,Object.keys(base.knobs).length);
  for(const k of Object.keys(base.knobs)) assert.ok(p.knobs[k] && p.ui3.short[k],code+' '+k);
  for(const k of Object.keys(base.levelNames)) {
    for (const x of [p.levelNames[k],p.ui3.purpose[k],p.goal[k],p.irisTitle[k]]) assert.ok(x && !x.includes('undefined'));
    assert.equal(p.irisNames[k].length,base.irisNames[k].length);
    assert.ok(p.irisNames[k].every(Boolean));
  }
  for(const [id,v] of Object.entries({1:['0.1 mm'],2:['0.2 mm','0.5 mm'],3:['0.1 mm','0.3 mm'],4:['2°','0.1 mm'],5:['2%','2°'],6:['0.1 mm','λ/14 RMS'],7:['90%'],8:['0.5','90%'],9:['10 cm','0.05 mm','1 m','0.3 mm'],10:['95%','90%'],11:['TEM00','90%'],12:['λ/4','λ/2','1.8°','0.3%','PBS'],13:['RF']})){
    for(const token of v) assert.ok(p.goal[id].includes(token),code+' '+id+' '+token);
  }
  for (const [k,v] of Object.entries(pack)) {
    assert.ok(v.source.trim() && (v.kind==='function' || !v.source.includes('undefined')),code+' '+k);
    assert.equal((v.source.match(/\u2066/g)||[]).length,(v.source.match(/\u2069/g)||[]).length,k);
  }
  assert.ok(t.turns(-0.125).startsWith('−0.125'));
  const resolved=flatten(t);
  const {catalog,...manual}=originalPacks[code];
  const supplied=flatten(manual);
  // Punctuation, SI readings, the clock and empty coach outputs have no prose.
  const neutral=['prog.repNextItem','power','clock','coach.invalid','coach.done'];
  for(const k of neutral)assert.equal(resolved[k].source,english[k].source);
  const missing=Object.keys(english).filter(k=>!neutral.includes(k) && !supplied[k] && !Object.hasOwn(catalog,k) &&
    !(english[k].kind==='function' && resolved[k]?.source!==english[k].source));
  const shared=Object.keys(english).filter(k=>english[k].kind==='string' && english[k].source===resolved[k]?.source);
  assert.deepEqual(missing,[],code+' missing translations');
  const unused=Object.keys(pack).filter(k=>!english[k] && !['partial','holdLabel','turnUnit','code','dir','langName'].includes(k));
  report[code]={total:Object.keys(english).length,shared,missing,unused};
  console.log(code,report[code].total,'paths checked,',missing.length,'missing,',shared.length,'identical strings including identifiers');
}
if (process.argv[2]) fs.writeFileSync(process.argv[2],JSON.stringify({english,report},null,2));

