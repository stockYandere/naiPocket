'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert');
const {chromium}=require('playwright');
const assets=path.resolve(__dirname,'../app/src/main/assets');
const random=Object.fromEntries(fs.readdirSync(path.join(assets,'random')).map(name=>[name,fs.readFileSync(path.join(assets,'random',name),'utf8')]));
const executable=process.env.NAI_CHROMIUM_PATH;
function chunk(type,text){const body=Buffer.from(text),n=Buffer.alloc(4);n.writeUInt32BE(body.length);return Buffer.concat([n,Buffer.from(type),body,Buffer.alloc(4)]);}
const imageBase=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jVb4AAAAASUVORK5CYII=','base64');
const oneImage=Buffer.concat([imageBase.subarray(0,imageBase.length-12),chunk('tEXt','Software\0NovelAI'),chunk('tEXt','Comment\0'+JSON.stringify({prompt:'single image imported',uc:'bad quality',seed:42,width:640,height:960,steps:19,scale:4.2,sampler:'k_euler',model:'nai-diffusion-5-full',v4_prompt:{caption:{base_caption:'single image imported',char_captions:[{char_caption:'vila_(reverse:1999), dress',centers:[{x:.2,y:.4}]}]}}})),imageBase.subarray(imageBase.length-12)]);
async function checkMainBatch(page) {
  await page.evaluate(() => {
    state.promptSet = {currentIndex:0,selectedIds:['b1','b37'],
      items:Array.from({length:44},(_,i)=>({
        id:'b'+i,sourceName:'cut'+i,seed:100+i,status:'done',cacheId:'prev'+i,
        mainPositive:'1.3::artist:sample ::,\nscene '+i+', masterpiece, '+(i===43?'no texture':'no text,'),
        mainNegative:'bad '+i+', no text',characters:[{positive:'no text, subject '+i,negative:'keep',x:.25,y:.5}]
      }))};
    NAIPromptSet.open();
  });
  const click = id => page.click('#'+id);
  const items = () => page.evaluate(()=>state.promptSet.items);
  const original = await items();
  await click('openMainBatch');
  assert(await page.locator('#mainBatchModal').evaluate(el=>el.contains(document.elementFromPoint(10,innerHeight-10))));
  await click('mainBatchTags');
  await page.fill('#mainBatchFind','no text');
  assert.strictEqual(await page.textContent('#mainBatchCount'),'43장 변경 예정');
  await click('applyMainBatch');
  const edited = original.map((row,i)=> i===43 ? row : {...row,mainPositive:row.mainPositive.replace(', no text,',''),status:'pending'});
  assert.deepStrictEqual(await items(),edited);
  assert.deepStrictEqual(await page.evaluate(()=>JSON.parse(_savedDraft).promptSet.items),edited);
  await click('undoMainBatch');
  assert.deepStrictEqual(await items(),original);
  // An inline change is local until the user explicitly copies this field.
  await page.fill('#setInlineMain','style, masterpiece');
  await click('openMainBatch');
  await click('mainBatchCopy');
  assert.strictEqual(await page.inputValue('#mainBatchValue'),'style, masterpiece');
  assert.strictEqual(await page.textContent('#mainBatchCount'),'43장 변경 예정');
  const before = await items();
  await page.evaluate(()=>{window.realSave=AndroidNovelAI.saveDraft;AndroidNovelAI.saveDraft=()=>false;});
  await click('applyMainBatch');
  assert.deepStrictEqual(await items(),before);
  assert(await page.isVisible('#mainBatchModal'));
  await page.evaluate(()=>{AndroidNovelAI.saveDraft=window.realSave;});
  await click('applyMainBatch');
  const copied = original.map(row=>({...row,mainPositive:'style, masterpiece',status:'pending'}));
  assert.deepStrictEqual(await items(),copied);
  assert.deepStrictEqual(await page.evaluate(()=>state.promptSet.items.map((_,i)=>NAIPromptSet.buildRequest(i).prompt)),Array(44).fill('style, masterpiece'));
  await page.click('[data-inline-kind="main"][data-inline-tab="negative"]');
  await page.click('[data-inline-expand="main"]');
  await page.fill('#promptSetPromptEditor','fixed negative');
  await click('expandMainBatch');
  await click('mainBatchCopy');
  await click('applyMainBatch');
  assert.deepStrictEqual(await items(),copied.map(row=>({...row,mainNegative:'fixed negative'})));
  await click('undoMainBatch');
  assert.deepStrictEqual(await items(),copied);
  await click('openMainBatch');
  await click('mainBatchTags');
  await page.selectOption('#mainBatchScope','selected');
  await page.fill('#mainBatchFind','no text');
  await page.fill('#mainBatchReplace','clean');
  await click('applyMainBatch');
  assert.deepStrictEqual(await items(),copied.map((row,i)=>[1,37].includes(i)?{...row,mainNegative:'bad '+i+', clean'}:row));
  await click('openMainBatch');
  await click('mainBatchTags');
  await page.fill('#mainBatchFind','bad');
  assert(await page.isDisabled('#applyMainBatch'));
  await page.uncheck('#mainBatchExact');
  assert(await page.isEnabled('#applyMainBatch'));
  await page.evaluate(()=>NAIApp.handleSystemBack());
  assert(await page.isHidden('#mainBatchModal'));
  assert(await page.isVisible('#promptSetModal'));
  await page.click('[data-inline-kind="main"][data-inline-tab="positive"]');
  await click('closePromptSet');
}

