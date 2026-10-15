'use strict';
const assert = require('assert');
const { createContext, evaluate } = require('./ui-smoke');

async function run() {
  const app = createContext();
  const stateSeed = () => JSON.parse(evaluate(app, 'JSON.stringify(NAISeed.snapshot())'));
  assert.deepStrictEqual(stateSeed(), {version: 1, fixed: false, value: null});
  for (const value of [0, 42, 2147483648, 4294967295, '4294967295']) {
    assert.strictEqual(evaluate(app, `NAISeed.parse(${JSON.stringify(value)})`), Number(value));
  }
  for (const value of [null, '', ' ', -1, 4294967296, 1.5, '1e4', '0x10', true, {}]) {
    assert.strictEqual(evaluate(app, `NAISeed.parse(${JSON.stringify(value)})`), null);
  }
  assert.strictEqual(evaluate(app, 'mapNovelAIRawParameters({prompt:"sample",seed:4294967295}).seed'), 4294967295);
  assert.strictEqual(evaluate(app, 'mapNovelAIRawParameters({prompt:"sample",seed:0}).seed'), 0);
  assert.strictEqual(evaluate(app, 'mapNovelAIRawParameters({prompt:"sample"}).seed'), null);
  assert.strictEqual(evaluate(app, 'inferMetadataFromText("Seed: 4294967295, Steps: 23",832,1216).seed'), 4294967295);
  assert.strictEqual(evaluate(app, 'inferMetadataFromText("Seed: 12.5",832,1216).seed'), null);

  // Exercise the real PNG text reader and the image-import dialog together.
  const raw = JSON.stringify({prompt:'blue dress',sampler:'k_euler',seed:4294967295,width:832,height:1216});
  const body = Buffer.from('Comment\0' + raw);
  const chunk = Buffer.alloc(body.length + 12);
  chunk.writeUInt32BE(body.length); chunk.write('tEXt',4); body.copy(chunk,8);
  const png = Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk, Buffer.from([0,0,0,0,73,69,78,68,0,0,0,0])]);
  await evaluate(app, `openMetadataImport({name:"seed.png",type:"image/png",arrayBuffer:async()=>new Uint8Array(${JSON.stringify([...png])}).buffer})`);
  assert.strictEqual(evaluate(app, 'state.pendingImport.seed'), 4294967295);
  assert.strictEqual(app.document.querySelector('#importSeed').checked, false);
  assert.strictEqual(app.document.querySelector('#importSeed').disabled, false);
  assert(app.document.querySelector('#hintSeed').textContent.includes('4294967295'));
  app.document.querySelector('#applyImport').click();
  assert.deepStrictEqual(stateSeed(), {version:1,fixed:false,value:null}, 'default import locked seed');
  assert.strictEqual(evaluate(app, 'state.mainPositive'), 'blue dress');

  await evaluate(app, `openMetadataImport({name:"seed.png",arrayBuffer:async()=>new Uint8Array(${JSON.stringify([...png])}).buffer})`);
  app.document.querySelector('#importSeed').checked = true;
  app.document.querySelector('#importSettings').checked = false;
  app.document.querySelector('#applyImport').click();
  assert.deepStrictEqual(stateSeed(), {version:1,fixed:true,value:4294967295}, 'seed requires other settings selected');
  evaluate(app, 'startGeneration()');
  assert.strictEqual(app.generatedRequest.seed, 4294967295);
  evaluate(app, 'state.generating=false;state.mainPositive="red dress";startGeneration()');
  assert.strictEqual(app.generatedRequest.seed, 4294967295, 'editing dress changed fixed seed');
  assert.strictEqual(evaluate(app, 'NAIAutoUI.buildRequest().seed'), 4294967295);

  // Native success retains the actual seed independently of the originally random request.
  evaluate(app, 'state.pendingGenerationRequest={prompt:"favorite",characters:[{positive:"blue dress"}]};NAIApp.onGenerationSuccess(JSON.stringify({cacheId:"fav",thumbnailDataUrl:"data:image/png;base64,fav",seed:0,model:"nai-diffusion-5-full"}))');
  assert.strictEqual(evaluate(app, 'state.history[0].meta.seed'), 0);
  assert.strictEqual(evaluate(app, 'state.history[0].meta.request.seed'), 0);
  const randomBefore = evaluate(app, 'JSON.stringify(state.characters.map(c=>[c.randomSettingsId,c.randomEnabled,c.randomCategories,c.randomSequentialCategories]))');
  app.document.querySelector('#imagePaneImport').click();
  app.document.querySelector('#reuseHistoryPrompt').click();
  assert.strictEqual(app.document.querySelector('#historySeed').checked, false);
  assert(app.document.querySelector('#historySeedHint').textContent.includes('시드 0'));
  app.document.querySelector('#applyHistoryAll').click();
  assert.strictEqual(stateSeed().value, 4294967295, 'unchecked full reuse imported seed');
  assert.strictEqual(evaluate(app, 'JSON.stringify(state.characters.map(c=>[c.randomSettingsId,c.randomEnabled,c.randomCategories,c.randomSequentialCategories]))'), randomBefore);
  app.document.querySelector('#imagePaneImport').click();
  app.document.querySelector('#reuseHistoryPrompt').click();
  app.document.querySelector('#historySeed').checked = true;
  app.document.querySelector('#applyHistoryPrompts').click();
  assert.deepStrictEqual(stateSeed(), {version:1,fixed:true,value:0}, 'prompt-only reuse failed with seed 0');
  evaluate(app, 'state.generating=false;startGeneration()');
  assert.strictEqual(app.generatedRequest.seed, 0);

  const restarted = createContext('', [], app.savedPreferences, app.savedSeedPreferences);
  assert.strictEqual(evaluate(restarted, 'state.seedFixed'), true);
  assert.strictEqual(evaluate(restarted, 'state.seedValue'), 0);
  assert.strictEqual(evaluate(restarted, 'state.history.length'), 0);
  const failedDraft = createContext();
  failedDraft.bridge.saveDraft = () => false;
  evaluate(failedDraft, 'state.seedFixed=true;state.seedValue=3000000000;NAISeed.commit()');
  const restoredWithoutDraft = createContext('{damaged', [], '', failedDraft.savedSeedPreferences);
  assert.strictEqual(evaluate(restoredWithoutDraft, 'NAIAutoUI.buildRequest().seed'), 3000000000);

  // Settings expose and release the lock, while remembering the number.
  evaluate(app, 'openPanel(3)');
  const toggle = app.document.querySelector('#seedFixed');
  toggle.checked = false; toggle.onchange();
  assert.strictEqual(evaluate(app, 'Object.hasOwn(NAIAutoUI.buildRequest(),"seed")'), false);
  evaluate(app, 'state.generating=false;startGeneration()');
  assert.strictEqual(Object.hasOwn(app.generatedRequest, 'seed'), false);
  assert.strictEqual(stateSeed().value, 0);
  const manual = app.document.querySelector('#seedNumber');
  manual.value = '4294967295'; manual.oninput(); manual.onchange();
  toggle.checked = true; toggle.onchange();
  assert.strictEqual(evaluate(app, 'NAIAutoUI.buildRequest().seed'), 4294967295);
  manual.value = '4294967296'; manual.oninput(); manual.onblur();
  assert.strictEqual(manual.value, '4294967295');
  manual.value = ''; manual.oninput(); manual.onblur();
  assert.deepStrictEqual(stateSeed(), {version:1,fixed:false,value:null});
  assert.strictEqual(toggle.disabled, true);

  // Missing metadata cannot silently become seed 0, and each opening clears prior checks.
  evaluate(app, 'NAISeed.configureChoice("importSeed","wrapImportSeed","hintSeed",null)');
  assert.strictEqual(app.document.querySelector('#importSeed').disabled, true);
  assert.strictEqual(app.document.querySelector('#importSeed').checked, false);
  app.document.querySelector('#importSeed').checked = true;
  evaluate(app, 'NAISeed.applyChoice("importSeed",null)');
  assert.deepStrictEqual(stateSeed(), {version:1,fixed:false,value:null});
  evaluate(app, 'NAISeed.configureChoice("importSeed","wrapImportSeed","hintSeed",123)');
  assert.strictEqual(app.document.querySelector('#importSeed').checked, false);
  console.log('Seed flow tests passed: PNG import opt-in, reuse opt-in, unsigned seed/zero, request paths, persistent lock, and unlock.');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
