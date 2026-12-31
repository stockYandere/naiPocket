'use strict';
const assert = require('node:assert/strict');
const {createContext,evaluate} = require('./ui-smoke');
const c = createContext();
const run = expr => evaluate(c,expr);
const click = id => c.document.querySelector('#'+id).click();
const success = id => run('NAIApp.onGenerationSuccess(JSON.stringify({cacheId:"'+id+'",thumbnailDataUrl:"data:image/png;base64,thumb",seed:12}))');
const all = run('NAIDuo.allRows()');
assert.equal(all.length,600);
for (const key of ['id','title','scene']) assert.equal(new Set(all.map(row=>row[key])).size,600);
for (const row of all) {
  assert(row.a && row.b && row.a !== row.b && row.scene);
  assert(!/undefined|\|/.test(JSON.stringify(row)));
}
assert.deepEqual(Array.from(run('NAIDuoCatalog.groups'),group=>all.filter(row=>row.group===group).length),[100,50,40,40,40,90,30,40,90,80]);
assert.equal(run('NAIDuo.active()'),false);
run(`state.mainPositive='  1girl, solo, 1.2::artist:test::, sunset  ';
  state.mainNegative='  blurry, text  ';
  state.characters=[{fixedPrompt:'old one',randomEnabled:true,randomCosplay:true,randomCategories:[],randomPrompt:'old dress'},{fixedPrompt:''},{fixedPrompt:'old three'}];
  NAICharacters.normalizeState();
  state.positionMode='custom'; state.seedFixed=true; state.seedValue=55;
  state.autoSettings.copyrightFilter=['miside'];`);
const basePrompt = run('state.mainPositive');
const snapshot=()=>run('JSON.stringify([state.mainNegative,NAIDuo.regular().characters,NAIDuo.regular().positionMode])');
function checkScene(request, context=c) {
  const row=all.find(row=>row.id===request.duo.id);
  const extras=(row.scene+', '+request.duo.frame).split(', ').filter(tag=>tag!=='sunset');
  assert.equal(request.prompt,basePrompt+',\n'+extras.join(', '));
  assert.equal(evaluate(context,'state.mainPositive'),request.prompt);
  assert.equal(request.negativePrompt,'  blurry, text  ');
  for (const role of [row.a,row.b]) {
    assert(request.characters.some(ch=>ch.positive.endsWith(', '+role)));
  }
}
function checkSlots(request, context=c) {
  const slots = JSON.parse(evaluate(context,'JSON.stringify(state.characters)'));
  assert.equal(slots.length,2);
  slots.forEach((slot,i)=>{
    const prompt = request.characters[i].positive;
    assert.equal(slot.fixedPrompt,prompt);
    assert.equal(slot.randomPrompt,'');
    assert(prompt.startsWith('girl, '+request.duo.names[i]+', alternate costume, '));
    assert.equal((prompt.match(/alternate[ _]+costume/ig)||[]).length,1);
  });
}
// Repeatable draw order for the recent-history checks below.
run(`window.oldRandom=Math.random;
  Math.random=(()=>{let seed=42;return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)})();`);
