'use strict';
const assert = require('assert');
const { createContext, evaluate } = require('./ui-smoke');

function scroll(app, top) {
  const rail = app.document.querySelector('#historySlots');
  rail.scrollTop = top;
  for (const listener of rail.listeners.scroll || []) listener({target:rail});
}
function selected(app) { return evaluate(app, 'state.history.findIndex(item=>item.id===state.selectedHistoryId)'); }

const app = createContext();
app.document.querySelector('#historyPromptModal').classList.add('hidden');
const rail = app.document.querySelector('#historySlots');
scroll(app, 40);
assert.strictEqual(selected(app), -1, 'empty history selected an image');
evaluate(app, 'for(let i=1;i<=500;i++)addGeneratedImage({cacheId:"scroll_"+i,thumbnailDataUrl:"data:image/webp;base64,"+i},{fileName:i+".png"});openPanel(0)');
assert.strictEqual(rail.style['--history-tail-space'], '494px', 'last image cannot reach rail top');
const children = rail.children.slice();
const referenceCount = app.cachedSaveCount;
scroll(app, 106 * 32);
assert.strictEqual(selected(app), 32, 'top visible thumbnail did not select the original');
assert.strictEqual(app.document.querySelector('#currentImage').src, 'https://nai-pocket.invalid/cache/scroll_468');
assert.strictEqual(evaluate(app, 'state.activePanel'), 0);
assert.strictEqual(app.document.querySelector('#historyPromptModal').classList.contains('hidden'), true, 'swipe opened prompt popup');
app.document.querySelector('#saveCurrentImage').click();
assert.strictEqual(app.cachedSaveCount, referenceCount + 1, 'save did not use the current selection');
assert.strictEqual(evaluate(app, 'selectedHistory().saveState'), 'saving');
scroll(app, 106 * 33);
assert.strictEqual(selected(app), 33);
assert.strictEqual(app.document.querySelector('#saveCurrentImage').disabled, false, 'save button stuck on previous image');
assert.strictEqual(app.document.querySelector('#saveCurrentImage').textContent, '저장');
assert.strictEqual(app.document.querySelector('#currentImage').src, 'https://nai-pocket.invalid/cache/scroll_467');
scroll(app, 106 * 32);
assert.strictEqual(selected(app), 32, 'downward swipe did not return to newer thumbnail');
assert.strictEqual(app.document.querySelector('#saveCurrentImage').textContent, '저장 중…');
assert.deepStrictEqual(rail.children, children, 'scroll rebuilt the rail');

// A partly visible thumbnail remains first until its entire row leaves the view.
scroll(app, 106 * 33 + 99);
assert.strictEqual(selected(app), 33);
scroll(app, 106 * 33 + 100);
assert.strictEqual(selected(app), 34, 'gap at rail top should select the next visible thumbnail');
scroll(app, 106 * 499);
assert.strictEqual(selected(app), 499, 'could not select final image through scroll');
scroll(app, 0);
assert.strictEqual(selected(app), 0, 'could not return to first image');

// Preserve explicit taps and browsing when new generations adjust the rail anchor.
scroll(app, 106 * 30);
rail.children[33].click();
assert.strictEqual(selected(app), 33, 'tap did not select the requested image');
assert.strictEqual(rail.scrollTop, 106 * 30, 'tap moved the thumbnail list');
const browsingId = evaluate(app, 'state.selectedHistoryId');
evaluate(app, 'addGeneratedImage({cacheId:"scroll_new",thumbnailDataUrl:"data:image/webp;base64,new"},{fileName:"new.png"})');
scroll(app, rail.scrollTop);
assert.strictEqual(evaluate(app, 'state.selectedHistoryId'), browsingId, 'programmatic prepend replaced selected image');
scroll(app, rail.scrollTop + 106);
assert.strictEqual(selected(app), 32, 'scroll did not resume following after prepend');
const randomPrefs = app.savedPreferences, seedPrefs = app.savedSeedPreferences;
scroll(app, 106 * 40);
assert.strictEqual(app.savedPreferences, randomPrefs, 'scroll changed random preferences');
assert.strictEqual(app.savedSeedPreferences, seedPrefs, 'scroll changed seed preferences');
assert.strictEqual(JSON.parse(app.savedDraft).history, undefined, 'scroll persisted transient image history');

