'use strict';
const assert=require('assert');
const {createContext,evaluate}=require('./ui-smoke');
function data(app,code){return JSON.parse(evaluate(app,`JSON.stringify(${code})`));}
function rows(app){return app.document.querySelector('#collectedCharacterRows').children;}
function names(app){return rows(app).map(row=>row.children[1].children[0].textContent);}
function hideSetModals(app){['#promptSetModal','#promptSetPromptModal','#promptSetReviewModal','#promptSetSourcePreviewModal'].forEach(id=>app.document.querySelector(id).classList.add('hidden'));}
const app=createContext();hideSetModals(app);
evaluate(app,`state.mainPositive="schneider_(reverse:1999)";state.characters[0].fixedPrompt="vila_(reverse:1999)";state.characters[0].randomEnabled=true;state.characters[0].randomCategories=["outfits","weather"];state.characters[0].randomSequentialCategories=["outfits"];state.seedFixed=true;state.seedValue=42;NAISeed.commit();state.promptSet={version:2,title:"collected set",currentIndex:1,items:[
{id:"a",sourceName:"a.png",mainPositive:"isolde_(reverse:1999)",mainNegative:"kakania_(reverse:1999)",characters:[{positive:"37_(reverse:1999)",negative:"lucy_(reverse:1999)"}],status:"done",generatedCount:2,steps:21,scale:5},
{id:"b",sourceName:"b.png",mainPositive:"1.2::eternity(reverse:1999)::, artist:imamura ryou, gravure_(style)",mainNegative:"jiu_niangzi_(reverse:1999)",characters:[{positive:"tooth_fairy_(reverse:1999)",negative:"mercuria_(reverse:1999)"},{positive:"eternity_(reverse:1999)",negative:"new_name_(new_game)"}],status:"failed",generatedCount:3,steps:29,scale:8},
{id:"c",sourceName:"c.png",mainPositive:"eternity_(reverse:1999)",mainNegative:"",characters:[{positive:"isolde_(reverse:1999)",negative:"kakania_(reverse:1999)"}],status:"pending",steps:32,scale:4}
]};NAIPromptSet.open();NAIDraft.mark();NAIDraft.flush();`);
const baseline=evaluate(app,'JSON.stringify(state.promptSet)'),main=evaluate(app,'state.mainPositive'),characters=evaluate(app,'JSON.stringify(state.characters)'),preferences=app.savedPreferences,seed=app.savedSeedPreferences,words=app.savedFrequentWords;
assert(app.document.querySelector('#promptSetBody').innerHTML.includes('id="collectPromptSetCharacters"'));
app.document.querySelector('#collectPromptSetCharacters').click();
assert(evaluate(app,'NAIPromptCharacters.isOpen()'));
assert.strictEqual(app.document.querySelector('#collectedCharacterScopes').classList.contains('hidden'),false);
assert.deepStrictEqual(names(app),['eternity_(reverse:1999)','jiu_niangzi_(reverse:1999)','tooth_fairy_(reverse:1999)','mercuria_(reverse:1999)','new_name_(new_game)']);
assert.strictEqual(rows(app)[4].children[0].checked,false);
assert(app.document.querySelector('#collectCharactersHint').textContent.includes('상단에서 선택한'));
// Candidate choices stay intact when switching current/all sources and pagination.
rows(app)[0].children[0].checked=false;rows(app)[0].children[0].onchange();
app.document.querySelector('#collectedCharacterScopes').children[2].click();
assert(app.document.querySelector('#collectCharactersHint').textContent.includes('상단에서 선택한'));
assert.strictEqual(app.document.querySelector('#collectedCharacterSummary').textContent,'9개 발견 · 7개 선택');
assert.strictEqual(rows(app).length,6);
app.document.querySelector('#collectedCharacterScopes').children[0].click();
assert.strictEqual(rows(app)[0].children[0].checked,false);
app.document.querySelector('#collectedCharacterScopes').children[2].click();
const select=app.document.querySelector('#collectedCharacterGroup');select.value='__new__';select.onchange();app.document.querySelector('#newCollectedGroupName').value='세트 캐릭터';app.document.querySelector('#addCollectedCharacters').click();
assert(!evaluate(app,'NAIPromptCharacters.isOpen()'));
assert.strictEqual(app.document.querySelector('#promptSetModal').classList.contains('hidden'),false);
const group=data(app,'NAIAutoUI.libraryGroups("characters").find(g=>g.name==="세트 캐릭터")');
assert.strictEqual(group.entries.length,7);assert(!group.entries.some(e=>e.prompt==='eternity_(reverse:1999)'||e.prompt.includes('artist:')));
assert.strictEqual(evaluate(app,'JSON.stringify(state.promptSet)'),baseline);
assert.strictEqual(evaluate(app,'state.mainPositive'),main);assert.strictEqual(evaluate(app,'JSON.stringify(state.characters)'),characters);
assert.strictEqual(app.savedSeedPreferences,seed);assert.strictEqual(app.savedFrequentWords,words);const savedPrefs=JSON.parse(app.savedPreferences),originalPrefs=JSON.parse(preferences);delete savedPrefs.uxPreferences;delete originalPrefs.uxPreferences;assert.deepStrictEqual(savedPrefs,originalPrefs);
const cold=createContext(app.savedDraft,[],app.savedPreferences,app.savedSeedPreferences,app.savedFrequentWords);
assert.strictEqual(data(cold,`NAIAutoUI.libraryGroups("characters").find(g=>g.id===${JSON.stringify(group.id)}).entries.length`),7);
assert.strictEqual(data(cold,'state.promptSet.items[1].status'),'failed');
// Returning with Back closes the collector first, keeping the underlying set open.
app.document.querySelector('#collectPromptSetCharacters').click();assert.strictEqual(evaluate(app,'NAIApp.handleSystemBack()'),true);
assert.strictEqual(app.document.querySelector('#promptSetModal').classList.contains('hidden'),false);

