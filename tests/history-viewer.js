'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { createContext, evaluate } = require('./ui-smoke');
const wait = ms => new Promise(resolve=>setTimeout(resolve,ms));
function tap(app, detail=1, x=80, y=120) {
  const overlay = app.document.querySelector('#imagePaneImport');
  overlay.onpointerdown({clientX:x,clientY:y,isPrimary:true});
  overlay.onpointerup({clientX:x,clientY:y});
  overlay.onclick({detail,clientX:x,clientY:y,preventDefault(){}});
}
function openByMenu(app) { tap(app); app.document.querySelector('#openHistoryViewerFromPrompt').click(); }
function visible(app, id) { return !app.document.querySelector(id).classList.contains('hidden'); }
function index(app) { return evaluate(app,'state.history.findIndex(item=>item.id===state.selectedHistoryId)'); }
function popupSource(app) { return app.document.querySelector('#historyViewerImage').getAttribute('src'); }
function closeOthers(app) {
  ['#importModal','#archiveModal','#archivePreviewModal','#settingsModal','#historyPromptModal','#historyReuseModal','#backgroundSetupModal','#positionModal','#lyricSequenceModal','#lyricReviewModal','#promptSetModal','#promptSetReviewModal','#promptSetPromptModal','#promptSetSourcePreviewModal','#characterRandomModal','#autoGroupActionModal','#autoEditModal','#autoFullListModal','#autoPreviewModal','#autoDataModal','#copyrightModal'].forEach(id=>app.document.querySelector(id).classList.add('hidden'));
}
async function run() {
  const empty = createContext(); closeOthers(empty);
  openByMenu(empty);
  assert(!visible(empty,'#historyViewerModal'),'empty image opened a viewer');
  const app = createContext(); closeOthers(app);
  evaluate(app,'state.characters[0].randomEnabled=true;NAIAutoUI.setCharacterRandomCategories(0,["outfits","weather"],["outfits"]);state.seedFixed=true;state.seedValue=4294967295;NAISeed.commit();for(let i=1;i<=500;i++)addGeneratedImage({cacheId:"viewer_"+i,thumbnailDataUrl:"data:image/webp;base64,"+i},{fileName:i+".png",request:{prompt:"main "+i,characters:[{positive:"character "+i}]}});openPanel(0)');
  const rail = app.document.querySelector('#historySlots');
  const children = rail.children.slice();
  const order = evaluate(app,'JSON.stringify(state.history.map(item=>item.id))');
  const random = app.savedPreferences, seed = app.savedSeedPreferences;
  const browsingTop = 106 * 8 + 37.5;
  rail.scrollTop = browsingTop;
  for (const position of [0,32,499,10]) {
    rail.children[position].click();
    assert.strictEqual(index(app),position);
    assert.strictEqual(rail.scrollTop,browsingTop,'thumbnail tap moved the list');
    assert.strictEqual(evaluate(app,'JSON.stringify(state.history.map(item=>item.id))'),order);
    assert.deepStrictEqual(rail.children,children,'tap rebuilt the thumbnail list');
  }

  // One tap immediately opens the image menu; its bottom action opens the viewer.
  tap(app);
  assert(visible(app,'#historyPromptModal'),'single tap must open the menu immediately');
  assert(!visible(app,'#historyViewerModal'));
  assert.strictEqual(app.document.querySelector('#historyMainPositive').textContent,'main 490');
  app.document.querySelector('#closeHistoryPrompt').click();
  openByMenu(app);
  assert(visible(app,'#historyViewerModal'));
  assert(!visible(app,'#historyPromptModal'));
  assert.strictEqual(popupSource(app),'https://nai-pocket.invalid/cache/viewer_490');
  assert(app.document.querySelector('#historyViewerInfo').textContent.includes('11 / 500'));
  assert.strictEqual(rail.scrollTop,browsingTop,'opening the popup moved the list');
  await wait(380);
  assert(!visible(app,'#historyPromptModal'),'delayed single click opened over the viewer');

  // Arrows update the main image/save target while preserving the list position.
  app.document.querySelector('#historyViewerNext').click();
  assert.strictEqual(index(app),11);
  assert.strictEqual(popupSource(app),'https://nai-pocket.invalid/cache/viewer_489');
  assert.strictEqual(app.document.querySelector('#currentImage').src,popupSource(app));
  assert.strictEqual(rail.scrollTop,browsingTop,'next arrow moved the list');
  app.document.querySelector('#historyViewerPrev').click();
  assert.strictEqual(index(app),10);
  assert.strictEqual(rail.scrollTop,browsingTop,'previous arrow moved the list');
  const saves = [];
  app.bridge.saveCachedImage = (cacheId,fileName)=>saves.push({cacheId,fileName});
  app.bridge.saveCachedImageAs = (cacheId,fileName)=>saves.push({cacheId,fileName});
  app.document.querySelector('#saveHistoryViewerImage').click();
  assert.deepStrictEqual(saves,[{cacheId:'viewer_490',fileName:'490.png'}]);
  assert.strictEqual(app.document.querySelector('#saveHistoryViewerImage').textContent,'저장 중…');
  assert.strictEqual(app.document.querySelector('#saveCurrentImage').textContent,'저장 중…');
  assert.strictEqual(app.document.querySelector('#saveHistoryViewerImage').disabled,true);
  app.document.querySelector('#saveHistoryViewerImage').click();
  assert.strictEqual(saves.length,1,'saving the same image started twice');
  app.document.querySelector('#historyViewerNext').click();
  evaluate(app,'NAIApp.onCachedImageSaved("viewer_490","saved.png")');
  assert.strictEqual(app.document.querySelector('#saveHistoryViewerImage').textContent,'저장하기','old save completion marked a different image as saved');
  app.document.querySelector('#historyViewerPrev').click();
  assert.strictEqual(app.document.querySelector('#saveHistoryViewerImage').textContent,'저장됨');
  assert.strictEqual(app.document.querySelector('#saveHistoryViewerImage').disabled,false);
  app.document.querySelector('#saveHistoryViewerImage').click();
  assert.strictEqual(saves.length,2);
  assert.deepStrictEqual(saves[1],saves[0]);
  assert.strictEqual(app.document.querySelector('#saveCurrentImage').disabled,true);
  evaluate(app,'NAIApp.onCachedImageSaved("viewer_490","saved_again.png")');
  app.document.querySelector('#historyViewerNext').click();
  app.document.querySelector('#saveHistoryViewerImage').click();
  evaluate(app,'NAIApp.onCachedImageSaveError("viewer_489","failed")');
  assert.strictEqual(app.document.querySelector('#saveHistoryViewerImage').disabled,false);
  assert.strictEqual(app.document.querySelector('#saveCurrentImage').disabled,false);
  evaluate(app,'selectedHistory().meta.preferredFileName="chosen-name.png"');
  app.document.querySelector('#saveHistoryViewerImage').click();
  assert.deepStrictEqual(saves.at(-1),{cacheId:'viewer_489',fileName:'chosen-name.png'});
  evaluate(app,'NAIApp.onCachedImageSaved("viewer_489","chosen-name.png")');

  // First/last boundaries and fractional row heights work throughout a 500-image session.
  app.document.querySelector('#closeHistoryViewer').click();
  assert(!visible(app,'#historyViewerModal'));
  assert.strictEqual(index(app),11);
  assert.strictEqual(rail.scrollTop,browsingTop,'closing the popup moved the list');
  for (const child of rail.children) child.getBoundingClientRect = () => ({height:100.5});
  rail.scrollTop = 106.5 * 497 + 12.5;
  const fractionalTop = rail.scrollTop;
  rail.children[499].click();
  assert.strictEqual(rail.scrollTop,fractionalTop,'final thumbnail tap moved the list');
  openByMenu(app);
  assert.strictEqual(app.document.querySelector('#historyViewerNext').disabled,true);
  app.document.querySelector('#historyViewerNext').click(); assert.strictEqual(index(app),499);
  for (let i=499;i>0;i--) app.document.querySelector('#historyViewerPrev').click();
  assert.strictEqual(index(app),0);
  assert.strictEqual(app.document.querySelector('#historyViewerPrev').disabled,true);
  app.document.querySelector('#historyViewerPrev').click(); assert.strictEqual(index(app),0);
  assert.strictEqual(rail.scrollTop,fractionalTop,'500 popup arrow steps moved the list');
  app.dispatchWindowEvent('resize');
  evaluate(app,'setHistoryVisible(false);setHistoryVisible(true);openPanel(1);openPanel(0);NAIHistoryViewer.open()');
  assert.strictEqual(rail.scrollTop,fractionalTop,'resize, rail toggle or panel return realigned the list');

  // New generations must not replace the picture being reviewed, even when it was newest.
  const reviewed = evaluate(app,'state.selectedHistoryId');
  const viewedSource = popupSource(app);
  evaluate(app,'addGeneratedImage({cacheId:"viewer_new",thumbnailDataUrl:"data:image/webp;base64,new"},{fileName:"new.png"})');
  assert.strictEqual(evaluate(app,'state.selectedHistoryId'),reviewed);
  assert.strictEqual(popupSource(app),viewedSource);
  assert.strictEqual(index(app),1);
  assert(app.document.querySelector('#historyViewerInfo').textContent.includes('2 / 500'));
  assert.strictEqual(evaluate(app,'NAIApp.handleSystemBack()'),true);
  assert(!visible(app,'#historyViewerModal'),'Back did not close only the viewer');
  assert.strictEqual(evaluate(app,'state.history.length'),500);
  assert.strictEqual(index(app),1);
  assert.strictEqual(evaluate(app,'NAIApp.handleSystemBack()'),false);

  // Canceled gestures do not count as taps; keyboard activation is still immediate.
  const overlay = app.document.querySelector('#imagePaneImport');
  overlay.onpointerdown({clientX:20,clientY:20,isPrimary:true});
  overlay.onpointermove({clientX:20,clientY:60});
  overlay.onpointerup({clientX:20,clientY:60}); overlay.onclick({detail:1});
  await wait(380); assert(!visible(app,'#historyPromptModal')); assert(!visible(app,'#historyViewerModal'));
  overlay.onpointerdown({clientX:20,clientY:20,isPrimary:true}); overlay.onpointercancel();
  overlay.onclick({detail:1}); await wait(380); assert(!visible(app,'#historyPromptModal'));
  tap(app,0); assert(visible(app,'#historyPromptModal'));
  app.document.querySelector('#closeHistoryPrompt').click();
  tap(app);tap(app,2);
  assert(visible(app,'#historyPromptModal'));assert(!visible(app,'#historyViewerModal'),'double click must not bypass the image menu');
  assert.strictEqual(overlay.ondblclick,null);assert.strictEqual(app.document.querySelector('#currentImage').ondblclick,null);
  app.document.querySelector('#closeHistoryPrompt').click();
  evaluate(app,'openPanel(1);openPanel(0)');
  assert(!visible(app,'#historyPromptModal'));
  openByMenu(app);assert(visible(app,'#historyViewerModal'));
  for (const listener of app.document.querySelector('#historyViewerModal').listeners.click) listener({target:{id:'historyViewerModal'}});
  assert(!visible(app,'#historyViewerModal'));

  assert.strictEqual(app.savedPreferences,random,'viewing images changed random settings');
  assert.strictEqual(app.savedSeedPreferences,seed,'viewing images changed fixed seed settings');
  const cold = createContext(app.savedDraft,[],app.savedPreferences,app.savedSeedPreferences);
  assert.strictEqual(evaluate(cold,'state.history.length'),0);
  assert.strictEqual(evaluate(cold,'NAIHistoryViewer.isOpen()'),false);
  assert.strictEqual(cold.savedPreferences,random);
  assert.strictEqual(cold.savedSeedPreferences,seed);
  assert.strictEqual(app.cachedDeleteCount,0,'viewer deleted a persistent archived original');

  // A preview remains saveable if automatic generation trims it from the session list.
  const trimmed = createContext(); closeOthers(trimmed);
  evaluate(trimmed,'for(let i=1;i<=500;i++)addGeneratedImage({cacheId:"trim_"+i,thumbnailDataUrl:"data:image/webp;base64,"+i},{fileName:i+".png"});selectHistory(state.history[499].id);NAIHistoryViewer.open();addGeneratedImage({cacheId:"trim_new",thumbnailDataUrl:"data:image/webp;base64,new"})');
  assert.strictEqual(popupSource(trimmed),'https://nai-pocket.invalid/cache/trim_1');
  trimmed.document.querySelector('#saveHistoryViewerImage').click();
  assert.strictEqual(trimmed.cachedSaveCount,1);
  evaluate(trimmed,'NAIApp.onCachedImageSaved("trim_1","one.png")');
  assert.strictEqual(trimmed.document.querySelector('#saveHistoryViewerImage').textContent,'저장됨');
  trimmed.document.querySelector('#historyViewerPrev').click();
  assert.strictEqual(popupSource(trimmed),'https://nai-pocket.invalid/cache/trim_2');

  // The menu's picture remains its target even if automatic generation selects a newer result.
  const menu = createContext();closeOthers(menu);
  evaluate(menu,'addGeneratedImage({cacheId:"menu_old",thumbnailDataUrl:"data:image/webp;base64,old"},{request:{prompt:"menu old"}});openPanel(0)');
  tap(menu);const menuId=evaluate(menu,'state.pendingHistoryItemId');
  evaluate(menu,'addGeneratedImage({cacheId:"menu_new",thumbnailDataUrl:"data:image/webp;base64,new"})');
  assert.notStrictEqual(evaluate(menu,'state.selectedHistoryId'),menuId);
  menu.document.querySelector('#openHistoryViewerFromPrompt').click();
  assert.strictEqual(popupSource(menu),'https://nai-pocket.invalid/cache/menu_old');
  assert(!visible(menu,'#historyPromptModal'));assert.strictEqual(evaluate(menu,'NAIApp.handleSystemBack()'),true);assert(!visible(menu,'#historyViewerModal'));assert(!visible(menu,'#historyPromptModal'));

  const legacy = createContext(); closeOthers(legacy);
  evaluate(legacy,'addGeneratedImage("data:image/png;base64,legacy",{fileName:"legacy.png"});NAIHistoryViewer.open()');
  legacy.document.querySelector('#saveHistoryViewerImage').click();
  evaluate(legacy,'NAIApp.onImageSaved("legacy.png")');
  assert.strictEqual(legacy.document.querySelector('#saveHistoryViewerImage').textContent,'저장됨');
  assert.strictEqual(legacy.document.querySelector('#saveCurrentImage').textContent,'저장됨');
  const css = fs.readFileSync(path.join(__dirname,'../app/src/main/assets/ui-polish.css'),'utf8');
  assert(css.includes('.history-slots { scroll-behavior:auto!important; }'));
  assert(css.includes('.history-viewer-backdrop, .history-viewer-backdrop * { animation:none!important; transition:none!important; }'));
  console.log('History viewer tests passed: stable list position on taps/open/arrows/close/resize, no reorder/animation, immediate single-tap menu and bottom popup action, no double-tap shortcut, captured menu target, 500 arrows, original saving, async callbacks, generation/trim stability, Back, and unchanged persistent preferences.');
}
run().catch(error=>{console.error(error);process.exitCode=1});
