'use strict';
const assert=require('node:assert/strict');
const {createContext,evaluate}=require('./ui-smoke');
const app=createContext();
const run=expr=>evaluate(app,expr), get=id=>app.document.querySelector('#'+id);
const click=id=>get(id).click();
const input=(el,n)=>{el.value=String(n);el.oninput();};
const success=n=>run('NAIApp.onGenerationSuccess(JSON.stringify({cacheId:"solo'+n+'",thumbnailDataUrl:"data:image/png;base64,img",seed:42}))');
const next=()=>run('NAIAutoUI.nextFromNativeTimer()');
const select=i=>{get('duoPickRows').children[i].click();assert(!get('duoLock').disabled);click('duoLock');};
app.bridge.isBackgroundExecutionAllowed=()=>true;
run(`state.mainPositive='1girl, solo, style';state.mainNegative='text, watermark';
  state.characters=[{fixedPrompt:'own character',randomEnabled:true,randomCategories:['outfits'],randomPrompt:'old dress'}];
  NAICharacters.normalizeState();
  state.account={subscription:{trainingStepsLeft:100000,usage:{percent:100}}};
  state.autoSettings.count=16;state.autoSettings.infinite=false;
  state.autoSettings.copyrightFilter=['miside'];state.autoSettings.builtin2Enabled.characters=true;`);
