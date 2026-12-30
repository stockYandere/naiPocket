'use strict';
const assert=require('node:assert/strict');
const {createContext,evaluate}=require('./ui-smoke');
const app=createContext(), get=id=>app.document.querySelector('#'+id);
const run=expr=>evaluate(app,expr);
const click=id=>get(id).click();
function input(el,value){el.value=String(value);el.oninput();}
const cards=()=>get('mixRows').children;
const control=(i,j)=>cards()[i].children[1].children[j];
const change=(i,w)=>input(control(i,0),w);
const success=n=>run('NAIApp.onGenerationSuccess(JSON.stringify({cacheId:"mix'+n+'",thumbnailDataUrl:"data:image/png;base64,img",seed:42}))');
const next=()=>run('NAIAutoUI.nextFromNativeTimer()');
const pair=()=>app.generatedRequest.duo.names;
const append=(a,b)=>{
  click('mixAdd');
  get('duoPickRows').children[a].click();
  get('duoPickRows').children[b].click();
  click('duoLock');
};
app.bridge.isBackgroundExecutionAllowed=()=>true;
run(`state.mainPositive='2girls, artist:example';
 state.account={subscription:{trainingStepsLeft:100000,usage:{percent:100}}};
 state.autoSettings.infinite=true;NAIDuo.setActive(true)`);
const names=Array.from(run('NAIDuo.pool().available.slice(0,8).map(x=>x.name)'));
assert.equal(names.length,8);
const pairs=[0,2,4,6].map(i=>names.slice(i,i+2));
click('duoSettings');click('duoPick');
get('duoPickRows').children[0].click();
get('duoPickRows').children[1].click();
click('duoLock');
click('duoMixOpen');
assert.equal(cards().length,1);
append(2,3);append(4,5);append(6,7);
assert.equal(cards().length,4);
append(1,0);
assert.equal(cards().length,4);
click('duoBack');
control(1,2).click();
assert(cards()[0].children[0].textContent.includes(names[2].replace(/_/g,' ')));
control(0,3).click();
input(get('mixCount'),100);
[30,20,10,30].forEach((w,i)=>change(i,w));
assert.deepEqual(cards().map((_,i)=>control(i,1).textContent.split('\n')[1]),['34장','22장','11장','33장']);
assert(run(`(()=>{
 for(let total=1;total<=9999;total++){
  const counts=NAIDuoMix.allocate([30,20,10,30].map(weight=>({weight})),total);
  if(counts.reduce((n,v)=>n+v,0)!==total)return false;
 }
 return true;
})()`));
input(get('mixCount'),0);assert(get('mixStart').disabled);
input(get('mixCount'),9);
change(0,'');assert(get('mixStart').disabled);change(0,30);
click('mixStart');
assert.equal(run('state.autoSettings.infinite'),false);
assert.equal(run('state.autoSettings.count'),9);
assert(run('NAIAutoUI.isRunning()'));
assert.equal(get('duoToggle').textContent,'고정 목록');
const firstScene=app.generatedRequest.duo.id;
run('NAIApp.onGenerationError(JSON.stringify({status:500,message:"retry"}))');
next();
assert.equal(app.generatedRequest.duo.id,firstScene);
const expected=[0,0,0,1,1,2,3,3,3];
for (const [i,p] of expected.entries()){
  assert.deepEqual(pair(),pairs[p]);
  success(i);
  if(i<expected.length-1)next();
}
assert(!run('NAIAutoUI.isRunning()'));
const reloaded=createContext(app.savedDraft,[],app.savedPreferences);
assert.deepEqual(Array.from(evaluate(reloaded,'NAIDuo.autoPlan(9).blocks.map(b=>b.count)')),[3,2,1,3]);
assert.equal(evaluate(reloaded,'state.autoSettings.count'),9);
assert.equal(evaluate(reloaded,'NAIDuo.mixEnabled()'),true);
// The draft still works after a work filter change. A blocked save must roll back total too.
run("state.autoSettings.copyrightFilter=['nothing available']");
click('duoSettings');click('duoMixOpen');
const save=app.bridge.saveDraft;
app.bridge.saveDraft=()=>false;
input(get('mixCount'),19);change(0,999);
click('mixStart');
assert(!run('NAIAutoUI.isRunning()'));
assert.equal(run('state.autoSettings.count'),9);
assert.equal(run('state.autoSettings.duo.mixRows[0].weight'),30);
app.bridge.saveDraft=save;
click('duoClose');
click('auto');
assert.deepEqual(pair(),pairs[0]);
click('duoSettings');
assert.equal(+get('mixCount').value,8);
assert(get('mixCount').disabled);
change(0,0);change(1,1);change(2,0);change(3,3);
click('mixSave');
assert.deepEqual(pair(),pairs[0]);
success(10);next();
assert.deepEqual(pair(),pairs[1]);success(11);
click('duoSettings');
assert.equal(+get('mixCount').value,7);
click('duoClose');
next();
assert.deepEqual(pair(),pairs[1]);success(12);
next();
assert.deepEqual(pair(),pairs[3]);
click('duoSettings');
for(let i=0;i<4;i++)change(i,0);
assert(get('mixSave').disabled);
change(2,1);
success(13);
assert.equal(+get('mixCount').value,5);
click('mixSave');
for(let i=0;i<5;i++){next();assert.deepEqual(pair(),pairs[2]);success(14+i);}
assert(!run('NAIAutoUI.isRunning()'));
click('gen');
assert.deepEqual(pair(),pairs[0]);
success(20);
click('duoSettings');click('duoMixOpen');click('mixOff');
assert(!run('NAIDuo.mixEnabled()'));
assert.equal(get('duoToggle').textContent,'2인 고정');
click('duoMixOpen');
control(1,4).click();
assert.equal(cards().length,3);
click('duoClose');
console.log('Mix passed: weights normalized, exact totals, registration order, retry, edits, single generation and persistence');

