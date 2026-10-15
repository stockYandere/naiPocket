'use strict';
const assert = require('assert');
const {createContext, evaluate} = require('./ui-smoke');
function save(app, scope, text, id='') { return evaluate(app,`NAIFrequentWords.save(${JSON.stringify(scope)},${JSON.stringify(text)},${JSON.stringify(id)})`); }
function data(app) { return JSON.parse(evaluate(app,'JSON.stringify(NAIFrequentWords.snapshot())')); }
function restart(app, draft=app.savedDraft) { return createContext(draft,[],app.savedPreferences,app.savedSeedPreferences,app.savedFrequentWords); }
const app = createContext();
evaluate(app,'state.characters[0].randomEnabled=true;state.characters[0].randomPrompt="random dress";NAICharacters.syncPositive(state.characters[0]);NAIAutoUI.setCharacterRandomCategories(0,["outfits","weather"],["outfits"]);state.seedFixed=true;state.seedValue=4294967295;NAISeed.commit()');
const random = app.savedPreferences, seed = app.savedSeedPreferences;
evaluate(app,'openPanel(1)');
app.document.querySelector('#addFrequentWord').click();
assert(evaluate(app,'NAIFrequentWords.isOpen()'));
app.document.querySelector('#frequentWordText').value='-2::official art::';
app.document.querySelector('#saveFrequentWord').click();
const weighted=data(app).main[0];
assert.strictEqual(weighted.text,'-2::official art::');
assert.strictEqual(app.document.querySelector('#frequentWordsItems').children[0].textContent,'-2:');
app.document.querySelector('#closeFrequentWords').click();
evaluate(app,'state.mainPositive="masterpiece,";state.mainNegative="bad hands";openPanel(1)');
app.document.querySelector('#frequentWordsItems').children[0].click();
assert.strictEqual(evaluate(app,'state.mainPositive'),'masterpiece,-2::official art::');
assert.strictEqual(evaluate(app,'state.mainNegative'),'bad hands');
assert.strictEqual(app.document.querySelector('#mainPrompt').value,'masterpiece,-2::official art::');
evaluate(app,'state.currentMainTab="negative";openPanel(1)');
app.document.querySelector('#frequentWordsItems').children[0].click();
assert.strictEqual(evaluate(app,'state.mainNegative'),'bad hands-2::official art::');

// Literal insertion adds no delimiter, including after a line break.
evaluate(app,'state.currentMainTab="positive";state.mainPositive="masterpiece\\n";openPanel(1)');
app.document.querySelector('#frequentWordsItems').children[0].click();
assert.strictEqual(evaluate(app,'state.mainPositive'),'masterpiece\n-2::official art::');
evaluate(app,'state.currentMainTab="negative";openPanel(1)');

// Full texts survive three-character collisions, Unicode and weighted/multiline syntax.
const first = save(app,'main','artist:shinjiro');
const second = save(app,'main','artist:dorkdragoon');
const korean = save(app,'main','가나다라마바사');
const emoji = save(app,'main','😀😃😄😅');
const syntax = save(app,'main','3::a, b::\n-2::official style::');
assert.strictEqual(evaluate(app,'NAIFrequentWords.shortLabel("가나다라마바사")'),'가나다');
assert.strictEqual(evaluate(app,'NAIFrequentWords.shortLabel("😀😃😄😅")'),'😀😃😄');
assert.strictEqual(evaluate(app,'NAIFrequentWords.shortLabel("artist:shinjiro")'),'art');
assert.strictEqual(evaluate(app,'NAIFrequentWords.shortLabel("artist:dorkdragoon")'),'art');
evaluate(app,'openPanel(1)');
assert.strictEqual(app.document.querySelector('#frequentWordsItems').children.length,4);
assert.strictEqual(app.document.querySelector('#frequentWordsPrev').disabled,true);
app.document.querySelector('#frequentWordsNext').click();
assert.deepStrictEqual(app.document.querySelector('#frequentWordsItems').children.map(x=>x.title),[emoji.text,syntax.text]);
assert.strictEqual(app.document.querySelector('#frequentWordsNext').disabled,true);
app.document.querySelector('#frequentWordsPrev').click();
assert.strictEqual(app.document.querySelector('#frequentWordsItems').children[1].title,first.text);

