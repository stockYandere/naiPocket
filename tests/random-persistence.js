'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { createContext, evaluate } = require('./ui-smoke');
const assets = path.resolve(__dirname, '../app/src/main/assets');
const native = fs.readFileSync(path.resolve(assets, '../java/com/example/novelaiaccount/MainActivity.java'), 'utf8');
const data = file => fs.readFileSync(path.join(assets, 'random', file), 'utf8').trim().split('\n').map(line => line.split('\t'));
const json = (r, expression) => JSON.parse(evaluate(r, 'JSON.stringify(' + expression + ')'));
const controls = r => json(r, 'state.characters.map(c=>({id:c.randomSettingsId,enabled:c.randomEnabled,categories:c.randomCategories,sequential:c.randomSequentialCategories}))');
assert.strictEqual(data('characters.tsv').length, 97);
assert.strictEqual(data('characters2.tsv').length, 396);
assert.strictEqual(new Set(data('characters2.tsv').map(row => row[0])).size, 396);
const base = createContext();
for (const [tag] of [...data('characters.tsv'), ...data('characters2.tsv')]) {
  assert.strictEqual(evaluate(base, 'NAICharacterExclusions.isExcluded(' + JSON.stringify(tag) + ')'), false, tag);
}
// Random preferences are stored by the Rust core; old SharedPreferences values are migrated once.
const rustApp = fs.readFileSync(path.resolve(assets, '../../../../rust/src/app.rs'), 'utf8');
const legacyMigration = fs.readFileSync(path.resolve(assets, '../java/com/example/novelaiaccount/LegacyPreferences.java'), 'utf8');
assert(legacyMigration.includes('moveJson(context, "nai_random_preferences", "random_preferences");'));
assert(/fn save_random_preferences[\s\S]*?self\.store\.put\(store::RANDOM_PREFERENCES, preferences\)/.test(rustApp));
assert(!/remove\(store::RANDOM_PREFERENCES/.test(rustApp));
assert(rustApp.includes('"characters.tsv"') && rustApp.includes('"characters2.tsv"'));

const legacy = JSON.stringify({ version:8, characters:[
  {positive:'old one', randomEnabled:true, randomCategories:['characters','outfits','weather'], randomSequentialCategories:['characters','weather']},
  {positive:'old two', randomEnabled:false, randomCategories:['emotions','actions'], randomSequentialCategories:['actions']},
  {positive:'old three', randomEnabled:true, randomCategories:[], randomSequentialCategories:[]}
]});
const migrated = createContext(legacy);
assert(migrated.savedPreferences, 'legacy preferences were not committed on upgrade');
assert.deepStrictEqual(controls(migrated).map(c=>[c.enabled,c.categories,c.sequential]), [
  [true,['characters','outfits','weather'],['characters','weather']],
  [false,['emotions','actions'],['actions']], [true,[],[]]
]);
evaluate(migrated, 'NAIAutoUI.setCharacterRandomCategories(0,["characters","locations","compositions"],["locations","characters"])');
const before = controls(migrated);
// No exit/pagehide callback: the user setting is already durable at Apply.
for (const exit of ['double-back','recents-remove-task','force-stop','process-death']) {
  const restart = createContext(migrated.savedDraft, [], migrated.savedPreferences);
  assert.deepStrictEqual(controls(restart), before, exit + ' reset controls');
  assert.strictEqual(evaluate(restart, 'state.history.length'), 0);
}
evaluate(migrated, 'addGeneratedImage({cacheId:"live1",thumbnailDataUrl:"data:image/webp;base64,thumb"},{fileName:"test.png"})');
migrated.dispatchWindowEvent('pagehide');
assert.strictEqual(evaluate(migrated, 'state.history.length'), 1, 'temporary home navigation erased images');
assert.deepStrictEqual(controls(migrated), before);
const cleanLaunch = createContext(migrated.savedDraft, [{cacheId:'live1'}], migrated.savedPreferences);
assert.strictEqual(evaluate(cleanLaunch, 'state.history.length'), 0);
assert.strictEqual(JSON.parse(cleanLaunch.bridge.listArchivedImages(0,6)).total, 1);
assert.deepStrictEqual(controls(cleanLaunch), before);

const staleDraft = JSON.parse(migrated.savedDraft);
staleDraft.characters.forEach(c=>{c.randomEnabled=false;c.randomCategories=[];c.randomSequentialCategories=[];});
assert.deepStrictEqual(controls(createContext(JSON.stringify(staleDraft), [], migrated.savedPreferences)), before,
  'stale/cleared prompt draft overwrote permanent controls');
assert.deepStrictEqual(controls(createContext('{broken', [], migrated.savedPreferences)), before,
  'damaged prompt draft reset permanent controls');

evaluate(migrated, 'state.pendingImport={characters:[{positive:"imported one"},{positive:"imported two"},{positive:"imported three"}],positionMode:"ai"}; document.querySelector("#importCharacters").checked=true;document.querySelector("#applyImport").onclick()');
assert.deepStrictEqual(controls(migrated), before, 'image metadata import reset controls');
evaluate(migrated, 'state.pendingHistoryRequest={prompt:"new main",characters:[{positive:"history one"},{positive:"history two"},{positive:"history three"}]};applyHistoryReuse(false)');
assert.deepStrictEqual(controls(migrated), before, 'history prompt reuse reset controls');

const failedDraft = createContext(migrated.savedDraft, [], migrated.savedPreferences);
failedDraft.bridge.saveDraft = () => false;
evaluate(failedDraft, 'NAIAutoUI.setCharacterRandomCategories(1,["actions","weather"],["weather"])');
assert.deepStrictEqual(controls(createContext(migrated.savedDraft, [], failedDraft.savedPreferences)), controls(failedDraft),
  'large draft save failure lost separately committed category controls');
const failedPrefs = createContext();
failedPrefs.bridge.saveRandomPreferences = () => false;
evaluate(failedPrefs, 'state.characters[0].randomEnabled=true');
assert.strictEqual(evaluate(failedPrefs, 'NAIDraft.flush()'), false, 'failed preference commit was reported as saved');

const deletion = createContext();
deletion.document.querySelector('#autoDataCategory').value = 'characters';
evaluate(deletion, 'NAIAutoUI.openFullList("builtin2")');
assert(deletion.document.querySelector('#autoFullListSummary').textContent.includes('기본 2'));
assert.strictEqual((deletion.document.querySelector('#autoDataList').innerHTML.match(/data-entry=/g)||[]).length, 8);
assert.strictEqual(deletion.document.querySelector('#autoDataPageLabel').textContent, '1 / 50');
deletion.document.querySelector('#autoDataNext').click();
assert.strictEqual(deletion.document.querySelector('#autoDataPageLabel').textContent, '2 / 50');
const removed = 'marcus_(reverse:1999)';
assert.strictEqual(evaluate(deletion, 'NAIAutoUI.removeLibraryEntry("characters",NAIAutoUI.activePool("characters").find(e=>e.prompt===' + JSON.stringify(removed) + ').id)'), true);
assert(!json(deletion, 'NAIAutoUI.activePool("characters").map(e=>e.prompt)').includes(removed));
assert.strictEqual(evaluate(deletion, 'NAIAutoUI.setGroupEnabled("characters","builtin2",false)'), true);
const deletedLaunch = createContext('', [], deletion.savedPreferences);
assert.strictEqual(evaluate(deletedLaunch, 'state.autoSettings.builtin2Enabled.characters'), false);
evaluate(deletedLaunch, 'NAIAutoUI.setGroupEnabled("characters","builtin2",true)');
assert(!json(deletedLaunch, 'NAIAutoUI.activePool("characters").map(e=>e.prompt)').includes(removed),
  'deleted builtin returned after restart/update');
// A legacy imported male tag is also removed without discarding female entries.
const userList = createContext(JSON.stringify({autoLibrary:{version:2,groups:{characters:[{id:'user',name:'내 목록',entries:[{prompt:'kagamine_len'},{prompt:'kagamine_rin'}]}]}}}));
assert.deepStrictEqual(json(userList, 'state.autoLibrary.groups.characters[0].entries.map(e=>e.prompt)'), ['kagamine_rin']);
// Explicit OFF and empty selection is a real user choice, not a missing default.
evaluate(migrated, 'state.characters[0].randomEnabled=false; NAIAutoUI.setCharacterRandomCategories(0,[],[])');
assert.deepStrictEqual(controls(createContext(migrated.savedDraft, [], migrated.savedPreferences)), controls(migrated));
console.log('Permanent preference tests passed: upgrade, 4 cold-launch scenarios, temporary navigation, archive isolation, stale/corrupt drafts, imports, save failure, builtin deletion, OFF/empty selections.');

// Cosplay is a per-character transformation of an individual draw.
{
  const app = createContext();
  evaluate(app, "state.characters=[0,1,2].map(i=>NAICharacters.normalizeCharacter({fixedPrompt:'1.4::hero'+i+'::',randomEnabled:true}))");
  const api=app.context.NAIAutoUI;
  assert(api.applyCopyrightSearch('touhou').ok);
  const pool=api.characterPool().map(e=>e.prompt);
  assert(pool.length>1);
  api.setCharacterRandomCategories(0,['characters','outfits','weather'],['characters','outfits'],true);
  api.setCharacterRandomCategories(1,['characters','outfits'],['characters'],false);
  api.setCharacterRandomCategories(2,['characters'],[],true);
  const res=api.generateRandom(()=>0,1).characters;
  assert.strictEqual(res[0].selections.characters,pool[1]+' (cosplay)');
  assert(res[0].selections.weather && !res[0].selections.outfits);
  assert.strictEqual(res[1].selections.characters,pool[1]);
  assert(res[1].selections.outfits);
  assert.strictEqual(res[2].prompt,pool[0]+' (cosplay)');
  assert.strictEqual(api.characterPool()[1].prompt,pool[1]);
  assert(api.buildRequest().characters[0].positive.startsWith('1.4::hero0::, '+pool[1]+' (cosplay)'));
  const restart=createContext(app.savedDraft,[],app.savedPreferences);
  assert(evaluate(restart,'state.characters[0].randomCosplay && !state.characters[1].randomCosplay && state.characters[2].randomCosplay'));
  assert(evaluate(restart,"state.characters[0].randomSequentialCategories.includes('outfits')"));
  api.setCharacterRandomCategories(0,['characters','outfits','weather'],['characters','outfits'],false);
  assert(api.generateRandom(()=>0,1).characters[0].selections.outfits);
  const custom=api.addGroup('characters','Cosplay test');
  api.appendRandomPrompt('characters',custom.id,'1girl, 1.2::hero (test)::, ribbon','Test Heroes');
  api.appendRandomPrompt('characters',custom.id,'guest_(cosplay)','Test Heroes');
  assert(api.applyCopyrightSearch('Test Heroes').ok);
  api.setCharacterRandomCategories(0,['characters'],['characters'],true);
  assert.strictEqual(api.generateRandom(()=>0,0).characters[0].prompt,'1girl, 1.2::hero (test) (cosplay)::, ribbon');
  assert.strictEqual(api.generateRandom(()=>0,1).characters[0].prompt,'guest_(cosplay)');
}
