'use strict';
const assert=require('assert');
const {createContext,evaluate}=require('./ui-smoke');
const data=(app,expr)=>JSON.parse(evaluate(app,'JSON.stringify('+expr+')'));
const set={version:2,title:'UX',currentIndex:0,selectedIds:['a','c'],items:[
 {id:'a',sourceName:'a.webp',mainPositive:'1girl, artist:na_tarapisu153 ::, eternity_(reverse:1999), long hair, cafe, nsfw',mainNegative:'nsfw, bad hands',characters:[{positive:'vertin_(reverse:1999), 1.2::blue eyes, red dress::, sitting',negative:'nude, bad fingers',x:.2,y:.4},{positive:'tooth_fairy_(reverse:1999), blonde hair, kimono',negative:'bad hands',x:.7,y:.6}],model:'NovelAI V5 Full',steps:28,scale:5.5},
 {id:'b',sourceName:'b.webp',mainPositive:'forest, red dress',mainNegative:'nsfw',characters:[],model:'NovelAI V5 Full'},
 {id:'c',sourceName:'c.webp',mainPositive:'1.4::long hair, red dress::, 1girl, cafe',mainNegative:'nsfw',characters:[{positive:'eternity_(reverse:1999), black hair, sweater, standing',negative:'nsfw',x:.8,y:.3}],model:'NovelAI V5 Full'}]};