click('duoSettings');click('duoSize1');
assert.equal(get('duoToggle').textContent,'1인 랜덤');
assert.equal(get('duoGroups').children.length,20);
assert(get('duoRoles').classList.contains('hidden'));
assert(!get('soloOptions').classList.contains('hidden'));
assert(get('duoCountHint').classList.contains('hidden'));
const rows=run('NAIDuo.allRows()'), byId=new Map(rows.map(r=>[r.id,r]));
for(const k of ['id','title','a'])assert.equal(new Set(rows.map(r=>r[k])).size,1000);
for(const group of run('NAISoloCatalog.groups'))assert.equal(rows.filter(r=>r.group===group).length,50);
assert.equal(new Set(rows.map(r=>r.scene)).size,200);
assert.equal(new Set(rows.map(r=>r.motion)).size,500);
assert(rows.every(r=>r.a.endsWith(r.motion+', '+r.mood)&&!r.b&&!r.c&&!/undefined|\|/.test(JSON.stringify(r))));
click('duoRandom');
const draw=()=>run('NAIDuo.draw().request');
const seen=new Set(),frames=new Set();
let previous=null;
for(let i=0;i<1000;i++){
  const req=draw(),d=req.duo,r=byId.get(d.id);
  assert.equal(req.characters.length,1);
  assert.equal(d.names.length,1);
  assert(d.names[0].includes('(miside)'));
  assert.equal(req.prompt,'1girl, solo, style');
  assert.equal(run('state.mainPositive'),req.prompt);
  assert.equal(req.negativePrompt,'text, watermark');
  assert.equal(req.characters[0].positive,'girl, '+d.names[0]+', alternate costume, '+r.a+', '+r.scene+', '+d.frame);
  assert.equal(run('state.characters[0].fixedPrompt'),req.characters[0].positive);
  assert(!/background|multiple views|collage|split screen/.test(d.frame));
  if(previous){
    assert.notEqual(d.frame,previous.frame);
    assert.notEqual(d.names[0],previous.names[0]);
  }
  previous=d;seen.add(d.id);frames.add(d.frame);
}
assert.equal(seen.size,1000);
assert(frames.size>8);
console.log('Solo cycle:',seen.size,'situations,',frames.size,'independent framings');
click('duoSettings');click('duoNone');
get('duoGroups').children[5].click();
assert.equal(run('NAIDuo.eligibleRows().length'),50);
click('duoBrowse');get('duoFilter').value='cafe';get('duoFilter').onchange();
get('duoRows').children[0].children[0].click();click('duoBack');click('duoOnly');
assert.equal(run('NAIDuo.eligibleRows().length'),1);
click('duoPick');select(0);
const pinned=draw(),again=draw();
assert.equal(again.duo.id,pinned.duo.id);
assert.equal(again.prompt,'1girl, solo, style');
assert(again.characters[0].positive.endsWith(', '+byId.get(again.duo.id).scene+', '+again.duo.frame));
assert.equal(again.duo.names[0],pinned.duo.names[0]);
assert.notEqual(again.duo.frame,pinned.duo.frame);
click('duoAll');click('duoNew');
assert(get('duoRoleB').classList.contains('hidden') && get('duoRoleC').classList.contains('hidden'));
get('duo-title').value='개인 장면';get('duo-scene').value='book shop';get('duo-a').value='red shirt, holding book, smiling';
click('duoSave');
assert.equal(run('NAIDuo.allRows().length'),1001);
click('duoMixed');
assert.equal(get('mixRows').children.length,2);
click('mixAdd');select(1);
const weights=get('mixRows').children;
[4,3,3].forEach((n,i)=>input(weights[i].children[1].children[0],n));
input(get('mixCount'),10);click('mixStart');
const plan=JSON.parse(run('JSON.stringify(state.autoSettings.solo.mixRows)'));
assert.equal(get('duoToggle').textContent,'1인 혼합');
assert(run('NAIAutoUI.isRunning()'));
let firstFour=new Set();
for(let i=0;i<10;i++){
  const d=app.generatedRequest.duo;
  assert.equal(app.generatedRequest.prompt,'1girl, solo, style');
  assert(app.generatedRequest.characters[0].positive.endsWith(', '+byId.get(d.id).scene+', '+d.frame));
  if(i<4)firstFour.add(d.names[0]);
  else assert.deepEqual(d.names,plan[i<7?1:2].names);
  success(i);
  if(i===3){click('autoPause');click('autoEditCount');click('mixPause');}
  else if(i<9)next();
}
assert(firstFour.size>1);
assert(!run('NAIAutoUI.isRunning()'));
const restored=createContext(app.savedDraft,[],app.savedPreferences);
assert.equal(evaluate(restored,'state.autoSettings.groupSize'),1);
assert.equal(evaluate(restored,'state.mainPositive'),'1girl, solo, style');
assert.equal(evaluate(restored,'state.characters[0].fixedPrompt'),run('state.characters[0].fixedPrompt'));
// Only tags still matching the previous version's marks should move to C1.
const oldDraft=JSON.parse(app.savedDraft);
oldDraft.mainPositive='1girl, cafe,\npark, my lighting, profile';
oldDraft.autoSettings.solo.lastSlots[0].fixedPrompt='girl, sample, smiling';
oldDraft.autoSettings.solo.sceneMarks=['park','old lighting','profile'].map((text,i)=>({
  at:oldDraft.mainPositive.indexOf(i===1?'my lighting':text),text,separator:i?', ':',\n'
}));
const upgraded=createContext(JSON.stringify(oldDraft),[],app.savedPreferences);
assert.equal(evaluate(upgraded,'state.mainPositive'),'1girl, cafe, my lighting');
assert.equal(evaluate(upgraded,'state.characters[0].fixedPrompt'),'girl, sample, smiling, park, profile');
assert.equal(evaluate(upgraded,'state.autoSettings.solo.sceneMarks'),undefined);
assert.equal(evaluate(restored,'NAIDuo.allRows().length'),1001);
assert.equal(evaluate(restored,'state.characters.length'),1);
assert.equal(evaluate(restored,'NAIDuo.autoPlan(10).blocks[0].count'),4);
click('duoSettings');click('duoMixOpen');
input(get('mixCount'),2);click('mixStart');
assert.deepEqual(app.generatedRequest.duo.names,plan[1].names);success(20);next();
assert.deepEqual(app.generatedRequest.duo.names,plan[2].names);success(21);
click('duoSettings');click('soloIndividual');
assert(!run('NAIDuo.active()'));
assert.equal(run('state.mainPositive'),'1girl, solo, style');
assert.equal(run('state.characters[0].fixedPrompt'),'own character');
assert(run('state.characters[0].randomEnabled'));
assert.equal(run('state.characters[0].randomCategories[0]'),'outfits');
assert(get('groupOptions').classList.contains('hidden'));
click('duoSize2');assert.equal(run('NAIDuo.allRows().length'),600);
click('duoSize3');assert.equal(run('NAIDuo.allRows().length'),650);
click('duoSize1');assert(!run('NAIDuo.active()'));
click('soloTheme');assert(run('NAIDuo.active()'));
assert.equal(run('state.autoSettings.solo.mixRows.length'),2);
const save=app.bridge.saveDraft;
app.bridge.saveDraft=()=>false;click('duoSize3');
assert.equal(run('state.autoSettings.groupSize'),1);
app.bridge.saveDraft=save;
click('duoRandom');click('gen');
assert.equal(app.generatedRequest.characters.length,1);
success(24);run('openHistoryPrompt()');
assert(get('duoHistory').textContent.includes('이 인물 고정'));
click('duoHistory');run('closeHistoryPrompt()');
assert.equal(get('duoToggle').textContent,'1인 고정');
console.log('Solo passed: filtered draws, pinned favorites, custom, mixture, pause, fixed-only, individual, history, restart and rollback');