// Edit/delete use the whole text and stable IDs, without changing already inserted prompts.
app.document.querySelector('#manageFrequentWords').click();
assert.strictEqual(app.document.querySelector('#frequentWordsBody').children[2].textContent,second.text);
app.document.querySelector('#frequentWordsBody').children[2].click();
assert.strictEqual(app.document.querySelector('#frequentWordText').value,second.text);
app.document.querySelector('#frequentWordText').value='artist:waonaolmao';
app.document.querySelector('#saveFrequentWord').click();
assert(data(app).main.some(x=>x.id===second.id&&x.text==='artist:waonaolmao'));
app.document.querySelector('#frequentWordsBody').children[2].click();
app.document.querySelector('#deleteFrequentWord').click();
assert(!data(app).main.some(x=>x.id===second.id));
assert.strictEqual(evaluate(app,'state.mainNegative'),'bad hands-2::official art::');
assert.strictEqual(save(app,'main','   '),null);
assert.strictEqual(save(app,'main','x'.repeat(2001)),null);
assert.strictEqual(save(app,'main',first.text),null);
assert.strictEqual(save(app,'main','changed','missing-id'),null);
app.document.querySelector('#newFrequentWord').click();
assert.strictEqual(evaluate(app,'NAIApp.handleSystemBack()'),true);
assert.strictEqual(app.document.querySelector('#frequentWordsBody').classList.contains('editor'),false);
assert(evaluate(app,'NAIFrequentWords.isOpen()'));
app.document.querySelector('#closeFrequentWords').click();

// Character words are shared across characters and target only the active fixed/negative field.
const clothing=save(app,'characters','red dress');
evaluate(app,'state.characters[0].fixedPrompt="girl";state.characters.push(NAICharacters.normalizeCharacter({fixedPrompt:"woman",randomPrompt:"rain",negative:"bad anatomy",randomEnabled:true,randomCategories:["weather"]}));state.currentCharacterIndex=1;state.currentCharTab="positive";openPanel(2)');
const firstChar=evaluate(app,'state.characters[0].positive');
app.document.querySelector('#frequentWordsItems').children[0].click();
assert.strictEqual(evaluate(app,'state.characters[1].fixedPrompt'),'womanred dress');
assert.strictEqual(evaluate(app,'state.characters[1].positive'),'womanred dress, rain');
assert.strictEqual(evaluate(app,'state.characters[0].positive'),firstChar);
assert.strictEqual(evaluate(app,'state.characters[1].randomPrompt'),'rain');
evaluate(app,'state.currentCharTab="negative";openPanel(2)');
app.document.querySelector('#frequentWordsItems').children[0].click();
assert.strictEqual(evaluate(app,'state.characters[1].negative'),'bad anatomyred dress');
assert.strictEqual(evaluate(app,'state.characters[1].fixedPrompt'),'womanred dress');
const finalRandom=app.savedPreferences;
assert.strictEqual(app.savedSeedPreferences,seed);
const cold=restart(app);
assert.deepStrictEqual(data(cold),data(app));
assert.strictEqual(evaluate(cold,'state.history.length'),0);
assert.strictEqual(cold.savedPreferences,finalRandom);
assert.strictEqual(cold.savedSeedPreferences,seed);
assert.strictEqual(evaluate(cold,'state.characters[0].randomEnabled'),true);
assert.strictEqual(evaluate(cold,'JSON.stringify(state.characters[0].randomCategories)'), '["outfits","weather"]');
// Separate synchronous preferences win over a stale/corrupt draft and draft-save failure.
app.bridge.saveDraft=()=>false;
save(app,'main','survives failed draft');
assert.deepStrictEqual(data(restart(app,'{broken')),data(app));
const stale = JSON.stringify({frequentWords:{version:1,main:[{id:'stale',text:'stale word'}],characters:[]}});
assert(!data(restart(app,stale)).main.some(x=>x.id==='stale'));
assert(evaluate(app,`NAIFrequentWords.remove("characters",${JSON.stringify(clothing.id)})`));
assert.strictEqual(data(restart(app)).characters.length,0);
assert(data(app).main.some(x=>x.id===korean.id));
assert.strictEqual(JSON.parse(random).characters[0].randomSettingsId,JSON.parse(finalRandom).characters[0].randomSettingsId);
console.log('Frequent words tests passed: UI registration/edit/delete, exact weighted syntax, Unicode labels/collisions, paging, main/character positive/negative insertion, shared character words, random/seed isolation, restart/stale/corrupt drafts, save failure and Back.');
