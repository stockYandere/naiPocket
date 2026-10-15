'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {createContext, evaluate} = require('./ui-smoke');
function run(app, code) { return JSON.parse(evaluate(app, `JSON.stringify(${code})`)); }
function extract(app, text) { return run(app, `NAIPromptCharacters.extract(${JSON.stringify(text)})`); }
function restart(app, draft=app.savedDraft) { return createContext(draft,[],app.savedPreferences,app.savedSeedPreferences,app.savedFrequentWords); }
function rows(app) { return app.document.querySelector('#collectedCharacterRows').children; }
const app = createContext();
const parsed = extract(app, '1girl, 2::eternity(reverse:1999), jiu niangzi (reverse:1999)::, artist:imamura ryou, artist:lucy_(reverse:1999), gravure (style), {{.8::37_\\(reverse:1999\\)::}}, (kakania_(reverse:1999)), 37_(reverse:1999), unnamed (my game), artist:new artist (my game)');
assert.deepStrictEqual(parsed.map(e=>e.prompt),['eternity_(reverse:1999)','jiu_niangzi_(reverse:1999)','37_(reverse:1999)','kakania_(reverse:1999)','unnamed_(my_game)']);
assert(parsed.slice(0,4).every(e=>e.known&&e.selected&&e.copyright==='Reverse:1999'));
assert.strictEqual(parsed[4].known,false); assert.strictEqual(parsed[4].selected,false);
assert.strictEqual(parsed[4].copyright,'my game');
assert.strictEqual(extract(app,'plain name, red dress, artist:someone (copyright), cafe (place), official art (style)').length,0);
assert.strictEqual(extract(app,['jiu_niangzi','JIU NIANGZI(reverse:1999)']).length,1);
assert.strictEqual(extract(app,'unknown_(work (part))')[0].copyright,'work (part)');
assert.strictEqual(extract(app,'jiu_niangzi')[0].prompt,'jiu_niangzi_(reverse:1999)');

// Main and the selected character are independent; unrelated characters are not collected.
evaluate(app,'state.mainPositive="eternity(reverse:1999), artist:someone (game)";state.mainNegative="37_(reverse:1999)";state.characters[0].fixedPrompt="kakania_(reverse:1999)";state.characters[0].randomPrompt="vila_(reverse:1999)";state.characters[0].negative="lucy_(reverse:1999)";state.characters[0].randomEnabled=true;state.characters[0].randomCategories=["characters","outfits"];state.characters[0].randomSequentialCategories=["characters"];state.seedFixed=true;state.seedValue=12345;NAISeed.commit();NAIDraft.mark();NAIDraft.flush();openPanel(1)');
const controls = run(app,'NAIRandomPreferences.flush() && state.characters.map(c=>({randomEnabled:c.randomEnabled,randomCategories:c.randomCategories,randomSequentialCategories:c.randomSequentialCategories,randomSettingsId:c.randomSettingsId}))');
const originalMain=evaluate(app,'state.mainPositive'), originalCharacters=evaluate(app,'JSON.stringify(state.characters)'), seed=app.savedSeedPreferences, words=app.savedFrequentWords;
app.document.querySelector('#collectPromptCharacters').click();
assert(evaluate(app,'NAIPromptCharacters.isOpen()')); assert.strictEqual(rows(app).length,2);
assert(rows(app).every(row=>row.children[0].checked));
// Create a named group using the actual selection/add controls.
const select=app.document.querySelector('#collectedCharacterGroup'); select.value='__new__'; select.onchange();
app.document.querySelector('#newCollectedGroupName').value='프롬프트에서';
app.document.querySelector('#addCollectedCharacters').click();
assert(!evaluate(app,'NAIPromptCharacters.isOpen()'));
const target=run(app,'NAIAutoUI.libraryGroups("characters").find(g=>g.name==="프롬프트에서")');
assert.strictEqual(target.entries.length,2);
assert.deepStrictEqual(target.entries.map(e=>e.prompt),['eternity_(reverse:1999)','37_(reverse:1999)']);
assert(target.entries.every(e=>e.copyright==='Reverse:1999'));
assert.strictEqual(evaluate(app,'state.mainPositive'),originalMain);
assert.strictEqual(evaluate(app,'JSON.stringify(state.characters)'),originalCharacters);
assert.strictEqual(app.savedSeedPreferences,seed); assert.strictEqual(app.savedFrequentWords,words);
app.document.querySelector('#collectPromptCharacters').click();
assert(rows(app).every(row=>row.children[1].children[1].textContent.includes('이미 있음')));
app.document.querySelector('#addCollectedCharacters').click();
assert.strictEqual(run(app,`NAIAutoUI.libraryGroups("characters").find(g=>g.id===${JSON.stringify(target.id)}).entries.length`),2);
assert.strictEqual(run(restart(app),`NAIAutoUI.libraryGroups("characters").find(g=>g.id===${JSON.stringify(target.id)}).entries.length`),2);