// Target edits are totals. Preserve finished pairs even through a second resize.
const status=()=>run('NAIAutoUI.mixStatus()');
run(`state.autoSettings.count=300;
 state.autoSettings.duo.mixRows=${JSON.stringify(pairs)}.map((names,i)=>({names,weight:[1,24,12,13][i]}));
 state.autoSettings.duo.mixEnabled=true;`);
click('auto');
for(let i=0;i<6;i++){
  assert.deepEqual(pair(),pairs[0]);
  if(i===5){click('duoSettings');click('mixPause');assert(status().pausing);assert(get('mixCount').disabled);}
  success(30+i);
  if(i<5)next();
}
assert(status().paused);
assert.equal(get('autoPause').textContent,'재개');
assert.equal(+get('mixCount').value,300);
assert(!get('mixCount').disabled);
assert.equal(get('mixUnit').textContent,'총');
const frozen=app.generatedRequest;
next();next();
assert.equal(app.generatedRequest,frozen);
for(const bad of [0,5,6,7.5,10000,'']){
  input(get('mixCount'),bad);
  assert(get('mixSave').disabled);
  assert(get('mixPause').disabled);
}
input(get('mixCount'),100);
assert(get('mixStatus').textContent.includes('94장 남음'));
assert.deepEqual(cards().map((_,i)=>control(i,1).textContent.split('\n').at(-1)),['완료','46장','23장','25장']);
app.bridge.saveDraft=()=>false;
click('mixSave');
assert(status().paused);
assert.equal(status().target,300);
assert.equal(run('state.autoSettings.count'),300);
app.bridge.saveDraft=save;
click('mixSave');
assert(status().paused);
assert.equal(status().target,100);
assert.equal(status().completed,6);
assert.equal(status().remaining,94);
assert.equal(run('state.autoSettings.duo.mixRows[0].weight'),1);
assert.equal(app.generatedRequest,frozen);
click('autoEditCount');
assert.equal(+get('mixCount').value,100);
input(get('mixCount'),104);
click('mixPause');
assert(!status().paused);
assert.equal(status().target,104);
assert.deepEqual(pair(),pairs[1]);
const resumed=app.generatedRequest;
next();assert.equal(app.generatedRequest,resumed);
success(36);
click('autoPause');
assert(status().paused);
assert.equal(status().completed,7);
click('autoEditCount');input(get('mixCount'),100);click('mixPause');
for(let i=0;i<93;i++){
  assert.deepEqual(pair(),pairs[i<45?1:i<68?2:3]);
  success(37+i);
  if(i<92)next();
}
assert(!status());
assert.equal(app.lastForegroundCompletion.completed,100);
assert.equal(app.lastForegroundCompletion.target,100);
assert.equal(run('state.autoSettings.count'),100);
assert.equal(get('auto').textContent,'자동생성');
assert(get('autoPause').classList.contains('hidden'));
// A recoverable error while pausing must not consume an image or lose the scene.
click('auto');
const retry=app.generatedRequest;
click('autoPause');
run('NAIApp.onGenerationError(JSON.stringify({status:500,message:"retry"}))');
assert(status().paused && status().completed===0);
click('autoPause');assert.equal(app.generatedRequest.duo.id,retry.duo.id);
assert.deepEqual(pair(),pairs[0]);
success(170);click('autoPause');click('auto');
assert(!status());next();assert(!status());
// Regular mode uses the same target without switching on pair mode.
run("NAIDuo.setActive(false);state.autoSettings.count=7;state.autoSettings.infinite=false");
click('auto');
success(180);click('autoPause');click('autoEditCount');
assert.equal(run('state.activePanel'),4);
get('autoInterval').value='2';get('autoJitter').value='0';
get('autoInfinite').checked=false;get('autoCount').value='3';get('autoCount').onchange();
assert.equal(status().target,3);
assert.equal(status().remaining,2);
run("state.mainPositive='new prompt while paused'");
click('autoPause');
assert.equal(app.generatedRequest.prompt,'new prompt while paused');
success(181);next();success(182);
assert(!status());assert.equal(app.lastForegroundCompletion.completed,3);
console.log('Pause, late timers, 6/300 to 6/100, repeated resizing, skipped pairs, retry and regular edits passed');