// A single checkbox covers all theme sizes, including saved and custom scenes.
{
  const ctx=createContext();
  const read=expr=>evaluate(ctx,expr), el=id=>ctx.document.querySelector('#'+id);
  const tap=id=>el(id).click();
  const check=value=>{el('duoColor').checked=value;el('duoColor').onchange();};
  const main='1girl, solo, style';
  read("state.mainPositive='1girl, solo, style'");
  tap('duoSettings');tap('duoSize1');
  assert.equal(el('duoColor').checked,false);
  tap('colorBrowse');
  assert.equal(el('colorRows').children.length,63);
  tap('duoBack');
  const catalog=read('NAIColorThemes.rows');
  const themes=new Map(catalog.map(c=>[c.name,c]));
  assert.equal(themes.size,56);
  assert.equal(new Set(catalog.map(c=>c.prompt)).size,56);
  assert.equal(catalog.filter(c=>c.prompt.includes('spot color')).length,8);
  check(true);
  const reopened=createContext(ctx.savedDraft,[],ctx.savedPreferences);
  assert.equal(evaluate(reopened,'state.autoSettings.colorThemes'),true);
  let lastFamily='';
  for (const size of [1,2,3]) {
    tap('duoSize'+size);
    assert.equal(el('duoColor').checked,true);
    assert.equal(read('state.mainPositive'),main);
    const names=['alice','bob','carol'].slice(0,size);
    const row={id:'user-check',title:'예시',scene:'cafe, table',a:'red shirt',b:'blue shirt',c:'white shirt'};
    read('Object.assign(state.autoSettings.'+['','solo','duo','trio'][size]+',{changes:['+JSON.stringify(row)+'],fixedRoles:true,onlyStars:true,stars:["user-check"]})');
    const generate=retry=>read('NAIDuo.draw('+JSON.stringify(names)+','+JSON.stringify(retry)+').request');
    const seenColors=new Set();
    for(let n=0;n<56;n++){
      const req=generate(), color=themes.get(req.duo.colorTheme);
      assert(color);
      assert.notEqual(color.label,lastFamily);
      lastFamily=color.label;
      seenColors.add(color.name);
      const tail='cafe, table, '+req.duo.frame+', '+color.prompt;
      assert.equal(req.prompt,size===1?main:main+',\n'+tail);
      assert.equal(req.characters.length,size);
      assert.equal(req.characters[0].positive.endsWith(', '+tail),size===1);
      assert.equal([req.prompt,...req.characters.map(c=>c.positive)].filter(p=>p.includes(color.prompt)).length,1);
      if(!n){
        const retry=generate(req.duo.id);
        assert.equal(retry.duo.colorTheme,color.name);
        assert.equal(retry.prompt,req.prompt);
        assert.equal(retry.characters[0].positive,req.characters[0].positive);
      }
    }
    assert.equal(seenColors.size,56);
  }
  const persist=ctx.bridge.saveDraft;
  ctx.bridge.saveDraft=()=>false;check(false);
  assert.equal(el('duoColor').checked,true);
  ctx.bridge.saveDraft=persist;check(false);
  const plain=read("NAIDuo.draw(['alice','bob','carol']).request");
  assert.equal(plain.duo.colorTheme,undefined);
  assert.equal(plain.prompt,main+',\ncafe, table, '+plain.duo.frame);
  read('NAIDuo.setActive(false)');
  assert.equal(read('state.mainPositive'),main);
  console.log('Color themes passed: 56 palettes, all group sizes, retry, no stacking, persistence and rollback');
}