// The editor can collect unfinished edits without applying or marking the item pending.
evaluate(app,'NAIUX.setScope("current");NAIPromptSet.openPromptEditor("main")');
app.document.querySelector('#promptSetPromptEditor').value='windsong_(reverse:1999), original_tag_(new_game)';
app.document.querySelector('#collectPromptSetEditorCharacters').click();
assert.strictEqual(names(app)[0],'windsong_(reverse:1999)');assert(names(app).includes('original_tag_(new_game)'));
assert(app.document.querySelector('#collectCharactersHint').textContent.includes('편집 중'));
assert.strictEqual(evaluate(app,'JSON.stringify(state.promptSet)'),baseline);
app.document.querySelector('#collectedCharacterScopes').children[2].click();
assert.strictEqual(app.document.querySelector('#collectedCharacterSummary').textContent,'11개 발견 · 9개 선택');
assert.strictEqual(evaluate(app,'NAIApp.handleSystemBack()'),true);
assert.strictEqual(app.document.querySelector('#promptSetPromptModal').classList.contains('hidden'),false);
assert.strictEqual(app.document.querySelector('#promptSetPromptEditor').value,'windsong_(reverse:1999), original_tag_(new_game)');
app.document.querySelector('#cancelPromptSetPrompt').click();assert.strictEqual(evaluate(app,'JSON.stringify(state.promptSet)'),baseline);

evaluate(app,'NAIUX.setScope("current");NAIPromptSet.openPromptEditor("character")');app.document.querySelector('#promptSetPromptEditor').value='schneider_(reverse:1999)';
app.document.querySelector('#promptSetCharacterNext').click();app.document.querySelector('#promptSetNegative').click();app.document.querySelector('#promptSetPromptEditor').value='vila_(reverse:1999)';
app.document.querySelector('#collectPromptSetEditorCharacters').click();
assert(names(app).includes('schneider_(reverse:1999)'));assert(names(app).includes('vila_(reverse:1999)'));assert(!names(app).includes('tooth_fairy_(reverse:1999)'));assert(!names(app).includes('new_name_(new_game)'));
assert.strictEqual(evaluate(app,'JSON.stringify(state.promptSet)'),baseline);
app.document.querySelector('#closeCollectCharacters').click();app.document.querySelector('#applyPromptSetPrompt').click();
assert.strictEqual(evaluate(app,'state.promptSet.items[1].characters[0].positive'),'schneider_(reverse:1999)');
assert.strictEqual(evaluate(app,'state.promptSet.items[1].characters[1].negative'),'vila_(reverse:1999)');
assert.strictEqual(evaluate(app,'state.promptSet.items[1].status'),'pending');
// Adding/closing during a generation does not alter the sent request or its settings.
evaluate(app,'NAIPromptSet.startCurrent()');const request=JSON.stringify(app.generatedRequest);assert(evaluate(app,'NAIPromptSet.isRunning()'));
app.document.querySelector('#collectPromptSetCharacters').click();app.document.querySelector('#closeCollectCharacters').click();
assert.strictEqual(JSON.stringify(app.generatedRequest),request);assert(evaluate(app,'NAIPromptSet.isRunning()'));
evaluate(app,'NAIPromptSet.stop()');
// Opening a normal main/character collector after the set hides set-only choices.
evaluate(app,'NAIPromptCharacters.open("main")');assert(app.document.querySelector('#collectedCharacterScopes').classList.contains('hidden'));assert(!app.document.querySelector('.collect-characters-card').classList.contains('set-scope'));evaluate(app,'NAIPromptCharacters.close()');
evaluate(app,'state.promptSet={version:2,items:[],currentIndex:0};NAIPromptCharacters.openPromptSet()');assert(!evaluate(app,'NAIPromptCharacters.isOpen()'));
console.log('Prompt-set character tests passed: current/all item scopes, all positive/negative characters, duplicate elimination, selection across scopes/pages, original draft/status/settings isolation, group persistence, editor capture/cancel/apply, layered Back, active generation and empty-set safety.');
