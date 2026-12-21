'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const assets = path.join(root, 'app/src/main/assets');
const random = Object.fromEntries(fs.readdirSync(path.join(assets, 'random')).map(name=>[name,fs.readFileSync(path.join(assets,'random',name),'utf8')]));

(async()=>{
  const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM_PATH || undefined, args:['--no-sandbox']});
  try {
    const context = await browser.newContext({viewport:{width:360,height:740},deviceScaleFactor:1});
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error=>errors.push(error.message));
    await page.addInitScript(({random})=>{
      window._savedDraft=localStorage.getItem('testDraft')||'';window._savedPreferences=localStorage.getItem('testPrefs')||'';
      window.AndroidNovelAI={
        loadDraft:()=>window._savedDraft,saveDraft:v=>(window._savedDraft=v,localStorage.setItem('testDraft',v),true),
        loadRandomPreferences:()=>window._savedPreferences,saveRandomPreferences:v=>(window._savedPreferences=v,localStorage.setItem('testPrefs',v),true),
        loadFrequentWords:()=>localStorage.getItem('testWords')||'',
        saveFrequentWords:v=>(localStorage.setItem('testWords',v),true),
        loadSeedPreferences:()=>localStorage.getItem('testSeed')||'',
        saveSeedPreferences:v=>(localStorage.setItem('testSeed',v),true),
        loadRandomAsset:name=>random[name]||'',hasToken:()=>false,
        isBackgroundExecutionAllowed:()=>true,shouldShowBackgroundSetup:()=>false,
        listArchivedImages:()=>JSON.stringify({total:0,max:1000,page:0,pageSize:6,items:[]})
      };
    },{random});
    // Use a stable origin for persistent mock Android storage across page reloads.
    await page.route('https://nai-pocket.invalid/**', route => {
      const file = new URL(route.request().url()).pathname.slice(1);
      if (!/^[a-z0-9-]+[.](html|css|js)$/i.test(file)) return route.fulfill({status:404});
      return route.fulfill({path:path.join(assets,file)});
    });
    await page.goto('https://nai-pocket.invalid/v01139.html');
    for (const width of [360,393]) {
      await page.setViewportSize({width,height:740});
      await page.evaluate(()=>{document.querySelector('#autoDataCategory').value='characters';NAIAutoUI.openFullList('builtin2');NAIAutoUI.setGroupEnabled('characters','builtin2',false)});
      const title=page.locator('#autoDataCopyright'), search=page.locator('#autoEntrySearch');
      await search.fill('unmatched before picking');
      assert.strictEqual(await page.locator('#autoDataList [data-entry]').count(),0);
      await page.locator('#autoDataPrompt').fill('picker_test_'+width);
      await page.locator('#autoDataWorkPick').click();
      await page.locator('#autoWorkSearch').fill('reverse:1999');
      assert.strictEqual(await page.locator('#autoWorkChoices [data-work-choice]').count(),1);
      await page.locator('#autoWorkChoices [data-work-choice]').click();
      assert.strictEqual(await page.locator('#autoDataCopyright').inputValue(),'Reverse:1999');
      assert.strictEqual(await search.inputValue(),'Reverse:1999');
      assert((await page.locator('#autoDataList [data-entry]').count())>0);
      assert((await page.locator('#autoDataList [data-entry] small').allTextContents()).every(t=>t==='Reverse:1999'));
      assert((await page.locator('#autoDataPageLabel').innerText()).startsWith('1 /'));
      await page.locator('#saveAutoData').click();
      assert.strictEqual(await title.inputValue(),'Reverse:1999');
      assert.strictEqual(await search.inputValue(),'Reverse:1999');
      assert.strictEqual(await page.locator('#autoDataPrompt').inputValue(),'', 'the add dialog must confirm the save');
      assert(await page.evaluate(name => {
        const prefs = JSON.parse(localStorage.getItem('testPrefs'));
        return prefs.builtinGroupAdded.characters.builtin2.some(e=>e.prompt===name && e.copyright==='Reverse:1999');
      },'picker_test_'+width), 'new character should be persisted even when its group is disabled');
      await page.reload();
      await page.evaluate(()=>{document.querySelector('#autoDataCategory').value='characters';NAIAutoUI.openFullList('builtin2')});
      assert.strictEqual(await title.inputValue(),'Reverse:1999');
      assert.strictEqual(await search.inputValue(),'Reverse:1999');
      await search.fill('picker_test_'+width);
      const row = page.locator('#autoDataList [data-entry]').filter({hasText:'picker_test_'+width});
      assert.strictEqual(await row.count(),1,'exactly one saved character should match after reload');
      await row.click();
      assert.strictEqual(await page.locator('#autoEditCopyright').inputValue(),'Reverse:1999');
      await page.locator('#autoEditWorkPick').click();
      await page.locator('#autoWorkSearch').fill('no such work zzz');
      assert.strictEqual(await page.locator('#autoWorkChoices [data-work-choice]').count(),0);
      await page.evaluate(()=>NAIApp.handleSystemBack());
      assert.strictEqual(await page.locator('#autoWorkPickerModal').isVisible(),false);
      assert.strictEqual(await page.locator('#autoEditModal').isVisible(),true);
      await page.locator('#autoEditWorkPick').click();
      await page.locator('[data-work-choice]').first().click();
      assert.strictEqual(await title.inputValue(),'Reverse:1999');
      assert.strictEqual(await search.inputValue(),'picker_test_'+width);
      await page.locator('#autoEditCopyright').fill('New Work <test>');
      await page.locator('#confirmAutoEdit').click();
      await page.locator('#autoDataWorkPick').click();
      await page.locator('#autoWorkSearch').fill('new work');
      assert.strictEqual(await page.locator('#autoWorkChoices [data-work-choice]').innerText(),'New Work <test>');
      const bounds=await page.locator('.auto-work-picker-card').boundingBox();
      assert(bounds.x>=0 && bounds.x+bounds.width<=width+1 && bounds.y>=0 && bounds.y+bounds.height<=740);
      assert(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight));
      await page.locator('#autoWorkChoices [data-work-top]').click();
      await page.locator('#autoWorkSearch').fill('');
      assert.strictEqual(await page.locator('[data-work-choice]').first().innerText(),'New Work <test>');
      await page.locator('[data-work-down]').first().click();
      assert.strictEqual(await page.locator('[data-work-choice]').nth(1).innerText(),'New Work <test>');
      await page.locator('[data-work-up]').nth(1).click();
      await page.reload();
      await page.evaluate(()=>{document.querySelector('#autoDataCategory').value='characters';NAIAutoUI.openFullList('builtin2')});
      await page.locator('#autoDataWorkPick').click();
      assert.strictEqual(await page.locator('[data-work-choice]').first().innerText(),'New Work <test>');
      await page.locator('[data-work-choice]').first().click();
      assert.strictEqual(await title.inputValue(),'New Work <test>');
      assert.strictEqual(await search.inputValue(),'New Work <test>');
      await search.fill('');
      await page.locator('#closeAutoFullList').click();
      await page.evaluate(()=>NAIAutoUI.openFullList('builtin'));
      assert.strictEqual(await title.inputValue(),'New Work <test>');
      assert.strictEqual(await search.inputValue(),'');
      await title.fill('직접 입력 '+width);
      await page.reload();
      await page.evaluate(()=>{document.querySelector('#autoDataCategory').value='characters';NAIAutoUI.openFullList('builtin2')});
      assert.strictEqual(await title.inputValue(),'직접 입력 '+width);
      assert.strictEqual(await search.inputValue(),'');
      await title.fill('');
      await page.reload();
      await page.evaluate(()=>{document.querySelector('#autoDataCategory').value='characters';NAIAutoUI.openFullList('builtin2')});
      assert.strictEqual(await title.inputValue(),'');
      await page.evaluate(()=>NAIAutoUI.openData('outfits'));
      await page.evaluate(()=>NAIAutoUI.openFullList('builtin'));
      assert.strictEqual(await page.locator('#autoDataWorkField').isVisible(),false);
      await page.reload();
    }
    assert.deepStrictEqual(errors,[]);
    console.log('Work picker browser tests passed: disabled groups, search, selection, add/reload/edit, new works, escaping, system back and mobile layout.');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1});
