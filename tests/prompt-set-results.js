'use strict';
const assert=require('assert');
const {createContext,evaluate}=require('./ui-smoke');
const data=(app,code)=>JSON.parse(evaluate(app,'JSON.stringify('+code+')'));
const visible=(app,id)=>!app.document.querySelector(id).classList.contains('hidden');
const source=app=>app.document.querySelector('#historyViewerImage').getAttribute('src');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function success(app,id){evaluate(app,'NAIApp.onGenerationSuccess('+JSON.stringify(JSON.stringify({cacheId:id,thumbnailDataUrl:'data:image/png;base64,test',seed:123})) +')');}
function fresh(){const app=createContext();evaluate(app,`state.mainPositive='old main';state.mainNegative='old negative';state.characters=[NAICharacters.normalizeCharacter({fixedPrompt:'old character',randomPrompt:'old random',negative:'old char negative',randomEnabled:true,randomCategories:['weather'],randomSequentialCategories:['weather'],x:.1,y:.9})];state.seedFixed=true;state.seedValue=42;NAISeed.commit();openPanel(2);state.promptSet={version:2,currentIndex:0,items:[{id:'a',sourceName:'a.png',mainPositive:'  sent main a  ',mainNegative:'  sent negative a  ',characters:[{positive:'  char a  ',negative:'  char negative a  ',x:.2,y:.4},{positive:'char a2',negative:'negative a2',x:.8,y:.6}]},{id:'b',sourceName:'b.png',mainPositive:'main b',mainNegative:'negative b',characters:[]},{id:'c',sourceName:'c.png',mainPositive:'main c',characters:[{positive:'char c'}]}]};NAIPromptSet.open()`);return app;}
function checkNativeQueue() {
  const app = fresh(), jobs = [], sent = [], timers = [];
  const set = app.context.NAIPromptSet;
  const due = job => set.nextFromNativeTimer(job.ticket);
  app.bridge.isBackgroundExecutionAllowed = () => true;
  app.bridge.generateImage = raw => sent.push(JSON.parse(raw).prompt);
  app.bridge.schedulePromptSetNext = (delay, ticket) => {
    jobs.push({delay, ticket});
    return true;
  };
  // Simulate throttled JS timers. Deliver native signals explicitly, including late ones.
  app.context.setTimeout = (fn, ms) => { timers.push({fn, ms}); return timers.length; };
  evaluate(app, 'state.autoSettings.interval=.5;NAIPromptSet.startAll();NAIPromptSet.close()');
  success(app, 'first');
  assert.strictEqual(jobs[0].delay, 500);
  const fallback = timers.find(t => t.ms === 2500);
  assert(fallback);
  app.context.NAIAutoUI.nextFromNativeTimer();
  assert.strictEqual(sent.length, 1);
  due(jobs[0]);
  due(jobs[0]);
  fallback.fn();
  assert.deepStrictEqual(sent, ['sent main a', 'main b']);
  app.context.NAIApp.onGenerationError(JSON.stringify({status:503, message:'busy'}));
  assert.strictEqual(jobs[1].delay, 1500);
  due(jobs[0]);
  assert.strictEqual(sent.length, 2);
  due(jobs[1]);
  assert.strictEqual(sent[2], 'main b');
  success(app, 'second');
  app.context.NAIAutoUI.stopFromNotification();
  assert(!set.isRunning());
  due(jobs[2]);
  assert.strictEqual(sent.length, 3);

  set.startAll();
  success(app, 'restart');
  due(jobs[2]);
  assert.strictEqual(sent.length, 4);
  due(jobs[3]);
  success(app, 'restart_b');
  // When the backup fires first, a late native callback cannot repeat the request.
  timers.filter(t => t.ms === 2500).pop().fn();
  due(jobs[4]);
  assert.deepStrictEqual(sent.slice(3), ['sent main a', 'main b', 'main c']);
  success(app, 'restart_c');
  assert(!set.isRunning());
  assert.strictEqual(app.foregroundCompleteCount, 1);
  assert.strictEqual(app.lastForegroundCompletion.completed, 3);
}