const fresh=()=>{const app=createContext();evaluate(app,'state.promptSet='+JSON.stringify(set)+';NAIPromptSet.open()');return app;};
const app=fresh();
// Scope selection is inside cleanup; it still controls all batch operations.
assert.strictEqual(evaluate(app,'NAIUX.scopeValue()'),'current');
evaluate(app,"NAIPromptCleanup.open('set')");
app.document.querySelector('#cleanupScopeRow').children[1].click();
evaluate(app,'NAIPromptCleanup.close()');
assert.deepStrictEqual(data(app,'NAIUX.reference().ids'),['a','c']);
assert(evaluate(app,"NAITagFavorites.toggle({category:'characters',prompt:'vila_(reverse:1999)',label:'빌라',pinned:true})"));
const picker=app.document.querySelector('#setCharacterFavorites');
evaluate(app,"NAIUX.openTags('set');document.querySelector('#uxToolMode').children[0].children[1].click()");
picker.children.find(x=>x.className==='character-favorite-rows').children[0].click();
let changed=data(app,'state.promptSet');
assert(changed.items[0].mainPositive.includes('artist:na_tarapisu153 ::'));
assert(changed.items[0].mainPositive.includes('cafe, nsfw'));
assert(!changed.items[0].mainPositive.includes('eternity_'));
assert(!changed.items[0].mainPositive.includes('long hair'));
assert.strictEqual(changed.items[0].characters[0].positive,'1.2::red dress::, sitting, vila_(reverse:1999)');
assert.strictEqual(changed.items[0].characters[0].negative,'nude, bad fingers');
assert.strictEqual(changed.items[0].characters[0].x,.2);
assert.strictEqual(changed.items[0].characters[1].positive,set.items[0].characters[1].positive);
assert.strictEqual(changed.items[1].mainPositive,set.items[1].mainPositive);
assert(changed.items[2].characters[0].positive.includes('sweater, standing, vila_'));
assert(evaluate(app,"NAITagFavorites.undo('set')"),'replacement must be undoable through the visible favorite undo');
assert.strictEqual(evaluate(app,'state.promptSet.items[0].characters[0].positive'),set.items[0].characters[0].positive);
// Exact tag replacement preserves weights, positions and unrelated similar tags.
assert(evaluate(app,"NAIUX.batchReplace('set','red_dress','blue dress','positive')"));
changed=data(app,'state.promptSet');
assert(changed.items[0].characters[0].positive.includes('1.2::blue eyes, blue dress::'));
assert(changed.items[2].mainPositive.startsWith('1.4::long hair, blue dress::'));
assert.strictEqual(changed.items[1].mainPositive,'forest, red dress');
assert(evaluate(app,"NAIUX.undo('set')"));
const exact=data(app,"NAIUX.replaceText('red dress, dark red dress, red dressing, 0.7::red dress::','red dress','shirt',false)");
assert.strictEqual(exact.text,'shirt, dark red dress, red dressing, 0.7::shirt::');
assert.strictEqual(exact.matches,2);
// A saved rule defaults to positive tags only and survives an empty draft.
assert(evaluate(app,"NAIUX.saveRule('nsfw',false)"));
assert(evaluate(app,"NAIUX.applyRules('set')"));
assert(!evaluate(app,'state.promptSet.items[0].mainPositive').includes('nsfw'));
assert.strictEqual(evaluate(app,'state.promptSet.items[0].mainNegative'),'nsfw, bad hands');
assert.strictEqual(evaluate(app,'state.promptSet.items[1].mainNegative'),'nsfw');
assert(evaluate(app,"NAIUX.undo('set')"));
const cold=createContext('',[],app.savedPreferences);
assert.deepStrictEqual(data(cold,'NAIUX.rules()'),[{tag:'nsfw',negative:false}]);
assert.strictEqual(data(cold,'NAITagFavorites.list()')[0].label,'빌라');
assert.strictEqual(data(cold,'NAITagFavorites.list()')[0].pinned,true);
assert.strictEqual(evaluate(cold,'NAIUX.scopeValue()'),'selected');
assert(evaluate(app,"NAIUX.saveRule('nsfw',true)"));
assert(evaluate(app,"NAIUX.applyRules('set')"));
assert.strictEqual(evaluate(app,'state.promptSet.items[0].mainNegative'),'bad hands');
assert(evaluate(app,"NAIUX.undo('set')"));
// The normal cleanup dialog inherits the same selection, including custom rules.
evaluate(app,"NAIPromptCleanup.open('set');NAIPromptCleanup.apply()");
assert(evaluate(app,'state.promptSet.items[0].mainPositive').includes('artist:na_tarapisu153 ::'));
assert(!evaluate(app,'state.promptSet.items[0].mainPositive').includes('nsfw'));
assert.strictEqual(evaluate(app,'state.promptSet.items[1].mainPositive'),set.items[1].mainPositive);
evaluate(app,'NAIPromptCleanup.undo();NAIPromptCleanup.close()');
// Inline input writes to saved data immediately and Undo restores the edit session.
const inline=fresh(),input=inline.document.querySelector('#setInlineMain');
input.onfocus();input.value='scene after inline edit';input.oninput();input.value+=' more';input.oninput();
assert.strictEqual(evaluate(inline,'state.promptSet.items[0].mainPositive'),'scene after inline edit more');
assert.strictEqual(evaluate(createContext(inline.savedDraft),'state.promptSet.items[0].mainPositive'),'scene after inline edit more');
assert(evaluate(inline,'NAIPromptSet.undoInline()'));
assert.strictEqual(evaluate(inline,'state.promptSet.items[0].mainPositive'),set.items[0].mainPositive);
const before=data(inline,'state.promptSet');inline.bridge.saveDraft=()=>false;
input.value='failed edit';input.oninput();assert.deepStrictEqual(data(inline,'state.promptSet'),before);
assert(!evaluate(inline,"NAIUX.batchReplace('set','cafe','garden','positive')"));
assert.deepStrictEqual(data(inline,'state.promptSet'),before);
// Single-choice presets use the same scope and Undo restores both prompts and settings.
const preset=fresh();evaluate(preset,"NAIUX.setScope('selected')");
const style={mainPositive:'painting, castle',mainNegative:'bad quality',model:'NovelAI V4.5 Full',sampler:'k_euler',width:1024,height:1024,steps:18,scale:6};
assert(evaluate(preset,"NAIUX.applyPreset('set','styles',"+JSON.stringify(style)+",NAIUX.reference())"));
assert.strictEqual(evaluate(preset,'NAIPromptSet.buildRequest(0).steps'),18);
assert.strictEqual(evaluate(preset,'NAIPromptSet.buildRequest(2).prompt'),'painting, castle');
assert.strictEqual(evaluate(preset,'NAIPromptSet.buildRequest(1).prompt'),set.items[1].mainPositive);
assert(evaluate(preset,"NAIUX.undo('set')"));assert.strictEqual(evaluate(preset,'NAIPromptSet.buildRequest(0).steps'),28);
// Frequent words remain literal and follow the caret when used through the shared tool.
const words=createContext();evaluate(words,"state.mainPositive='abcDEF';openPanel(1)");
const caret=words.document.querySelector('#mainPrompt');caret.id='mainPrompt';caret.value='abcDEF';caret.selectionEnd=3;
words.context.NAIUX.rememberInput({target:caret});evaluate(words,"NAIUX.openTags('main');NAIUX.insertLiteral('main','XYZ')");
assert.strictEqual(evaluate(words,'state.mainPositive'),'abcXYZDEF');
assert(!evaluate(words,'state.mainPositive').includes(','));
// Applying the current image to the main screen preserves permanent random controls and seed.
const imported=fresh();evaluate(imported,"state.characters[0].randomEnabled=true;state.characters[0].randomCategories=['weather'];state.seedFixed=true;state.seedValue=42;NAISeed.commit()");
assert(evaluate(imported,'NAIUX.applySetToMain()'));
assert.strictEqual(evaluate(imported,'state.mainPositive'),set.items[0].mainPositive);
assert.strictEqual(evaluate(imported,'state.characters[0].fixedPrompt'),set.items[0].characters[0].positive);
assert.strictEqual(evaluate(imported,'state.characters[0].randomEnabled'),true);
assert.strictEqual(evaluate(imported,'state.seedValue'),42);
// Searches cover all groups without changing use flags; ordinary actions are one click.
const search=createContext();evaluate(search,"var groupA=NAIAutoUI.addGroup('outfits','A');NAIAutoUI.saveLibraryEntry('outfits','rare outfit A','','');var groupB=NAIAutoUI.addGroup('outfits','B');NAIAutoUI.saveLibraryEntry('outfits','rare outfit B','','');NAIAutoUI.openData('outfits');NAIAutoUI.openFullList(groupB.id);NAIAutoUI.searchEntries('rare outfit A',true)");
assert(search.document.querySelector('#autoDataList').innerHTML.includes('rare outfit A'));
assert(!search.document.querySelector('#autoDataList').innerHTML.includes('rare outfit B'));
// Scope generation sends selected first image, and normal edits are blocked during generation.
evaluate(app,"state.autoSettings.interval=.5;NAIUX.setScope('selected');NAIPromptSet.render()");
app.document.querySelector('#generatePromptSetAll').click();
assert.strictEqual(app.generatedRequest.prompt,set.items[0].mainPositive);
evaluate(app,`NAIApp.onGenerationSuccess(JSON.stringify({cacheId:'scope_a',thumbnailDataUrl:'data:image/webp;base64,thumb',fileName:'a.webp'}))`);
setTimeout(()=>{try{assert.strictEqual(app.generatedRequest.prompt,set.items[2].mainPositive,'selected queue must skip the unselected middle image');
const running=data(app,'state.promptSet');assert(!evaluate(app,"NAIUX.batchReplace('set','cafe','garden','positive')"));assert.deepStrictEqual(data(app,'state.promptSet'),running);
evaluate(app,'NAIPromptSet.stop()');
console.log('UX workflow passed: shared current/selected/all scope, actual one-click replacement, weighted exact replacement, persistent rules/labels/pins, direct editing/undo/restart, failed-save rollback, preset prompts/settings, caret insertion, import control isolation, group search and selected generation payload.');

}catch(error){console.error(error);process.exitCode=1;}},700);
