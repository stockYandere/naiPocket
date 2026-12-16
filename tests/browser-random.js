'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const assets = path.join(root, 'app/src/main/assets');
const random = Object.fromEntries(fs.readdirSync(path.join(assets, 'random')).map(name=>[name,fs.readFileSync(path.join(assets,'random',name),'utf8')]));

(async()=>{
  const browser = await chromium.launch({headless:true, args:['--no-sandbox']});
  try {
    const context = await browser.newContext({viewport:{width:360,height:740},deviceScaleFactor:1});
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error=>errors.push(error.message));
    await page.addInitScript(({random})=>{
      window._savedDraft='';window._savedPreferences='';
      window.AndroidNovelAI={
        loadDraft:()=>window._savedDraft,saveDraft:v=>(window._savedDraft=v,true),
        loadRandomPreferences:()=>window._savedPreferences,saveRandomPreferences:v=>(window._savedPreferences=v,true),
        loadRandomAsset:name=>random[name]||'',hasToken:()=>false,
        isBackgroundExecutionAllowed:()=>true,shouldShowBackgroundSetup:()=>false,
        listArchivedImages:()=>JSON.stringify({total:0,max:1000,page:0,pageSize:6,items:[]})
      };
    },{random});
    await page.goto('file://'+path.join(assets,'v01139.html'));
    await page.evaluate(()=>{document.querySelector('#autoDataCategory').value='characters';NAIAutoUI.openFullList('builtin2');});
    assert((await page.locator('#autoFullListSummary').innerText()).includes('기본 2 · 396개'));
    assert.strictEqual(await page.locator('#autoDataList [data-entry]').count(),8);
    const item = page.locator('#autoDataList [data-entry]').first();
    const removed = await item.locator('span').innerText();
    await item.click();
    await page.locator('#autoEditModal:not(.hidden)').waitFor();
    assert.strictEqual(await page.locator('#autoEditTitle').innerText(),'태그 수정');
    assert.strictEqual(await page.locator('#deleteAutoEntry').isVisible(),true);
    await page.screenshot({path:path.join(root,'build-release/basic2-delete.png')});
    page.once('dialog',dialog=>dialog.accept());
    await page.locator('#deleteAutoEntry').click();
    assert.strictEqual(await page.evaluate(tag=>NAIAutoUI.activePool('characters').some(e=>e.prompt===tag),removed),false);
    assert((await page.locator('#autoFullListSummary').innerText()).includes('395개'));
    await page.locator('#autoDataNext').click();
    assert.strictEqual(await page.locator('#autoDataPageLabel').innerText(),'2 / 50');
    await page.locator('#closeAutoFullList').click();
    await page.evaluate(()=>{openPanel(2);NAIAutoUI.openCharacterRandomSettings(0);});
    await page.locator('[data-character-random-category="characters"]').check();
    await page.locator('[data-character-sequential-category="characters"]').check();
    await page.locator('[data-character-random-category="weather"]').check();
    await page.locator('#applyCharacterRandom').click();
    await page.locator('#characterRandomEnabled').check();
    const stored = await page.evaluate(()=>JSON.parse(window._savedPreferences));
    assert.strictEqual(stored.characters[0].randomEnabled,true);
    assert.deepStrictEqual(stored.characters[0].randomCategories,['characters','weather']);
    assert.deepStrictEqual(stored.characters[0].randomSequentialCategories,['characters']);
    await page.locator('#openCharacterRandomSettings').click();
    await page.screenshot({path:path.join(root,'build-release/random-settings.png')});
    const layout = await page.evaluate(()=>{
      const modal=document.querySelector('#characterRandomModal .auto-modal-card')||document.querySelector('#characterRandomModal > div');
      const r=modal.getBoundingClientRect();
      return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,w:innerWidth,h:innerHeight,scrollWidth:document.documentElement.scrollWidth};
    });
    assert(layout.x>=0&&layout.y>=0&&layout.right<=layout.w&&layout.bottom<=layout.h,JSON.stringify(layout));
    assert(layout.scrollWidth<=layout.w);
    await page.locator('#cancelCharacterRandom').click();
    await page.evaluate(()=>NAIAutoUI.openData('outfits'));
    const catalog=page.locator('[data-group="outfitCatalog"]');
    assert((await catalog.innerText()).includes('160개'));
    await catalog.click();
    await page.locator('#autoEntrySearch').fill('ㅁㅂㅅㄴ');
    const entry=page.locator('#autoDataList [data-entry]');
    assert.strictEqual(await entry.count(),1);
    assert.strictEqual(await entry.locator('span').innerText(),'마법소녀');
    await entry.click();
    assert((await page.locator('#autoEditPrompt').inputValue()).startsWith('magical girl, '));
    await page.locator('#cancelAutoEdit').click();
    await page.locator('#closeAutoFullList').click();
    await page.locator('#autoDataCategory').selectOption('actions');
    const poses=page.locator('#autoGroupList [data-group="builtin2"]');
    assert((await poses.innerText()).includes('캐릭터 포즈'));
    const optIn=page.locator('#autoGroupList [data-group-enable="builtin2"]');
    assert(!(await optIn.isChecked()));
    await optIn.check();
    assert.strictEqual(await page.evaluate(()=>NAIAutoUI.activePool('actions').length),140);
    await poses.click();
    await page.locator('#autoEntrySearch').fill('ㅇㄹㅈ');
    assert.strictEqual(await entry.count(),1);
    await entry.click();
    assert.strictEqual(await page.locator('#autoEditPrompt').inputValue(),'wariza');
    await page.locator('#cancelAutoEdit').click();
    for (const [key,count,query,prompt] of [
      ['compositions',40,'ㅅㅅㅈ','vanishing point'],
      ['locations',60,'철길 건널목','railroad crossing, railroad tracks'],
      ['emotions',48,'아련한 미소','sad smile'],
      ['weather',40,'dappled_sunlight','dappled sunlight']
    ]) {
      await page.locator('#closeAutoFullList').click();
      await page.locator('#autoDataCategory').selectOption(key);
      const button=page.locator('#autoGroupList [data-group="'+key+'Catalog"]');
      assert((await button.innerText()).includes(count+'개'));
      const check=page.locator('#autoGroupList [data-group-enable="'+key+'Catalog"]');
      assert(!(await check.isChecked()));
      await check.check();
      assert(await check.isChecked());
      await button.click();
      await page.locator('#autoEntrySearch').fill(query);
      assert.strictEqual(await entry.count(),1,query);
      await entry.click();
      assert.strictEqual(await page.locator('#autoEditPrompt').inputValue(),prompt);
      await page.locator('#cancelAutoEdit').click();
    }
    assert.deepStrictEqual(errors,[]);
    console.log('Browser UI passed: default-2 pagination, single-tap edit/delete, permanent exclusion, category Apply, activation commit and 360px modal bounds.');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