async function checkSetMainImport(page) {
  await page.evaluate(() => {
    state.promptSet = {title:'26 cuts', currentIndex:25, selectedIds:['cut1'],
      items:Array.from({length:26}, (_, i) => ({
        id:'cut'+i, storyboard:true, seed:100+i, positionMode:'custom', width:832, height:1216,
        mainPositive:'scene '+i, mainNegative:'old negative '+i, status:'done', cacheId:'result'+i,
        characters:Array.from({length:i%4}, (_, c)=>({
          positive:'character '+i+'-'+c, negative:'negative '+c, x:.2*c, y:.7
        }))
      }))};
    NAIPromptSet.open();
  });
  const pick = async buffer => {
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'),page.click('#importSetMain')]);
    assert(!chooser.isMultiple());
    await chooser.setFiles({name:'source.png',mimeType:'image/png',buffer});
  };
  const snapshot = () => page.evaluate(()=>state.promptSet);
  await page.click('[data-inline-expand="character"]');
  assert(await page.isVisible('#promptSetPromptModal .prompt-set-prompt-card.character-mode'));
  assert.strictEqual(await page.locator('#setMainImportModal .character-mode').count(),0);
  await page.click('#cancelPromptSetPrompt');
  const before = await snapshot();
  const globalPrompts = () => page.evaluate(()=>[state.mainPositive,state.mainNegative,state.characters]);
  const original = await globalPrompts();
  await pick(imageBase);
  await page.waitForFunction(()=>document.querySelector('#setMainImportHint').textContent.includes('없어요'));
  assert(await page.isDisabled('#applySetMainImport'));
  await page.click('#cancelSetMainImport');
  await pick(oneImage);
  await page.waitForSelector('#applySetMainImport:enabled');
  assert.strictEqual(await page.inputValue('#setMainPositive'),'single image imported');
  assert.strictEqual(await page.inputValue('#setMainNegative'),'bad quality');
  assert.strictEqual(await page.textContent('#applySetMainImport'),'26개 일괄 적용');
  await page.fill('#setMainPositive','discard me');
  await page.evaluate(()=>NAIApp.handleSystemBack());
  assert(await page.isHidden('#setMainImportModal'));
  assert.deepStrictEqual(await snapshot(),before);
  await pick(oneImage);
  await page.waitForSelector('#applySetMainImport:enabled');
  await page.fill('#setMainPositive','shared scene\nnew style');
  await page.fill('#setMainNegative','shared negative');
  assert(await page.evaluate(()=>['setMainPositive','setMainNegative','applySetMainImport'].every(id=>{
    const r=document.getElementById(id).getBoundingClientRect();
    return r.height>=36 && r.bottom<=innerHeight && r.right<=innerWidth;
  })));
  await page.evaluate(()=>{window.realSave=AndroidNovelAI.saveDraft; AndroidNovelAI.saveDraft=()=>false;});
  await page.click('#applySetMainImport');
  assert.deepStrictEqual(await snapshot(),before);
  assert(await page.isVisible('#setMainImportModal'));
  await page.evaluate(()=>{AndroidNovelAI.saveDraft=window.realSave;});
  await page.click('#applySetMainImport');
  assert(await page.isHidden('#setMainImportModal'));
  const after = await snapshot();
  assert.strictEqual(after.currentIndex,25);
  assert.deepStrictEqual(after.selectedIds,before.selectedIds);
  assert.deepStrictEqual(after.items,before.items.map(item=>({...item,
    mainPositive:'shared scene\nnew style',mainNegative:'shared negative',status:'pending'})));
  assert.deepStrictEqual(await globalPrompts(),original);
  assert.deepStrictEqual(await page.evaluate(()=>JSON.parse(window._savedDraft).promptSet.items),after.items);
  const requests = await page.evaluate(()=>state.promptSet.items.map((_,i)=>NAIPromptSet.buildRequest(i)));
  requests.forEach((request,i)=>{
    assert.strictEqual(request.prompt,after.items[i].mainPositive);
    assert.strictEqual(request.negativePrompt,after.items[i].mainNegative);
    assert.deepStrictEqual(request.characters,before.items[i].characters);
    assert.strictEqual(request.seed,before.items[i].seed);
  });
  await page.click('#closePromptSet');
}

