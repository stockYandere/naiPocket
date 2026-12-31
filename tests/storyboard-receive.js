const assert = require('node:assert/strict');
const {createContext, evaluate} = require('./ui-smoke');
const app = createContext();
const rows = Array.from({length:64},(_,i)=>({order:i+1,characters:Array.from({length:i%3+1},(_,j)=>'scene '+(i+1)+' C'+(j+1))}));
const receive = list => app.context.NAIPromptSet.importStoryboard(JSON.stringify(list));
evaluate(app,'state.mainPositive="common style";state.mainNegative="blur";state.width=832;state.height=1216;state.seedFixed=true;state.seedValue=123;state.characters[0].fixedPrompt="main character";');
const before = evaluate(app,'JSON.stringify(NAIAutoUI.buildRequest())');
assert.equal(receive(rows),true);
const get = (ctx,expr)=>JSON.parse(evaluate(ctx,'JSON.stringify('+expr+')'));
const base=JSON.parse(before);
for(const [index,row] of rows.entries()){
 const r=get(app,'NAIPromptSet.buildRequest('+index+')');
 assert.equal(r.prompt,'common style');
 assert.deepEqual(r.characters.map(c=>c.positive),row.characters);
 assert(r.characters.every(c=>c.negative===''));
 for(const key of ['width','height','negativePrompt','seed','positionMode','model','steps','sampler','scale'])assert.deepEqual(r[key],base[key],key);
}
assert.equal(evaluate(app,'JSON.stringify(NAIAutoUI.buildRequest())'),before);
assert.equal(evaluate(app,'NAIPromptSet.isRunning()'),false);
const restored=createContext(app.savedDraft);
assert.equal(get(restored,'state.promptSet.items').length,64);
assert.deepEqual(get(restored,'NAIPromptSet.buildRequest(63)').characters.map(c=>c.positive), ['scene 64 C1']);
for(const bad of [[{order:1,prompt:''}],[{order:2,prompt:'a'}],[]])assert.equal(receive(bad),false);
app.context.confirm=()=>true;
assert.equal(receive([{order:1,prompt:'old sender C1'}]),true);
assert.deepEqual(get(app,'NAIPromptSet.buildRequest(0)').characters.map(c=>c.positive),['old sender C1']);
assert.equal(receive(rows),true);
assert.equal(receive([{order:1,characters:['A','']}]),false);
app.context.confirm=()=>false;assert.equal(receive(rows.slice(0,1)),false);
evaluate(app,'state.generating=true');assert.equal(receive(rows),false);
assert.equal(get(app,'state.promptSet.items').length,64);
console.log('64 ordered receiver requests, preserved options, persistence, reject/cancel/busy, no automatic generation passed');

const mv=createContext();
mv.context.confirm=()=>true;
const plan='1740000000123-'+'f'.repeat(24);
const linked=Array.from({length:205},(_,i)=>({plan_id:plan, order:i+1,frame_id:(i+1)+'-A',characters:['one']} ));
const input=list=>mv.context.NAIPromptSet.importStoryboard(JSON.stringify(list));
assert(input(linked));
assert.equal(get(mv,'state.promptSet.items.length'),205);
assert(!input([linked[0],{...linked[1],frame_id:'1-A'}]));
assert(!input([linked[0],{...linked[1],plan_id:plan.replace('f','e')}]));
const back=createContext(mv.savedDraft);
back.context.confirm=()=>true;
let delivery;
back.bridge.sendMvFrames=raw=>{delivery=JSON.parse(raw)};
evaluate(back,"state.promptSet.items[1].cacheId='latest';state.promptSet.items[204].cacheId='last';NAIPromptSet.open()");
back.document.querySelector('#sendMv').onclick();
assert.deepEqual(delivery,{plan_id:plan,pictures:[{id:'2-A',cache:'latest'},{id:'205-A',cache:'last'}]});
console.log('Linked 205 slots, saved restart, partial return by stable frame ID passed');