// A single explicit choice resets both overrides, without spending a request
// or erasing the saved weight table. Keep the existing plan on failure.
run(`state.autoSettings.count=3;state.autoSettings.duo.pair=${JSON.stringify(pairs[0])};
 state.autoSettings.duo.mixEnabled=true;state.autoSettings.copyrightFilter=['no matches'];`);
const table=run('JSON.stringify(state.autoSettings.duo.mixRows)');
const previousRequest=app.generatedRequest;
click('duoSettings');click('duoRandom');
assert(get('duoPlan').textContent.includes('후보 부족'));
assert(run('NAIDuo.mixEnabled() && !!state.autoSettings.duo.pair'));
run("state.autoSettings.copyrightFilter=['miside'];state.autoSettings.builtin2Enabled.characters=true");
assert(run('NAIDuo.pool().available.length>=3'));
app.bridge.saveDraft=()=>false;
click('duoRandom');
assert(run('NAIDuo.mixEnabled() && !!state.autoSettings.duo.pair'));
app.bridge.saveDraft=save;
click('duoRandom');
assert.equal(get('duoToggle').textContent,'2인 랜덤');
assert.equal(app.generatedRequest,previousRequest);
assert(get('duoModal').classList.contains('hidden'));
const restored=createContext(app.savedDraft,[],app.savedPreferences);
assert(evaluate(restored,'NAIDuo.active() && !NAIDuo.mixEnabled() && !state.autoSettings.duo.pair'));
assert.equal(evaluate(restored,'JSON.stringify(state.autoSettings.duo.mixRows)'),table);
click('gen');
const single=pair().slice().sort();
assert(single.every(n=>n.includes('(miside)')));
success(200);
click('auto');
let last=single;
for(let i=0;i<3;i++){
  const current=pair().slice().sort();
  assert(current.every(n=>n.includes('(miside)')));
  assert.notEqual(current[0],current[1]);
  assert.notDeepEqual(current,last);
  last=current;
  success(201+i);
  if(i<2)next();
}
for(const paused of [false,true]){
  run(`state.autoSettings.duo.mixEnabled=true;state.autoSettings.duo.pair=${JSON.stringify(pairs[0])};`);
  click('auto');
  const submitted=app.generatedRequest;
  if(paused){click('autoPause');success(210);}
  click(paused?'autoEditCount':'duoSettings');
  assert(!get('mixRandom').classList.contains('hidden'));
  click('mixRandom');
  assert.equal(app.generatedRequest,submitted);
  assert.equal(status().paused,paused);
  assert.equal(status().target,3);
  if(paused)click('autoPause');
  else {success(210);next();}
  assert(!run('NAIDuo.mixEnabled() || !!state.autoSettings.duo.pair'));
  assert(pair().every(n=>n.includes('(miside)')));
  success(211);next();
  assert(pair().every(n=>n.includes('(miside)')));
  success(212);
  assert(!status());
  assert.equal(run('JSON.stringify(state.autoSettings.duo.mixRows)'),table);
}
console.log('Random duo passed: filters, persistence, single, automatic, in-flight and paused switching');