async function checkDuo(page) {
  const click = selector => page.locator(selector).first().click();
  await page.evaluate(() => {
    openPanel(0);
    state.mainPositive = '2girls, artist:example, my custom scene';
    state.mainNegative = 'bad anatomy';
    state.characters = [];
    state.autoSettings.copyrightFilter = ['miside'];
    state.autoSettings.builtin2Enabled.characters = true;
    window.duoRequests = [];
    AndroidNovelAI.hasToken = () => true;
    AndroidNovelAI.generateImage = input => duoRequests.push(JSON.parse(input));
  });
  await click('#duoToggle');
  assert.strictEqual(await page.evaluate(() => duoRequests.length),0);
  await click('#duoSettings');
  assert.strictEqual(await page.locator('#duoGroups button').count(),10);
  await click('#duoBrowse');
  assert((await page.locator('#duoGroups').textContent()).includes('무대와 웨딩'));
  await page.locator('#duoFind').fill('볼에 묻은 생크림');
  assert.strictEqual(await page.locator('.duo-row').count(),1);
  await click('.duo-row button');
  await click('.duo-row button:last-child');
  assert((await page.locator('#duo-a').inputValue()).includes("source#hand on another's cheek"));
  await click('#duoBack');
  await click('#duoBack');
  await click('#duoOnly');
  await click('#duoPick');
  await click('#duoPickRows button');
  await click('#duoPickRows button[aria-pressed=false]');
  await click('#duoLock');
  assert.strictEqual(await page.locator('#duoToggle').textContent(),'2인 고정');
  assert(await page.evaluate(() => {
    const el = document.querySelector('.duo-card');
    return el.scrollWidth <= el.clientWidth + 1 && document.documentElement.scrollHeight <= innerHeight;
  }));
  await click('#duoClose');
  await page.evaluate(() => {state.currentMainTab='positive';openPanel(1);});
  await click('#gen');
  const request = await page.evaluate(() => duoRequests[0]);
  const manual='2girls, artist:example, my custom scene';
  assert.strictEqual(request.prompt,manual+',\nyuri, kitchen, sunlight, whipped cream, '+request.duo.frame);
  await page.evaluate(()=>openPanel(1));
  assert.strictEqual(await page.locator('#mainPrompt').inputValue(),request.prompt);
  assert.strictEqual(request.characters.length,2);
  assert(request.characters.every(c=>!c.positive.includes('kitchen') && !c.positive.includes('yuri')));
  assert(request.characters.some(c=>c.positive.includes("source#hand on another's cheek")));
  assert(request.characters.some(c=>c.positive.includes("target#hand on another's cheek")));
  assert(request.duo.names.every(n=>n.includes('miside')));
  await page.evaluate(() => openPanel(2));
  for (const i of [0,1]) {
    await click('[data-character-index="'+i+'"]');
    const prompt = await page.locator('#charFixedPrompt').inputValue();
    assert.strictEqual(prompt,request.characters[i].positive);
    assert(prompt.startsWith('girl, '+request.duo.names[i]+', alternate costume, '));
  }
  await page.evaluate(() => {
    NAIApp.onGenerationError(JSON.stringify({message:'test complete'}));
    openPanel(0);
    showImagePrompt({meta:{request:duoRequests[0]}});
  });
  assert.strictEqual(await page.locator('#historyMainPositive').textContent(),request.prompt);
  assert.deepStrictEqual(await page.locator('#historyCharacterPrompts > b').allTextContents(),['C1','C2']);
  assert.deepStrictEqual(await page.locator('#historyCharacterPrompts > div').allTextContents(),request.characters.map(c=>c.positive));
  await click('#closeHistoryPrompt');
  await page.evaluate(() => {
    state.autoSettings.copyrightFilter=[];
    AndroidNovelAI.isBackgroundExecutionAllowed=()=>true;
    AndroidNovelAI.prepareAutoGenerationNotification=()=>true;
    AndroidNovelAI.scheduleAutoGenerationNext=()=>true;
    state.account={subscription:{trainingStepsLeft:100000,usage:{percent:100}}};
  });
  await click('#duoSettings');
  await click('#duoMixed');
  assert.strictEqual(await page.locator('.random-row').count(),1);
  assert(await page.locator('#mixFixed').isVisible());
  assert(await page.evaluate(()=>[...document.querySelectorAll('.duo-modes button,.random-row,.mix-controls')].every(el=>el.scrollWidth<=el.clientWidth+1)));
  await click('#mixFixed');
  assert.strictEqual(await page.locator('.mix-row').count(),1);
  await click('#mixAdd');
  await page.locator('#duoPickRows button').nth(2).click();
  await page.locator('#duoPickRows button').nth(3).click();
  await click('#duoLock');
  assert.strictEqual(await page.locator('.mix-row').count(),2);
  await page.locator('#mixCount').fill('7');
  await page.locator('.mix-controls input').first().fill('20');
  await page.locator('.mix-controls input').last().fill('50');
  assert.deepStrictEqual(await page.locator('.mix-controls output').allTextContents(),['28.6%\n2장','71.4%\n5장']);
  assert(await page.evaluate(()=>{
    const fit=el=>el.scrollWidth<=el.clientWidth+1;
    return [...document.querySelectorAll('.duo-card,#duoMix,#mixRows,.mix-row,.mix-controls')].every(fit)
      && document.querySelector('#mixStart').getBoundingClientRect().bottom<=innerHeight;
  }));
  await click('#mixStart');
  assert.strictEqual(await page.evaluate(()=>NAIAutoUI.isRunning()),true);
  assert.deepStrictEqual(await page.evaluate(()=>duoRequests[1].duo.names),request.duo.names);
  await click('#duoSettings');
  assert(await page.locator('#mixRandom').isVisible());
  assert.strictEqual(await page.locator('#mixCount').inputValue(),'6');
  await page.locator('.mix-controls input').first().fill('0');
  await click('#mixSave');
  await page.evaluate(()=>{
    NAIApp.onGenerationSuccess(JSON.stringify({cacheId:'duo-test1',thumbnailDataUrl:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jVb4AAAAASUVORK5CYII='}));
    NAIAutoUI.nextFromNativeTimer();
  });
  assert.notDeepStrictEqual(await page.evaluate(()=>duoRequests[2].duo.names),request.duo.names);
  await click('#autoPause');
  assert(await page.locator('#autoPause').isDisabled());
  await page.evaluate(()=>{
    NAIApp.onGenerationSuccess(JSON.stringify({cacheId:'duo-test2',thumbnailDataUrl:state.history[0].thumbnailSrc}));
    NAIAutoUI.nextFromNativeTimer();
  });
  assert.strictEqual(await page.evaluate(()=>duoRequests.length),3);
  assert.strictEqual(await page.locator('#autoPause').textContent(),'재개');
  await click('#autoEditCount');
  assert.strictEqual(await page.locator('#mixCount').inputValue(),'7');
  await page.locator('#mixCount').fill('2');
  assert(await page.locator('#mixPause').isDisabled());
  await page.locator('#mixCount').fill('10');
  assert((await page.locator('#mixStatus').textContent()).includes('8장 남음'));
  assert(await page.evaluate(()=>document.querySelector('#mixPause').getBoundingClientRect().bottom<=innerHeight));
  await click('#mixPause');
  assert.strictEqual(await page.evaluate(()=>NAIAutoUI.mixStatus().target),10);
  assert.deepStrictEqual(await page.evaluate(()=>duoRequests[3].duo.names),await page.evaluate(()=>duoRequests[2].duo.names));
  await page.evaluate(()=>NAIApp.onGenerationError(JSON.stringify({status:403,message:'finished test'})));
  await click('#duoSettings');
  await click('#duoRandom');
  assert(await page.locator('#duoModal').isHidden());
  assert.strictEqual(await page.locator('#duoToggle').textContent(),'2인 랜덤');
  assert(await page.evaluate(()=>!NAIDuo.mixEnabled() && !state.autoSettings.duo.pair && state.autoSettings.duo.mixRows.length===2));
  await click('#duoSettings');
  assert.strictEqual(await page.locator('#duoRandom').getAttribute('aria-pressed'),'true');
  await click('#duoSize1');
  assert.strictEqual(await page.locator('#duoGroups button').count(),20);
  assert(await page.locator('#duoFrame').isChecked());
  await page.locator('#duoFrame').uncheck();
  await page.locator('#duoColor').check();
  assert(!await page.locator('#duoFrame').isChecked());
  await click('#colorBrowse');
  assert.strictEqual(await page.locator('#colorRows article').count(),56);
  assert(await page.evaluate(()=>document.querySelector('#duoColors').scrollWidth<=document.querySelector('#duoColors').clientWidth+1));
  await click('#duoBack');
  assert(await page.locator('#duoColor').isChecked());
  await page.locator('#duoColor').uncheck();
  await page.locator('#duoFrame').check();
  assert.strictEqual(await page.locator('#duoToggle').textContent(),'1인 랜덤');
  await click('#soloIndividual');
  assert(await page.locator('#groupOptions').isHidden());
  await click('#soloTheme');
  assert(await page.locator('#duoRoles').isHidden());
  assert(await page.evaluate(()=>document.querySelector('#duoHome').scrollWidth<=document.querySelector('#duoHome').clientWidth+1));
  await click('#duoBrowse');
  await page.fill('#duoFind','케첩 그림');
  assert.strictEqual(await page.locator('.duo-row').count(),2);
  await click('.duo-row button:last-child');
  assert(await page.locator('#duo-a').isVisible());
  assert(await page.locator('#duo-b').isHidden());
  await click('#duoBack');
  await click('#duoBack');
  await click('#duoMixed');
  await click('#mixAdd');
  await click('#duoPickRows button');
  await click('#duoLock');
  assert.strictEqual(await page.locator('.mix-row').count(),2);
  await click('#mixSave');
  await click('#duoSettings');
  await click('#duoSize3');
  assert.strictEqual(await page.locator('#duoGroups button').count(),13);
  assert.strictEqual(await page.locator('#duoToggle').textContent(),'3인 랜덤');
  await click('#duoMixed');
  await click('#mixAdd');
  for(const i of [0,1,2])await page.locator('#duoPickRows button').nth(i).click();
  assert(await page.locator('#duoLock').isEnabled());
  await click('#duoLock');
  assert.strictEqual(await page.locator('.mix-row').count(),2);
  assert(await page.evaluate(()=>document.querySelector('#mixStart').getBoundingClientRect().bottom<=innerHeight));
  await click('#mixSave');
  await click('#duoSettings');
  await click('#duoNew');
  assert(await page.locator('#duo-c').isVisible());
  await click('#duoBack');
  await click('#duoSize2');
  assert.strictEqual(await page.locator('#duoToggle').textContent(),'2인 랜덤');
  await click('#duoClose');
  await click('#duoToggle');
  assert.strictEqual(await page.evaluate(() => state.mainPositive),manual);
  assert.strictEqual(await page.evaluate(() => state.characters.length),0);
}
async function checkArchivePrompts(page) {
  await page.route('https://nai-pocket.invalid/cache-thumb/**', route =>
    route.fulfill({contentType:'image/png', body:imageBase}));
  const click = selector => page.locator(selector).click();
  const visible = selector => page.locator(selector).isVisible();
  const original = await page.evaluate(() => {
    openPanel(0);
    const records = Array.from({length:7}, (_, i) => ({
      cacheId:'old-'+i,
      meta:i === 5 ? {} : {seed:420+i, request:{
        prompt:'archived '+i, negativePrompt:'archive negative', width:1024, height:1536,
        characters:[{positive:'old character '+i, negative:'bad hands', x:0.25, y:0.75}]
      }}
    }));
    AndroidNovelAI.listArchivedImages = (page,size) => JSON.stringify({
      page, total:records.length, items:records.slice(page*size,(page+1)*size)
    });
    AndroidNovelAI.generateImage = () => { window.unexpectedGeneration = true; };
    return {main:state.mainPositive, selected:state.selectedHistoryId, width:state.width, history:state.history};
  });
  await click('#resultArchive');
  await click('[data-archive-index="5"]');
  await page.evaluate(()=>{
    window.archiveSaves=[];
    AndroidNovelAI.saveCachedImageAs=id=>archiveSaves.push(id);
  });
  await click('#saveArchiveImage');
  assert(await page.isDisabled('#saveArchiveImage'));
  await click('#archivePreviewPrev');
  assert(await page.isEnabled('#saveArchiveImage'));
  await click('#archivePreviewNext');
  assert(await page.isDisabled('#saveArchiveImage'));
  await page.evaluate(()=>NAIApp.onCachedImageSaved('old-5','first.png'));
  assert.strictEqual(await page.textContent('#saveArchiveImage'),'저장됨');
  assert(await page.isEnabled('#saveArchiveImage'));
  await click('#saveArchiveImage');
  assert.deepStrictEqual(await page.evaluate(()=>archiveSaves),['old-5','old-5']);
  await page.evaluate(()=>{
    NAIApp.onCachedImageSaved('old-5','second.png');
    delete AndroidNovelAI.saveCachedImageAs;
  });
  assert(await page.isEnabled('#saveArchiveImage'));
  await click('#archivePreviewImage');
  assert(await page.locator('#reuseHistoryPrompt').isDisabled());
  assert(await page.locator('#addHistoryCharacterPrompt').isDisabled());
  await click('#closeHistoryPrompt');
  await click('#archivePreviewNext');
  await click('#archivePreviewImage');
  assert.strictEqual(await page.locator('#historyCharacterPrompts').textContent(),'old character 6');
  assert(!await visible('#openHistoryViewerFromPrompt'));
  await click('#historyMainDetails summary');
  assert.strictEqual(await page.locator('#historyMainPositive').textContent(),'archived 6');
  await click('#reuseHistoryPrompt');
  assert((await page.locator('#historySeedHint').textContent()).includes('426'));
  await page.evaluate(()=>NAIApp.handleSystemBack());
  assert(await visible('#historyPromptModal'));
  await page.evaluate(()=>NAIApp.handleSystemBack());
  assert(await visible('#archivePreviewImage'));
  assert((await page.locator('#archivePreviewImage').getAttribute('src')).endsWith('/old-6'));
  assert.strictEqual(await page.evaluate(()=>state.mainPositive),original.main);
  await click('#archivePreviewImage');
  await click('#reuseHistoryPrompt');
  await click('#historySeed');
  await click('#applyHistoryPrompts');
  assert(!await visible('#archiveModal') && !await visible('#archivePreviewModal'));
  assert.strictEqual(await page.locator('#mainPrompt').inputValue(),'archived 6');
  assert.deepStrictEqual(await page.evaluate(()=>[state.width,state.seedFixed,state.seedValue,state.characters[0].negative]),
    [original.width,true,426,'bad hands']);
  await page.evaluate(()=>openPanel(0));
  await click('#imagePaneImport');
  assert(await visible('#openHistoryViewerFromPrompt'));
  await click('#closeHistoryPrompt');
  await click('#resultArchive');
  await click('[data-archive-index="0"]');
  await click('#archivePreviewImage');
  await click('#reuseHistoryPrompt');
  await click('#cancelHistoryReuse');
  await click('#reuseHistoryPrompt');
  await click('#applyHistoryAll');
  assert.deepStrictEqual(await page.evaluate(()=>[state.mainPositive,state.width,state.height,state.seedValue]),
    ['archived 0',1024,1536,426]);
  assert.deepStrictEqual(await page.evaluate(()=>[state.selectedHistoryId,state.history,!!window.unexpectedGeneration]),
    [original.selected,original.history,false]);
}
async function checkSelectionPolicy(page, selector, editable) {
  const actual = await page.locator(selector).first().evaluate(el => {
    const allowed = type => el.dispatchEvent(new Event(type, {bubbles:true, cancelable:true}));
    return [getComputedStyle(el).userSelect, allowed('selectstart'), allowed('contextmenu')];
  });
  assert.deepStrictEqual(actual, [editable ? 'text' : 'none', editable, editable], selector);
}
async function checkArchiveManagement(page) {
  const click = selector => page.locator(selector).click();
  await page.evaluate(() => {
    openPanel(0);
    const rows = Array.from({length:31}, (_,i) => ({
      cacheId:'test_'+i,
      meta:{request:{prompt:i%2 ? '1.1::crazy_mita_(miside)::, blue dress' : 'garden',
        characters:[{positive:'solo'}, {positive:'smile'},
          {positive:i===30 ? 'other (miside)' : 'crazy mita (miside), seiza',negative:'crazy mita (miside)'}]}}
    }));
    const byId = new Map(rows.map(r=>[r.cacheId,r]));
    AndroidNovelAI.archiveIndex = () => JSON.stringify(Array.from(byId.keys(),cacheId=>({cacheId})));
    AndroidNovelAI.archiveMetadata = (ids,short) => JSON.stringify(JSON.parse(ids).map(id=>{
      const r = byId.get(id);
      return short ? [r.meta.request.prompt,...r.meta.request.characters.map(c=>c.positive)] : r;
    }));
    window.removals = [];
    AndroidNovelAI.deleteArchivedImages = data => {
      const ids = JSON.parse(data);
      window.removals.push(ids);
      ids.forEach(id=>byId.delete(id));
      setTimeout(()=>NAIArchive.onDeleted(ids),0);
    };
  });
  await click('#resultArchive');
  await click('#archiveFilter');
  await page.locator('#archiveSearch').fill('crazy mita');
  await checkSelectionPolicy(page, '#archiveSearch', true);
  const match = page.locator('#archiveNames button').filter({hasText:'crazy mita'});
  assert((await match.textContent()).includes('30장'));
  await match.click();
  assert.strictEqual(await page.locator('#archivePage').textContent(),'1 / 5');
  await click('[data-archive-index="0"]');
  for (const selector of ['#archiveTags button', '#archivePreviewTitle', '#archivePreviewImage',
                          '#archivePreviewPrev', '#saveArchiveImage', '#archivePreviewNext']) {
    await checkSelectionPolicy(page, selector, false);
  }
  const tag = await page.locator('#archiveTags button').first().boundingBox();
  const prev = await page.locator('#archivePreviewPrev').boundingBox();
  await page.mouse.move(tag.x + 12, tag.y + tag.height / 2);
  await page.mouse.down();
  await page.mouse.move(prev.x + prev.width / 2, prev.y + prev.height / 2, {steps:8});
  await page.mouse.up();
  assert.strictEqual(await page.evaluate(() => getSelection().toString()), '');
  await click('#archiveTags button');
  await page.locator('#archivePicker').waitFor({state:'hidden'});
  const first = page.locator('[data-archive-index="0"]');
  await first.click({delay:550});
  assert.strictEqual(await first.getAttribute('aria-pressed'),'true');
  for(let i=0;i<3;i++) {
    await click('#archiveNext');
    await click('#archiveFilter');
  }
  assert.strictEqual(await page.locator('#archiveDelete').textContent(),'19장 삭제');
  page.once('dialog',d=>d.dismiss());
  await click('#archiveDelete');
  assert.strictEqual(await page.evaluate(()=>window.removals.length),0);
  async function confirmDeletion(count) {
    page.once('dialog',async d=>{assert(d.message().includes(count+'장'));await d.accept();});
    await click('#archiveDelete');
    await page.waitForFunction(()=>!document.querySelector('#archiveSummary').textContent.includes('지우는 중'));
  }
  await confirmDeletion(19);
  await confirmDeletion(11);
  assert(await page.locator('#archiveDelete').isDisabled());
  await click('#archiveReset');
  await confirmDeletion(1);
  const removals = await page.evaluate(()=>window.removals);
  assert.deepStrictEqual(removals.map(a=>a.length),[19,11,1]);
  assert.strictEqual(new Set(removals.flat()).size,31);
  assert.deepStrictEqual(removals[2],['test_30']);
  assert.strictEqual(await page.locator('#archivePage').textContent(),'0 / 0');
  await click('#closeArchive');
  await page.evaluate(() => openPanel(1));
  await checkSelectionPolicy(page, '#mainPrompt', true);
  const prompt = page.locator('#mainPrompt');
  await prompt.fill('blue dress, garden');
  await prompt.selectText();
  assert.strictEqual(await page.evaluate(() => NAISelectedRandom.readSelection()), 'blue dress, garden');
  await prompt.evaluate(el => { el.readOnly = true; });
  await checkSelectionPolicy(page, '#mainPrompt', false);
  assert.strictEqual(await page.evaluate(() => NAISelectedRandom.readSelection()), '');
}
(async()=>{
 const browser=await chromium.launch({headless:true,...(executable?{executablePath:executable}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  for(const viewport of [{width:360,height:740},{width:360,height:500},{width:412,height:915}]){
   const context=await browser.newContext({viewport});const page=await context.newPage(),errors=[];
   page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
   await page.route('https://nai-pocket.invalid/cache/**',route=>route.fulfill({contentType:'image/png',body:imageBase}));
   await page.addInitScript(({random})=>{window._savedDraft='';window._savedPreferences='';window.AndroidNovelAI={loadDraft:()=>window._savedDraft,saveDraft:v=>(window._savedDraft=v,true),loadRandomPreferences:()=>window._savedPreferences,saveRandomPreferences:v=>(window._savedPreferences=v,true),loadSeedPreferences:()=>'',saveSeedPreferences:()=>true,loadFrequentWords:()=>'',saveFrequentWords:()=>true,loadRandomAsset:n=>random[n]||'',hasToken:()=>false,isBackgroundExecutionAllowed:()=>true,shouldShowBackgroundSetup:()=>false,listArchivedImages:()=>JSON.stringify({total:0,max:1000,page:0,pageSize:6,items:[]})};},{random});
   await page.goto('file://'+path.join(assets,'v01139.html'));
   await checkMainBatch(page);
   await checkSetMainImport(page);
   await page.evaluate(()=>{state.promptSet={version:2,title:'모바일 편집',currentIndex:0,items:[{id:'a',sourceName:'Arca-a.webp',mainPositive:'1girl, artist:na_tarapisu153 ::, eternity_(reverse:1999), long hair, nsfw, cafe, '+Array(1000).fill('quality').join(', '),mainNegative:'nsfw',characters:[{positive:'vertin_(reverse:1999), blue eyes, red dress, sitting',negative:'bad hands',x:.2,y:.4}]},{id:'b',sourceName:'Arca-b.webp',mainPositive:'forest',characters:[]}]};NAITagFavorites.toggle({category:'characters',prompt:'vila_(reverse:1999)',label:'빌라',pinned:true});NAITagFavorites.toggle({category:'outfits',prompt:'blue dress, loafers',label:'파란 원피스',pinned:true});NAIPromptSet.open();});
   const extra=async id=>{await page.locator('#cleanupPromptSet').click();assert.strictEqual(await page.locator('#cleanupExtraTools').evaluate(e=>e.open),false);await page.locator('#cleanupExtraTools summary').click();await page.locator(id).click();};
   assert.strictEqual(await page.locator('#reviewPromptSet,#viewPromptSetSource,#setContentSummary,#setWorkspace,#setScopeToolbar,.prompt-set-source-card').count(),0);
   assert.strictEqual(await page.locator('#setBatchReplace').isVisible(),false);
   await page.locator('#cleanupPromptSet').click();await page.locator('#cleanupScopeRow button').filter({hasText:'이미지 선택'}).click();await page.locator('[data-ux-image="a"]').check();await page.locator('#closeUXSelection').click();assert.deepStrictEqual(await page.evaluate(()=>NAIUX.reference().ids),['a']);await page.locator('#closeCleanup').click();await page.locator('#setFavoriteScope').selectOption('current');
   assert.strictEqual(await page.locator('#generatePromptSetAll').isVisible(),true);
   let bounds=await page.evaluate(()=>{const r=document.querySelector('#generatePromptSetAll').getBoundingClientRect();return {bottom:r.bottom,right:r.right,width:innerWidth,height:innerHeight,docWidth:document.documentElement.scrollWidth,docHeight:document.documentElement.scrollHeight};});
   assert(bounds.bottom<=bounds.height&&bounds.right<=bounds.width,JSON.stringify(bounds));assert(bounds.docWidth<=bounds.width&&bounds.docHeight<=bounds.height,JSON.stringify(bounds));
   await page.evaluate(()=>{for(let i=0;i<20;i++)NAITagFavorites.toggle({category:'custom',prompt:'tag_'+i+', '+Array(10).fill('long compound tag').join(', '),label:'favorite '+i});});
   const fixed=await page.evaluate(()=>Array.from(document.querySelectorAll('#promptSetModal,#promptSetBody,.prompt-set-project,.prompt-set-editor-grid,.ux-inline-card')).map(e=>({name:e.id||e.className,h:e.clientHeight,scroll:e.scrollHeight,overflow:getComputedStyle(e).overflowY})));
   assert(fixed.every(e=>e.scroll<=e.h+1&&e.overflow==='hidden'),JSON.stringify(fixed));
   for(const id of ['#setInlineMain','#setInlineCharacter']){const r=await page.locator(id).boundingBox();assert(r.height>=50,JSON.stringify({viewport,id,r}));}
   const scrolling=await page.locator('#setInlineMain').evaluate(e=>{e.scrollTop=e.scrollHeight;return e.scrollTop;});assert(scrolling>0,'long prompt must scroll inside its input');
   const favoritesScroll=await page.locator('#setCharacterFavorites .character-favorite-rows').evaluate(e=>{e.scrollTop=e.scrollHeight;return {top:e.scrollTop,h:e.clientHeight};});assert(favoritesScroll.top>0&&favoritesScroll.h<=78,'favorites scroll only inside their bounded list');
   await page.locator('#setInlineMain').fill('nsfw, cafe, long hair, eternity_(reverse:1999)');
   assert.strictEqual(await page.evaluate(()=>state.promptSet.items[0].mainPositive),'nsfw, cafe, long hair, eternity_(reverse:1999)');
   await page.locator('#setInlineMain').blur();
   await page.locator('#setTagTools').click();await page.locator('#uxToolMode .ux-replace-mode button').filter({hasText:'캐릭터 교체'}).click();await page.locator('#closeUXTools').click();
   await page.locator('#setCharacterFavorites .character-favorite-choice').filter({hasText:'빌라'}).click();
   assert.strictEqual(await page.evaluate(()=>state.promptSet.items[0].characters[0].positive),'red dress, sitting, vila_(reverse:1999)');
   assert.strictEqual(await page.evaluate(()=>state.promptSet.items[0].mainPositive),'nsfw, cafe');
   await page.locator('#setCharacterFavorites .character-favorite-undo').click();
   assert((await page.evaluate(()=>state.promptSet.items[0].mainPositive)).includes('long hair'));
   await extra('#setBatchReplace');assert.strictEqual(await page.locator('#promptCleanupModal').isVisible(),false);await page.locator('#uxBatchFind').fill('cafe');await page.locator('#uxBatchReplace').fill('garden');await page.locator('#uxBatchApply').click();
   assert((await page.evaluate(()=>state.promptSet.items[0].mainPositive)).includes('garden'));await page.locator('#uxBatchUndo').click();await page.locator('#closeUXBatch').click();
   await page.locator('#setTagTools').click();assert(await page.locator('#uxToolsModal').isVisible());
   await page.locator('[data-ux-tab="manage"]').click();await page.locator('[data-favorite-label="0"]').fill('내 빌라');await page.locator('[data-favorite-save="0"]').click();
   assert.strictEqual(await page.evaluate(()=>NAITagFavorites.list('characters')[0].label),'내 빌라');
   await page.locator('#closeUXTools').click();await extra('#setRulesManage');await page.locator('#uxRuleTag').fill('nsfw');await page.locator('#uxRuleSave').click();await page.locator('#uxRulesApply').click();
   assert(!(await page.evaluate(()=>state.promptSet.items[0].mainPositive)).includes('nsfw'));await page.locator('#uxRulesUndo').click();await page.locator('#closeUXRules').click();
   await page.locator('#cleanupPromptSet').click();await page.locator('#applyCleanup').click();assert(!(await page.evaluate(()=>state.promptSet.items[0].mainPositive)).includes('nsfw'));assert.strictEqual(await page.evaluate(()=>state.promptSet.items[0].mainNegative),'nsfw');assert(!(await page.evaluate(()=>JSON.parse(window._savedDraft).promptSet.items[0].mainPositive)).includes('nsfw'));await page.locator('#undoCleanup').click();await page.locator('#closeCleanup').click();
   await page.screenshot({path:path.resolve(__dirname,'../build-release/ux-set-'+viewport.height+'.png')});
   await extra('#setApplyToMain');assert(await page.locator('#mainPrompt').isVisible());
   assert.strictEqual(await page.locator('#uxOpenTags,#uxPinnedTags').count(),0);await page.locator('#cleanupCurrentPrompts').click();assert(await page.locator('#cleanupFavorites').isVisible());const mainBeforeFavorite=await page.evaluate(()=>({main:state.mainPositive,chars:JSON.stringify(state.characters),negative:state.mainNegative}));await page.locator('#cleanupFavoriteRows .character-favorite-choice').filter({hasText:'파란 원피스'}).click();assert((await page.evaluate(()=>state.mainPositive)).includes('blue dress, loafers'));assert((await page.evaluate(()=>state.mainPositive)).startsWith(mainBeforeFavorite.main));assert.strictEqual(await page.evaluate(()=>JSON.stringify(state.characters)),mainBeforeFavorite.chars);assert.strictEqual(await page.evaluate(()=>state.mainNegative),mainBeforeFavorite.negative);assert.strictEqual(await page.locator('#cleanupFavoriteRows .character-favorite-choice').filter({hasText:'파란 원피스'}).evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(232, 237, 243)');await page.locator('#cleanupTagTools').click();assert.strictEqual(await page.locator('#promptCleanupModal').isVisible(),false);await page.locator('[data-ux-tab="words"]').click();await page.locator('#closeUXTools').click();
   const mainHeight=await page.locator('#mainPrompt').evaluate(e=>e.clientHeight);assert(mainHeight>=60,'main input must remain visible');
   await page.evaluate(()=>openPanel(2));assert.strictEqual(await page.locator('#uxOpenTags,#uxPinnedTags').count(),0);
   await page.locator('#cleanupCurrentPrompts').click();assert(await page.locator('#cleanupFavorites').isVisible());assert((await page.locator('#cleanupFavoritesTarget').innerText()).includes('C1'));
   const beforeFavorite=await page.evaluate(()=>({main:state.mainPositive,char:state.characters[0].fixedPrompt}));await page.locator('#cleanupFavoriteRows .character-favorite-choice').filter({hasText:'파란 원피스'}).click();assert.strictEqual(await page.evaluate(()=>state.mainPositive),beforeFavorite.main);assert((await page.evaluate(()=>state.characters[0].fixedPrompt)).includes('blue dress, loafers'));assert((await page.evaluate(()=>state.characters[0].fixedPrompt)).includes(beforeFavorite.char));
   const favoriteBounds=await page.locator('#cleanupFavoriteRows').evaluate(e=>{e.scrollTop=e.scrollHeight;return {top:e.scrollTop,h:e.clientHeight};});assert(favoriteBounds.top>0&&favoriteBounds.h<=78,'cleanup favorites must scroll only inside their list');
   const cleanupBounds=await page.locator('.prompt-cleanup-card').evaluate(e=>({h:e.clientHeight,scroll:e.scrollHeight,top:e.getBoundingClientRect().top,bottom:e.getBoundingClientRect().bottom,height:innerHeight}));assert(cleanupBounds.scroll<=cleanupBounds.h+1&&cleanupBounds.top>=0&&cleanupBounds.bottom<=cleanupBounds.height,JSON.stringify(cleanupBounds));assert((await page.locator('#cleanupRows').boundingBox()).height>=42);
   await page.screenshot({path:path.resolve(__dirname,'../build-release/ux-cleanup-favorites-'+viewport.height+'.png')});await page.locator('#closeCleanup').click();
   assert((await page.locator('#charFixedPrompt').boundingBox()).height>=60,'character input must remain visible without scrolling the page');
   // Character controls sit directly on the panel (no 설정 drawer): random prompt, toggle, random settings, delete.
   assert.strictEqual(await page.locator('.ux-character-options').count(),0);
   assert(await page.locator('#charRandomPrompt').isVisible());await page.locator('#charRandomPrompt').fill('warm lighting');await page.locator('#characterRandomEnabled').check();assert.strictEqual(await page.evaluate(()=>state.characters[0].randomPrompt),'warm lighting');assert.strictEqual(await page.evaluate(()=>state.characters[0].randomEnabled),true);
   for(const id of ['#deleteCharacter','#positionAi','#positionCustom','#openCharacterRandomSettings']){const r=await page.locator(id).boundingBox();assert(r&&r.y+r.height<=viewport.height,id+' must be visible without opening anything');}
   await page.locator('#openCharacterRandomSettings').click();assert(await page.locator('#characterRandomModal').isVisible());await page.evaluate(()=>NAIApp.handleSystemBack());assert.strictEqual(await page.locator('#characterRandomModal').isVisible(),false);
   const panelBounds=await page.evaluate(()=>({doc:document.documentElement.scrollHeight,h:innerHeight,panel:document.querySelector('#panelContent').scrollHeight-document.querySelector('#panelContent').clientHeight}));assert(panelBounds.doc<=panelBounds.h&&panelBounds.panel<=1,JSON.stringify(panelBounds));
   await page.screenshot({path:path.resolve(__dirname,'../build-release/ux-character-'+viewport.height+'.png')});
   await page.evaluate(()=>{NAIAutoUI.addGroup('outfits','긴 그룹 이름: 내가 모아 둔 여러 가지 예쁜 의상과 스타일 모음');NAIAutoUI.openData('outfits');});
   const groupLayout=await page.locator('#autoGroupList').evaluate(list=>Array.from(list.querySelectorAll('.ux-group-row')).map(row=>{const label=row.querySelector('.auto-group-row span'),r=row.getBoundingClientRect();return{y:r.y,width:r.width,listWidth:list.clientWidth,wrap:getComputedStyle(label).whiteSpace,clip:label.scrollWidth>label.clientWidth+1,height:label.clientHeight,font:getComputedStyle(label).fontSize};}));
   assert(groupLayout.length>=3&&groupLayout.every((r,i)=>r.width>=r.listWidth-2&&r.wrap==='normal'&&!r.clip&&(!i||r.y>groupLayout[i-1].y)),JSON.stringify(groupLayout));assert(groupLayout.at(-1).height>parseFloat(groupLayout.at(-1).font),'long group names wrap without shrinking');
   await page.screenshot({path:path.resolve(__dirname,'../build-release/ux-groups-'+viewport.height+'.png')});
   await page.evaluate(()=>{for(let i=0;i<30;i++)NAIAutoUI.addGroup('outfits','추가 의상 그룹 '+i);NAIAutoUI.openData('outfits');});
   const groupScroll=await page.locator('#autoGroupList').evaluate(list=>{list.scrollTop=list.scrollHeight;const card=document.querySelector('#autoDataModal .auto-manager-card'),body=document.querySelector('.auto-manager-scroll'),button=document.querySelector('#importAutoFile').getBoundingClientRect();return{scroll:list.scrollTop,x:list.scrollWidth,w:list.clientWidth,card:card.scrollHeight-card.clientHeight,body:body.scrollHeight-body.clientHeight,buttonBottom:button.bottom,height:innerHeight,docHeight:document.documentElement.scrollHeight};});assert(groupScroll.scroll>0&&groupScroll.x<=groupScroll.w+1&&groupScroll.card<=1&&groupScroll.body<=1&&groupScroll.buttonBottom<=groupScroll.height&&groupScroll.docHeight<=groupScroll.height,JSON.stringify(groupScroll));
   await page.locator('#autoGroupList').evaluate(e=>e.scrollTop=0);await page.locator('#autoGroupList [data-group]').first().click();assert(await page.locator('#autoFullListModal').isVisible());
   await page.locator('#autoEntrySearch').fill('camisole');await page.locator('#autoEntrySearchAll').check();assert((await page.locator('#autoFullListSummary').innerText()).includes('모든 그룹'));
   await page.locator('#closeAutoFullList').click();await page.locator('#autoGroupList [data-group-manage]').first().click();assert(await page.locator('#autoGroupActionModal').isVisible());await page.locator('#cancelAutoGroupAction').click();await page.locator('#closeAutoDataModal').click();
   assert.strictEqual(await page.evaluate(()=>typeof window.NAIPresets),'undefined');
   await page.evaluate(()=>openPanel(0));assert(await page.locator('#resultArchive').isVisible());await page.locator('#resultArchive').click();assert(await page.locator('#archiveModal').isVisible());await page.locator('#closeArchive').click();
   const beforeSingle=await page.evaluate(()=>({main:state.mainPositive,items:JSON.stringify(state.promptSet.items)}));
   await page.locator('#imageFileInput').setInputFiles({name:'single.png',mimeType:'image/png',buffer:oneImage});await page.locator('#importModal:not(.hidden)').waitFor();assert.strictEqual(await page.locator('#promptSetModal').isVisible(),false);assert.strictEqual(await page.locator('#importCharacterFavorites').count(),0);assert.strictEqual(await page.evaluate(()=>state.pendingImport.mainPositive),'single image imported');assert.strictEqual(await page.evaluate(()=>state.mainPositive),beforeSingle.main);assert.strictEqual(await page.evaluate(()=>JSON.stringify(state.promptSet.items)),beforeSingle.items);
   assert(await page.locator('#importPreview').evaluate(img=>img.complete&&img.naturalWidth>0),'ordinary import shows the selected image');await page.locator('#cancelImport').click();assert.strictEqual(await page.evaluate(()=>state.mainPositive),beforeSingle.main);
   await page.locator('#imageFileInput').setInputFiles({name:'single.png',mimeType:'image/png',buffer:oneImage});await page.locator('#importModal:not(.hidden)').waitFor();await page.locator('#importSeed').check();await page.locator('#applyImport').click();assert.strictEqual(await page.evaluate(()=>state.mainPositive),'single image imported');assert.strictEqual(await page.evaluate(()=>state.seedValue),42);assert(await page.locator('#resultView').isVisible());
   await page.evaluate(()=>openPanel(1));assert.strictEqual(await page.locator('#mainPrompt').inputValue(),'single image imported');await page.evaluate(()=>openPanel(2));assert.strictEqual(await page.locator('#charFixedPrompt').inputValue(),'vila_(reverse:1999), dress');await page.evaluate(()=>openPanel(3));assert.strictEqual(await page.evaluate(()=>state.width),640);assert.strictEqual(await page.evaluate(()=>state.height),960);assert.strictEqual(await page.evaluate(()=>state.steps),19);assert.strictEqual(await page.evaluate(()=>state.scale),4.2);assert.strictEqual(await page.evaluate(()=>state.sampler),'k_euler');
   assert.strictEqual(await page.locator('#samplerSelect').inputValue(),'k_euler');assert.strictEqual(await page.locator('#resolutionSelect').inputValue(),'640x960');assert.strictEqual(await page.locator('#stepsNumber').inputValue(),'19');assert.strictEqual(await page.locator('#guidanceNumber').inputValue(),'4.2');
   await page.evaluate(()=>{openPanel(0);window.AndroidNovelAI.hasToken=()=>true;window.AndroidNovelAI.generateImage=raw=>window._lastRequest=JSON.parse(raw);startGeneration();});assert.strictEqual(await page.evaluate(()=>window._lastRequest.prompt),'single image imported');assert((await page.evaluate(()=>window._lastRequest.characters[0].positive)).includes('vila_(reverse:1999)'));
   await page.evaluate(()=>NAIApp.onGenerationSuccess(JSON.stringify({cacheId:'single-result',thumbnailDataUrl:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jVb4AAAAASUVORK5CYII=',fileName:'generated.png'})));assert(await page.locator('#resultView').isVisible());assert.strictEqual(await page.locator('#promptSetModal').isVisible(),false);
   await page.evaluate(()=>{document.querySelector('#headerV5').textContent='V5 100%';document.querySelector('#headerAnlas').textContent='6,638';});
   const accountBefore=await page.locator('.header-right').boundingBox(),toastBounds=await page.locator('#saveToast').boundingBox();assert(toastBounds.x+toastBounds.width<=accountBefore.x,'generation status overlaps the balance');assert.strictEqual(await page.locator('.account-inline').evaluate(e=>getComputedStyle(e).visibility),'visible');assert.strictEqual(await page.locator('#headerAnlas').innerText(),'6,638');assert.strictEqual(await page.locator('#saveToast').innerText(),'생성 완료 · 잔여량 갱신 중');assert(await page.locator('#openSettings').isVisible());
   const fitsToast=await page.locator('#saveToast').evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1);assert(fitsToast,'generation status must fit inside the app-name area');await page.screenshot({path:path.resolve(__dirname,'../build-release/ux-header-status-'+viewport.height+'.png')});
   await page.evaluate(()=>toast('잔여량을 갱신했습니다.'));assert.deepStrictEqual(await page.locator('.header-right').boundingBox(),accountBefore);assert.strictEqual(await page.locator('.account-inline').evaluate(e=>getComputedStyle(e).visibility),'visible');
   await page.waitForFunction(()=>document.querySelector('#saveToast').classList.contains('hidden'));assert.strictEqual(await page.locator('.header-left>b').evaluate(e=>getComputedStyle(e).visibility),'visible');assert.deepStrictEqual(await page.locator('.header-right').boundingBox(),accountBefore);
   await page.waitForFunction(()=>document.querySelector('#currentImage').complete&&document.querySelector('#currentImage').naturalWidth>0);assert(await page.locator('#currentImage').isVisible());
   await page.waitForFunction(()=>document.querySelector("#historySlots .history-slot.active img")?.naturalWidth>0);
   assert.strictEqual(await page.locator('#resultPrompt,#resultPicture').count(),0);await page.locator('#imagePaneImport').click();assert(await page.locator('#historyPromptModal').isVisible());
   const entryOrder=await page.locator('#openHistoryViewerFromPrompt').evaluate(e=>e===e.parentElement.lastElementChild);assert(entryOrder,'popup action must be the last menu button');const popupActionBounds=await page.locator('#openHistoryViewerFromPrompt').evaluate(e=>({bottom:e.getBoundingClientRect().bottom,height:innerHeight}));assert(popupActionBounds.bottom<=popupActionBounds.height);await page.screenshot({path:path.resolve(__dirname,'../build-release/ux-image-menu-'+viewport.height+'.png')});await page.locator('#openHistoryViewerFromPrompt').click();assert.strictEqual(await page.locator('#historyPromptModal').isVisible(),false);await page.waitForFunction(()=>document.querySelector('#historyViewerImage').complete&&document.querySelector('#historyViewerImage').naturalWidth>0);assert((await page.locator('#historyViewerImage').getAttribute('src')).endsWith('/single-result'));await page.locator('#closeHistoryViewer').click();
   const underlying=viewport.height===500?2:1;await page.evaluate(n=>openPanel(n),underlying);
   await page.locator('#imageFileInput').setInputFiles([{name:'multi1.png',mimeType:'image/png',buffer:oneImage},{name:'multi2.png',mimeType:'image/png',buffer:oneImage}]);await page.locator('#promptSetModal:not(.hidden)').waitFor();assert.strictEqual(await page.locator('#importModal').isVisible(),false);assert.strictEqual(await page.evaluate(()=>state.promptSet.items.length),2);
   assert(await page.locator('#previewPromptSetResult').isVisible());assert(await page.locator('#previewPromptSetResult').isDisabled());
   // Generate two set results through the actual UI and inspect original-image popup and live editors.
   await page.locator('#setInlineMain').fill('set main one');await page.locator('#setInlineCharacter').fill('character one, red dress');await page.locator('#generatePromptSetCurrent').click();assert.strictEqual(await page.evaluate(()=>window._lastRequest.prompt),'set main one');
   await page.evaluate(()=>NAIApp.onGenerationSuccess(JSON.stringify({cacheId:'set-result-one',thumbnailDataUrl:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jVb4AAAAASUVORK5CYII='})));assert.strictEqual(await page.evaluate(()=>state.mainPositive),'set main one');assert.strictEqual(await page.locator(underlying===1?'#mainPrompt':'#charFixedPrompt').inputValue(),underlying===1?'set main one':'character one, red dress');
   await page.locator('#previewPromptSetResult').click();await page.waitForFunction(()=>document.querySelector('#historyViewerImage').complete&&document.querySelector('#historyViewerImage').naturalWidth>0);assert(await page.locator('#historyViewerImage').isVisible());assert((await page.locator('#historyViewerImage').getAttribute('src')).endsWith('/set-result-one'));assert(await page.locator('#saveHistoryViewerImage').isVisible());
   await page.screenshot({path:path.resolve(__dirname,'../build-release/ux-set-result-'+viewport.height+'.png')});
   await page.evaluate(()=>NAIApp.handleSystemBack());assert.strictEqual(await page.locator('#historyViewerModal').isVisible(),false);assert(await page.locator('#promptSetModal').isVisible());
   await page.locator('[data-set-index="1"]').click();await page.locator('#setInlineMain').fill('set main two');await page.locator('#setInlineCharacter').fill('character two, blue coat');await page.locator('#generatePromptSetCurrent').click();
   await page.evaluate(()=>NAIApp.onGenerationSuccess(JSON.stringify({cacheId:'set-result-two',thumbnailDataUrl:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jVb4AAAAASUVORK5CYII='})));
   await page.locator('#previewPromptSetResult').click();assert((await page.locator('#historyViewerImage').getAttribute('src')).endsWith('/set-result-two'));await page.locator('#historyViewerPrev').click();assert((await page.locator('#historyViewerImage').getAttribute('src')).endsWith('/set-result-one'));await page.locator('#historyViewerNext').click();assert((await page.locator('#historyViewerImage').getAttribute('src')).endsWith('/set-result-two'));await page.locator('#closeHistoryViewer').click();assert(await page.locator('#promptSetModal').isVisible());
   assert.strictEqual(await page.locator(underlying===1?'#mainPrompt':'#charFixedPrompt').inputValue(),underlying===1?'set main two':'character two, blue coat');
   const last=await page.evaluate(()=>JSON.parse(window._savedDraft));assert.strictEqual(last.mainPositive,'set main two');assert.strictEqual(last.characters[0].fixedPrompt,'character two, blue coat');
   await page.locator('#closePromptSet').click();await page.evaluate(()=>openPanel(1));assert.strictEqual(await page.locator('#mainPrompt').inputValue(),'set main two');await page.evaluate(()=>openPanel(2));assert.strictEqual(await page.locator('#charFixedPrompt').inputValue(),'character two, blue coat');
   await page.evaluate(()=>{state.characters=[];openPanel(2);});assert(await page.locator('#cleanupCurrentPrompts').isVisible());await page.locator('#cleanupCurrentPrompts').click();await page.locator('#cleanupFavoriteRows button[title="vila_(reverse:1999)"]').click();assert.strictEqual(await page.evaluate(()=>state.characters.length),1);assert.strictEqual(await page.evaluate(()=>state.characters[0].fixedPrompt),'vila_(reverse:1999)');assert.strictEqual(await page.evaluate(()=>state.mainPositive),'set main two');await page.locator('#closeCleanup').click();assert.strictEqual(await page.locator('#charFixedPrompt').inputValue(),'vila_(reverse:1999)');
   await page.evaluate(()=>NAIPromptSet.open());
   const deleteButton=page.locator('#clearPromptSet');assert(await deleteButton.isVisible());
   assert(await deleteButton.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'delete label must fit');
   const retained=await page.evaluate(()=>({main:state.mainPositive,characters:JSON.stringify(state.characters),history:JSON.stringify(state.history)}));
   page.removeAllListeners('dialog');page.once('dialog',async d=>{assert(d.message().includes('2개'));await d.dismiss();});
   await deleteButton.click();assert.strictEqual(await page.evaluate(()=>state.promptSet.items.length),2);
   page.once('dialog',d=>d.accept());await deleteButton.click();
   assert.strictEqual(await page.evaluate(()=>state.promptSet.items.length),0);
   assert.strictEqual(await page.locator('#promptSetModal').isVisible(),false);
   assert(await page.locator('#openPromptSet').isDisabled());
   assert.strictEqual(await page.evaluate(()=>JSON.parse(window._savedDraft).promptSet.items.length),0);
   assert.deepStrictEqual(await page.evaluate(()=>({main:state.mainPositive,characters:JSON.stringify(state.characters),history:JSON.stringify(state.history)})),retained);
   await checkArchivePrompts(page);
   await checkArchiveManagement(page);
   await checkDuo(page);
   assert.deepStrictEqual(errors,[]);await context.close();
  }
  console.log('Browser UX passed at 360×740, 360×500 and 412×915: full-width wrapped random group names, list-only scrolling with 30 extra groups, generation/account status confined to app-name area with visible balance and settings, timed title restore, removed import and main/character favorite rows, styled bounded favorites inside cleanup, main/current character additions without deleting, removed result buttons, immediate image menu and bottom popup action, contained layouts, imports, set result preview and last-success prompt synchronization.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
