'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { createContext, evaluate } = require('./ui-smoke');
const rows = fs.readFileSync(path.join(__dirname,'../app/src/main/assets/random/characters2.tsv'),'utf8')
  .trim().split('\n').map(line=>line.split('\t'));
const pool = app => JSON.parse(evaluate(app,'JSON.stringify(NAIAutoUI.activePool("characters"))'));
function openRow(app, category, group, entryId) {
  const list = app.document.querySelector('#autoDataList');
  list.querySelectorAll = () => [];
  app.document.querySelector('#autoDataCategory').value = category;
  evaluate(app,`NAIAutoUI.openFullList(${JSON.stringify(group)})`);
  const row = app.document.createElement('button');
  row.dataset.entry = entryId || /data-entry="([^"]+)"/.exec(list.innerHTML)[1];
  list.querySelectorAll = selector => selector==='[data-entry]'&&list.innerHTML.includes('data-entry="'+row.dataset.entry+'"') ? [row] : [];
  evaluate(app,`NAIAutoUI.openFullList(${JSON.stringify(group)})`);
  app.document.querySelector('#autoEditModal').classList.add('hidden');
  return row;
}
function tap(row) {
  row.onpointerdown({clientX:80,clientY:40});
  row.onpointerup({clientX:82,clientY:42});
  row.onclick({detail:1});
}
function hidden(app) { return app.document.querySelector('#autoEditModal').classList.contains('hidden'); }

