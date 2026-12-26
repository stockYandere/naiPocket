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

function checkRegisteredItems() {
  const auto = NAIAutoUI, words = NAIFrequentWords;
  const list = q => NAITagAutocomplete.suggest(q).map(row => row.text);
  function ok(test, label) { if (!test) throw Error(label); }
  const line = 'zinnia_(pocket), blue hair, red ribbon';
  ok(!list('z').includes(line), 'initial cache');
  const entry = auto.saveLibraryEntry('characters', line, '미타');
  ok(entry && list('Z')[0] === line, 'added to built-in list');
  ok(list('z').includes('zinnia_(pocket)') && list('z').includes('blue hair'), 'separate tags');
  ok(list('b').includes(line) && list('ㅁ').includes(line), 'later tag and Korean work');
  ok(list('blue_hair').filter(t => t === 'blue hair').length === 1, 'no duplicates');
  auto.saveLibraryEntry('characters','zz edited', '미타', entry.id);
  ok(!list('z').includes(line) && list('z').includes('zz edited'), 'edit invalidation');
  auto.removeLibraryEntry('characters',entry.id);
  ok(!list('z').includes('zz edited'), 'remove invalidation');
  auto.categories.forEach(({key}) => {
    const group = auto.addGroup(key, 'saved');
    const tag = 'z-test-' + key;
    auto.appendRandomPrompt(key,group.id,tag,'');
    auto.setGroupEnabled(key,group.id,false);
    ok(list('z').includes(tag), key+' registration');
    auto.deleteLibraryGroup(key,group.id);
    ok(!list('z').includes(tag), key+' deletion');
  });
  const saved = words.save('characters', '별빛, evening sky');
  ok(list('ㅂ').includes('별빛') && list('e').includes('별빛, evening sky'), 'character phrase');
  words.save('characters','zebra finch',saved.id);
  ok(list('z').includes('zebra finch') && !list('ㅂ').includes('별빛'), 'phrase edit');
  words.remove('characters',saved.id);
  ok(!list('z').includes('zebra finch'), 'phrase delete');
  ok(!state.tagMemory.tags.length,'saved entries stay separate from generation history');
  words.save('main', line);
  state.mainPositive = '';
  openPanel(1);
}

