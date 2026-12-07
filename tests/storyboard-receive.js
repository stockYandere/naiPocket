const assert = require('node:assert/strict');
const {createContext, evaluate} = require('./ui-smoke');
const app = createContext();
const rows = Array.from({length:64},(_,i)=>({order:i+1,prompt:'scene '+(i+1)}));
const receive = list => app.context.NAIPromptSet.importStoryboard(JSON.stringify(list));
evaluate(app,'state.mainPositive="common style";state.mainNegative="blur";state.width=832;state.height=1216;state.seedFixed=true;state.seedValue=123;state.characters[0].fixedPrompt="main character";');
const before = evaluate(app,'JSON.stringify(NAIAutoUI.buildRequest())');
assert.equal(receive(rows),true);
const get = (ctx,expr)=>JSON.parse(evaluate(ctx,'JSON.stringify('+expr+')'));
const base=JSON.parse(before);
for(const [index,row] of rows.entries()){
 const r=get(app,'NAIPromptSet.buildRequest('+index+')');
 assert.equal(r.prompt,'common style, '+row.prompt);
 for(const key of ['width','height','negativePrompt','seed','characters','positionMode','model','steps','sampler','scale'])assert.deepEqual(r[key],base[key],key);
}
assert.equal(evaluate(app,'JSON.stringify(NAIAutoUI.buildRequest())'),before);
assert.equal(evaluate(app,'NAIPromptSet.isRunning()'),false);
const restored=createContext(app.savedDraft);
assert.equal(get(restored,'state.promptSet.items').length,64);
assert.equal(get(restored,'NAIPromptSet.buildRequest(63)').prompt,'common style, scene 64');
for(const bad of [[{order:1,prompt:''}],[{order:2,prompt:'a'}],[]])assert.equal(receive(bad),false);
app.context.confirm=()=>false;assert.equal(receive(rows.slice(0,1)),false);
evaluate(app,'state.generating=true');assert.equal(receive(rows),false);
assert.equal(get(app,'state.promptSet.items').length,64);
console.log('64 ordered receiver requests, preserved options, persistence, reject/cancel/busy, no automatic generation passed');