evaluate(app,'state.characters.push(NAICharacters.normalizeCharacter({fixedPrompt:"isolde_(reverse:1999)"}));state.currentCharacterIndex=0;openPanel(2)');
app.document.querySelector('#collectPromptCharacters').click();
assert.deepStrictEqual(rows(app).map(row=>row.children[1].children[0].textContent),['kakania_(reverse:1999)','vila_(reverse:1999)','lucy_(reverse:1999)']);
app.document.querySelector('#addCollectedCharacters').click();
assert.strictEqual(run(app,`NAIAutoUI.libraryGroups("characters").find(g=>g.id===${JSON.stringify(target.id)}).entries.length`),5);
assert.deepStrictEqual(run(app,'state.characters.slice(0,1).map(c=>({randomEnabled:c.randomEnabled,randomCategories:c.randomCategories,randomSequentialCategories:c.randomSequentialCategories,randomSettingsId:c.randomSettingsId}))'),controls);

// Unknown parenthesized candidates remain available, with an explicit review checkbox.
evaluate(app,'state.mainPositive="unnamed_(my_game)";state.mainNegative="";openPanel(1)');
app.document.querySelector('#collectPromptCharacters').click();
assert.strictEqual(rows(app)[0].children[0].checked,false);
assert(rows(app)[0].children[1].children[1].textContent.includes('확인 필요'));
assert.strictEqual(app.document.querySelector('#addCollectedCharacters').disabled,true);
rows(app)[0].children[0].checked=true;rows(app)[0].children[0].onchange();
select.value='builtin2';select.onchange();
evaluate(app,'NAIAutoUI.setGroupEnabled("characters","builtin2",false)');
app.document.querySelector('#addCollectedCharacters').click();
let basic=run(app,'NAIAutoUI.libraryGroups("characters").find(g=>g.id==="builtin2")');
const added=basic.entries.find(e=>e.prompt==='unnamed_(my_game)');assert(added);assert.strictEqual(basic.enabled,false);
const cold=restart(app,'{broken');basic=run(cold,'NAIAutoUI.libraryGroups("characters").find(g=>g.id==="builtin2")');
assert(basic.entries.some(e=>e.prompt==='unnamed_(my_game)'));assert.strictEqual(basic.enabled,false);
// Appended built-in entries use the same persistent editing, exclusion and deletion controls.
evaluate(cold,`NAIAutoUI.openData("characters");NAIAutoUI.openFullList("builtin2");NAIAutoUI.setEntryEnabled("characters","builtin2",${JSON.stringify(added.id)},false);NAIAutoUI.saveLibraryEntry("characters","renamed_(my_game)","my game",${JSON.stringify(added.id)})`);
let edited=run(restart(cold),'NAIAutoUI.libraryGroups("characters").find(g=>g.id==="builtin2").entries.find(e=>e.prompt==="renamed_(my_game)")');
assert(edited);assert.strictEqual(edited.enabled,false);
evaluate(cold,`NAIAutoUI.removeLibraryEntry("characters",${JSON.stringify(added.id)})`);
assert(!run(restart(cold),'NAIAutoUI.libraryGroups("characters").find(g=>g.id==="builtin2").entries.some(e=>e.prompt==="renamed_(my_game)")'));

const paged=createContext();
evaluate(paged,`state.mainPositive=${JSON.stringify(Array.from({length:9},(_,i)=>'new_'+i+'_(custom_work)').join(', '))};openPanel(1)`);
paged.document.querySelector('#collectPromptCharacters').click();assert.strictEqual(rows(paged).length,6);
paged.document.querySelector('#collectedCharacterAll').checked=false;paged.document.querySelector('#collectedCharacterAll').onchange();
rows(paged)[0].children[0].checked=true;rows(paged)[0].children[0].onchange();
paged.document.querySelector('#collectedCharacterNext').click();assert.strictEqual(rows(paged).length,3);
rows(paged)[2].children[0].checked=true;rows(paged)[2].children[0].onchange();
paged.document.querySelector('#collectedCharacterPrev').click();assert.strictEqual(rows(paged)[0].children[0].checked,true);
assert.strictEqual(paged.document.querySelector('#collectedCharacterSummary').textContent,'9개 발견 · 2개 선택');
assert.strictEqual(evaluate(paged,'NAIApp.handleSystemBack()'),true);assert(!evaluate(paged,'NAIPromptCharacters.isOpen()'));
evaluate(paged,'state.mainPositive="red dress, artist:somebody";openPanel(1)');paged.document.querySelector('#collectPromptCharacters').click();
assert.strictEqual(paged.document.querySelector('#addCollectedCharacters').disabled,true);
assert(paged.document.querySelector('#collectedCharacterRows').innerHTML.includes('찾지 못했습니다'));
// Default groups may all be removed; the chooser still offers creating a user group.
evaluate(paged,'NAIPromptCharacters.close();NAIAutoUI.deleteLibraryGroup("characters","builtin");NAIAutoUI.deleteLibraryGroup("characters","builtin2");state.mainPositive="eternity_(reverse:1999)";openPanel(1)');
paged.document.querySelector('#collectPromptCharacters').click();assert.strictEqual(paged.document.querySelector('#collectedCharacterGroup').value,'__new__');
assert.strictEqual(paged.document.querySelector('#newCollectedGroupName').classList.contains('hidden'),false);
const source=fs.readFileSync(path.join(__dirname,'../app/src/main/assets/v01139.html'),'utf8');
assert(source.includes('href="prompt-characters.css"'));assert(source.includes('src="prompt-characters.js"'));
console.log('Prompt character collection tests passed: qualified/bare catalog aliases, weights/escaped parentheses, artist/style exclusion, unknown review, source scope, UI group creation/append, duplicates, built-in persistence/edit/disable/delete, settings isolation, pagination, empty/deleted groups and Back.');
