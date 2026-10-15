'use strict';
const assert = require('assert');
const {createContext, evaluate} = require('./ui-smoke');
// Transcribed from the reported main-positive prompt, including numeric artist suffixes.
const prompt = `1girl, 1.2::artist:loli ::,
1.3::artist:kaisen_chuui ::,
1.8::artist:jtveemo ::,
1.1::artist:yomu_(sgt_epper) ::,
1.4::artist:yabby ::,
0.4::artist:john_kafka ::,
0.2::artist:detailed_skin_textures ::,
1.0::artist:na_tarapisu153 ::,
1.0::artist:cura ::, 0.4::high complexity::, 0.1::ultra complexity::,
year 2025, year 2026, newest,

nsfw,
long hair, 0.8::large breasts::, face,
cowboy shot, indoors, simple background,

masterpiece, very aesthetic, amazing quality, best quality,`;
const selected = {'nsfw':'nsfw', 'long hair':'appearance', 'large breasts':'appearance'};
const app = createContext();
const json = (ctx, expression) => JSON.parse(evaluate(ctx, 'JSON.stringify('+expression+')'));
const readTags = text => {
  evaluate(app, 'var regressionTags=[];NAIPromptCleanup.walk('+JSON.stringify(text)+',false,function(t){regressionTags.push(t.trim())})');
  return json(app, 'regressionTags');
};
function assertClean(text) {
  const tags = readTags(text);
  for (const tag of Object.keys(selected)) assert(!tags.includes(tag), tag+' remains in main prompt');
  for (const tag of ['1girl','artist:na_tarapisu153','artist:cura','indoors','simple background','best quality']) {
    assert(tags.includes(tag), tag+' should remain');
  }
  assert(text.includes('1.0::artist:na_tarapisu153 ::'), 'artist weight must remain unchanged');
  assert(text.includes('0.4::high complexity::'), 'style weight must remain unchanged');
}
evaluate(app, 'state.mainPositive='+JSON.stringify(prompt)+";state.mainNegative='nsfw, nude';state.characters=[];NAIPromptCleanup.open('main')");
assert.deepStrictEqual(json(app,'NAIPromptCleanup.candidates()').map(c=>c.key).sort(),Object.keys(selected).sort());
evaluate(app, 'NAIPromptCleanup.apply()');
assertClean(evaluate(app,'state.mainPositive'));
assert.strictEqual(evaluate(app,'state.mainNegative'),'nsfw, nude');
assertClean(evaluate(createContext(app.savedDraft,[],app.savedPreferences),'state.mainPositive'));
evaluate(app, 'NAIPromptCleanup.undo()');
assert.strictEqual(evaluate(app,'state.mainPositive'),prompt);
// Numeric names inside weights, names with spaces, decimal/signed/nested weights.
for (const text of [
  '1.0::artist:name153 ::, nsfw, long hair, 0.8::large breasts::',
  '1.0::artist:name 153 ::, nsfw, long hair, 0.8::large breasts::',
  '1.0::artist:name153, nsfw::, long hair',
  '.8::1.2::artist:name153 ::, nsfw::, long hair',
  '1.0::artist:name153::, NSFW, long_hair',
  '{1.0::artist:name153 ::}, nsfw, long hair'
]) {
  const cleaned = evaluate(app,'NAIPromptCleanup.filter('+JSON.stringify(text)+',false,'+JSON.stringify(selected)+')');
  assert(!readTags(cleaned).some(t=>['nsfw','NSFW','long hair','long_hair','large breasts'].includes(t)),text);
  assert(cleaned.includes('artist:name'), 'artist must survive: '+text);
}
// The reported two-image set has no character slots: cleanup must edit MAIN prompts.
const set = {version:2,title:'reported main prompts',currentIndex:0,items:[
  {id:'first',sourceName:'Arca-first.webp',mainPositive:prompt,mainNegative:'nsfw, nude',characters:[],width:832,height:1216},
  {id:'second',sourceName:'Arca-second.webp',mainPositive:prompt,mainNegative:'nsfw',characters:[],width:1024,height:1024}
]};
evaluate(app, 'NAIPromptCleanup.close();state.promptSet='+JSON.stringify(set)+";NAIPromptSet.open();NAIPromptCleanup.open('set')");
app.document.querySelector('#cleanupCurrent').onclick();
evaluate(app,'NAIPromptCleanup.apply()');
assertClean(evaluate(app,'state.promptSet.items[0].mainPositive'));
assert.strictEqual(evaluate(app,'state.promptSet.items[1].mainPositive'),prompt);
assert(!app.document.querySelector('#promptSetBody').innerHTML.includes('nsfw,'), 'set preview still shows the removed main tag');
app.document.querySelector('#cleanupAll').onclick();
evaluate(app,'NAIPromptCleanup.apply()');
const after = json(app,'state.promptSet');
after.items.forEach(item => {assertClean(item.mainPositive);assert.strictEqual(item.characters.length,0);});
const restart = createContext(app.savedDraft,[],app.savedPreferences);
json(restart,'state.promptSet.items').forEach(item=>assertClean(item.mainPositive));
evaluate(app, "NAIPromptCleanup.close();NAIPromptSet.openPromptEditor('main')");
assertClean(app.document.querySelector('#promptSetPromptEditor').value);
evaluate(app, 'NAIApp.handleSystemBack();NAIPromptSet.startCurrent()');
assert(app.generatedRequest, 'set generation should send the cleaned prompt');
assertClean(app.generatedRequest.prompt);
assert.strictEqual(app.generatedRequest.negativePrompt,'nsfw, nude');
assert.strictEqual(app.generatedRequest.width,832);
// Ordinary single-image import uses the same parser and commits the cleaned main text.
const single = createContext();
evaluate(single,'state.pendingImport='+JSON.stringify({mainPositive:prompt,mainNegative:'nsfw',characters:[],hasStructuredMeta:true})+";NAIPromptCleanup.open('import');NAIPromptCleanup.apply()");
assertClean(evaluate(single,'state.pendingImport.mainPositive'));
single.document.querySelector('#importMainPositive').checked=true;
single.document.querySelector('#importMainNegative').checked=true;
single.document.querySelector('#applyImport').onclick();
assertClean(evaluate(single,'state.mainPositive'));
console.log('Reported main-prompt cleanup regression passed: numeric artist suffixes, real set data/preview/editor, one/all scopes, restart, generation payload, single import, negative exclusions and undo.');