const plain=createContext();
const cues=[{start_ms:900,end_ms:2200,text:'가사\n두 줄'},{start_ms:3000,end_ms:4000,text:''},{start_ms:4000,end_ms:6300,text:'끝'}];
const board=cues.map((cue,i)=>({cue,characters:['C'+i],order:i+1}));
assert(plain.context.NAIPromptSet.importStoryboard(JSON.stringify(board)));
const reopened=createContext(plain.savedDraft);
reopened.context.confirm=()=>true;
reopened.bridge.sendMvFrames=raw=>{delivery=JSON.parse(raw)};
evaluate(reopened,"state.promptSet.items[0].cacheId='first';state.promptSet.items[2].cacheId='third';NAIPromptSet.open()");
reopened.document.querySelector('#sendMv').onclick();
assert.deepEqual(delivery,{cues,pictures:[{id:'1-A',cache:'first'},{id:'3-A',cache:'third'}]});
assert(reopened.context.NAIPromptSet.importStoryboard(JSON.stringify(rows.slice(0,2))));
evaluate(reopened,"state.promptSet.items[1].cacheId='two';NAIPromptSet.open()");
reopened.document.querySelector('#sendMv').onclick();
assert.deepEqual(delivery,{cues:[null,null],pictures:[{id:'2-A',cache:'two'}]});
console.log('Ordinary Storyboard timed, partial, restored and legacy SRT-first transfers passed');

const positions = createContext();
positions.context.confirm=()=>true;
const sendPositions = list=>positions.context.NAIPromptSet.importStoryboard(JSON.stringify(list));
const frames = [
 {...linked[0],characters:['one','two','three'],character_positions:{1:{x:.035,y:.9},2:{x:.5,y:.5},3:{x:.965,y:.123}}},
 {...linked[1],character_positions:{1:{x:.25,y:.75}}},
 {...linked[2],character_positions:{2:{x:.1,y:.7}}},
 {...linked[3],character_positions:{1:{x:'bad',y:0}}},
 {...linked[4]}
];
assert(sendPositions(frames));
const saved=createContext(positions.savedDraft);
const request=i=>get(saved,'NAIPromptSet.buildRequest('+i+')');
assert.deepEqual(request(0).characters.map(c=>[c.x,c.y]),[[.035,.9],[.5,.5],[.965,.123]]);
assert.equal(request(0).positionMode,'custom');
assert.equal(request(1).positionMode,'custom');
assert.equal(request(1).characters[0].x,.25);
for(const i of [2,3,4]){
 assert.equal(request(i).positionMode,'ai');
 assert.equal(request(i).characters.length,1);
}
evaluate(positions,"state.promptSet.items.forEach(i=>{i.cacheId='cached'; i.status='done'})");
frames[0].character_positions[2].x=.35;
assert(sendPositions(frames));
assert.equal(get(positions,'state.promptSet.items[0].cacheId'),'');
assert.equal(get(positions,'state.promptSet.items[1].cacheId'),'cached');
assert.equal(get(positions,'state.positionMode'),'ai');
console.log('MVTool coordinates, sparse slots, persistence and selective cache invalidation passed');
evaluate(positions,"state.positionMode='custom';state.characters[0].x=.12;state.characters[0].y=.85");
assert(sendPositions(frames));
assert.equal(get(positions,'NAIPromptSet.buildRequest(0).positionMode'),'custom');
assert.equal(get(positions,'NAIPromptSet.buildRequest(2).positionMode'),'ai');
assert.equal(get(positions,'NAIPromptSet.buildRequest(4).positionMode'),'ai');
assert.equal(get(positions,'state.positionMode'),'custom');
assert(sendPositions([{order:1,characters:['ordinary board']}]));
assert.equal(get(positions,'NAIPromptSet.buildRequest(0).positionMode'),'custom');
console.log('An untouched music frame always defaults to AI regardless of Pocket settings');