const before = snapshot();
click('duoToggle');
assert.equal(c.generatedRequest,null);
assert(run('NAIDuo.active()'));
click('gen');
const first = c.generatedRequest;
checkSlots(first);
checkScene(first);
assert.equal(first.negativePrompt, '  blurry, text  ');
assert.equal(first.seed,55);
assert.equal(first.positionMode,'ai');
assert.equal(first.characters.length,2);
assert(first.duo.names.every(n=>n.includes('(miside)')));
assert.notEqual(first.duo.names[0],first.duo.names[1]);
assert.equal(snapshot(),before);
success('duo1');
run('openHistoryPrompt()');
click('duoHistory');
run('closeHistoryPrompt()');
assert.equal(c.document.querySelector('#duoToggle').textContent,'2인 고정');
const again = createContext(c.savedDraft,[],c.savedPreferences);
checkSlots(first,again);
checkScene(first,again);
assert.deepEqual(Array.from(evaluate(again,'NAIDuo.draw().request.duo.names')),first.duo.names);
evaluate(again,'NAIDuo.setActive(false)');
assert.equal(evaluate(again,'state.characters[2].fixedPrompt'),'old three');
assert.equal(evaluate(again,'state.positionMode'),'custom');
assert.equal(evaluate(again,'state.mainPositive'),basePrompt);
run("state.autoSettings.copyrightFilter=['no match']");
const isLip=r=>r.characters.some(c=>/#(?:tiptoe )?kiss(?:,|$)/.test(c.positive));
const kisses=[isLip(first)];
const ids = new Set([first.duo.id]);
for(let i=1;i<600;i++){
  const r = run('NAIDuo.draw().request');
  assert.deepEqual(Array.from(r.duo.names),first.duo.names);
  checkSlots(r);
  const prompts = r.characters.map(ch=>ch.positive);
  checkScene(r);
  assert(!prompts.some(p=>/old dress|old one|old three|\(cosplay\)/.test(p)));
  ids.add(r.duo.id);
  kisses.push(isLip(r));
}
run('Math.random=window.oldRandom; delete window.oldRandom');
assert.equal(ids.size,600);
const ordered=Array.from(ids,id=>all.find(row=>row.id===id));
const setting=row=>row.id.split('-')[0];
assert.equal(new Set(all.map(setting)).size,148);
const repeated=(key,depth)=>ordered.filter((row,i)=>
  ordered.slice(Math.max(0,i-depth),i).some(other=>key(row)===key(other))).length;
// Relax the preference near exhaustion, never discard the remaining rows.
assert(repeated(setting,12)<10);
assert(repeated(row=>row.a.match(/#([^,]+)/)[1],6)<10);
assert(repeated(row=>row.scene.split(', ').at(-1),1)<10);
for (let i=0;i<=550;i++) assert.equal(kisses.slice(i,i+50).filter(Boolean).length,1);
assert.equal(all.filter(r=>/#(?:tiptoe )?kiss(?:,|$)/.test(r.a)).length,12);
assert.equal(snapshot(),before);
click('duoSettings');
click('duoUnlock');
assert(run('NAIDuo.validate()'));
click('duoClose');
click('gen');
assert.equal(first,c.generatedRequest);
run(`state.autoSettings.copyrightFilter=['test'];state.autoLibrary.groups.characters=[{id:'team',name:'team',enabled:true,
  entries:['1girl, alice_(test), beach, handstand','girl, alice (test), school uniform','girl, bobbie_(test), old dress','boy, guy_(test)','player_character_(miside)','unknown_(test)'].map((prompt,i)=>({id:'p'+i,prompt,copyright:'Test'}))}]`);
assert.equal(run('NAIDuo.pool().available.length'),2);
assert.equal(run('NAIDuo.pool().unknown.length'),1);
assert.equal(run('NAIDuo.validate()'),'');
click('duoSettings');
click('duoNone');
assert(run('NAIDuo.validate()'));
click('duoAll');
click('duoNew');
for(const [key,val] of Object.entries({title:'새 장면',scene:'quiet moon garden',a:'alternate_costume, flower dress, smiling, quiet moon garden, source#hug',b:'knit skirt, Alternate Costume, waving, target#hug, quiet_moon_garden'})) c.document.querySelector('#duo-'+key).value=val;
click('duoSave');
assert.equal(run('NAIDuo.allRows().length'),601);
run('state.autoSettings.duo.stars=[NAIDuo.allRows()[600].id]');
click('duoOnly');
const custom = run('NAIDuo.draw().request');
checkSlots(custom);
assert(custom.characters.find(ch=>ch.positive.includes('flower dress')).positive.includes('source#hug'));
assert(custom.characters.find(ch=>ch.positive.includes('knit skirt')).positive.includes('target#hug'));
assert.equal(custom.duo.title,'새 장면');
assert.equal(custom.prompt,basePrompt+',\nquiet moon garden, '+custom.duo.frame);
assert(custom.characters.every(ch=>!/quiet moon garden|old dress|handstand|beach|boy/.test(ch.positive)));
click('duoAll');
click('duoClose');
c.bridge.isBackgroundExecutionAllowed=()=>true;
run('state.account={subscription:{trainingStepsLeft:100000,usage:{percent:100}}};state.autoSettings.count=2');
click('auto');
const auto=c.generatedRequest;
checkSlots(auto);
checkScene(auto);
assert(auto.duo && auto.duo.names.every(name=>name.includes('test')));
success('duo2');
run('NAIAutoUI.nextFromNativeTimer()');
assert.notEqual(c.generatedRequest.duo.id,auto.duo.id);
checkScene(c.generatedRequest);
checkSlots(c.generatedRequest);
success('duo3');
assert(!run('NAIAutoUI.isRunning()'));
assert.equal(snapshot(),before);
click('duoToggle');
assert(!run('NAIDuo.active()'));
assert.equal(run('NAIAutoUI.buildRequest().characters.length'),3);
assert.equal(snapshot(),before);
assert.equal(run('state.mainPositive'),basePrompt);
const empty=createContext();
evaluate(empty,'state.characters=[]; NAIDuo.setActive(true);startGeneration()');
assert.equal(empty.generatedRequest.characters.length,2);
checkSlots(empty.generatedRequest,empty);
evaluate(empty,'NAIApp.onGenerationSuccess(JSON.stringify({cacheId:"pair",thumbnailDataUrl:"data:image/png;base64,thumb",seed:12}));openHistoryPrompt()');
const copy=empty.document.querySelector('#addHistoryCharacterPrompt');
assert.equal(copy.textContent,'2명 따로 추가');
copy.click();
assert(!evaluate(empty,'NAIDuo.active()'));
checkSlots(empty.generatedRequest,empty);

const picker = createContext();
const node = id => picker.document.querySelector('#'+id);
node('duoSettings').click();
node('duoPick').click();
node('duoPickRows').children[0].click();
node('duoPickRows').children[1].click();
node('duoLock').click();
assert.equal(node('duoToggle').textContent,'2인 고정');
node('duoRoles').click();
const pinned = evaluate(picker,'NAIDuo.draw().request');
const chosen = all.find(row=>row.id===pinned.duo.id);
assert(pinned.characters[0].positive.includes(chosen.a));
assert(pinned.characters[1].positive.includes(chosen.b));
node('duoUnlock').click();
assert.equal(node('duoToggle').textContent,'2인 랜덤');
picker.bridge.saveDraft=()=>false;
node('duoClose').click();
node('duoToggle').click();
assert.equal(evaluate(picker,'NAIDuo.active()'),true);

// Verify the catalog's action pairs independently of the random C1/C2 order.
// Compare to the same Danbooru general-tag snapshot used for autocomplete.
// The prefix is NovelAI syntax. User-created prompts remain unrestricted.
const tagWindow={};
require('node:vm').runInNewContext(require('node:fs').readFileSync(
  require('node:path').join(__dirname,'../app/src/main/assets/tag-data.js'),'utf8'),{window:tagWindow});
const dictionary=new Set(tagWindow.NAITagData.split('\n').filter(t=>t.startsWith('g')).map(t=>t.slice(1).replace(/_/g,' ')));
const actions=new Set(), vocabulary=new Set();
let directed=0, mutual=0;
for (const row of all) {
  const getAction=role=>role.split(', ').filter(tag=>tag.includes('#'));
  const a=getAction(row.a), b=getAction(row.b);
  assert.equal(a.length,b.length,row.id);
  assert.equal(a.length,1,row.id);
  const sceneTags=row.scene.split(', ');
  assert.equal(sceneTags.filter(t=>t==='yuri').length,1);
  assert(!sceneTags.includes('2girls'));
  for (const field of [row.scene,row.a,row.b]) {
    const tags=field.split(', ');
    assert.equal(new Set(tags).size,tags.length,row.id);
    for (const token of tags) {
      const word=token.replace(/^(source|target|mutual)#/,'');
      assert(dictionary.has(word),row.id+' unknown tag '+word);
      if (field!==row.scene) assert(!sceneTags.includes(token),row.id+' repeated '+token);
      vocabulary.add(word);
    }
  }
  const [side,tag]=a[0].split('#');
  actions.add(tag);
  assert(tag && ['source','target','mutual'].includes(side));
  assert.equal(b[0],{source:'target',target:'source',mutual:'mutual'}[side]+'#'+tag);
  assert(!row.scene.includes('#'));
  if (side==='mutual') mutual++; else directed++;
}
assert(directed>=380 && mutual>=200 && directed+mutual===all.length && actions.size>=140);
console.log(vocabulary.size+' tags verified against autocomplete, '+actions.size+' distinct actions');
const edited=createContext();
evaluate(edited,`state.autoSettings.duo={off:['일상·친구'],onlyStars:true,stars:['bake-0','maid-1'],changes:[
  {id:'maid-1',title:'테스트',scene:'my custom setting',a:'personal role A',b:'personal role B'},
  {id:'user-123',title:'개인',scene:'my other scene',a:'my A',b:'my B'}
]};NAIDraft.mark();NAIDraft.flush()`);
const saved=createContext(edited.savedDraft,[],edited.savedPreferences);
assert.equal(evaluate(saved,'NAIDuo.allRows().length'),601);
assert.equal(evaluate(saved,'NAIDuo.eligibleRows().length'),1);
assert.equal(evaluate(saved,'NAIDuo.eligibleRows()[0].a'),'personal role A');
assert.equal(evaluate(saved,'NAIDuo.eligibleRows()[0].scene'),'my custom setting');
assert.equal(evaluate(saved,'NAIDuo.allRows().at(-1).b'),'my B');
const scene=createContext();
const edit=expr=>evaluate(scene,expr);
edit(`state.mainPositive='2girls, yuri, 1.2::Maid_Cafe::, from side';
  NAIDuo.setActive(true);
  Object.assign(state.autoSettings.duo,{pair:['37_(reverse:1999)','regulus_(reverse:1999)'],stars:['maid-1'],onlyStars:true,fixedRoles:true});
  openPanel(1)`);
const draw=()=>edit('NAIDuo.draw().request');
const order=draw();
assert.equal(order.prompt,'2girls, yuri, 1.2::Maid_Cafe::, from side,\nsunlight, dessert');
assert(order.characters[0].positive.includes('mutual#heart hands duo, one eye closed, happy'));
assert(order.characters[1].positive.includes('mutual#heart hands duo, blush, shy'));
assert(order.characters.every(ch=>!/maid cafe|sunlight|dessert|from side|yuri/.test(ch.positive)));
assert.equal(scene.document.querySelector('#mainPrompt').value,order.prompt);
const swapped=edit(`(() => {
  const random=Math.random;
  state.autoSettings.duo.fixedRoles=false;
  Math.random=()=>0.1;
  try { return NAIDuo.draw().request; } finally { Math.random=random; }
})()`);
assert.deepEqual(Array.from(swapped.duo.names),Array.from(order.duo.names));
assert(swapped.characters[0].positive.includes('mutual#heart hands duo, blush, shy'));
assert(swapped.characters[1].positive.includes('mutual#heart hands duo, one eye closed, happy'));
edit("state.autoSettings.duo.stars=['bake-1']");
const reversed=edit(`(() => {
  const random=Math.random; Math.random=()=>0.1;
  try {return NAIDuo.draw().request;} finally {Math.random=random;}
})()`);
assert(reversed.characters[0].positive.includes("target#hand on another's cheek, food on face"));
assert(reversed.characters[1].positive.includes("source#hand on another's cheek, leaning forward"));
edit("state.autoSettings.duo.stars=['maid-1']");
draw();
const main=scene.document.querySelector('#mainPrompt');
function typeMain(value){main.value=value;main.oninput();}
typeMain('artist:test, '+order.prompt);
typeMain(main.value.replace('from side','from side, lineart'));
typeMain(main.value.replace('sunlight','tea table'));
typeMain(main.value+', extra detail');
edit("state.autoSettings.duo.stars=['cafe-0']");
const modified='artist:test, 2girls, yuri, 1.2::Maid_Cafe::, from side, lineart,\ntea table, extra detail';
assert.equal(draw().prompt,modified+',\n'+all.find(row=>row.id==='cafe-0').scene.replace(/^yuri, /,''));
assert.equal(draw().prompt,main.value);
edit('NAIDuo.setActive(false)');
assert.equal(main.value,modified);
assert.equal(edit('state.mainPositive'),modified);
edit("state.mainPositive='2girls, portrait'; NAIDuo.setActive(true)");
draw();
typeMain('new manual positive');
draw();
edit('NAIDuo.setActive(false)');
assert.equal(edit('state.mainPositive'),'new manual positive');
console.log('Duo mode passed: 600 main scenes, '+directed+' directed and '+mutual+' mutual pairs, slots, manual edits, filters, lock, restart, custom, single, auto and OFF');
