'use strict';
const assert=require('assert');
const {createContext,evaluate}=require('./ui-smoke');
const app=createContext();
const json=(ctx,e)=>JSON.parse(evaluate(ctx,'JSON.stringify('+e+')'));
const box=(ctx,k='set')=>ctx.document.querySelector(k==='set'?'#setCharacterFavorites':'#importCharacterFavorites');
const part=(ctx,c,k='set')=>box(ctx,k).children.find(x=>x.className===c);
const rows=(ctx,k='set')=>part(ctx,'character-favorite-rows',k).children;
const examples={characters:'eternity_(reverse:1999)',outfits:'sweater, plaid skirt, loafers',locations:'flower field',emotions:'happy, smile',actions:'dancing',compositions:'cowboy shot',weather:'sunny'};
// All seven visible random-list stars register independently of random use/selection.
for(const [category,prompt] of Object.entries(examples)){
  evaluate(app,`var testGroup=NAIAutoUI.addGroup(${JSON.stringify(category)},'test '+${JSON.stringify(category)});NAIAutoUI.saveLibraryEntry(${JSON.stringify(category)},${JSON.stringify(prompt)},'','');NAIAutoUI.openData(${JSON.stringify(category)});NAIAutoUI.openFullList(testGroup.id)`);
  const entry=json(app,`NAIAutoUI.libraryGroups(${JSON.stringify(category)}).find(g=>g.id===testGroup.id).entries[0]`);
  const star=app.document.createElement('button');star.dataset.characterFavorite=entry.id;
  app.document.querySelector('#autoDataList').querySelectorAll=sel=>sel==='[data-character-favorite]'?[star]:[];
  evaluate(app,'NAIAutoUI.openFullList(testGroup.id)');
  assert(app.document.querySelector('#autoDataList').innerHTML.includes('data-character-favorite'),category+' has no visible star');
  star.onclick({preventDefault(){},stopPropagation(){}});
  assert(evaluate(app,`NAITagFavorites.isFavorite(${JSON.stringify(prompt)},${JSON.stringify(category)})`),category+' was not starred');
}
assert.strictEqual(json(app,'NAITagFavorites.list()').length,7);
const migratedPrefs=JSON.stringify({version:1,characters:[],characterFavorites:[{prompt:'vertin_(reverse:1999)',copyright:'reverse:1999'}]});
const migrated=createContext('',[],migratedPrefs);
assert.strictEqual(json(migrated,'NAITagFavorites.list()')[0].category,'characters');
assert.strictEqual(json(createContext('',[],app.savedPreferences),'NAITagFavorites.list()').length,7,'general favorites lost without a draft');
// Same text in different categories remains independent when a star is removed.
evaluate(app,"NAITagFavorites.toggle({prompt:'smile'},'compositions');NAITagFavorites.toggle({prompt:'smile'},'emotions');NAITagFavorites.toggle({prompt:'smile'},'compositions')");
assert(evaluate(app,"NAITagFavorites.isFavorite('smile','emotions')"));assert(!evaluate(app,"NAITagFavorites.isFavorite('smile','compositions')"));
const set={version:2,title:'favorites',currentIndex:0,items:[{id:'a',sourceName:'a.png',mainPositive:'masterpiece, cafe',mainNegative:'nsfw',characters:[{positive:'blue eyes',negative:'bad hands',x:.25,y:.7}],width:832,height:1216},{id:'b',sourceName:'b.png',mainPositive:'forest',mainNegative:'nude',characters:[],width:1024,height:1024}]};
evaluate(app,'state.promptSet='+JSON.stringify(set)+';NAIPromptSet.open()');
// The compact overview lists every category; one click adds clothes to MAIN.
const choose=(ctx,prompt)=>rows(ctx).find(c=>c.title===prompt).click();
choose(app,examples.outfits);
assert.strictEqual(evaluate(app,'state.promptSet.items[0].mainPositive'),'masterpiece, cafe, '+examples.outfits);
assert.strictEqual(evaluate(app,'state.promptSet.items[0].characters[0].positive'),'blue eyes');
assert.strictEqual(evaluate(app,'state.promptSet.items[1].mainPositive'),'forest');
assert(evaluate(app,"NAITagFavorites.undo('set')"));
assert.strictEqual(evaluate(app,'state.promptSet.items[0].mainPositive'),'masterpiece, cafe');
// Destination override puts the same outfit into C1 while leaving MAIN untouched.
evaluate(app,"NAITagFavorites.apply('set',NAITagFavorites.list('outfits')[0],0,false,'character')");
assert.strictEqual(evaluate(app,'state.promptSet.items[0].characters[0].positive'),'blue eyes, '+examples.outfits);
assert.strictEqual(evaluate(app,'state.promptSet.items[0].characters[0].negative'),'bad hands');
assert.strictEqual(evaluate(app,'state.promptSet.items[0].characters[0].x'),.25);
assert.strictEqual(evaluate(app,'state.promptSet.items[0].mainPositive'),'masterpiece, cafe');
evaluate(app,"NAIPromptCleanup.open('set')");app.document.querySelector('#cleanupScopeRow').children[2].click();evaluate(app,'NAIPromptCleanup.close()');choose(app,examples.weather);
assert(evaluate(app,"state.promptSet.items.every(i=>i.mainPositive.endsWith(', sunny'))"));
assert.strictEqual(evaluate(app,'state.promptSet.items[1].characters.length'),0,'weather should not create a character slot');
const once=json(app,'state.promptSet');choose(app,examples.weather);assert.deepStrictEqual(json(app,'state.promptSet'),once,'duplicate favorite changed content');
// Character category still routes to C1; all-item settings/negatives stay intact.
choose(app,examples.characters);
assert(evaluate(app,`state.promptSet.items.every(i=>i.characters[0].positive.includes(${JSON.stringify(examples.characters)}))`));
const restarted=createContext(app.savedDraft,[],app.savedPreferences);
assert.strictEqual(evaluate(restarted,'state.promptSet.items[1].mainPositive'),'forest, sunny');
assert.strictEqual(evaluate(restarted,'state.promptSet.items[1].characters[0].positive'),examples.characters);
evaluate(app,'NAIPromptSet.startCurrent()');assert(app.generatedRequest.prompt.endsWith(', sunny'));assert(app.generatedRequest.characters[0].positive.includes(examples.outfits));
// Direct registration supports compound/weighted tags and repeat registration keeps the star.
const manual=createContext('',[],app.savedPreferences);
evaluate(manual,'state.promptSet='+JSON.stringify(set)+';NAIPromptSet.open()');
evaluate(manual,"NAIUX.openTags('set');document.querySelector('#uxRegisterPrompt').value='1.2::sunset, warm lighting::';document.querySelector('#uxRegisterCategory').value='custom';document.querySelector('#uxRegisterFavorite').click()");
assert(evaluate(manual,"NAITagFavorites.isFavorite('1.2::sunset, warm lighting::','custom')"));
manual.document.querySelector('#uxRegisterPrompt').value='1.2::sunset, warm lighting::';manual.document.querySelector('#uxRegisterFavorite').click();
assert.strictEqual(json(manual,"NAITagFavorites.list('custom')").length,1);
choose(manual,'1.2::sunset, warm lighting::');
assert(evaluate(manual,'state.promptSet.items[0].mainPositive').includes('1.2::sunset, warm lighting::'));
// Single-image preview changes only the intended input and respects unchecked import options.
const single=createContext('',[],app.savedPreferences);
evaluate(single,"state.pendingImport={mainPositive:'scene',mainNegative:'nsfw',characters:[{positive:'dress',negative:'bad hands'}],hasStructuredMeta:true};NAITagFavorites.renderPicker('import')");
single.document.querySelector('#importMainPositive').checked=false;single.document.querySelector('#importCharacters').checked=false;
const live=evaluate(single,'state.mainPositive');
part(single,'tag-favorite-categories','import').children.find(c=>c.textContent==='날씨').click();rows(single,'import')[0].click();
assert.strictEqual(evaluate(single,'state.pendingImport.mainPositive'),'scene, sunny');
assert.strictEqual(evaluate(single,'state.mainPositive'),live);assert(!single.document.querySelector('#importCharacters').checked,'main favorite re-enabled character import');
single.document.querySelector('#applyImport').click();assert.strictEqual(evaluate(single,'state.mainPositive'),'scene, sunny');
// Failed writes restore generic favorites and main fields, including saved character favorites.
const failed=createContext('',[],app.savedPreferences);evaluate(failed,'state.promptSet='+JSON.stringify(set)+';NAIPromptSet.open()');
const before=json(failed,'NAITagFavorites.list()');failed.bridge.saveRandomPreferences=()=>false;
assert(!evaluate(failed,"NAITagFavorites.toggle({prompt:'rain'},'weather')"));assert.deepStrictEqual(json(failed,'NAITagFavorites.list()'),before);
failed.bridge.saveRandomPreferences=()=>true;failed.bridge.saveDraft=()=>false;
assert(!evaluate(failed,"NAITagFavorites.apply('set',NAITagFavorites.list('weather')[0],0,true)"));assert.strictEqual(evaluate(failed,'state.promptSet.items[0].mainPositive'),'masterpiece, cafe');
console.log('All-tag favorites passed: stars in every random category, migration/permanent storage, category filters, auto/main/character destinations, compounds/weights, manual registration, current/all scopes, generation payload, import option isolation, undo, duplicates and failed-save rollback.');