async function run(){
 checkNativeQueue();
 const app=fresh(),preferences=data(app,'({randomSettingsId:state.characters[0].randomSettingsId,randomEnabled:state.characters[0].randomEnabled,randomCategories:state.characters[0].randomCategories,randomSequentialCategories:state.characters[0].randomSequentialCategories})'),settings=data(app,'({model:state.model,sampler:state.sampler,width:state.width,height:state.height,steps:state.steps,scale:state.scale,seed:state.seedValue})');
 assert.strictEqual(app.document.querySelector('#previewPromptSetResult').disabled,true);
 assert.strictEqual(evaluate(app,'NAIPromptSet.openResultPreview()'),false);
 evaluate(app,'NAIPromptSet.startCurrent()');
 assert.strictEqual(evaluate(app,'state.mainPositive'),'old main','sending must not overwrite main before success');
 // Success copies the immutable request, even if a caller changed the set after sending.
 evaluate(app,"state.promptSet.items[0].mainPositive='edited after send';state.promptSet.items[0].characters[0].positive='edited character';NAIPromptSet.setCurrent(1)");
 success(app,'result_a');
 assert.strictEqual(evaluate(app,'state.mainPositive'),'sent main a');
 assert.strictEqual(evaluate(app,'state.mainNegative'),'sent negative a');
 assert.strictEqual(evaluate(app,'state.characters.length'),2);
 assert.strictEqual(evaluate(app,'state.characters[0].fixedPrompt'),'char a');
 assert(app.document.querySelector('#panelContent').innerHTML.includes('char a</textarea>'),'character editor markup must refresh on success');
 assert.strictEqual(evaluate(app,'state.characters[0].positive'),'char a');
 assert.strictEqual(evaluate(app,'state.characters[0].negative'),'char negative a');
 assert.strictEqual(evaluate(app,'state.characters[0].randomPrompt'),'');
 assert.deepStrictEqual(data(app,'({randomSettingsId:state.characters[0].randomSettingsId,randomEnabled:state.characters[0].randomEnabled,randomCategories:state.characters[0].randomCategories,randomSequentialCategories:state.characters[0].randomSequentialCategories})'),preferences);
 assert.deepStrictEqual(data(app,'({model:state.model,sampler:state.sampler,width:state.width,height:state.height,steps:state.steps,scale:state.scale,seed:state.seedValue})'),settings);
 assert.strictEqual(evaluate(app,'state.activePanel'),2);
 assert(visible(app,'#promptSetModal'));
 assert.strictEqual(evaluate(app,'state.promptSet.items[0].status'),'pending');
 assert.strictEqual(evaluate(app,'state.promptSet.items[1].generatedCount'),0);
 const cold=createContext(app.savedDraft,[],app.savedPreferences,app.savedSeedPreferences);
 assert.strictEqual(evaluate(cold,'state.mainPositive'),'sent main a');
 assert.strictEqual(evaluate(cold,'state.characters[0].fixedPrompt'),'char a');
 evaluate(cold,'NAIPromptSet.setCurrent(0);NAIPromptSet.open()');
 cold.document.querySelector('#previewPromptSetResult').click();
 assert(visible(cold,'#historyViewerModal'),'restored set can view native cached result without session history');
 assert.strictEqual(source(cold),'https://nai-pocket.invalid/cache/result_a');
 cold.document.querySelector('#saveHistoryViewerImage').click();assert.strictEqual(cold.cachedSaveCount,1);
 evaluate(cold,'NAIApp.onCachedImageSaved("result_a","a.png")');assert.strictEqual(cold.document.querySelector('#saveHistoryViewerImage').textContent,'저장됨');
 const saveAgain=cold.document.querySelector('#saveHistoryViewerImage');
 assert.strictEqual(saveAgain.disabled,false);
 saveAgain.click();
 assert.strictEqual(cold.cachedSaveCount,2);
 evaluate(cold,'NAIHistoryViewer.close();NAIPromptSet.openResultPreview()');
 assert.strictEqual(saveAgain.disabled,true);
 saveAgain.click();
 assert.strictEqual(cold.cachedSaveCount,2);
 evaluate(cold,'NAIApp.onCachedImageSaveError("result_a","failed")');
 assert.strictEqual(saveAgain.disabled,false);
 saveAgain.click();
 assert.strictEqual(cold.cachedSaveCount,3);
 evaluate(cold,'NAIApp.onCachedImageSaved("result_a","a.png")');
 assert.strictEqual(evaluate(cold,'NAIApp.handleSystemBack()'),true);assert(!visible(cold,'#historyViewerModal'));assert(visible(cold,'#promptSetModal'));

 // An error preserves the most recent successful prompt, including empty/removed characters.
 evaluate(app,'NAIPromptSet.setCurrent(1);NAIPromptSet.startCurrent();NAIApp.onGenerationError(JSON.stringify({status:401,message:"auth"}))');
 assert.strictEqual(evaluate(app,'state.mainPositive'),'sent main a');
 evaluate(app,'NAIPromptSet.startCurrent()');success(app,'result_b');
 assert.strictEqual(evaluate(app,'state.mainPositive'),'main b');assert.strictEqual(evaluate(app,'state.characters.length'),0);
 evaluate(app,'NAIPromptSet.setCurrent(0);NAIPromptSet.openResultPreview()');
 assert.strictEqual(source(app),'https://nai-pocket.invalid/cache/result_a');
 const selected=evaluate(app,'state.selectedHistoryId');
 app.document.querySelector('#historyViewerNext').click();assert.strictEqual(source(app),'https://nai-pocket.invalid/cache/result_b');
 assert.strictEqual(evaluate(app,'state.selectedHistoryId'),selected,'set preview leaves ordinary history selection unchanged');
 assert(app.document.querySelector('#historyViewerInfo').textContent.startsWith('2번'));
 app.document.querySelector('#historyViewerPrev').click();assert.strictEqual(source(app),'https://nai-pocket.invalid/cache/result_a');

 // Generating while viewing a previous result must not close or change that popup.
 evaluate(app,'NAIPromptSet.setCurrent(2);NAIPromptSet.startCurrent()');success(app,'result_c');
 assert.strictEqual(source(app),'https://nai-pocket.invalid/cache/result_a');assert(visible(app,'#historyViewerModal'));
 assert.strictEqual(evaluate(app,'state.mainPositive'),'main c');
 assert.strictEqual(evaluate(app,'state.characters[0].fixedPrompt'),'char c');
 evaluate(app,'NAIApp.handleSystemBack()');assert(visible(app,'#promptSetModal'));

 const sequence=fresh();evaluate(sequence,'state.autoSettings.interval=.5;NAIPromptSet.startAll()');success(sequence,'sequence_a');
 assert.strictEqual(evaluate(sequence,'state.mainPositive'),'sent main a');
 await wait(550);assert.strictEqual(sequence.generatedRequest.prompt,'main b');success(sequence,'sequence_b');
 assert.strictEqual(evaluate(sequence,'state.mainPositive'),'main b');
 await wait(550);assert.strictEqual(sequence.generatedRequest.prompt,'main c');success(sequence,'sequence_c');
 assert.strictEqual(evaluate(sequence,'NAIPromptSet.isRunning()'),false);
 assert.strictEqual(evaluate(sequence,'state.mainPositive'),'main c');
 assert.strictEqual(evaluate(createContext(sequence.savedDraft),'state.characters[0].fixedPrompt'),'char c');
 console.log('Prompt-set result tests passed: immutable last successful main/character positive/negative prompts, failed requests, empty characters, sequence order, preference preservation, saved restart, current-result popup, set-only arrows, cached saving, layered Back and stable preview during generation.');
}
run().catch(error=>{console.error(error);process.exitCode=1;});
