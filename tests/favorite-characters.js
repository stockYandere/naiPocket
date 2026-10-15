'use strict';
const assert=require('assert');
const {createContext,evaluate}=require('./ui-smoke');
const app=createContext();
const json=(ctx,expr)=>JSON.parse(evaluate(ctx,'JSON.stringify('+expr+')'));
const favorite={prompt:'eternity_(reverse:1999)',copyright:'reverse:1999'};
const choices=(ctx,kind)=>ctx.document.querySelector(kind==='set'?'#setCharacterFavorites':'#importCharacterFavorites').children.find(c=>c.className==='character-favorite-rows').children;
evaluate(app,'NAIAutoUI.ensureState();NAIDraft.flush()');
const preferences=JSON.parse(app.savedPreferences);
assert(evaluate(app,'NAICharacterFavorites.toggle('+JSON.stringify(favorite)+')'));
assert(evaluate(app,'NAICharacterFavorites.starHtml({id:"builtin",prompt:"eternity_(reverse:1999)"})').includes('aria-pressed="true"'));
const prefsAfter=JSON.parse(app.savedPreferences);
for(const key of Object.keys(preferences).filter(k=>k!=='characterFavorites'&&k!=='tagFavorites'))assert.deepStrictEqual(prefsAfter[key],preferences[key],'favorite changed random setting '+key);
// The visible random-list star invokes registration independently of the use/exclude checkbox.
evaluate(app,"var fg=NAIAutoUI.addGroup('characters','star test');NAIAutoUI.saveLibraryEntry('characters','vertin_(reverse:1999)','reverse:1999','');NAIAutoUI.openData('characters');NAIAutoUI.openFullList(fg.id)");
const entry=json(app,"NAIAutoUI.libraryGroups('characters').find(g=>g.name==='star test').entries[0]");
const star=app.document.createElement('button');star.dataset.characterFavorite=entry.id;
app.document.querySelector('#autoDataList').querySelectorAll=selector=>selector==='[data-character-favorite]'?[star]:[];
evaluate(app,'NAIAutoUI.openFullList(fg.id)');
assert(app.document.querySelector('#autoDataList').innerHTML.includes('data-character-favorite'));
star.onclick({preventDefault(){},stopPropagation(){}});
assert(evaluate(app,'NAICharacterFavorites.isFavorite("vertin_(reverse:1999)")'));
assert(json(createContext('',[],app.savedPreferences),'NAICharacterFavorites.list()').some(e=>e.prompt===favorite.prompt),'favorite missing with empty draft');
assert(json(createContext('{bad draft',[],app.savedPreferences),'NAICharacterFavorites.list()').length===2,'favorite missing with damaged draft');
// Existing older preferences do not erase a favorite stored in a migrated draft.
const draft=JSON.parse(app.savedDraft),oldPrefs=JSON.parse(app.savedPreferences);delete oldPrefs.characterFavorites;delete oldPrefs.tagFavorites;
assert.strictEqual(json(createContext(JSON.stringify(draft),[],JSON.stringify(oldPrefs)),'NAICharacterFavorites.list()').length,2);
// One visible click creates C1 in a zero-character set, without opening the editor or changing main text/settings.
const set={version:2,title:'two images',currentIndex:0,items:[
 {id:'a',sourceName:'a.webp',mainPositive:'1girl, cafe',mainNegative:'nsfw',characters:[],width:832,height:1216,steps:28,scale:5.5},
 {id:'b',sourceName:'b.webp',mainPositive:'1girl, indoors',mainNegative:'bad hands',characters:[{positive:'sweater, sitting',negative:'nude',x:.2,y:.7}],width:1024,height:1024}
]};
evaluate(app,'state.promptSet='+JSON.stringify(set)+';NAIPromptSet.open()');
const before=json(app,'state.promptSet');
choices(app,'set')[0].click();
assert.strictEqual(evaluate(app,'state.promptSet.items[0].characters[0].positive'),favorite.prompt);
assert.deepStrictEqual(json(app,'state.promptSet.items[1]'),before.items[1]);
assert.strictEqual(evaluate(app,'state.promptSet.items[0].mainPositive'),'1girl, cafe');
assert.strictEqual(evaluate(app,'state.promptSet.items[0].steps'),28);
const once=json(app,'state.promptSet');choices(app,'set')[0].click();assert.deepStrictEqual(json(app,'state.promptSet'),once,'duplicate favorite changed prompt');
assert(evaluate(app,"NAICharacterFavorites.undo('set')"));assert.deepStrictEqual(json(app,'state.promptSet.items[0].characters'),[]);
// The overview scope control applies to C1 in every image, preserving other prompt content and coordinates.
evaluate(app,"NAIPromptCleanup.open('set')");
const scope=app.document.querySelector('#cleanupScopeRow');scope.children[2].click();
evaluate(app,'NAIPromptCleanup.close()');
choices(app,'set')[0].click();
assert.strictEqual(evaluate(app,'state.promptSet.items[1].characters[0].positive'),'sweater, sitting, '+favorite.prompt);
assert.strictEqual(evaluate(app,'state.promptSet.items[1].characters[0].negative'),'nude');
assert.strictEqual(evaluate(app,'state.promptSet.items[1].characters[0].x'),.2);
assert.strictEqual(evaluate(app,'state.promptSet.items[1].mainNegative'),'bad hands');
const restart=createContext(app.savedDraft,[],app.savedPreferences);
assert.strictEqual(evaluate(restart,'state.promptSet.items[0].characters[0].positive'),favorite.prompt);
evaluate(app,'NAIPromptSet.startCurrent()');
assert.strictEqual(app.generatedRequest.characters[0].positive,favorite.prompt);
assert.strictEqual(app.generatedRequest.prompt,'1girl, cafe');
const active=json(app,'state.promptSet');
assert(!evaluate(app,"NAICharacterFavorites.apply('set',NAICharacterFavorites.list()[1],0,true)"));
assert.deepStrictEqual(json(app,'state.promptSet'),active,'running generation should block favorites');
// Single-image import stays a preview until Apply Import; supports zero-character metadata.
const single=createContext('',[],app.savedPreferences);
evaluate(single,"state.pendingImport={mainPositive:'scene',mainNegative:'nsfw',characters:[],hasStructuredMeta:true};NAICharacterFavorites.renderPicker('import')");
const live=json(single,'state.characters');choices(single,'import')[0].click();
assert.strictEqual(evaluate(single,'state.pendingImport.characters[0].positive'),favorite.prompt);
assert.deepStrictEqual(json(single,'state.characters'),live);
assert(single.document.querySelector('#importCharacters').checked);
single.document.querySelector('#importMainPositive').checked=true;single.document.querySelector('#applyImport').click();
assert.strictEqual(evaluate(single,'state.characters[0].fixedPrompt'),favorite.prompt);
assert.strictEqual(evaluate(single,'state.mainPositive'),'scene');
// Existing C2 receives a weighted favorite without discarding clothing or its weight.
const extra=createContext('',[],app.savedPreferences);
evaluate(extra,"NAICharacterFavorites.toggle({prompt:'vertin_(reverse:1999), 1.2::blue eyes::',copyright:'reverse:1999'});state.promptSet="+JSON.stringify(set)+";state.promptSet.items[0].characters=[{positive:'dress',negative:'bad hands',x:.3,y:.4},{positive:'coat',negative:'nsfw',x:.6,y:.4}];NAIPromptSet.open()");
assert(evaluate(extra,"NAICharacterFavorites.apply('set',NAICharacterFavorites.list()[2],1,false)"));
assert.strictEqual(evaluate(extra,'state.promptSet.items[0].characters[1].positive'),'coat, vertin_(reverse:1999), 1.2::blue eyes::');
assert.strictEqual(evaluate(extra,'state.promptSet.items[0].characters[0].positive'),'dress');
// Failed saves roll back changes; stale undo cannot overwrite subsequent edits.
const stable=json(extra,'state.promptSet');extra.bridge.saveDraft=()=>false;
assert(!evaluate(extra,"NAICharacterFavorites.apply('set',NAICharacterFavorites.list()[0],0,false)"));assert.deepStrictEqual(json(extra,'state.promptSet'),stable);
const favorites=json(extra,'NAICharacterFavorites.list()');extra.bridge.saveRandomPreferences=()=>false;
assert(!evaluate(extra,'NAICharacterFavorites.toggle('+JSON.stringify(favorite)+')'));assert.deepStrictEqual(json(extra,'NAICharacterFavorites.list()'),favorites);
evaluate(restart,"state.promptSet.items[0].mainPositive='new edit'");assert(!evaluate(restart,"NAICharacterFavorites.undo('set')"));
// Pagination is visible and keeps the overview bounded.
for(let i=0;i<5;i++)evaluate(single,'NAICharacterFavorites.toggle({prompt:"favorite_'+i+'_(test)",copyright:"test"})');
evaluate(single,"state.pendingImport={characters:[],mainPositive:'scene',hasStructuredMeta:true};NAICharacterFavorites.renderPicker('import')");
assert.strictEqual(choices(single,'import').length,6);
single.document.querySelector('#importCharacterFavorites').children.find(c=>c.className==='character-favorite-pager').children[2].click();
assert.strictEqual(choices(single,'import').length,1);
console.log('Character favorites passed: random-list star, independent durable preferences, one-click overview/current/all/C2, duplicate prevention, weighted tags, generation payload, single import preview, undo, save rollback and pagination.');