async function run() {
  assert.strictEqual(rows.length,396);
  assert.strictEqual(rows.filter(row=>row[0]!==row[2]).length,124);
  assert(rows.every(row=>row.length===3 && /_\([^()]+\)$/.test(row[0]) && row[1] && row[2]));
  assert.strictEqual(rows.find(row=>row[2]==='jiu_niangzi')[0],'jiu_niangzi_(reverse:1999)');
  assert.strictEqual(rows.find(row=>row[2]==='komeiji_koishi')[0],'komeiji_koishi_(touhou)');
  assert.strictEqual(rows.find(row=>row[2]==='mash_kyrielight')[0],'mash_kyrielight_(fate)');
  const app = createContext();
  assert.strictEqual(pool(app).length,454,'two builtin spellings duplicated the same character');
  const originalNames = new Set(rows.filter(row=>row[0]!==row[2]).map(row=>row[2]));
  assert(!pool(app).some(entry=>originalNames.has(entry.prompt)), 'old builtin spelling shadowed Basic 2');
  evaluate(app,'NAIAutoUI.setGroupEnabled("characters","builtin",false)');
  assert.strictEqual(pool(app).length,396);

  // Exercise the actual preview and character request paths for every bundled entry.
  evaluate(app,'state.characters[0].fixedPrompt="fixed";state.characters[0].randomEnabled=true;NAIAutoUI.setCharacterRandomCategories(0,["characters"],["characters"]);Object.keys(state.autoSettings.enabled).forEach(k=>state.autoSettings.enabled[k]=k==="characters")');
  for (let i=0;i<rows.length;i++) {
    const result = evaluate(app,`NAIAutoUI.generateRandom(null,${i}).characters[0].prompt`);
    assert.strictEqual(result,rows[i][0]);
    assert.strictEqual(evaluate(app,'NAIAutoUI.buildRequest().characters[0].positive'),'fixed, '+rows[i][0]);
    assert.strictEqual(evaluate(app,`NAIAutoUI.generatePreviewRandom(function(){return ${(i+.1)/rows.length}}).prompt`),rows[i][0]);
  }
  evaluate(app,'NAIAutoUI.generatePreviewRandom(function(){return 7.1/396});NAIAutoUI.addLastPromptAsCharacter()');
  assert.strictEqual(evaluate(app,'state.characters[1].positive'),'jiu_niangzi_(reverse:1999)');

  // One tap works on every original builtin category, Basic 2, and a user-created tag.
  for (const category of ['characters','outfits','locations','emotions','actions','compositions','weather']) {
    const row = openRow(app,category,'builtin'); tap(row);
    assert(!hidden(app),category+' tap did not open the editor');
    assert.strictEqual(app.document.querySelector('#autoEditPrompt').disabled,false);
    assert.strictEqual(app.document.querySelector('#confirmAutoEdit').classList.contains('hidden'),false);
    assert.strictEqual(app.document.querySelector('#autoEditCopyright').classList.contains('hidden'),category!=='characters');
  }
  const jiu = pool(app).find(entry=>entry.prompt==='jiu_niangzi_(reverse:1999)');
  let row = openRow(app,'characters','builtin2',jiu.id); tap(row);
  assert(!hidden(app));
  assert.strictEqual(app.document.querySelector('#autoEditPrompt').value,'jiu_niangzi_(reverse:1999)');
  assert(app.document.querySelector('#autoDataList').innerHTML.includes('jiu_niangzi_(reverse:1999)'));
  app.document.querySelector('#autoEditPrompt').value='my_character_(reverse:1999)';
  app.document.querySelector('#confirmAutoEdit').click();
  assert(pool(app).some(entry=>entry.prompt==='my_character_(reverse:1999)'));
  const controls = evaluate(app,'JSON.stringify(state.characters.map(c=>[c.randomEnabled,c.randomCategories,c.randomSequentialCategories]))');
  const restarted = createContext('',[],app.savedPreferences);
  assert(pool(restarted).some(entry=>entry.prompt==='my_character_(reverse:1999)'));
  assert.strictEqual(evaluate(restarted,'JSON.stringify(state.characters.map(c=>[c.randomEnabled,c.randomCategories,c.randomSequentialCategories]))'),controls);
  evaluate(app,'NAIAutoUI.addGroup("outfits","my group")');
  const userId = evaluate(app,'state.autoLibrary.groups.outfits[0].id');
  evaluate(app,'NAIAutoUI.saveLibraryEntry("outfits","my dress","","")');
  row = openRow(app,'outfits',userId); tap(row); assert(!hidden(app));

  // Scroll/cancel/swipe must not activate the editor; a hold must not open it twice.
  row = openRow(app,'weather','builtin');
  row.onpointerdown({clientX:80,clientY:40});
  row.onpointermove({clientX:80,clientY:90});
  row.onpointerup({clientX:80,clientY:90}); row.onclick({detail:1}); assert(hidden(app));
  row.onpointerdown({clientX:80,clientY:40}); row.onpointercancel();
  row.onclick({detail:1}); await new Promise(resolve=>setTimeout(resolve,570)); assert(hidden(app));
  row.onclick({detail:0}); assert(!hidden(app),'keyboard activation failed');
  app.document.querySelector('#autoEditModal').classList.add('hidden');
  row.onpointerdown({clientX:80,clientY:40});
  await new Promise(resolve=>setTimeout(resolve,570)); assert(!hidden(app));
  app.document.querySelector('#cancelAutoEdit').click();
  row.onpointerup({clientX:80,clientY:40}); row.onclick({detail:1}); assert(hidden(app));
  row = openRow(app,'weather','builtin');
  const weatherCount = evaluate(app,'NAIAutoUI.activePool("weather").length');
  row.onpointerdown({clientX:80,clientY:40});
  row.onpointermove({clientX:10,clientY:45});
  row.onpointerup({clientX:10,clientY:45}); row.onclick({detail:1}); assert(hidden(app));
  assert.strictEqual(evaluate(app,'NAIAutoUI.activePool("weather").length'),weatherCount-1);

  // Existing v0.11.17 identities survive the new spelling, including rename then delete.
  const legacy = JSON.stringify({version:1,characters:[{randomSettingsId:'saved',randomEnabled:true,randomCategories:['characters','outfits'],randomSequentialCategories:['outfits']}],builtinEnabled:{characters:false},builtin2Enabled:{characters:true},builtinRemoved:{characters:['jiu_niangzi']},builtinEdits:{characters:{builtin2:{anjo_nala:{prompt:'saved_custom_character',copyright:'my work'},griseo:{prompt:'griseo',copyright:'Honkai Impact 3rd'}}}}});
  const upgraded = createContext('{broken',[],legacy);
  assert(!pool(upgraded).some(entry=>entry.builtinKey==='jiu_niangzi'));
  assert(pool(upgraded).some(entry=>entry.prompt==='saved_custom_character'));
  assert(!pool(upgraded).some(entry=>entry.prompt==='anjo_nala_(reverse:1999)'));
  assert(pool(upgraded).some(entry=>entry.prompt==='griseo_(honkai_impact)'));
  assert(!pool(upgraded).some(entry=>entry.prompt==='griseo'));
  const edited = pool(upgraded).find(entry=>entry.prompt==='saved_custom_character');
  openRow(upgraded,'characters','builtin2',edited.id);
  evaluate(upgraded,`NAIAutoUI.removeLibraryEntry("characters",${JSON.stringify(edited.id)})`);
  const afterDelete = createContext('',[],upgraded.savedPreferences);
  assert(!pool(afterDelete).some(entry=>entry.builtinKey==='anjo_nala'));
  assert.strictEqual(evaluate(afterDelete,'state.characters[0].randomEnabled'),true);
  assert.deepStrictEqual(JSON.parse(evaluate(afterDelete,'JSON.stringify(state.characters[0].randomCategories)')),['characters','outfits']);

  // Verify the real auto-generation bridge receives the combined spelling.
  const wire = createContext();
  wire.bridge.isBackgroundExecutionAllowed = () => true;
  evaluate(wire,'NAIAutoUI.setGroupEnabled("characters","builtin",false);state.account={subscription:{trainingStepsLeft:100000,usage:{percent:100}}};state.characters[0].fixedPrompt="fixed";state.characters[0].randomEnabled=true;NAIAutoUI.setCharacterRandomCategories(0,["characters"],[]);Math=Object.create(Math);Math.random=function(){return 7.1/396};state.autoSettings.count=1;NAIAutoUI.start()');
  assert.strictEqual(wire.generatedRequest.characters[0].positive,'fixed, jiu_niangzi_(reverse:1999)');
  evaluate(wire,'NAIApp.onGenerationSuccess(JSON.stringify({cacheId:"copyright_result",thumbnailDataUrl:"data:image/webp;base64,thumb",fileName:"tag.png",seed:9,model:"nai-diffusion-5-full"}))');
  assert.strictEqual(evaluate(wire,'NAIAutoUI.isRunning()'),false);
  console.log('Tag tap/copyright tests passed: 396 combined tags, all preview/request flows, actual auto bridge, one-tap editing, gesture guards, old edits/exclusions and permanent random settings.');
}
run().catch(error=>{console.error(error);process.exitCode=1});
