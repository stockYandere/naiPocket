'use strict';
// Real Chromium: suggestion row above the keyboard, insertion, learning on 생성, hiding, persistence.
const fs=require('fs'),path=require('path'),assert=require('assert');
const {chromium}=require('playwright');
const assets=path.resolve(__dirname,'../app/src/main/assets');
const random=Object.fromEntries(fs.readdirSync(path.join(assets,'random')).map(name=>[name,fs.readFileSync(path.join(assets,'random',name),'utf8')]));
const executable=process.env.NAI_CHROMIUM_PATH;

async function open(browser,preferences,options){
 const context=await browser.newContext({viewport:{width:360,height:640},...(options||{})});const page=await context.newPage(),errors=[];
 page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 await page.addInitScript(({random,preferences})=>{window._savedDraft='';window._savedPreferences=preferences;window._requests=[];window.AndroidNovelAI={loadDraft:()=>window._savedDraft,saveDraft:v=>(window._savedDraft=v,true),loadRandomPreferences:()=>window._savedPreferences,saveRandomPreferences:v=>(window._savedPreferences=v,true),loadSeedPreferences:()=>'',saveSeedPreferences:()=>true,loadFrequentWords:()=>'',saveFrequentWords:()=>true,loadRandomAsset:n=>random[n]||'',hasToken:()=>true,refreshAccount:()=>{},generateImage:raw=>window._requests.push(JSON.parse(raw)),isBackgroundExecutionAllowed:()=>true,shouldShowBackgroundSetup:()=>false,listArchivedImages:()=>JSON.stringify({total:0,max:1000,page:0,pageSize:6,items:[]})};},{random,preferences});
 await page.goto('file://'+path.join(assets,'v01139.html'));
 return {page,errors,context};
}
const chips=page=>page.locator('#tagSuggest .tag-suggest-chip').allTextContents();
async function typeInto(page,selector,text){await page.locator(selector).click();await page.keyboard.press('Control+A');await page.keyboard.press('Delete');await page.keyboard.type(text);}