function checkWardrobe() {
  const checks = [];
  function ok(pass, message) {
    if (!pass) throw new Error(message);
    checks.push(message);
  }
  const q = s => document.querySelector(s);
  const rows = NAIOutfits.catalog;
  const tags = new Set(window.wardrobeTags.split('\n').filter(s=>s[0]==='g').map(s=>s.slice(1).replaceAll('_',' ')));
  ok(rows.length>=80 && new Set(rows.map(r=>r.name)).size===rows.length && new Set(rows.map(r=>r.text)).size===rows.length,'unique outfits');
  ok(rows.every(r=>r.text.split(', ').every(t=>tags.has(t))), 'bundled tags');
  for(const c of 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ') {
    const hits = NAITagAutocomplete.suggest(c);
    ok(hits.length && hits.every(h=>'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[Math.floor((h.label.charCodeAt(0)-44032)/588)]===c),c);
  }
  for(const s of ['ㅁㅂㅅㄴ','마법','마ㅂ','마법 소녀','ᄆᄇ'])ok(NAIOutfits.search(s).some(x=>x.name==='마법소녀'),s);
  ok(NAIOutfits.search('치파오')[0].name==='차이나 드레스','alias');
  const pick=(field,value,label,caret=value.length)=>{
    field.focus();field.value=value;field.setSelectionRange(caret,caret);
    field.dispatchEvent(new Event('input',{bubbles:true}));
    const b=Array.from(document.querySelectorAll('#tagSuggest .outfit')).find(e=>e.textContent===label);
    if(!b)throw Error('no option '+label+' in '+field.id);
    b.click();
    return field.value;
  };
  const maid=NAIOutfits.search('메이드')[0].text, witch=NAIOutfits.search('마녀')[0].text;
  state.mainPositive='';state.currentMainTab='positive';openPanel(1);
  const m=q('#mainPrompt');
  ok(pick(m,'smile, ㅁ, dress','메이드',8)==='smile, '+maid+', dress','preserve suffix');
  ok(pick(m,m.value+', 마녀','마녀')==='smile, '+witch+', dress, ','swap not stack');
  ok(pick(m,'ㅁ, '+m.value,'메이드',1)==='smile, '+maid+', dress, ','swap before old');
  const armor='knight, armored dress, pauldrons, gauntlets, cape, brooch';
  const ballet=NAIOutfits.search('발레코어')[0].text;
  state.autoSettings.outfitHistory=[{field:'main:positive',name:'기사 드레스'}];
  ok(pick(m,'smile, '+armor+', 발레코어','발레코어')==='smile, '+ballet+', ','retired outfit replaced in same field');
  const modified=armor.replace('cape','custom cape');
  ok(pick(m,modified+', 메이드','메이드')===modified+', '+maid+', ','preserve customized previous outfit');
  ok(!NAITagAutocomplete.suggest('기사 드레스').length,'retired outfit is not suggested');
  state.characters=[0,1,2].map(i=>NAICharacters.normalizeCharacter({fixedPrompt:'1.4::hero'+i+'::'}));
  state.currentCharacterIndex=0;state.currentCharTab='positive';openPanel(2);
  let c=q('#charFixedPrompt');
  ok(pick(c,'1.4::hero0::, {메}','메이드',16)==='1.4::hero0::, {'+maid+'}','weighted insert');
  state.currentCharacterIndex=1;openPanel(2);c=q('#charFixedPrompt');
  ok(pick(c,maid+', 마녀','마녀')===maid+', '+witch+', ','manually typed tags in other field');
  state.currentCharacterIndex=0;openPanel(2);c=q('#charFixedPrompt');
  ok(pick(c,c.value+', 마녀','마녀')==='1.4::hero0::, {'+witch+'}, ','redraw + preserve emphasis');
  const fixed = c.value;
  NAIAutoUI.applyCopyrightSearch('touhou');
  const pool=NAIAutoUI.characterPool().map(e=>e.prompt);
  ok(pool.length>1 && pool.every(t=>!t.includes('(cosplay)')),'filtered pool');
  NAIAutoUI.openCharacterRandomSettings(0);
  const cat=k=>q('[data-character-random-category="'+k+'"]');
  const seq=k=>q('[data-character-sequential-category="'+k+'"]');
  cat('outfits').click();seq('outfits').click();cat('weather').click();q('#characterCosplay').click();
  ok(cat('characters').checked && cat('outfits').disabled && seq('outfits').checked && !seq('characters').disabled,'mode restores choices');
  seq('characters').click();
  q('#applyCharacterRandom').click();
  q('#characterRandomEnabled').click();
  NAIAutoUI.setCharacterRandomCategories(1,['characters','outfits'],['characters'],false);
  state.characters[1].randomEnabled=true;
  const result=NAIAutoUI.generateRandom(()=>0,1).characters;
  ok(result[0].selections.characters===pool[1]+' (cosplay)' && result[0].selections.weather && !result[0].selections.outfits,'C1 cosplay + weather');
  ok(result[1].selections.characters===pool[1] && result[1].selections.outfits,'C2 ordinary outfit');
  ok(NAIAutoUI.characterPool()[1].prompt===pool[1] && NAIAutoUI.buildRequest().characters[0].positive.startsWith(fixed+pool[1]+' (cosplay)'),'fixed unchanged');
  ok(JSON.parse(window._savedPreferences).characters[0].randomCosplay,'persisted');
  NAIAutoUI.openCharacterRandomSettings(0);
  q('#characterCosplay').click();
  ok(cat('outfits').checked && seq('outfits').checked && !cat('outfits').disabled && !seq('outfits').disabled,'resume original choices');
  q('#applyCharacterRandom').click();
  ok(NAIAutoUI.generateRandom(()=>0,0).characters[0].selections.outfits,'resume outfit');
  return checks.length;
}

(async()=>{
 const browser=await chromium.launch({headless:true,...(executable?{executablePath:executable}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const registered = await open(browser,'');
  await registered.page.evaluate(checkRegisteredItems);
  const savedPage = registered.page;
  await typeInto(savedPage,'#mainPrompt','z');
  await savedPage.locator('#tagSuggest .full').first().click();
  assert.strictEqual(await savedPage.evaluate(()=>state.mainPositive),'zinnia_(pocket), blue hair, red ribbon, ');
  await typeInto(savedPage,'#mainPrompt','b');
  await savedPage.locator('#tagSuggest .tag-suggest-chip',{hasText:/^blue hair$/}).click();
  assert.strictEqual(await savedPage.evaluate(()=>state.mainPositive),'blue hair, ');
  assert.deepStrictEqual(registered.errors,[]);
  await registered.context.close();
  const wardrobe=await open(browser,'');
  // Keep an independent fixture: idle indexing can release the global source string.
  const fixture = {};
  require('vm').runInNewContext(fs.readFileSync(path.join(assets,'tag-data.js'),'utf8'), {window:fixture});
  await wardrobe.page.evaluate(raw => {window.wardrobeTags=raw;}, fixture.NAITagData);
  assert((await wardrobe.page.evaluate(checkWardrobe))>30);
  assert.deepStrictEqual(wardrobe.errors,[]);
  await wardrobe.context.close();
  const {page,errors,context}=await open(browser,'');
  // Pure helpers.
  assert.deepStrictEqual(await page.evaluate(()=>NAITagAutocomplete.tokenAt('1girl, {{blue ey}}, x',16)),{start:9,end:16,query:'blue ey'});
  assert.deepStrictEqual(await page.evaluate(()=>NAITagAutocomplete.tokenAt('1.2::long ha::',12)),{start:5,end:12,query:'long ha'});
  assert.deepStrictEqual(await page.evaluate(()=>NAITagAutocomplete.promptTags('artist:abc, 1.3::smile::, {{blue eyes}}\nlong hair, 1girl, x')),['smile','blue eyes','long hair','1girl']);

  await page.evaluate(()=>{state.mainPositive='';openPanel(1);});
  await typeInto(page,'#mainPrompt','hatsune mi');
  // The bar appears on focus, before the bundled dictionary finishes loading.
  await page.locator('#tagSuggest .tag-suggest-chip',{hasText:'hatsune miku (vocaloid)'}).waitFor({state:'visible'});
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
  assert((await chips(page)).includes('hatsune miku'),'random library starts at one letter');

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
  // The first keyboard resize can precede creation of the suggestion row.
  await phone.page.locator('#tagSuggest').waitFor({state:'visible'});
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