// One random segment draws anew inside the same filtered pool, even with a
// different pair locked for single generation. Fixed combinations are reusable.
run(`state.autoSettings.duo.mixRows=[];state.autoSettings.duo.pair=null;
 state.autoSettings.duo.mixEnabled=false;state.autoSettings.count=100;`);
click('duoSettings');click('duoMixed');
assert.equal(cards().length,1);
assert(get('mixStart').disabled);
assert(cards()[0].children[0].textContent.includes('매번 두 명 랜덤'));
append(0,1);append(2,3);
const group=Array.from(run('NAIDuo.pool().available.map(x=>x.name)'));
const ab=group.slice(0,2),cd=group.slice(2,4);
[40,30,30].forEach((w,i)=>change(i,w));
const preview=()=>cards().map((_,i)=>control(i,1).textContent.split('\n').at(-1));
assert.deepEqual(preview(),['40장','30장','30장']);
click('mixFixed');
assert.deepEqual(preview(),['50장','50장']);
click('mixMixed');
assert.deepEqual(preview(),['40장','30장','30장']);
input(get('mixCount'),1);
assert(get('mixStart').disabled);
input(get('mixCount'),100);
run(`state.autoSettings.duo.pair=${JSON.stringify(pairs[0])};state.autoSettings.duo.fixedRoles=true;`);
click('mixStart');
assert.equal(get('duoToggle').textContent,'랜덤+고정');
assert(status());
const mixedReload=createContext(app.savedDraft,[],app.savedPreferences);
assert.deepEqual(Array.from(evaluate(mixedReload,'NAIDuo.autoPlan(100).blocks.map(b=>b.count)')),[40,30,30]);
let prior='';
for(let i=0;i<100;i++){
  if(i<40){
    assert(pair().every(name=>group.includes(name)));
    assert.notEqual(pair()[0],pair()[1]);
    const key=pair().slice().sort().join('|');
    assert.notEqual(key,prior);
    prior=key;
  }else assert.deepEqual(pair(),i<70?ab:cd);
  success(300+i);
  if(i<99)next();
}
assert(!status());
click('gen');assert.deepEqual(pair(),pairs[0]);success(400);
click('duoSettings');
assert.equal(get('duoPlan').textContent,'자동생성 · 랜덤 40장 → 고정1 30장 → 고정2 30장');
click('duoMixed');
control(0,3).click();
assert.deepEqual(preview(),['30장','40장','30장']);
click('mixFixed');click('mixSave');
assert.equal(get('duoToggle').textContent,'고정 목록');
assert.deepEqual(Array.from(run('NAIDuo.autoPlan(100).blocks.map(b=>b.count)')),[50,50]);
click('duoSettings');click('duoMixed');
assert.deepEqual(preview(),['30장','40장','30장']);
run("state.autoSettings.copyrightFilter=['no matches']");
input(get('mixCount'),10);assert(get('mixStart').disabled);
assert(get('mixNotice').textContent.includes('후보'));
click('mixFixed');assert(!get('mixStart').disabled);
run("state.autoSettings.copyrightFilter=['miside']");
click('mixMixed');click('mixStart');
assert.deepEqual(pair(),ab);
for(let i=0;i<3;i++){success(410+i);if(i<2)next();}
click('autoPause');click('autoEditCount');
assert.deepEqual(preview(),['완료','4장','3장']);
input(get('mixCount'),17);
assert.deepEqual(preview(),['완료','8장','6장']);
click('mixPause');
for(let i=0;i<14;i++){
  if(i<8)assert(pair().every(name=>group.includes(name)));
  else assert.deepEqual(pair(),cd);
  success(420+i);if(i<13)next();
}
assert(!status());
console.log('Mixed and fixed-only modes passed: 40/30/30, independent lock, reordering, switching, reload, pause and resize');