// Every size owns a separate 20-draw cycle. A retry must not use a new card.
{
  const ctx=createContext(), read=expr=>evaluate(ctx,expr);
  const tap=id=>ctx.document.querySelector('#'+id).click();
  read("state.mainPositive='style'");
  tap('duoSettings');
  for(const size of [1,2,3]){
    tap('duoSize'+size);
    const rows=read('NAIDuo.allRows()');
    const roles=['a','b','c'].slice(0,size);
    const costumes=rows.flatMap(row=>roles.map(k=>row[k]));
    assert(!costumes.some(s=>/\$|undefined/.test(s)));
    for(const word of ['bikini','one-piece swimsuit','dongtan dress','backless dress','dolphin shorts','nightgown']){
      assert(costumes.some(s=>s.includes(word)),size+' missing '+word);
    }
    for(const row of rows){
      assert(!/\b(wide shot|panorama|full body|upper body|cowboy shot|from above|from below|from side)\b/.test(row.scene),row.id);
      for(const role of roles){
        if(/bikini|swimsuit/.test(row[role]))assert(/beach|shore|ocean|island|pool/.test(row.scene),row.id);
      }
    }
    const names=JSON.stringify(['alice','beth','carol'].slice(0,size));
    const generate=id=>read('NAIDuo.draw('+names+','+JSON.stringify(id)+').request');
    let last='';
    for(let batch=0;batch<3;batch++){
      const frames=[];
      for(let i=0;i<20;i++){
        const r=generate(), f=r.duo.frame;
        assert(f && f!==last);
        last=f;frames.push(f);
        assert((size===1?r.characters[0].positive:r.prompt).endsWith(', '+f));
        if(i===7)assert.equal(generate(r.duo.id).duo.frame,f);
      }
      for(const [crop,n] of [['upper body',6],['cowboy shot',4],['full body',1]]){
        assert.equal(frames.filter(f=>f===crop).length,n);
      }
      for(const view of ['from above','from below','from side']){
        for(const crop of ['upper body','cowboy shot','portrait'])assert(frames.includes(view+', '+crop));
      }
    }
  }
  console.log('Wardrobe and framing passed: three sizes, 20-draw cycles, placement, retries');
}

{
  const ctx=createContext(), read=expr=>evaluate(ctx,expr);
  const el=id=>ctx.document.querySelector('#'+id);
  const check=(id,value)=>{el(id).checked=value;el(id).onchange();};
  read("state.mainPositive='style'");
  el('duoSettings').click();
  assert(el('duoFrame').checked && !el('duoColor').checked);
  for(const size of [1,2,3]){
    el('duoSize'+size).click();
    const key=['','solo','duo','trio'][size];
    const id=['','solo-coast-0-0','shore-0','trio-beach-0'][size];
    read('Object.assign(state.autoSettings.'+key+',{onlyStars:true,stars:["'+id+'"],fixedRoles:true})');
    const names=JSON.stringify(['alice','beth','carol'].slice(0,size));
    const generate=()=>read('NAIDuo.draw('+names+').request');
    const row=read('NAIDuo.eligibleRows()[0]');
    for(const [frame,color] of [[true,true],[false,true],[true,false],[false,false]]){
      check('duoFrame',frame);check('duoColor',color);
      const req=generate();
      assert.equal(!!req.duo.frame,frame);
      assert.equal(!!req.duo.colorTheme,color);
      const palette=read('NAIColorThemes.rows').find(x=>x.name===req.duo.colorTheme);
      const tail=[row.scene,req.duo.frame,palette?.prompt].filter(Boolean).join(', ');
      assert.equal(req.prompt,size===1?'style':'style,\n'+tail);
      for(let i=0;i<size;i++){
        assert(req.characters[i].positive.endsWith(row['abc'[i]]+(size===1?', '+tail:'')));
      }
    }
  }
  const reopened=createContext(ctx.savedDraft,[],ctx.savedPreferences);
  assert.equal(evaluate(reopened,'state.autoSettings.themeFraming'),false);
  ctx.bridge.saveDraft=()=>false;
  check('duoFrame',true);
  assert.equal(el('duoFrame').checked,false);
  console.log('Independent frame and color switches passed: all combinations, persistence, rollback');
}