// Momentum events continue to follow; fractional row heights must not drift over hundreds of images.
for (const child of rail.children) child.getBoundingClientRect = () => ({height:100.5});
scroll(app, 106.5 * 450);
assert.strictEqual(selected(app), 450);
scroll(app, 106.5 * 451);
assert.strictEqual(selected(app), 451);
evaluate(app, 'setHistoryVisible(false);setHistoryVisible(true)');
assert.strictEqual(rail.style['--history-tail-space'], '493.5px');

// The unlabelled checkbox stops only scroll-following and persists across a cold launch.
const follow = app.document.querySelector('#historyFollowScroll');
assert.strictEqual(follow.checked, true, 'existing installs should keep scroll following enabled');
follow.checked = false; follow.onchange();
const heldId = evaluate(app, 'state.selectedHistoryId');
const heldSource = app.document.querySelector('#currentImage').src;
const heldSave = app.document.querySelector('#saveCurrentImage').textContent;
for (const top of [106.5 * 20, 106.5 * 21, 106.5 * 499, 0]) scroll(app, top);
assert.strictEqual(evaluate(app, 'state.selectedHistoryId'), heldId);
assert.strictEqual(app.document.querySelector('#currentImage').src, heldSource);
assert.strictEqual(app.document.querySelector('#saveCurrentImage').textContent, heldSave);
assert.strictEqual(JSON.parse(app.savedDraft).historyFollowScroll, false);
rail.children[40].click();
assert.strictEqual(selected(app), 40, 'manual taps must still work with follow disabled');
assert.strictEqual(rail.scrollTop, 0, 'OFF-mode selection moved the thumbnail list');
evaluate(app, 'NAIHistoryViewer.open()');
app.document.querySelector('#historyViewerNext').click();
assert.strictEqual(selected(app), 41, 'popup arrows must still work with follow disabled');
assert.strictEqual(rail.scrollTop, 0, 'popup navigation moved the thumbnail list');
evaluate(app, 'NAIHistoryViewer.close()');
scroll(app, 106.5 * 42);
assert.strictEqual(selected(app), 41);
const disabledDraft = app.savedDraft;
const reopened = createContext(disabledDraft, [], app.savedPreferences, app.savedSeedPreferences);
assert.strictEqual(reopened.document.querySelector('#historyFollowScroll').checked, false);
assert.strictEqual(evaluate(reopened, 'state.historyFollowScroll'), false);
assert.strictEqual(evaluate(reopened, 'state.history.length'), 0, 'preference restoration revived session images');
evaluate(reopened, 'for(let i=1;i<=10;i++)addGeneratedImage({cacheId:"reopen_"+i,thumbnailDataUrl:"data:image/webp;base64,"+i});openPanel(0)');
const reopenedId = evaluate(reopened, 'state.selectedHistoryId');
scroll(reopened, 106 * 5);
assert.strictEqual(evaluate(reopened, 'state.selectedHistoryId'), reopenedId);
follow.checked = true; follow.onchange();
assert.strictEqual(selected(app), 41, 'enabling must not abruptly replace the image');
scroll(app, 106.5 * 43);
assert.strictEqual(selected(app), 43, 'enabled scrolling did not resume following');
assert.strictEqual(JSON.parse(app.savedDraft).historyFollowScroll, true);
assert.strictEqual(createContext(app.savedDraft).document.querySelector('#historyFollowScroll').checked, true);
assert.strictEqual(app.savedPreferences, randomPrefs, 'checkbox changed random preferences');
assert.strictEqual(app.savedSeedPreferences, seedPrefs, 'checkbox changed seed preferences');
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '../app/src/main/assets/v01139.html'), 'utf8');
assert(/<label class="history-follow-control"[^>]*><input id="historyFollowScroll"[^>]+><span>따라가기<\/span><\/label>/.test(html), 'follow toggle has a visible name');
console.log('History scroll tests passed: 500 images, selection without moving the list, fractional layout, generation anchor, optional following, manual selection/arrows while OFF, and persistent checkbox without resetting random/seed settings.');