(async()=>{
 const browser=await chromium.launch({headless:true,...(executable?{executablePath:executable}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const {page,errors,context}=await open(browser,'');
  // Pure helpers.
  assert.deepStrictEqual(await page.evaluate(()=>NAITagAutocomplete.tokenAt('1girl, {{blue ey}}, x',16)),{start:9,end:16,query:'blue ey'});
  assert.deepStrictEqual(await page.evaluate(()=>NAITagAutocomplete.tokenAt('1.2::long ha::',12)),{start:5,end:12,query:'long ha'});
  assert.deepStrictEqual(await page.evaluate(()=>NAITagAutocomplete.promptTags('artist:abc, 1.3::smile::, {{blue eyes}}\nlong hair, 1girl, x')),['smile','blue eyes','long hair','1girl']);

  await page.evaluate(()=>{state.mainPositive='';openPanel(1);});
  await typeInto(page,'#mainPrompt','hatsune mi');
  // The bar appears on focus, before the bundled dictionary finishes loading.
  await page.locator('#tagSuggest .tag-suggest-chip').first().waitFor({state:'visible'});
  assert.strictEqual((await chips(page))[0],'hatsune miku (vocaloid)','characters carry their work');
  const bar=await page.locator('#tagSuggest').boundingBox();
  assert(Math.abs(bar.y+bar.height-640)<=1&&bar.x===0&&bar.width===360,'row sits at the viewport bottom: '+JSON.stringify(bar));
  await page.locator('#tagSuggest .tag-suggest-chip').first().click();
  assert.strictEqual(await page.locator('#mainPrompt').inputValue(),'hatsune miku (vocaloid), ');
  assert.strictEqual(await page.evaluate(()=>state.mainPositive),'hatsune miku (vocaloid), ','field handler stored the inserted tag');
  assert.strictEqual(await page.evaluate(()=>document.activeElement.id),'mainPrompt','keyboard stays up after a tap');
  assert.deepStrictEqual(await chips(page),[],'no chips once the tag is complete');
  assert(await page.locator('#tagSuggest .tag-suggest-hint').isVisible(),'row stays up with a hint so the layout does not jump');

  await page.keyboard.type('long ha');
  assert((await chips(page)).includes('long hair'));
  await page.locator('#tagSuggest .tag-suggest-chip',{hasText:/^long hair$/}).click();
  assert.strictEqual(await page.evaluate(()=>state.mainPositive),'hatsune miku (vocaloid), long hair, ');
  await page.keyboard.type('hatsune');
  assert(!(await chips(page)).includes('hatsune miku (vocaloid)'),'tags already in the field are not suggested again');

  // Inside emphasis braces the closing brace follows directly.
  await typeInto(page,'#mainPrompt','{{blue ey}}');
  await page.keyboard.press('ArrowLeft');await page.keyboard.press('ArrowLeft');await page.keyboard.type('e');await page.keyboard.press('Backspace');
  await page.locator('#tagSuggest .tag-suggest-chip',{hasText:/^blue eyes$/}).click();
  assert.strictEqual(await page.evaluate(()=>state.mainPositive),'{{blue eyes}}');

  await typeInto(page,'#mainPrompt','artist:hat');
  assert.deepStrictEqual(await chips(page),[],'artist tags are not completed');
  await typeInto(page,'#mainPrompt','h');
  assert.deepStrictEqual(await chips(page),[],'one letter is too short to suggest');

  // Character prompt field: same row, and the character's composed prompt updates.
  await page.evaluate(()=>{if(!state.characters.length)state.characters.push(NAICharacters.normalizeCharacter({}));state.currentCharacterIndex=0;state.currentCharTab='positive';openPanel(2);});
  await typeInto(page,'#charFixedPrompt','hoshino (blue');
  await page.locator('#tagSuggest .tag-suggest-chip',{hasText:/^hoshino \(blue archive\)$/}).click();
  assert.strictEqual(await page.evaluate(()=>state.characters[0].fixedPrompt),'hoshino (blue archive), ');
  assert.strictEqual(await page.evaluate(()=>state.characters[0].positive.indexOf('hoshino (blue archive)')),0);
  // Re-rendering the panel removes the focused textarea without a focusout: the row must not stay stuck.
  await page.evaluate(()=>openPanel(2));
  await page.waitForFunction(()=>document.querySelector('#tagSuggest').classList.contains('hidden'));
  assert.strictEqual(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--tag-suggest-space').trim()),'0px');
  await page.locator('#charFixedPrompt').click();await page.keyboard.press('End');
  assert(await page.locator('#tagSuggest').isVisible());
  const footer=await page.locator('footer').boundingBox();
  assert(footer.y+footer.height<=bar.y+1,'the row takes its own space instead of covering 생성: '+JSON.stringify({footer,bar}));
  await page.locator('#charFixedPrompt').blur();
  await page.waitForFunction(()=>document.querySelector('#tagSuggest').classList.contains('hidden'));
  assert.strictEqual(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--tag-suggest-space').trim()),'0px','layout gets the space back');
  const footerAfter=await page.locator('footer').boundingBox();
  assert(Math.abs(footerAfter.y+footerAfter.height-640)<=1,'footer returns to the bottom');

  // Learning happens only when 생성 actually starts, from typed fields (not random picks).
  await page.evaluate(()=>{state.mainPositive='my custom tag, {{1girl}}, artist:someone';state.mainNegative='bad hands';state.characters[0].fixedPrompt='hoshino (blue archive)';state.characters[0].randomPrompt='random only pick';state.characters[0].negative='';NAICharacters.syncPositive(state.characters[0]);openPanel(1);});
  assert.strictEqual(await page.evaluate(()=>(state.tagMemory&&state.tagMemory.tags||[]).length),0,'nothing learned before 생성');
  await page.locator('#gen').click();
  await page.waitForFunction(()=>window._requests.length===1);
  const learned=await page.evaluate(()=>state.tagMemory.tags.map(t=>t[0]));
  assert.deepStrictEqual(learned.sort(),['1girl','bad hands','hoshino (blue archive)','my custom tag']);
  assert(JSON.parse(await page.evaluate(()=>window._savedPreferences)).tagMemory.tags.length===4,'learned tags were saved');
  await typeInto(page,'#mainPrompt','my cu');
  const first=page.locator('#tagSuggest .tag-suggest-chip').first();
  assert.strictEqual(await first.textContent(),'my custom tag');assert(await first.evaluate(e=>e.classList.contains('learned')));

  // Long press hides it for good, and 생성 does not relearn it.
  await first.dispatchEvent('pointerdown');await page.waitForTimeout(700);
  assert(!(await chips(page)).includes('my custom tag'));
  assert.strictEqual(await page.evaluate(()=>document.activeElement.id),'mainPrompt');
  await page.evaluate(()=>{setGenerating(false);state.mainPositive='my custom tag';openPanel(1);});
  await page.locator('#gen').click();await page.waitForFunction(()=>window._requests.length===2);
  assert(!(await page.evaluate(()=>state.tagMemory.tags.map(t=>t[0]))).includes('my custom tag'));
  await typeInto(page,'#mainPrompt','bad ha');
  assert.strictEqual((await chips(page))[0],'bad hands','learned tags outrank bundled ones');
  const docWidth=await page.evaluate(()=>document.documentElement.scrollWidth);assert(docWidth<=360,'no horizontal page scroll');
  const saved=await page.evaluate(()=>window._savedPreferences);
  assert.deepStrictEqual(errors,[]);
  await context.close();

  // A fresh launch keeps learned and hidden tags.
  const second=await open(browser,saved);
  await second.page.evaluate(()=>openPanel(1));
  await typeInto(second.page,'#mainPrompt','bad ha');
  assert.strictEqual((await chips(second.page))[0],'bad hands');
  await typeInto(second.page,'#mainPrompt','my cust');
  assert(!(await chips(second.page)).includes('my custom tag'));
  assert.deepStrictEqual(second.errors,[]);
  await second.context.close();

  // Phone: the row appears with the keyboard (WebView shrunk by IME insets) and leaves when Back hides it.
  const phone=await open(browser,saved,{hasTouch:true,isMobile:true});
  await phone.page.evaluate(()=>openPanel(1));
  await phone.page.locator('#mainPrompt').tap();
  await phone.page.keyboard.press('Control+A');await phone.page.keyboard.press('Delete');await phone.page.keyboard.type('bad ha');
  assert(await phone.page.locator('#tagSuggest').isHidden(),'no row while the keyboard is closed');
  await phone.page.setViewportSize({width:360,height:340});
  await phone.page.waitForFunction(()=>!document.querySelector('#tagSuggest').classList.contains('hidden'));
  const phoneBar=await phone.page.locator('#tagSuggest').boundingBox(),phoneFooter=await phone.page.locator('footer').boundingBox();
  assert(Math.abs(phoneBar.y+phoneBar.height-340)<=1&&phoneFooter.y+phoneFooter.height<=phoneBar.y+1,JSON.stringify({phoneBar,phoneFooter}));
  assert.strictEqual((await chips(phone.page))[0],'bad hands');
  await phone.page.locator('#tagSuggest .tag-suggest-chip').first().tap();
  assert.strictEqual(await phone.page.evaluate(()=>state.mainPositive),'bad hands, ');
  assert.strictEqual(await phone.page.evaluate(()=>document.activeElement.id),'mainPrompt','tap keeps the keyboard');
  await phone.page.setViewportSize({width:360,height:640});
  await phone.page.waitForFunction(()=>document.querySelector('#tagSuggest').classList.contains('hidden'));
  assert.deepStrictEqual(phone.errors,[]);
  await phone.context.close();
  console.log('Tag autocomplete passed: row above keyboard, character works, insertion inside braces, artist skip, character field, learning on 생성 only, long-press hide, persistence, phone keyboard show/hide.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});
