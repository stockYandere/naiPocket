'use strict';

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const zlib = require('zlib');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'app/src/main/assets/v01139.html'), 'utf8');
const autoCss = fs.readFileSync(path.join(root, 'app/src/main/assets/auto-ui.css'), 'utf8');
const lyricCss = fs.readFileSync(path.join(root, 'app/src/main/assets/lyric-sequence.css'), 'utf8');
const promptSetCss = fs.readFileSync(path.join(root, 'app/src/main/assets/prompt-set.css'), 'utf8');
const archiveCss = fs.readFileSync(path.join(root, 'app/src/main/assets/archive-ui.css'), 'utf8');
const archiveScript = fs.readFileSync(path.join(root, 'app/src/main/assets/archive-ui.js'), 'utf8');
const polishCss = fs.readFileSync(path.join(root, 'app/src/main/assets/ui-polish.css'), 'utf8');
const manifest = fs.readFileSync(path.join(root, 'app/src/main/AndroidManifest.xml'), 'utf8');
const mainActivity = fs.readFileSync(path.join(root, 'app/src/main/java/com/example/novelaiaccount/MainActivity.java'), 'utf8');
// Application logic moved from Java to the Rust core (rust/src).
const novelAIClient = fs.readFileSync(path.join(root, 'rust/src/client.rs'), 'utf8');
const rustApp = fs.readFileSync(path.join(root, 'rust/src/app.rs'), 'utf8');
const rustStore = fs.readFileSync(path.join(root, 'rust/src/store.rs'), 'utf8');
const autoService = fs.readFileSync(path.join(root, 'app/src/main/java/com/example/novelaiaccount/AutoGenerationService.java'), 'utf8');
const generatedImageCache = fs.readFileSync(path.join(root, 'rust/src/cache.rs'), 'utf8');
const notificationWorkIcon = fs.readFileSync(path.join(root, 'app/src/main/res/drawable/ic_notification_work.xml'), 'utf8');
const inlineMatch = html.match(/<script>([\s\S]*?)<\/script>/);
assert(inlineMatch, 'v01139.html inline script not found');
const scripts = [
  { name: 'index-inline.js', source: inlineMatch[1] },
  { name: 'character-ui.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/character-ui.js'), 'utf8') },
  { name: 'random-preferences.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/random-preferences.js'), 'utf8') },
  { name: 'character-exclusions.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/character-exclusions.js'), 'utf8') },
  { name: 'seed-ui.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/seed-ui.js'), 'utf8') },
  { name: 'settings-ui.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/settings-ui.js'), 'utf8') },
  { name: 'korean-catalog.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/korean-catalog.js'), 'utf8') },
  { name: 'outfit-catalog.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/outfit-catalog.js'), 'utf8') },
  { name: 'outfit-upgrade.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/outfit-upgrade.js'), 'utf8') },
  { name: 'pose-catalog.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/pose-catalog.js'), 'utf8') },
  { name: 'scene-catalogs.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/scene-catalogs.js'), 'utf8') },
  { name: 'auto-ui.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/auto-ui.js'), 'utf8') },
  { name: 'system-ui.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/system-ui.js'), 'utf8') },
  { name: 'lyric-sequence.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/lyric-sequence.js'), 'utf8') },
  { name: 'prompt-set.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/prompt-set.js'), 'utf8') }
  ,{ name: 'archive-ui.js', source: archiveScript }
  ,{ name: 'history-scroll.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/history-scroll.js'), 'utf8') }
  ,{ name: 'history-viewer.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/history-viewer.js'), 'utf8') }
  ,{ name: 'frequent-words.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/frequent-words.js'), 'utf8') }
  ,{ name: 'selected-random.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/selected-random.js'), 'utf8') }
  ,{ name: 'prompt-characters.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/prompt-characters.js'), 'utf8') }
  ,{ name: 'prompt-cleanup.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/prompt-cleanup.js'), 'utf8') }
  ,{ name: 'favorite-characters.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/favorite-characters.js'), 'utf8') }
  ,{ name: 'ux-tools.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/ux-tools.js'), 'utf8') }
  ,{ name: 'theme-wardrobe.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/theme-wardrobe.js'), 'utf8') }
  ,{ name: 'duo-catalog.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/duo-catalog.js'), 'utf8') }
  ,{ name: 'trio-catalog.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/trio-catalog.js'), 'utf8') }
  ,{ name: 'solo-catalog.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/solo-catalog.js'), 'utf8') }
  ,{ name: 'duo-mix.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/duo-mix.js'), 'utf8') }
  ,{ name: 'color-themes.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/color-themes.js'), 'utf8') }
  ,{ name: 'duo-mode.js', source: fs.readFileSync(path.join(root, 'app/src/main/assets/duo-mode.js'), 'utf8') }
];

function createContext(initialDraft, cachedImages = [], initialPreferences = '', initialSeedPreferences = '', initialFrequentWords = '') {
  const elements = new Map();
  const documentListeners = {};
  const windowListeners = {};
  let panelRenderCount = 0;
  let saveCount = 0;
  let savedDraft = '';
  let savedPreferences = initialPreferences;
  let savedSeedPreferences = initialSeedPreferences;
  let savedFrequentWords = initialFrequentWords;
  let preferencesSaveCount = 0;
  let generatedRequest = null;
  let backgroundRequestCount = 0;
  let backgroundDismissCount = 0;
  let foregroundStartCount = 0;
  let foregroundUpdateCount = 0;
  let foregroundStopCount = 0;
  let foregroundCompleteCount = 0;
  let lastForegroundCompletion = null;
  let nativeScheduleCount = 0;
  let nativeCancelCount = 0;
  let lastNativeDelayMs = 0;
  let cachedSaveCount = 0;
  let cachedDeleteCount = 0;

  class FakeClassList {
    constructor() { this.values = new Set(); }
    add(...values) { values.forEach(value => this.values.add(value)); }
    remove(...values) { values.forEach(value => this.values.delete(value)); }
    contains(value) { return this.values.has(value); }
    toggle(value, force) {
      const enabled = force === undefined ? !this.values.has(value) : Boolean(force);
      if (enabled) this.values.add(value); else this.values.delete(value);
      return enabled;
    }
  }

  class FakeElement {
    constructor(selector) {
      this.selector = selector;
      this.clickCount = 0;
      this.focusCount = 0;
      this.value = '';
      this.checked = false;
      this.disabled = false;
      this.dataset = {};
      this.style = { setProperty(name, value) { this[name] = value; } };
      this.className = '';
      this.classList = new FakeClassList();
      this.attributes = new Map();
      this.children = [];
      this.scrollTop = 0;
      this.clientWidth = 360;
      this.clientHeight = 600;
      this._innerHTML = '';
    }
    get innerHTML() { return this._innerHTML; }
    set innerHTML(value) {
      this._innerHTML = String(value);
      if (this._innerHTML === '') this.children = [];
      if (this.selector === '#panelContent') panelRenderCount += 1;
    }
    get firstElementChild() { return this.children[0] || null; }
    querySelector(selector) { return document.querySelector(selector); }
    querySelectorAll(selector) { return document.querySelectorAll(selector); }
    addEventListener(type, listener) {
      if (!this.listeners) this.listeners = {};
      if (!this.listeners[type]) this.listeners[type] = [];
      this.listeners[type].push(listener);
    }
    appendChild(child) { this.children.push(child); return child; }
    insertBefore(child, before) {
      const i=this.children.indexOf(before);
      assert(i>=0); this.children.splice(i,0,child); return child;
    }
    removeChild(child) {
      const i=this.children.indexOf(child);
      assert(i>=0); this.children.splice(i,1); return child;
    }
    removeAttribute(name) { this.attributes.delete(name); }
    setAttribute(name, value) { this.attributes.set(name, String(value)); }
    getAttribute(name) { return this.attributes.get(name) || null; }
    click() { this.clickCount += 1; if (typeof this.onclick === 'function') this.onclick({ target: this, preventDefault() {} }); }
    closest() { return null; }
    focus() { this.focusCount += 1; }
    setSelectionRange() {}
    getContext() {
      if (!this.context2d) {
        this.context2d = {
          clearRect() {}, save() {}, restore() {}, beginPath() {}, arc() {}, fill() {},
          moveTo() {}, lineTo() {}, stroke() {}, drawImage() {}, fillRect() {},
          getImageData() { return { data: new Uint8ClampedArray(4) }; }
        };
      }
      return this.context2d;
    }
    toDataURL() { return 'data:image/png;base64,test'; }
    getBoundingClientRect() {
      return { left: 0, top: 0, width: 360, height: this.className.includes('history-slot') ? 100 : 600 };
    }
    setPointerCapture() {}
    releasePointerCapture() {}
    hasPointerCapture() { return false; }
  }

  const document = {
    hidden: false,
    querySelector(selector) {
      if (!elements.has(selector)) elements.set(selector, new FakeElement(selector));
      return elements.get(selector);
    },
    querySelectorAll() { return []; },
    createElement(tag) { return new FakeElement(tag); },
    addEventListener(type, listener) {
      if (!documentListeners[type]) documentListeners[type] = [];
      documentListeners[type].push(listener);
    }
  };

  const bridge = {
    loadDraft() { return initialDraft || ''; },
    loadFrequentWords() { return initialFrequentWords; },
    saveFrequentWords(value) { savedFrequentWords = value; return true; },
    loadRandomPreferences() { return initialPreferences; },
    saveRandomPreferences(value) { preferencesSaveCount += 1; savedPreferences = value; return true; },
    loadSeedPreferences() { return initialSeedPreferences; },
    saveSeedPreferences(value) { savedSeedPreferences = value; return true; },
    listArchivedImages(page, pageSize) {
      const safePage = Math.max(0, Number(page) || 0);
      const safeSize = Math.max(1, Number(pageSize) || 6);
      return JSON.stringify({
        total: cachedImages.length, max: 1000, page: safePage, pageSize: safeSize,
        items: cachedImages.slice(safePage * safeSize, safePage * safeSize + safeSize)
      });
    },
    updateArchivedImageMetadata() {},
    saveDraft(value) { saveCount += 1; savedDraft = value; return true; },
    hasToken() { return true; },
    generateImage(value) { generatedRequest = JSON.parse(value); },
    refreshAccount() {},
    saveImage() {},
    saveCachedImage() { cachedSaveCount += 1; },
    saveCachedImageAs() { cachedSaveCount += 1; },
    deleteCachedImage() { cachedDeleteCount += 1; },
    isBackgroundExecutionAllowed() { return false; },
    shouldShowBackgroundSetup() { return true; },
    dismissBackgroundSetup() { backgroundDismissCount += 1; },
    requestBackgroundExecution() { backgroundRequestCount += 1; },
    prepareAutoGenerationNotification() { return true; },
    startAutoGenerationForeground() { foregroundStartCount += 1; },
    updateAutoGenerationForeground() { foregroundUpdateCount += 1; },
    stopAutoGenerationForeground() { foregroundStopCount += 1; },
    completeAutoGenerationForeground(completed, target, status) {
      foregroundCompleteCount += 1;
      lastForegroundCompletion = { completed, target, status };
    },
    scheduleAutoGenerationNext(delayMs) {
      nativeScheduleCount += 1;
      lastNativeDelayMs = Number(delayMs) || 0;
      return true;
    },
    cancelAutoGenerationNext() { nativeCancelCount += 1; },
    inflateMetadataText(encoded, utf8) {
      return zlib.inflateSync(Buffer.from(encoded, 'base64')).toString(utf8 ? 'utf8' : 'latin1');
    },
    gunzipMetadataText(encoded) {
      return zlib.gunzipSync(Buffer.from(encoded, 'base64')).toString('utf8');
    },
    inflateRawText(encoded) {
      return zlib.inflateRawSync(Buffer.from(encoded, 'base64')).toString('utf8');
    },
    loadRandomAsset(name) {
      return fs.readFileSync(path.join(root, 'app/src/main/assets/random', name), 'utf8');
    }
  };

  const context = {
    console,
    document,
    AndroidNovelAI: bridge,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    TextDecoder,
    Uint8Array,
    ArrayBuffer,
    JSON,
    Math,
    Number,
    String,
    Date,
    confirm() { return true; },
    btoa(value) { return Buffer.from(value, 'binary').toString('base64'); },
    URL: {
      createObjectURL() { return 'blob:test'; },
      revokeObjectURL() {}
    },
    Image: class {
      set src(value) { this.naturalWidth = 832; this.naturalHeight = 1216; if (this.onload) this.onload(); }
    },
    innerHeight: 800,
    requestAnimationFrame() {},
    addEventListener(type, listener) {
      if (!windowListeners[type]) windowListeners[type] = [];
      windowListeners[type].push(listener);
    }
  };
  context.window = context;
  context.globalThis = context;
  vm.createContext(context);
  scripts.forEach(script => new vm.Script(script.source, { filename: script.name }).runInContext(context));

  return {
    context,
    document,
    bridge,
    get panelRenderCount() { return panelRenderCount; },
    get saveCount() { return saveCount; },
    get savedDraft() { return savedDraft; },
    get savedPreferences() { return savedPreferences; },
    get savedSeedPreferences() { return savedSeedPreferences; },
    get savedFrequentWords() { return savedFrequentWords; },
    get preferencesSaveCount() { return preferencesSaveCount; },
    get generatedRequest() { return generatedRequest; },
    get backgroundRequestCount() { return backgroundRequestCount; },
    get backgroundDismissCount() { return backgroundDismissCount; },
    get foregroundStartCount() { return foregroundStartCount; },
    get foregroundUpdateCount() { return foregroundUpdateCount; },
    get foregroundStopCount() { return foregroundStopCount; },
    get foregroundCompleteCount() { return foregroundCompleteCount; },
    get lastForegroundCompletion() { return lastForegroundCompletion; },
    get nativeScheduleCount() { return nativeScheduleCount; },
    get nativeCancelCount() { return nativeCancelCount; },
    get lastNativeDelayMs() { return lastNativeDelayMs; },
    get cachedSaveCount() { return cachedSaveCount; },
    get cachedDeleteCount() { return cachedDeleteCount; },
    dispatchWindowEvent(type) {
      (windowListeners[type] || []).forEach(listener => listener({ type }));
    }
  };
}

function evaluate(runtime, expression) {
  return vm.runInContext(expression, runtime.context);
}

module.exports = { createContext, evaluate };

const restoredDraft = JSON.stringify({
  version: 1,
  mainPositive: 'persisted main prompt',
  mainNegative: 'persisted negative prompt',
  characters: [
    { positive: 'character one', negative: 'bad one', x: 0.2, y: 0.4 },
    { positive: 'character two', negative: 'bad two', x: 0.8, y: 0.6 }
  ],
  positionMode: 'custom',
  model: 'NovelAI V5 Curated',
  sampler: 'k_dpmpp_2m_sde',
  width: 1024,
  height: 1024,
  steps: 31,
  scale: 8.4
});

const runtime = createContext(restoredDraft);
const imageFileInput = runtime.document.querySelector('#imageFileInput');
runtime.document.querySelector('#loadImage').click();
assert.strictEqual(imageFileInput.clickCount, 1, 'load button did not open the image picker');
runtime.document.querySelector('#imagePaneImport').click();
assert.strictEqual(imageFileInput.clickCount, 1, 'image pane still opens the image picker');
assert(html.includes('이미지를 누르면 사용한 프롬프트를 봅니다.'), 'image prompt guidance is missing');
assert(/id="imageFileInput"[^>]*\smultiple(?:\s|>)/.test(html), 'image picker does not allow multiple selection');
assert(html.includes('id="openPromptSet"'), 'prompt-set reopen button is missing');
assert(html.includes('id="promptSetModal"'), 'prompt-set editor is missing');
assert(html.includes('id="promptSetPromptModal"'), 'large prompt-set editor is missing');
assert(html.includes('id="promptSetSourcePreviewModal"'), 'prompt-set source preview is missing');
assert(/\.prompt-set-project\s*\{[\s\S]*?grid-template-rows:/.test(promptSetCss),
  'prompt-set editor is not a contained fixed-height layout');
assert(/\.prompt-set-prompt-card\s*\{[\s\S]*?grid-template-rows:\s*auto auto minmax\(0, 1fr\) auto/.test(promptSetCss),
  'main prompt editor does not give the remaining height to the textarea');
assert(/\.prompt-set-prompt-card\.character-mode\s*\{[\s\S]*?grid-template-rows:\s*auto auto auto minmax\(0, 1fr\) auto auto/.test(promptSetCss),
  'character prompt editor does not use its dedicated grid rows');
assert(/\.prompt-set-review-list\s*\{[\s\S]*?grid-template-rows:\s*repeat\(5/.test(promptSetCss),
  'prompt-set review does not use five-row pagination');
assert(mainActivity.includes('Intent.EXTRA_ALLOW_MULTIPLE'), 'native gallery picker does not request multiple images');
assert(mainActivity.includes('data.getClipData()'), 'native gallery result does not read multiple selected images');
assert(!html.toLowerCase().includes('inpaint') && !html.includes('인페인트'),
  'removed image-editing UI is still referenced by v01139.html');
assert(!html.includes('data-panel="5"'), 'removed panel 5 navigation remains');
assert(!fs.existsSync(path.join(root, 'app/src/main/assets/inpaint-ui.css')),
  'removed image-editing stylesheet is still packaged');
assert(!fs.existsSync(path.join(root, 'app/src/main/assets/inpaint-ui.js')),
  'removed image-editing script is still packaged');
assert(!mainActivity.toLowerCase().includes('inpaint'),
  'removed native image-editing bridge remains');
assert(!novelAIClient.toLowerCase().includes('inpaint'),
  'removed image-editing API path remains');
assert(novelAIClient.includes('"action": "generate"'),
  'standard NovelAI generation action is missing');
assert(html.includes('class="import-scroll"'), 'import modal does not have an internal scroll region');
assert(/\.import-scroll\{[^}]*overflow-x:hidden;overflow-y:auto/.test(html), 'import modal scroll containment is missing');
assert(autoCss.includes('grid-template-columns: repeat(2, minmax(0, 1fr))'), 'auto categories are not constrained to two columns');
assert(/\.auto-data-list\s*\{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/.test(autoCss), 'data editor is not a two-column list');
assert(/\.auto-data-row span\s*\{[^}]*text-overflow: ellipsis/.test(autoCss), 'data editor prompt ellipsis is missing');
assert(/\.auto-preview-modal\s*\{[\s\S]*?overflow: hidden;\s*\}/.test(autoCss), 'preview modal outer overflow is not contained');
assert(html.includes('href="ui-polish.css"'), 'UI alignment stylesheet is not loaded');
assert(/\.character-layout\s*\{[^}]*padding-top:\s*8px/.test(polishCss),
  'panel 2 does not have the requested top breathing room');
assert(/\.character-random-controls\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/.test(polishCss),
  'character random controls do not use equal columns');
assert(/#moveCharacterUp:disabled,[\s\S]*?#moveCharacterDown:disabled\s*\{[^}]*display:\s*none/.test(polishCss),
  'unusable character move buttons are still visible');
assert(/\.lyric-character-tools\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s+142px/.test(polishCss),
  'lyric character toolbar alignment is missing');
assert(/\.lyric-character-tools \.lyric-compact-button\s*\{[^}]*white-space:\s*nowrap/.test(polishCss),
  'lyric copy buttons can wrap onto two lines');
assert(/\.history-prompt-actions button\s*\{[^}]*white-space:\s*nowrap/.test(polishCss),
  'history prompt action labels can wrap onto two lines');
assert(html.includes('id="addHistoryCharacterPrompt" class="action">새 캐릭터로 복사</button>'),
  'history character-copy action is not clearly labelled');
assert(!html.includes('>캐릭터로 추가</button>'),
  'ambiguous history character action label remains');
assert(scripts.find(script => script.name === 'lyric-sequence.js').source.includes('>현재값 복사</button>'),
  'compact lyric copy label is missing');
assert(!html.includes('id="historyPrev"') && !html.includes('id="historyNext"'), 'history arrow buttons were not removed');
assert(/\.history-slots\{[^}]*overflow-y:auto[^}]*-webkit-overflow-scrolling:touch/.test(html), 'native momentum history scrolling is missing');
assert(/\.history-slots\{[^}]*scroll-behavior:auto/.test(html), 'history click still uses smooth scroll animation');
assert(/\.history-slot img\{object-fit:contain!important;background:#000\}/.test(html), 'history thumbnails still crop images');
assert(/<header>[^]*id="saveToast"[^]*<\/header>/.test(html),
  'in-app guidance messages are not mounted in the top header');
assert(/\.save-toast\{[^}]*z-index:103[^}]*inset:0[^}]*line-height:1\.3[^}]*overflow-wrap:anywhere/.test(html),
  'top-header guidance messages cannot wrap inside their allotted space');
assert(/<div class="header-left"><b>NAI POCKET<\/b><div id="saveToast"[^]*?<\/div><\/div><div class="header-right">/.test(html),
  'guidance messages are not confined to the app-name area');
assert(!/header\.guidance-visible[^}]*account-inline/.test(html),
  'guidance messages hide the account balance');
assert(/header\.classList\.add\('guidance-visible'\)[^]*header\.classList\.remove\('guidance-visible'\)/.test(html),
  'guidance message visibility does not control the underlying header labels');
assert(!/\.save-toast\{[^}]*bottom:82px/.test(html),
  'obsolete bottom guidance-message position remains');
assert(html.includes('권장 형식: 캐릭터는 TSV (캐릭터 + 작품명), 그 외 분류는 TXT'), 'random data file format guidance is missing');
assert(!html.includes('historySlots.onpointerup'), 'discrete one-item history swipe handler remains');
assert(!html.includes('id="backgroundRunIndicator"'), 'in-app background run indicator was not removed');
assert(manifest.includes('android:name=".AutoGenerationService"'), 'foreground service is missing from manifest');
assert(manifest.includes('android.permission.POST_NOTIFICATIONS'), 'notification permission is missing');
assert(manifest.includes('android.permission.WAKE_LOCK'), 'wake-lock permission is missing');
assert(autoService.includes('startForeground(NOTIFICATION_ID'), 'foreground notification is not started');
assert(autoService.includes('scheduler.postDelayed(nextGenerationDue'),
  'screen-off-safe native next-generation scheduler is missing');
assert(autoService.includes('PowerManager.PARTIAL_WAKE_LOCK'),
  'foreground service does not keep the CPU awake while the screen is off');
assert(autoService.includes('"자동생성 중단"'), 'notification stop action is missing');
assert(autoService.includes('ACTION_COMPLETE'), 'completion notification action is missing');
assert(autoService.includes('STOP_FOREGROUND_DETACH'),
  'completed notification is still removed with the foreground service');
assert(autoService.includes('.setAutoCancel(true)'),
  'completed notification cannot be dismissed after opening the app');
assert(manifest.includes('android:launchMode="singleTask"'),
  'notification taps can create a second MainActivity instance');
assert(autoService.includes('Intent.FLAG_ACTIVITY_REORDER_TO_FRONT'),
  'notification tap does not bring the existing activity to the front');
assert(!autoService.includes('Intent.FLAG_ACTIVITY_CLEAR_TOP'),
  'notification tap can clear and recreate the existing activity');
assert(autoService.includes('"총 " + completed + "장 생성 완료"'),
  'completed notification does not show the generated image count');
assert(autoService.includes('setSmallIcon(R.drawable.ic_notification_work)'),
  'auto-generation notification does not use the work-progress icon');
assert(!autoService.includes('stat_sys_download'),
  'auto-generation notification still uses the download icon');
assert(notificationWorkIcon.includes('android:fillColor="#FFFFFFFF"'),
  'work-progress notification icon is not a monochrome white vector');
assert(mainActivity.includes('prepareAutoGenerationNotification'), 'notification permission bridge is missing');
assert(mainActivity.includes('setOffscreenPreRaster(true)'),
  'background WebView pre-raster protection is missing');
assert(mainActivity.includes('WebView.RENDERER_PRIORITY_IMPORTANT'),
  'background WebView renderer priority protection is missing');
assert(mainActivity.includes('scheduleAutoGenerationNext'),
  'native auto-generation timer bridge is missing');
assert(mainActivity.includes('completeAutoGenerationForeground'),
  'completion notification bridge is missing');
assert(mainActivity.includes('shouldInterceptRequest'), 'internal cached image URL handler is missing');
assert(mainActivity.includes('listArchivedImages(int page, int pageSize)') && rustApp.includes('fn list_archived_images(&self, page: i32, page_size: i32)'), 'persistent archive paging bridge is missing');
assert(mainActivity.includes('updateArchivedImageMetadata'), 'archive prompt metadata bridge is missing');
assert(rustApp.includes('"cache-thumb" => self.cache.resolve_thumbnail(id)') && mainActivity.includes('NativeCore.resolveCachedFile('), 'cached thumbnail request handler is missing');
assert(mainActivity.includes('saveCachedImage'), 'cached original manual-save bridge is missing');
assert(rustApp.includes('onCachedImageSaved'), 'cache-aware save completion callback is missing');
assert(mainActivity.includes('finishAndRemoveTask();'),
  'double-back exit does not remove the app task from recent apps');
assert(/handleExitBackPress\(\)[\s\S]*?flushDraftAndExit\(\)/.test(mainActivity),
  'double-back exit does not checkpoint persistent settings');
assert(/completeAppExit\(\)[\s\S]*?stopAutoGenerationForeground\(\);[\s\S]*?finishAndRemoveTask\(\);/.test(mainActivity),
  'double-back exit does not stop background generation before removing the task');
assert(rustStore.includes('file.sync_all()?;') && rustStore.includes('fs::rename(&temporary, path)'),
  'draft settings are not synchronously committed to storage');
assert(!mainActivity.includes('shouldResetSessionImagesOnResume') && !html.includes('resetSessionImages'),
  'temporary home/recent-app navigation still clears the current session images');
assert(generatedImageCache.includes('THUMBNAIL_LONG_EDGE: u32 = 256'), 'thumbnail long edge is not 256px');
assert(generatedImageCache.includes('MAX_ENTRIES: usize = 1000'), 'persistent archive is not limited to 1000 originals');
assert(generatedImageCache.includes('generated_image_archive'), 'generated originals are still stored in temporary cache');
assert(generatedImageCache.includes('migrate_directory(&legacy.join("generated_images")'), 'legacy cached originals are not migrated into the archive');
assert(mainActivity.includes('NativeCore.init(new Platform(), getFilesDir().getAbsolutePath(), getCacheDir().getAbsolutePath())') && rustApp.includes('GeneratedImageCache::new(files_dir, Some(cache_dir))'),
  'persistent archive is not rooted in app files storage');
assert(generatedImageCache.includes('fn list_entries(&self, offset: usize, limit: usize)'), 'persistent archive cannot be paged');
assert(generatedImageCache.includes('fn resolve_thumbnail(&self, id: &str)'), 'recovered images do not use thumbnail caching');
assert(html.includes('id="openArchiveFromSettings"') && html.includes('이전 그림 보기'),
  'settings does not expose the previous-image archive');
assert(html.includes('id="archiveModal"') && html.includes('id="archiveGrid"'),
  'previous-image archive modal is missing');
assert(html.includes('id="archivePreviewModal"') && html.includes('id="saveArchiveImage"'),
  'previous-image archive original preview or save button is missing');
assert(html.includes('id="archivePreviewPrev"') && html.includes('id="archivePreviewNext"'),
  'archive original preview previous/next controls are missing');
assert(archiveScript.includes("q('#archivePreviewImage').src = cachedImageUrl(record.cacheId)"),
  'archive preview does not load the cached original');
assert(archiveScript.includes('android.saveCachedImageAs(previewRecord.cacheId'),
  'archive preview save button does not use the native cached-image save bridge');
assert(archiveScript.includes('Math.floor(targetIndex / PAGE_SIZE)') &&
  archiveScript.includes('targetLocalIndex = targetIndex % PAGE_SIZE'),
  'archive preview cannot navigate across archive page boundaries');
assert(archiveScript.includes("q('#archivePreviewPrev').disabled = previewIndex <= 0") &&
  archiveScript.includes("q('#archivePreviewNext').disabled = previewIndex < 0 || previewIndex >= total - 1"),
  'archive preview boundary buttons are not disabled correctly');
assert(/\.archive-preview-actions\{[^}]*grid-template-columns:minmax\(0,\.8fr\) minmax\(0,1\.4fr\) minmax\(0,\.8fr\)/.test(archiveCss),
  'archive preview controls are not arranged as previous/save/next');
assert(!archiveScript.includes('openPanel(0)') && !archiveScript.includes('addGeneratedImage({'),
  'tapping an archived image still redirects to or mutates the main image history');
assert(/\.archive-preview-backdrop\{[^}]*z-index:170/.test(archiveCss),
  'archive original preview is not layered above the archive');
assert(/\.archive-grid\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)[^}]*grid-template-rows:repeat\(3,minmax\(0,1fr\)\)/.test(archiveCss),
  'archive does not use a fixed six-image page');
assert(/fn callback_generation_success[\s\S]*?"thumbnailDataUrl"/.test(rustApp) && !/fn callback_generation_success[\s\S]*?"dataUrl"/.test(rustApp),
  'generation callback still sends the full original as a Base64 data URL');
assert(html.indexOf('id="historyCharacterPrompts"') < html.indexOf('id="historyMainDetails"'),
  'character prompt is not first in the image prompt popup');
assert(!html.includes('id="historyMainNegative"'), 'negative prompt is still shown in the image prompt popup');
assert(/<details id="historyMainDetails"[^>]*><summary>메인 긍정 프롬프트<\/summary>/.test(html),
  'main positive prompt is not collapsed by default');
assert.strictEqual(evaluate(runtime, 'state.mainPositive'), 'persisted main prompt');
assert.strictEqual(evaluate(runtime, 'state.characters.length'), 2);
assert.strictEqual(evaluate(runtime, 'state.characters[0].fixedPrompt'), 'character one',
  'legacy positive prompt was not migrated into the fixed prompt');
assert.strictEqual(evaluate(runtime, 'state.characters[0].randomPrompt'), '',
  'legacy prompt unexpectedly populated the random prompt');
assert.strictEqual(evaluate(runtime, 'state.positionMode'), 'custom');
assert.strictEqual(evaluate(runtime, 'state.model'), 'NovelAI V5 Curated');
assert.strictEqual(evaluate(runtime, 'state.sampler'), 'k_dpmpp_2m_sde');
assert.strictEqual(evaluate(runtime, 'state.steps'), 31);
assert.strictEqual(evaluate(runtime, 'state.scale'), 8.4);

const archivedRuntime = createContext('', [
  { cacheId: 'archive_1', mimeType: 'image/png', modifiedAt: 1720000000000 }
]);
assert.strictEqual(evaluate(archivedRuntime, 'state.history.length'), 0,
  'separate persistent archive was incorrectly merged into the current history rail');
assert.strictEqual(JSON.parse(archivedRuntime.bridge.listArchivedImages(0, 6)).items[0].cacheId, 'archive_1');

const persistedHistoryRuntime = createContext();
evaluate(persistedHistoryRuntime,
  'addGeneratedImage({cacheId:"persist_cache_1",thumbnailDataUrl:"data:image/webp;base64,thumb"},{fileName:"persist.png",request:{prompt:"kept prompt"}})');
const persistedHistoryDraft = JSON.parse(persistedHistoryRuntime.savedDraft);
assert.strictEqual(Object.prototype.hasOwnProperty.call(persistedHistoryDraft, 'history'), false,
  'current-session image history is still written to the relaunch draft');
assert.strictEqual(Object.prototype.hasOwnProperty.call(persistedHistoryDraft, 'selectedHistoryId'), false,
  'current-session image selection is still written to the relaunch draft');

const legacyHistoryDraft = Object.assign({}, persistedHistoryDraft, {
  history: [{ id: 'old_1', cacheId: 'persist_cache_1', fileName: 'persist.png' }],
  selectedHistoryId: 'old_1'
});
const restoredHistoryRuntime = createContext(JSON.stringify(legacyHistoryDraft));
assert.strictEqual(evaluate(restoredHistoryRuntime, 'state.history.length'), 0,
  'legacy saved image history still appears after a fresh app launch');
assert.strictEqual(evaluate(restoredHistoryRuntime, 'state.selectedHistoryId'), null,
  'legacy selected image still appears after a fresh app launch');
evaluate(runtime, 'state.activePanel=2; addGeneratedImage("data:image/png;base64,test",{fileName:"test.png",request:{prompt:"history main",negativePrompt:"history negative",characters:[{positive:"history character",negative:""}]}})');
assert.strictEqual(evaluate(runtime, 'state.activePanel'), 2, 'completed generation forced the result panel open');
const historyCharacterCount = evaluate(runtime, 'state.characters.length');
runtime.document.querySelector('#imagePaneImport').click();
assert.strictEqual(runtime.document.querySelector('#historyPromptModal').classList.contains('hidden'), false,
  'image tap did not open the prompt popup');
assert.strictEqual(runtime.document.querySelector('#historyCharacterPrompts').textContent, 'history character');
runtime.document.querySelector('#addHistoryCharacterPrompt').click();
assert.strictEqual(evaluate(runtime, 'state.characters.length'), historyCharacterCount + 1,
  'history prompt was not added as a character');
assert.strictEqual(evaluate(runtime, 'state.characters[state.characters.length-1].positive'), 'history character');
assert.strictEqual(evaluate(runtime, 'state.characters[state.characters.length-1].fixedPrompt'), 'history character');
assert.strictEqual(evaluate(runtime, 'state.activePanel'), 2, 'history character add did not open panel 2');

const promptReuseRuntime = createContext();
evaluate(promptReuseRuntime, `
  state.model='NovelAI V5 Curated'; state.sampler='k_dpmpp_sde'; state.steps=19; state.scale=4.2;
  addGeneratedImage('data:image/png;base64,reuse',{request:{
    prompt:'reused main prompt',negativePrompt:'reused main negative',
    characters:[{positive:'reused character',negative:'reused character negative',x:.2,y:.8}],
    model:'nai-diffusion-5-full',sampler:'k_euler_ancestral',width:1216,height:832,steps:28,scale:7
  }});
`);
promptReuseRuntime.document.querySelector('#imagePaneImport').click();
promptReuseRuntime.document.querySelector('#reuseHistoryPrompt').click();
assert.strictEqual(promptReuseRuntime.document.querySelector('#historyReuseModal').classList.contains('hidden'), false,
  'history reuse choice did not open');
promptReuseRuntime.document.querySelector('#applyHistoryPrompts').click();
assert.strictEqual(evaluate(promptReuseRuntime, 'state.mainPositive'), 'reused main prompt');
assert.strictEqual(evaluate(promptReuseRuntime, 'state.mainNegative'), 'reused main negative');
assert.strictEqual(evaluate(promptReuseRuntime, 'state.characters[0].positive'), 'reused character');
assert.strictEqual(evaluate(promptReuseRuntime, 'state.characters[0].negative'), 'reused character negative');
assert.strictEqual(evaluate(promptReuseRuntime, 'state.model'), 'NovelAI V5 Curated',
  'prompt-only reuse unexpectedly changed the model');
assert.strictEqual(promptReuseRuntime.generatedRequest, null,
  'history reuse unexpectedly started generation');

const fullReuseRuntime = createContext();
evaluate(fullReuseRuntime, `addGeneratedImage('data:image/png;base64,reuse-all',{request:{
  prompt:'full reused main',negativePrompt:'full reused negative',
  characters:[{positive:'full reused character',negative:'full character negative',x:.25,y:.75}],
  model:'nai-diffusion-5-curated',sampler:'k_dpmpp_2m',width:1024,height:1536,steps:32,scale:8.2
}});`);
fullReuseRuntime.document.querySelector('#imagePaneImport').click();
fullReuseRuntime.document.querySelector('#reuseHistoryPrompt').click();
fullReuseRuntime.document.querySelector('#applyHistoryAll').click();
assert.strictEqual(evaluate(fullReuseRuntime, 'state.model'), 'NovelAI V5 Curated');
assert.strictEqual(evaluate(fullReuseRuntime, 'state.sampler'), 'k_dpmpp_2m');
assert.strictEqual(evaluate(fullReuseRuntime, 'state.width'), 1024);
assert.strictEqual(evaluate(fullReuseRuntime, 'state.height'), 1536);
assert.strictEqual(evaluate(fullReuseRuntime, 'state.steps'), 32);
assert.strictEqual(evaluate(fullReuseRuntime, 'state.scale'), 8.2);
assert.strictEqual(fullReuseRuntime.generatedRequest, null,
  'full history reuse unexpectedly started generation');

const thumbnailRuntime = createContext();
evaluate(thumbnailRuntime, 'window.NAIApp.onGenerationSuccess(JSON.stringify({cacheId:"cache_1",thumbnailDataUrl:"data:image/webp;base64,thumb",fileName:"one.png",seed:1,model:"nai-diffusion-5-full"}))');
assert.strictEqual(evaluate(thumbnailRuntime, 'state.history[0].thumbnailSrc'), 'data:image/webp;base64,thumb');
assert.strictEqual(evaluate(thumbnailRuntime, 'state.history[0].src'), '',
  'full original data is still retained in JavaScript history');
assert.strictEqual(thumbnailRuntime.document.querySelector('#currentImage').src,
  'https://nai-pocket.invalid/cache/cache_1', 'selected cached original is not shown in the main viewer');
thumbnailRuntime.document.querySelector('#saveCurrentImage').click();
assert.strictEqual(thumbnailRuntime.cachedSaveCount, 1, 'manual save does not use the cached original');
evaluate(thumbnailRuntime, 'for(let i=2;i<=501;i++)addGeneratedImage({cacheId:"cache_"+i,thumbnailDataUrl:"data:image/webp;base64,"+i},{fileName:i+".png"})');
assert.strictEqual(evaluate(thumbnailRuntime, 'state.history.length'), 500, 'thumbnail history is not capped at 500');
assert.strictEqual(thumbnailRuntime.cachedDeleteCount, 0,
  'trimming the current history deleted an image from the persistent archive');

const historyRuntime = createContext();
evaluate(historyRuntime, 'for(let i=1;i<=8;i++)addGeneratedImage({cacheId:"history_"+i,thumbnailDataUrl:"data:image/webp;base64,"+i},{fileName:i+".png"})');
const historySlotsElement = historyRuntime.document.querySelector('#historySlots');
const selectedOlderId = evaluate(historyRuntime, 'state.history[3].id');
const olderButton = historySlotsElement.children[3];
olderButton.click();
assert.strictEqual(historySlotsElement.children[3], olderButton,
  'history click rebuilt the thumbnail list and caused a selection animation');
assert.strictEqual(evaluate(historyRuntime, 'state.selectedHistoryId'), selectedOlderId,
  'older history image was not selected');
historySlotsElement.scrollTop = 200;
evaluate(historyRuntime, 'addGeneratedImage({cacheId:"history_9",thumbnailDataUrl:"data:image/webp;base64,9"},{fileName:"9.png"})');
assert.strictEqual(historySlotsElement.scrollTop, 306,
  'new generation did not preserve the visible history scroll anchor');
assert.strictEqual(evaluate(historyRuntime, 'state.selectedHistoryId'), selectedOlderId,
  'new generation replaced the older image being reviewed');
const followingRuntime = createContext();
evaluate(followingRuntime, 'addGeneratedImage({cacheId:"follow_1",thumbnailDataUrl:"data:image/webp;base64,1"}); addGeneratedImage({cacheId:"follow_2",thumbnailDataUrl:"data:image/webp;base64,2"})');
assert.strictEqual(followingRuntime.document.querySelector('#historySlots').scrollTop, 0,
  'history moved when the newest image was already being followed');
assert.strictEqual(evaluate(followingRuntime, 'state.selectedHistoryId'), evaluate(followingRuntime, 'state.history[0].id'),
  'newest image was not selected while following live generation');

const settingsHtml = evaluate(runtime, 'renderPanel(3)');
[
  'k_euler_ancestral', 'k_euler', 'k_dpmpp_2s_ancestral',
  'k_dpmpp_2m_sde', 'k_dpmpp_2m', 'k_dpmpp_sde',
  'stepsRange', 'guidanceRange', 'autoSaveGenerated', '생성 이미지 자동저장'
].forEach(value => assert(settingsHtml.includes(value), 'missing settings UI value: ' + value));
['1536x1024', '1024x1536', '1472x1472'].forEach(value => assert(settingsHtml.includes(value), 'missing Large resolution: ' + value));
assert(/id="guidanceNumber"[^>]*max="10"/.test(settingsHtml), 'guidance number maximum is not 10');
assert(/id="guidanceRange"[^>]*max="10"/.test(settingsHtml), 'guidance slider maximum is not 10');

const autoSaveDraft = Object.assign(JSON.parse(restoredDraft), { autoSaveGenerated: true });
const autoSaveRuntime = createContext(JSON.stringify(autoSaveDraft));
assert.strictEqual(evaluate(autoSaveRuntime, 'state.autoSaveGenerated'), true,
  'auto-save setting was not restored');
evaluate(autoSaveRuntime,
  'addGeneratedImage({cacheId:"auto_save_1",thumbnailDataUrl:"data:image/webp;base64,thumb"},{fileName:"auto.png"})');
assert.strictEqual(autoSaveRuntime.cachedSaveCount, 1,
  'generated image was not automatically saved');
assert.strictEqual(evaluate(autoSaveRuntime, 'state.history[0].saveState'), 'saving',
  'auto-save did not mark the image as saving');
evaluate(autoSaveRuntime, 'window.NAIApp.onCachedImageSaved("auto_save_1","2609_1.png")');
assert.strictEqual(evaluate(autoSaveRuntime, 'state.history[0].saveState'), 'saved',
  'auto-save completion did not mark the image as saved');
assert.strictEqual(autoSaveRuntime.document.querySelector('#saveCurrentImage').textContent, '저장됨',
  'save button did not show the completed state');
const savedButton = autoSaveRuntime.document.querySelector('#saveCurrentImage');
assert.strictEqual(savedButton.disabled, false);
assert.strictEqual(evaluate(autoSaveRuntime, 'requestSaveItem(selectedHistory(), true)'), false);
savedButton.click();
savedButton.click();
assert.strictEqual(autoSaveRuntime.cachedSaveCount, 2, 'manual re-save must work once while pending');
assert.strictEqual(savedButton.disabled, true);
evaluate(autoSaveRuntime, 'NAIApp.onCachedImageSaved("auto_save_1","2609_2.png")');
assert.strictEqual(savedButton.disabled, false);
assert.strictEqual(savedButton.textContent, '저장됨');
evaluate(autoSaveRuntime, 'openPanel(3)');
const autoSaveToggle = autoSaveRuntime.document.querySelector('#autoSaveGenerated');
autoSaveToggle.checked = false;
autoSaveToggle.onchange();
assert.strictEqual(evaluate(autoSaveRuntime, 'state.autoSaveGenerated'), false,
  'auto-save toggle did not turn the setting off');
assert.strictEqual(JSON.parse(autoSaveRuntime.savedDraft).autoSaveGenerated, false,
  'auto-save setting was not persisted');

evaluate(runtime, 'openPanel(3)');
const range = runtime.document.querySelector('#stepsRange');
const number = runtime.document.querySelector('#stepsNumber');
range.value = '31';
number.value = '31';
const rendersBeforeSliding = runtime.panelRenderCount;
const savesBeforeSliding = runtime.saveCount;
for (let index = 0; index < 2000; index += 1) {
  range.value = String((index % 50) + 1);
  range.oninput();
}
assert.strictEqual(runtime.saveCount, savesBeforeSliding, 'slider input wrote storage before release');
assert.strictEqual(runtime.panelRenderCount, rendersBeforeSliding, 'slider input re-rendered the panel');
range.onchange();
assert.strictEqual(runtime.saveCount, savesBeforeSliding + 1, 'slider release did not produce exactly one write');
assert.strictEqual(evaluate(runtime, 'state.steps'), 50);
assert.strictEqual(number.value, '50');

const guidanceRange = runtime.document.querySelector('#guidanceRange');
const guidanceNumber = runtime.document.querySelector('#guidanceNumber');
guidanceRange.value = '8.8';
guidanceNumber.value = '8.4';
guidanceRange.oninput();
guidanceRange.onchange();
assert.strictEqual(evaluate(runtime, 'state.scale'), 8.8);
assert.strictEqual(guidanceNumber.value, '8.8');
guidanceNumber.value = '12.7';
guidanceNumber.onchange();
assert.strictEqual(evaluate(runtime, 'state.scale'), 10);
assert.strictEqual(guidanceNumber.value, '10');
assert.strictEqual(guidanceRange.value, '10');
evaluate(runtime, 'state.account={subscription:{tier:3,trainingStepsLeft:100000,usage:{percent:100}}}; state.model="NovelAI V5 Full"');
evaluate(runtime, 'state.width=1472; state.height=1472; state.steps=28; updateAnlasEstimate()');
assert.strictEqual(evaluate(runtime, 'estimateAnlas()'), 63, 'Large square Anlas estimate mismatch');
evaluate(runtime, 'state.width=1536; state.height=1024; state.steps=28; updateAnlasEstimate()');
assert.strictEqual(evaluate(runtime, 'estimateAnlas()'), 45, 'Large landscape Anlas estimate mismatch');
evaluate(runtime, 'state.width=832; state.height=1216; state.steps=28; updateAnlasEstimate()');
assert.strictEqual(evaluate(runtime, 'estimateAnlas()'), 0, 'normal V5 generation should show zero Anlas');
evaluate(runtime, 'state.model="NovelAI V4.5 Full"; state.width=1216; state.height=832; state.steps=28; updateAnlasEstimate()');
assert.strictEqual(evaluate(runtime, 'estimateAnlas()'), 0,
  'normal V4.5 Opus generation should show zero Anlas');
evaluate(runtime, 'state.model="NovelAI V5 Full"; state.account.subscription.usage.percent=0; updateAnlasEstimate()');
assert.strictEqual(evaluate(runtime, 'estimateAnlas()'), 30,
  'V5 should show fallback Anlas when its usage allowance is empty');
evaluate(runtime, 'state.model="NovelAI V4.5 Full"; state.account.subscription.tier=2; updateAnlasEstimate()');
assert.strictEqual(evaluate(runtime, 'estimateAnlas()'), 30,
  'non-Opus V4.5 generation should not be shown as free');
// V5 Full effort: NovelAI's quoted 832×1216 prices are 26 (High, 23 steps) and 17 (Medium).
evaluate(runtime, 'state.model="NovelAI V5 Full"; state.width=832; state.height=1216; state.steps=23; state.effort="high"');
assert.strictEqual(evaluate(runtime, 'estimateAnlas()'), 26, 'V5 Full High estimate mismatch');
assert.strictEqual(evaluate(runtime, 'modelWireId("NovelAI V5 Full")'), 'nai-diffusion-5-full');
evaluate(runtime, 'state.effort="medium"; state.steps=40');
assert.strictEqual(evaluate(runtime, 'estimateAnlas()'), 17, 'Medium bills its pinned 14 steps');
assert.strictEqual(evaluate(runtime, 'modelWireId("NovelAI V5 Full")'), 'nai-diffusion-5-full-medium');
assert.strictEqual(evaluate(runtime, 'modelWireId("NovelAI V5 Curated")'), 'nai-diffusion-5-curated',
  'effort only applies to V5 Full');
evaluate(runtime, 'state.effort="high"; state.steps=28');

const rawMapped = evaluate(runtime, `mapNovelAIRawParameters({
  prompt:'base', uc:'negative', sampler:'k_dpmpp_sde', width:832, height:1216,
  steps:28, scale:8.8,
  v4_prompt:{use_coords:true,caption:{base_caption:'base',char_captions:[]}},
  v4_negative_prompt:{caption:{base_caption:'negative',char_captions:[]}}
})`);
assert.strictEqual(rawMapped.steps, 28);
assert.strictEqual(rawMapped.scale, 8.8);
assert.strictEqual(rawMapped.positionMode, 'custom');

const inferred = evaluate(runtime, "inferMetadataFromText('sampler: DPM++ 2M, Steps: 27, Prompt Guidance: 7.6',832,1216)");
assert.strictEqual(inferred.sampler, 'k_dpmpp_2m');
assert.strictEqual(inferred.steps, 27);
assert.strictEqual(inferred.scale, 7.6);
const inferredOverMaximum = evaluate(runtime, "inferMetadataFromText('Prompt Guidance: 17.3',832,1216)");
assert.strictEqual(inferredOverMaximum.scale, 10);

evaluate(runtime, `state.pendingImport={
  mainPositive:'imported main',mainNegative:'imported negative',characters:[],positionMode:'ai',
  model:'NovelAI V5 Full',sampler:'DPM++ SDE',width:832,height:1216,steps:28,scale:17.3
}`);
runtime.document.querySelector('#importMainPositive').checked = false;
runtime.document.querySelector('#importMainNegative').checked = false;
runtime.document.querySelector('#importCharacters').checked = false;
runtime.document.querySelector('#importSettings').checked = true;
runtime.document.querySelector('#applyImport').onclick();
assert.strictEqual(evaluate(runtime, 'state.sampler'), 'k_dpmpp_sde');
assert.strictEqual(evaluate(runtime, 'state.steps'), 28);
assert.strictEqual(evaluate(runtime, 'state.scale'), 10);

evaluate(runtime, 'toast=function(){}; state.mainPositive="ready"; state.generating=false; state.activePanel=1; startGeneration()');
assert(runtime.generatedRequest, 'generation request not sent');
assert.strictEqual(evaluate(runtime, 'state.activePanel'), 1, 'generation start forced the result panel open');
assert.strictEqual(runtime.generatedRequest.sampler, 'k_dpmpp_sde');
assert.strictEqual(runtime.generatedRequest.steps, 28);
assert.strictEqual(runtime.generatedRequest.scale, 10);

const autoPanelHtml = evaluate(runtime, 'renderPanel(4)');
['캐릭터', '의상', '장소', '감정', '행동', '구도', '날씨', '작품 목록', '랜덤 미리보기']
  .forEach(value => assert(autoPanelHtml.includes(value), 'missing auto UI value: ' + value));
assert(autoPanelHtml.includes('id="openLyricSequence"'), 'lyric sequence entry is missing from panel 4');
assert(html.includes('id="lyricSequenceModal"'), 'lyric sequence full-screen editor is missing');
// Presets were removed (never used); no modal, buttons or saved data remain.
assert(!html.includes('presetModal') && !html.includes('preset-ui') && !html.includes('openPresetsFromSettings'),
  'removed preset manager is still in the page');
assert(!html.includes('data-ux-tab="presets"'), 'removed preset tab is still in the tag tools');
assert(html.includes('accept=".txt,text/plain"'), 'lyric TXT picker is missing');
assert(/\.lyric-sequence-modal\s*\{[\s\S]*?position: fixed;[\s\S]*?overflow: hidden;/.test(lyricCss),
  'lyric sequence editor is not a contained full-screen view');
assert(lyricCss.includes('grid-template-rows: auto auto auto auto minmax(0, 1fr) auto auto'),
  'lyric editor does not reserve a bounded character area');
assert(/\.lyric-character-scroll\s*\{[\s\S]*?overflow-y: auto;/.test(lyricCss),
  'vertical lyric character list does not have its requested internal scroll');
assert(html.includes('id="lyricReviewModal"'), 'lyric full review screen is missing');
assert(/\.lyric-review-list\s*\{[\s\S]*?grid-template-rows:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)[\s\S]*?overflow:\s*hidden;/.test(lyricCss),
  'lyric review is not contained in five-row pages');
assert(html.includes('id="historyReuseModal"'), 'history prompt reuse chooser is missing');
assert(mainActivity.includes('saveCachedImageAs'), 'numbered lyric image save bridge is missing');
assert(!autoPanelHtml.includes('id="startAutoRun"'), 'duplicate auto-start button still exists in panel 4');
assert(!autoPanelHtml.includes('id="addAutoCharacter"'), 'duplicate add-character button still exists in panel 4');
assert(autoPanelHtml.includes('data-manage-category="characters"'),
  'panel 4 character data shortcut is missing');
assert(!autoPanelHtml.includes('data-auto-category='),
  'panel 4 still contains the obsolete global category checkboxes');
assert(autoPanelHtml.includes('랜덤 데이터 관리'), 'panel 4 data shortcut section title is missing');
assert(html.includes('id="autoPreviewCategoryPicker"'),
  'random preview category checkbox container is missing');
assert(html.includes('실제 캐릭터별 랜덤 설정에는 영향을 주지 않습니다.'),
  'preview-only category guidance is missing');
const characterPanelHtml = evaluate(runtime, 'renderPanel(2)');
const mainPanelHtml = evaluate(runtime, 'renderPanel(1)');
assert(!/Preset/.test(mainPanelHtml) && !/Preset/.test(characterPanelHtml) && !/Preset/.test(evaluate(runtime, 'renderPanel(3)')),
  'removed preset buttons are still rendered in panels 1-3');
assert.strictEqual(evaluate(runtime, 'typeof window.NAIPresets'), 'undefined', 'preset module still loaded');
const leftoverPresetDraft = createContext(JSON.stringify({
  mainPositive: 'kept', presets: { characters: [{ id: 'old', name: 'old', positive: 'x', negative: '' }], styles: [], custom: [] }
}));
assert.strictEqual(evaluate(leftoverPresetDraft, 'state.mainPositive'), 'kept', 'draft with old presets did not load');
evaluate(leftoverPresetDraft, 'NAIDraft.mark(); NAIDraft.flush()');
assert(!('presets' in JSON.parse(leftoverPresetDraft.savedDraft)), 'old preset data was saved back into the draft');
assert(characterPanelHtml.includes('고정 프롬프트'), 'fixed character prompt field is missing');
assert(characterPanelHtml.includes('랜덤 프롬프트'), 'random character prompt field is missing');
assert(characterPanelHtml.indexOf('id="openCharacterRandomSettings"') <
  characterPanelHtml.indexOf('id="characterRandomEnabled"'),
  'random category settings button is not placed left of the activation checkbox');
assert(characterPanelHtml.includes('랜덤 프롬프트 활성화'),
  'per-character random prompt activation label is missing');
const randomToggleRuntime = createContext();
evaluate(randomToggleRuntime, 'openPanel(2)');
const randomToggle = randomToggleRuntime.document.querySelector('#characterRandomEnabled');
randomToggle.checked = true;
randomToggle.onchange();
assert.strictEqual(randomToggleRuntime.saveCount, 1,
  'random activation change was not persisted immediately');
const reopenedRandomToggle = createContext(randomToggleRuntime.savedDraft);
assert.strictEqual(evaluate(reopenedRandomToggle, 'state.characters[0].randomEnabled'), true,
  'random activation did not survive a fresh app launch');
assert(html.includes('id="characterRandomModal"'), 'per-character random category popup is missing');
assert(html.includes('분류·순차를 선택하고 목록에서'), 'sequential category and detail-list guidance is missing');
assert(autoCss.includes('.character-random-sequential'), 'compact sequential category control is missing');
evaluate(runtime, 'NAIAutoUI.openCharacterRandomSettings(0)');
const randomCategoryHtml = runtime.document.querySelector('#characterRandomCategoryList').innerHTML;
assert(randomCategoryHtml.includes('data-character-sequential-category="characters"'),
  'character category has no sequential checkbox');
assert.strictEqual((randomCategoryHtml.match(/>순차<\/span>/g) || []).length, 7,
  'not every random category received a sequential checkbox');
runtime.document.querySelector('#closeCharacterRandomModal').click();
assert(html.includes('한 캐릭터에서만 사용하는 것을 권장합니다.'),
  'multi-character scene-category warning is missing');
assert(html.includes('id="openAutoFullList"'), 'full list popup action is missing');
assert(html.includes('id="importAutoFile" class="action auto-wide-button">파일로 추가'), 'single file-add action is missing');
assert(autoCss.includes('grid-template-columns: repeat(3, minmax(0, 1fr))'), 'panel 4 categories are not compact three-column buttons');
assert(autoCss.includes('.auto-data-list.vertical { grid-template-columns:repeat(2,minmax(0,1fr))'), 'full data list is not two columns');
assert(!html.includes('auto-entry-delete'), 'per-row delete button remains in the full list');
assert(scripts.find(script => script.name === 'auto-ui.js').source.includes('dx<=-55'), 'left-swipe delete gesture is missing');
assert(html.includes('id="autoGroupActionModal"'), 'group long-press action menu is missing');
assert(html.includes('id="renameAutoGroupAction"'), 'group rename action is missing');
assert(html.includes('id="deleteAutoGroupAction"'), 'group delete action is missing');
assert(html.includes('그룹 이름을 눌러 목록'), 'single-tap group guidance is missing');
assert(scripts.find(script => script.name === 'auto-ui.js').source.includes('function openFullList(groupId)'),
  'group-specific full-list opener is missing');
assert(scripts.find(script => script.name === 'auto-ui.js').source.includes('b.onclick=function(){openFullList(b.dataset.group)}'),
  'compact group tap does not open its own list');
assert(scripts.find(script => script.name === 'auto-ui.js').source.includes("else startRun()"),
  'footer auto-generation button does not start the configured loop');
assert(scripts.find(script => script.name === 'auto-ui.js').source.includes('generateRandom(null,run.completed)'),
  'automatic generation does not advance sequential categories by completed image count');
const autoRuntime = createContext();
autoRuntime.bridge.isBackgroundExecutionAllowed = () => true;
evaluate(autoRuntime, 'state.account={subscription:{trainingStepsLeft:100000,usage:{percent:100}}}; document.querySelector("#auto").onclick()');
assert(autoRuntime.generatedRequest, 'footer auto-generation button did not send the first request');
assert.strictEqual(autoRuntime.generatedRequest.characters.length, 1,
  'automatic generation did not include the existing fixed character');
assert.strictEqual(autoRuntime.foregroundStartCount, 1,
  'native foreground service was not started during auto-generation');
assert(autoRuntime.foregroundUpdateCount > 0,
  'native foreground notification progress was not updated');
evaluate(autoRuntime,
  'window.NAIApp.onGenerationSuccess(JSON.stringify({cacheId:"auto_cache_1",thumbnailDataUrl:"data:image/webp;base64,thumb",fileName:"auto.png",seed:9,model:"nai-diffusion-5-full"}))');
assert.strictEqual(autoRuntime.nativeScheduleCount, 1,
  'completed auto-generation did not schedule the next request through Android');
assert(autoRuntime.lastNativeDelayMs >= 100 && autoRuntime.lastNativeDelayMs <= 120000,
  'native next-generation delay was outside the supported range');
evaluate(autoRuntime, 'window.NAIAutoUI.nextFromNativeTimer()');
evaluate(autoRuntime, 'window.NAIAutoUI.stopFromNotification()');
assert(autoRuntime.nativeCancelCount > 0,
  'stopping auto-generation did not cancel the native next-generation timer');
assert(autoRuntime.foregroundStopCount > 0,
  'notification stop action did not stop the foreground service');
const restrictedAutoRuntime = createContext();
evaluate(restrictedAutoRuntime,
  'state.account={subscription:{trainingStepsLeft:100000,usage:{percent:100}}}; document.querySelector("#auto").onclick()');
assert.strictEqual(restrictedAutoRuntime.generatedRequest, null,
  'auto-generation started before the battery restriction was removed');
assert.strictEqual(restrictedAutoRuntime.backgroundRequestCount, 1,
  'auto-generation did not open the battery restriction setting');
const completedAutoRuntime = createContext();
completedAutoRuntime.bridge.isBackgroundExecutionAllowed = () => true;
evaluate(completedAutoRuntime,
  'state.autoSettings.count=1; state.account={subscription:{trainingStepsLeft:100000,usage:{percent:100}}}; document.querySelector("#auto").onclick()');
evaluate(completedAutoRuntime,
  'window.NAIApp.onGenerationSuccess(JSON.stringify({cacheId:"auto_done",thumbnailDataUrl:"data:image/webp;base64,done",fileName:"done.png",seed:10,model:"nai-diffusion-5-full"}))');
assert.strictEqual(completedAutoRuntime.foregroundCompleteCount, 1,
  'finished random auto-generation did not leave a completion notification');
assert.deepStrictEqual(completedAutoRuntime.lastForegroundCompletion,
  { completed: 1, target: 1, status: '자동생성 완료' });
assert.strictEqual(completedAutoRuntime.foregroundStopCount, 0,
  'normal completion removed the notification instead of converting it');
const lyricRuntime = createContext();
lyricRuntime.document.querySelector('#lyricSequenceModal').classList.add('hidden');
evaluate(lyricRuntime, `
  state.account={subscription:{trainingStepsLeft:100000,usage:{percent:100}}};
  state.mainPositive='shared visual style';
  state.lyricSequence={version:1,sourceName:'my_song.txt',title:'my_song',currentIndex:0,lines:[
    {id:'line_1',lyric:'첫 번째 가사',prompt:'night street, blue light',status:'pending'}
  ]};
  NAILyricSequence.normalize();
  openPanel(4);
`);
lyricRuntime.document.querySelector('#openLyricSequence').click();
assert.strictEqual(lyricRuntime.document.querySelector('#lyricSequenceModal').classList.contains('hidden'), false,
  'lyric sequence entry did not open the editor');
assert.strictEqual(evaluate(lyricRuntime,
  'JSON.stringify(NAILyricSequence.parseLyrics("후렴\\n후렴\\n\\n마지막").map(function(line){return line.lyric;}))'),
  JSON.stringify(['후렴', '후렴', '마지막']), 'repeated lyric lines were incorrectly removed');
assert.strictEqual(evaluate(lyricRuntime, 'state.lyricSequence.lines[0].characters[0].positive'),
  'night street, blue light', 'legacy line prompt was not migrated to C1');
lyricRuntime.document.querySelector('#addLyricCharacter').click();
assert.strictEqual(evaluate(lyricRuntime, 'state.lyricSequence.lines[0].characters.length'), 2,
  'character add did not append a vertical character block');
evaluate(lyricRuntime,
  'state.lyricSequence.lines[0].characters[1].positive="second character, looking away"; NAILyricSequence.render();');
evaluate(lyricRuntime, 'NAILyricSequence.startIncomplete()');
assert(lyricRuntime.generatedRequest, 'lyric sequence did not send the first generation request');
assert.strictEqual(lyricRuntime.generatedRequest.prompt,
  'shared visual style', 'lyric sequence changed the fixed main prompt');
assert.strictEqual(lyricRuntime.generatedRequest.characters.length, 2,
  'added lyric character was not sent as a separate character caption');
assert.strictEqual(lyricRuntime.generatedRequest.characters[0].positive,
  'night street, blue light', 'C1 lyric prompt was not sent as a character prompt');
assert.strictEqual(lyricRuntime.generatedRequest.characters[1].positive,
  'second character, looking away', 'C2 lyric prompt was not sent as a character prompt');
assert.strictEqual(lyricRuntime.foregroundStartCount, 1,
  'lyric sequence did not start the foreground notification');
evaluate(lyricRuntime,
  'window.NAIApp.onGenerationSuccess(JSON.stringify({cacheId:"lyric_cache_1",thumbnailDataUrl:"data:image/webp;base64,thumb",fileName:"server.png",seed:7,model:"nai-diffusion-5-full"}))');
assert.strictEqual(evaluate(lyricRuntime, 'state.lyricSequence.lines[0].status'), 'done',
  'completed lyric line was not persisted as done');
assert.strictEqual(evaluate(lyricRuntime, 'state.lyricSequence.lines[0].fileName'), 'my_song_001.png',
  'lyric image did not receive its numbered filename');
assert.strictEqual(evaluate(lyricRuntime, 'state.history[0].meta.lyricLineId'), 'line_1',
  'lyric result did not retain its source line id');
assert.strictEqual(evaluate(lyricRuntime, 'state.history[0].meta.lyricCharacters[0].positive'),
  'night street, blue light', 'lyric result did not retain the editable line prompt snapshot');
assert.strictEqual(lyricRuntime.cachedSaveCount, 1,
  'lyric result was not automatically saved');
assert.strictEqual(evaluate(lyricRuntime, 'NAILyricSequence.isRunning()'), false,
  'single-line lyric sequence did not finish');
assert.deepStrictEqual(lyricRuntime.lastForegroundCompletion,
  { completed: 1, target: 1, status: '가사 시퀀스 완료' },
  'finished lyric sequence did not leave a completion notification');
const reopenedLyric = createContext(lyricRuntime.savedDraft);
assert.strictEqual(evaluate(reopenedLyric, 'state.lyricSequence.lines[0].status'), 'done',
  'lyric sequence progress was not restored after reopening');
const promptSetRuntime = createContext();
promptSetRuntime.document.querySelector('#promptSetModal').classList.add('hidden');
promptSetRuntime.document.querySelector('#promptSetReviewModal').classList.add('hidden');
promptSetRuntime.document.querySelector('#promptSetPromptModal').classList.add('hidden');
promptSetRuntime.document.querySelector('#promptSetSourcePreviewModal').classList.add('hidden');
evaluate(promptSetRuntime, `
  state.promptSet={version:2,title:'reference set',currentIndex:0,items:[{
    id:'set_1',sourceName:'reference.png',mainPositive:'original main',mainNegative:'bad anatomy',
    sourcePreview:'data:image/jpeg;base64,preview',
    characters:[{positive:'black hair, red eyes',negative:'blonde hair'}],
    model:'NovelAI V5 Full',sampler:'k_euler_ancestral',width:832,height:1216,steps:28,scale:6,
    detectedSummary:'메인+ · 캐릭터 1',status:'pending',generatedCount:0
  }]};
  NAIPromptSet.normalize();
`);
evaluate(promptSetRuntime, 'NAIPromptSet.openSourcePreview()');
assert.strictEqual(promptSetRuntime.document.querySelector('#promptSetSourcePreviewModal').classList.contains('hidden'), false,
  'source image preview did not open from the filename');
promptSetRuntime.document.querySelector('#promptSetSourcePreviewModal').click();
assert.strictEqual(promptSetRuntime.document.querySelector('#promptSetSourcePreviewModal').classList.contains('hidden'), true,
  'source image preview did not close after tapping outside the image');
evaluate(promptSetRuntime, 'NAIPromptSet.openPromptEditor("main")');
assert.strictEqual(promptSetRuntime.document.querySelector('#promptSetPromptModal .prompt-set-prompt-card').classList.contains('character-mode'), false,
  'main prompt editor incorrectly kept character-only grid rows');
promptSetRuntime.document.querySelector('#promptSetPromptEditor').value = 'edited main prompt';
promptSetRuntime.document.querySelector('#applyPromptSetPrompt').click();
assert.strictEqual(evaluate(promptSetRuntime, 'state.promptSet.items[0].mainPositive'), 'edited main prompt',
  'prompt-set main prompt edit was not applied');
const promptSetRequest = JSON.parse(evaluate(promptSetRuntime, 'JSON.stringify(NAIPromptSet.buildRequest(0))'));
assert.strictEqual(promptSetRequest.prompt, 'edited main prompt');
assert.strictEqual(promptSetRequest.characters[0].positive, 'black hair, red eyes');
assert.strictEqual(promptSetRequest.steps, 28, 'per-image generation settings were not retained');
evaluate(promptSetRuntime, 'NAIPromptSet.startCurrent()');
assert.strictEqual(promptSetRuntime.generatedRequest.prompt, 'edited main prompt',
  'prompt-set generation did not send the edited main prompt');
evaluate(promptSetRuntime,
  'window.NAIApp.onGenerationSuccess(JSON.stringify({cacheId:"set_cache_1",thumbnailDataUrl:"data:image/webp;base64,thumb",fileName:"server.png",seed:11,model:"nai-diffusion-5-full"}))');
assert.strictEqual(evaluate(promptSetRuntime, 'state.promptSet.items[0].status'), 'done',
  'prompt-set item was not marked done');
assert.strictEqual(evaluate(promptSetRuntime, 'state.promptSet.items[0].generatedCount'), 1,
  'prompt-set variant count was not persisted');
assert.deepStrictEqual(promptSetRuntime.lastForegroundCompletion,
  { completed: 1, target: 1, status: '프롬프트 세트 완료' },
  'finished prompt set did not leave a completion notification');
assert.strictEqual(promptSetRuntime.cachedSaveCount, 0,
  'prompt-set ignored the disabled generation auto-save setting');
evaluate(promptSetRuntime, 'state.autoSaveGenerated=true; NAIPromptSet.startCurrent()');
evaluate(promptSetRuntime,
  'window.NAIApp.onGenerationSuccess(JSON.stringify({cacheId:"set_cache_2",thumbnailDataUrl:"data:image/webp;base64,thumb2",fileName:"server2.png",seed:12,model:"nai-diffusion-5-full"}))');
assert.strictEqual(promptSetRuntime.cachedSaveCount, 1,
  'prompt-set did not follow the enabled generation auto-save setting');
assert.strictEqual(evaluate(promptSetRuntime, 'state.promptSet.items[0].generatedCount'), 2,
  'second prompt-set variant was not counted');
const reopenedPromptSet = createContext(promptSetRuntime.savedDraft);
assert.strictEqual(evaluate(reopenedPromptSet, 'state.promptSet.items[0].mainPositive'), 'edited main prompt',
  'prompt-set edits were not restored after reopening');
assert.strictEqual(evaluate(reopenedPromptSet, 'state.promptSet.items[0].status'), 'done',
  'prompt-set progress was not restored after reopening');
evaluate(reopenedPromptSet, 'NAIPromptSet.open()');
const preservedHistory = evaluate(reopenedPromptSet, 'JSON.stringify(state.history)');
reopenedPromptSet.context.confirm = () => false;
reopenedPromptSet.document.querySelector('#clearPromptSet').click();
assert(evaluate(reopenedPromptSet, 'state.promptSet.items.length') > 0,
  'cancelling whole-set deletion removed the set');
reopenedPromptSet.context.confirm = () => true;
reopenedPromptSet.document.querySelector('#clearPromptSet').click();
assert.strictEqual(evaluate(reopenedPromptSet, 'state.promptSet.items.length'), 0,
  'prompt-set delete did not clear the saved set');
assert.strictEqual(reopenedPromptSet.document.querySelector('#openPromptSet').disabled, true,
  'prompt-set entry remained enabled after deleting the set');
assert.strictEqual(JSON.parse(reopenedPromptSet.savedDraft).promptSet.items.length, 0,
  'deleted set remained in the saved draft');
assert.strictEqual(evaluate(reopenedPromptSet, 'JSON.stringify(state.history)'), preservedHistory,
  'whole-set deletion changed image history');
assert.strictEqual(reopenedPromptSet.cachedDeleteCount, 0,
  'whole-set deletion removed a generated image');
evaluate(lyricRuntime, 'state.lyricSequence.lines[0].characters[0].positive="changed after generation"');
lyricRuntime.document.querySelector('#imagePaneImport').click();
lyricRuntime.document.querySelector('#reuseHistoryPrompt').click();
assert.strictEqual(lyricRuntime.document.querySelector('#reuseHistoryLyric').classList.contains('hidden'), false,
  'lyric reuse option was not shown for a lyric result');
lyricRuntime.document.querySelector('#reuseHistoryLyric').click();
assert.strictEqual(evaluate(lyricRuntime, 'state.lyricSequence.lines[0].characters[0].positive'),
  'night street, blue light', 'lyric result prompt was not restored to its source line');
assert.strictEqual(evaluate(lyricRuntime, 'state.lyricSequence.lines[0].status'), 'pending',
  'restored lyric line was not marked pending');
assert.strictEqual(lyricRuntime.document.querySelector('#lyricSequenceModal').classList.contains('hidden'), false,
  'restored lyric result did not return to the lyric editor');
const reviewLines = Array.from({ length: 12 }, (_, index) => ({
  id: 'review_' + index,
  lyric: '검수 가사 ' + (index + 1),
  status: index < 3 ? 'done' : 'pending',
  characters: [{ positive: 'review prompt ' + (index + 1), negative: '' }]
}));
const reviewRuntime = createContext(JSON.stringify({
  lyricSequence: { version: 3, sourceName: 'review.txt', title: 'review', currentIndex: 0, lines: reviewLines }
}));
evaluate(reviewRuntime, 'NAILyricSequence.openReview()');
assert.strictEqual(reviewRuntime.document.querySelector('#lyricReviewModal').classList.contains('hidden'), false,
  'lyric full review did not open');
assert.strictEqual((reviewRuntime.document.querySelector('#lyricReviewList').innerHTML
  .match(/lyric-review-row/g) || []).length, 5,
  'lyric review does not use five-line pagination');
assert(reviewRuntime.document.querySelector('#lyricReviewPages').innerHTML.includes('data-lyric-review-page="2"'),
  'lyric review page navigation is missing');
evaluate(reviewRuntime, 'NAILyricSequence.openLine(6)');
assert.strictEqual(evaluate(reviewRuntime, 'state.lyricSequence.currentIndex'), 6,
  'lyric review did not open the selected line');
const presetLyricRuntime = createContext(JSON.stringify({
  mainPositive: 'cinematic ink style',
  lyricSequence: {
    version: 3,
    sourceName: 'preset_song.txt',
    title: 'preset_song',
    currentIndex: 0,
    lines: [{
      id: 'preset_line', lyric: '달려간다', status: 'pending',
      characters: [{
        id: 'preset_character', presetId: 'hero', presetName: '주인공',
        presetPositive: 'old snapshot', presetNegative: '',
        positive: 'running through the rain', negative: 'umbrella'
      }]
    }]
  }
}));
const presetLyricRequest = JSON.parse(evaluate(presetLyricRuntime,
  'JSON.stringify(NAILyricSequence.buildRequest(0))'));
assert.strictEqual(presetLyricRequest.prompt, 'cinematic ink style',
  'lyric preset request did not retain the shared main prompt');
// A line once linked to a (now removed) preset keeps that preset's text in its own prompt.
assert.strictEqual(presetLyricRequest.characters[0].positive,
  'old snapshot, running through the rain',
  'linked preset text was lost from the lyric-line prompt');
assert.strictEqual(presetLyricRequest.characters[0].negative, 'umbrella',
  'lyric-line negative changed without a linked preset negative');
assert.strictEqual(evaluate(presetLyricRuntime, 'state.lyricSequence.lines[0].characters[0].positive'),
  'old snapshot, running through the rain', 'linked preset text was not folded into the editable line prompt');
assert(!('presetId' in JSON.parse(evaluate(presetLyricRuntime, 'JSON.stringify(state.lyricSequence.lines[0].characters[0])'))),
  'removed preset link fields remain on lyric characters');
const livePromptRuntime = createContext();
livePromptRuntime.bridge.isBackgroundExecutionAllowed = () => true;
evaluate(livePromptRuntime, `
  openPanel(2);
  state.account={subscription:{trainingStepsLeft:100000,usage:{percent:100}}};
  document.querySelector('#auto').onclick();
`);
const liveFixedPrompt = livePromptRuntime.document.querySelector('#charFixedPrompt');
liveFixedPrompt.value = 'changed while auto-generation is running';
liveFixedPrompt.oninput();
const liveNextRequest = JSON.parse(evaluate(livePromptRuntime,
  'JSON.stringify(window.NAIAutoUI.buildRequest())'));
assert(liveNextRequest.characters[0].positive.startsWith('changed while auto-generation is running'),
  'fixed prompt edited during auto-generation was not applied to the next request');
evaluate(livePromptRuntime, 'window.NAIAutoUI.stopFromNotification()');
const v45AutoRuntime = createContext();
v45AutoRuntime.bridge.isBackgroundExecutionAllowed = () => true;
evaluate(v45AutoRuntime, 'state.model="NovelAI V4.5 Full"; state.account={subscription:{tier:3,trainingStepsLeft:0,usage:{percent:0}}}; document.querySelector("#auto").onclick()');
assert(v45AutoRuntime.generatedRequest,
  'V4.5 auto-generation was incorrectly blocked by the empty V5 usage allowance');
const multiAutoRuntime = createContext();
multiAutoRuntime.bridge.isBackgroundExecutionAllowed = () => true;
evaluate(multiAutoRuntime, `
  state.characters=[
    {fixedPrompt:'fixed one',randomPrompt:'',randomEnabled:true,randomCategories:['outfits','emotions'],negative:'negative one',x:.2,y:.4},
    {fixedPrompt:'fixed two',randomPrompt:'',randomEnabled:true,randomCategories:['characters','actions'],negative:'negative two',x:.8,y:.4},
    {fixedPrompt:'fixed three',randomPrompt:'stable tail',randomEnabled:false,randomCategories:['weather'],negative:'negative three',x:.5,y:.8}
  ];
  NAICharacters.normalizeState();
  state.positionMode='custom';
  state.account={subscription:{trainingStepsLeft:100000,usage:{percent:100}}};
  document.querySelector('#auto').onclick();
`);
assert(multiAutoRuntime.generatedRequest, 'multi-character automatic generation request was not sent');
assert.strictEqual(multiAutoRuntime.generatedRequest.characters.length, 3,
  'automatic generation still discarded C2 or C3');
assert(multiAutoRuntime.generatedRequest.characters[0].positive.startsWith('fixed one, '),
  'C1 fixed prompt was not combined with its own random prompt');
assert(multiAutoRuntime.generatedRequest.characters[1].positive.startsWith('fixed two, '),
  'C2 fixed prompt was not combined with its own random prompt');
assert.strictEqual(multiAutoRuntime.generatedRequest.characters[2].positive, 'fixed three, stable tail',
  'disabled C3 random prompt was unexpectedly changed');
assert.strictEqual(multiAutoRuntime.generatedRequest.characters[2].negative, 'negative three');
assert.strictEqual(multiAutoRuntime.generatedRequest.positionMode, 'custom');
evaluate(multiAutoRuntime, 'window.NAIAutoUI.stopFromNotification()');
const sequentialRuntime = createContext();
sequentialRuntime.bridge.isBackgroundExecutionAllowed = () => true;
evaluate(sequentialRuntime, `
  NAIAutoUI.setGroupEnabled('outfits','builtin',false);
  NAIAutoUI.setGroupEnabled('outfits','outfitCatalog',false);
  NAIAutoUI.addGroup('outfits','순차 테스트');
  NAIAutoUI.saveLibraryEntry('outfits','outfit first','','');
  NAIAutoUI.saveLibraryEntry('outfits','outfit second','','');
  state.characters=[{
    fixedPrompt:'fixed',randomPrompt:'',randomEnabled:true,
    randomCategories:['outfits'],randomSequentialCategories:['outfits'],
    negative:'',x:.5,y:.5
  }];
  NAICharacters.normalizeState();
`);
const sequential0 = JSON.parse(evaluate(sequentialRuntime,
  'JSON.stringify(NAIAutoUI.generateRandom(function(){return .999;},0))'));
const sequential1 = JSON.parse(evaluate(sequentialRuntime,
  'JSON.stringify(NAIAutoUI.generateRandom(function(){return .999;},1))'));
const sequential2 = JSON.parse(evaluate(sequentialRuntime,
  'JSON.stringify(NAIAutoUI.generateRandom(function(){return .999;},2))'));
assert.strictEqual(sequential0.characters[0].selections.outfits, 'outfit first',
  'sequential category did not start from the first item');
assert.strictEqual(sequential1.characters[0].selections.outfits, 'outfit second',
  'sequential category did not advance to the next item');
assert.strictEqual(sequential2.characters[0].selections.outfits, 'outfit first',
  'sequential category did not wrap to the first item');
evaluate(sequentialRuntime,
  'NAIAutoUI.setCharacterRandomCategories(0,["outfits"],[]); NAIAutoUI.generateRandom(function(){return .999;},0)');
assert.strictEqual(evaluate(sequentialRuntime, 'state.characters[0].randomPrompt'), 'outfit second',
  'unchecked category was still forced to sequential selection');
evaluate(sequentialRuntime,
  'NAIAutoUI.setCharacterRandomCategories(0,["outfits"],["outfits"])');
evaluate(sequentialRuntime,
  'state.account={subscription:{trainingStepsLeft:100000,usage:{percent:100}}}; document.querySelector("#auto").onclick()');
assert.strictEqual(sequentialRuntime.generatedRequest.characters[0].positive, 'fixed, outfit first',
  'a new automatic run did not start the sequential category from the first item');
evaluate(sequentialRuntime, 'NAIAutoUI.stopFromNotification()');
const reopenedSequential = createContext(sequentialRuntime.savedDraft);
assert.deepStrictEqual(JSON.parse(evaluate(reopenedSequential,
  'JSON.stringify(state.characters[0].randomSequentialCategories)')), ['outfits'],
  'sequential category setting was not restored after reopening');
['TXT/TSV 병합', '파일로 교체', 'ZIP 가져오기', '사용자 데이터 초기화', 'id="newAutoData"', 'id="deleteAutoData"']
  .forEach(value => assert(!html.includes(value), 'obsolete data-manager control remains: ' + value));
assert(!autoPanelHtml.includes('id="generateAutoPrompt"'), 'obsolete panel random button still exists');
assert(!autoPanelHtml.includes('메인 프롬프트에 추가'), 'obsolete main prompt action still exists');
assert(html.includes('id="rerollAutoPreview" class="action">랜덤 조합</button>'),
  'preview reroll button was not renamed');
assert(html.includes('id="addAutoCharacterFromPreview" class="action primary">새 캐릭터 추가</button>'),
  'preview add-character action is missing');
assert(!autoPanelHtml.includes('id="autoPreviewText"'), 'random preview still consumes panel 4 content space');
const copyrightGroups = JSON.parse(evaluate(runtime, 'JSON.stringify(window.NAIAutoUI.copyrightGroups())'));
assert.strictEqual(copyrightGroups.find(group => group.label === 'Blue Archive').count, 71);
assert.strictEqual(evaluate(runtime, 'window.NAIAutoUI.activePool("characters").length'), 454);
assert.strictEqual(evaluate(runtime, 'window.NAIAutoUI.activePool("outfits").length'), 72+160);
evaluate(runtime, 'window.NAIAutoUI.addGroup("outfits", "테스트 그룹")');
const addedOutfitId = evaluate(runtime,
  'window.NAIAutoUI.saveLibraryEntry("outfits", "prototype jacket", "", "").id');
assert.strictEqual(evaluate(runtime, 'state.autoLibrary.groups.outfits[0].entries.length'), 1);
evaluate(runtime, 'window.NAIAutoUI.saveLibraryEntry("outfits", "edited jacket", "", ' + JSON.stringify(addedOutfitId) + ')');
assert.strictEqual(evaluate(runtime,
  'state.autoLibrary.groups.outfits[0].entries.find(function(item){return item.id===' + JSON.stringify(addedOutfitId) + ';}).prompt'), 'edited jacket');
assert.strictEqual(evaluate(runtime,
  'window.NAIAutoUI.removeLibraryEntry("outfits", ' + JSON.stringify(addedOutfitId) + ')'), true);
assert.strictEqual(evaluate(runtime, 'state.autoLibrary.groups.outfits[0].entries.length'), 0);
assert.strictEqual(evaluate(runtime, 'window.NAIAutoUI.setGroupEnabled("outfits", state.autoLibrary.groups.outfits[0].id, false)'), true);
assert.strictEqual(evaluate(runtime, 'state.autoLibrary.groups.outfits[0].enabled'), false,
  'user-created group did not remain excluded');
assert.strictEqual(evaluate(runtime, 'window.NAIAutoUI.setGroupEnabled("outfits", state.autoLibrary.groups.outfits[0].id, true)'), true);
assert.strictEqual(evaluate(runtime, 'state.autoLibrary.groups.outfits[0].enabled'), true,
  'user-created group did not turn back on');
const filterResult = JSON.parse(evaluate(runtime,
  'JSON.stringify(window.NAIAutoUI.applyCopyrightSearch("blue archive"))'));
assert.strictEqual(filterResult.ok, true);
assert.strictEqual(filterResult.characterCount, 71);
const filteredCopyrights = JSON.parse(evaluate(runtime,
  'JSON.stringify(window.NAIAutoUI.characterPool().map(function(item){return item.copyright;}))'));
assert(filteredCopyrights.every(value => value === 'Blue Archive'));
evaluate(runtime, `
  NAICharacters.normalizeState();
  state.characters[0].fixedPrompt='fixed c1';
  state.characters[0].randomPrompt='';
  state.characters[0].randomEnabled=true;
  state.characters[0].randomCategories=['characters','outfits'];
  state.characters[1].fixedPrompt='fixed c2';
  state.characters[1].randomPrompt='';
  state.characters[1].randomEnabled=true;
  state.characters[1].randomCategories=['emotions','actions'];
  state.characters[2].fixedPrompt='fixed c3';
  state.characters[2].randomPrompt='stable random';
  state.characters[2].randomEnabled=false;
  state.characters[2].randomCategories=['weather'];
  state.characters.forEach(function(character){NAICharacters.syncPositive(character)});
`);
const randomResult = JSON.parse(evaluate(runtime,
  'JSON.stringify(window.NAIAutoUI.generateRandom(function(){return 0;}))'));
assert(randomResult.prompt, 'random prompt was not generated');
assert.strictEqual(randomResult.characters.length, 2,
  'random generation did not update exactly the enabled characters');
assert(randomResult.characters[0].selections.characters, 'C1 random character was not selected');
assert(randomResult.characters[0].selections.outfits, 'C1 random outfit was not selected');
assert(randomResult.characters[1].selections.emotions, 'C2 random emotion was not selected');
assert.strictEqual(randomResult.characters[0].selections.weather, undefined,
  'C1 received a category it did not select');
assert.strictEqual(evaluate(runtime, 'state.characters[0].fixedPrompt'), 'fixed c1');
assert.strictEqual(evaluate(runtime, 'state.characters[2].randomPrompt'), 'stable random',
  'disabled character random prompt changed');
const randomRequest = JSON.parse(evaluate(runtime,
  'JSON.stringify(window.NAIAutoUI.buildRequest())'));
assert.strictEqual(randomRequest.characters.length, 3,
  'random request builder did not keep every character');
assert(randomRequest.characters[0].positive.startsWith('fixed c1, '));
assert(randomRequest.characters[1].positive.startsWith('fixed c2, '));
assert.strictEqual(randomRequest.characters[2].positive, 'fixed c3, stable random');
const expectedMainPositive = evaluate(runtime, 'state.mainPositive');
const characterCountBeforeAutoAdd = evaluate(runtime, 'state.characters.length');
const addCharacterResult = JSON.parse(evaluate(runtime,
  'JSON.stringify(window.NAIAutoUI.addLastPromptAsCharacter())'));
assert.strictEqual(addCharacterResult.ok, true);
assert.strictEqual(evaluate(runtime, 'state.characters.length'), characterCountBeforeAutoAdd + 1);
assert.strictEqual(evaluate(runtime, 'state.characters[state.characters.length-1].positive'),
  randomResult.characters[0].prompt);
assert.strictEqual(evaluate(runtime, 'state.mainPositive'), expectedMainPositive,
  'random prompt unexpectedly changed the main prompt');
assert(!scripts.find(script => script.name === 'auto-ui.js').source.includes('랜덤 프롬프트를 만들었습니다.'),
  'obsolete random-complete toast still exists');

const previewOnlyRuntime = createContext(restoredDraft);
evaluate(previewOnlyRuntime, 'openPanel(4)');
previewOnlyRuntime.document.querySelector('#openAutoPreview').click();
assert.strictEqual(evaluate(previewOnlyRuntime,
  'state.characters.some(function(character){return character.randomEnabled===true})'), false,
  'preview-only test unexpectedly has an enabled random character');
assert.strictEqual(evaluate(previewOnlyRuntime, 'state.autoSettings.lastPrompt.length > 0'), true,
  'preview did not generate a combination without an enabled random character');
assert.strictEqual((previewOnlyRuntime.document.querySelector('#autoPreviewCategoryPicker').innerHTML
  .match(/data-preview-category=/g) || []).length, 7,
  'random preview does not render all seven category checkboxes');
const previewCharacterBefore = evaluate(previewOnlyRuntime,
  'JSON.stringify(state.characters.map(function(character){return character.positive;}))');
evaluate(previewOnlyRuntime,
  'window.NAIAutoUI.setCategoryEnabled("weather", false); window.NAIAutoUI.generatePreviewRandom(function(){return 0;});');
assert.strictEqual(evaluate(previewOnlyRuntime,
  'Object.prototype.hasOwnProperty.call(state.autoSettings.lastSelections,"weather")'), false,
  'unchecked preview category was still included');
assert.strictEqual(evaluate(previewOnlyRuntime,
  'JSON.stringify(state.characters.map(function(character){return character.positive;}))'), previewCharacterBefore,
  'preview-only random combination modified an actual character prompt');

evaluate(runtime, 'openPanel(4)');
runtime.document.querySelector('#autoPreviewModal').classList.add('hidden');
runtime.document.querySelector('#openAutoPreview').click();
assert.strictEqual(runtime.document.querySelector('#autoPreviewModal').classList.contains('hidden'), false);
assert(runtime.document.querySelector('#autoPreviewCategoryList').innerHTML.includes('auto-preview-category-row'));
assert(runtime.document.querySelector('#autoPreviewFullText').textContent.includes(
  evaluate(runtime, 'state.autoSettings.lastPrompt')));
runtime.document.querySelector('#closeAutoPreviewModal').click();
assert.strictEqual(runtime.document.querySelector('#autoPreviewModal').classList.contains('hidden'), true);

evaluate(runtime, 'window.NAIDraft.mark(); window.NAIDraft.flush()');
assert(runtime.savedDraft, 'draft not persisted');
const reopened = createContext(runtime.savedDraft);
assert.strictEqual(evaluate(reopened, 'state.mainPositive'), expectedMainPositive);
assert.strictEqual(evaluate(reopened, 'state.characters.length'), characterCountBeforeAutoAdd + 1);
assert.strictEqual(evaluate(reopened, 'state.sampler'), 'k_dpmpp_sde');
assert.strictEqual(evaluate(reopened, 'state.steps'), 28);
assert.strictEqual(evaluate(reopened, 'state.scale'), 10);
assert.strictEqual(evaluate(reopened, 'state.autoSettings.copyrightFilter.length'), 1);
assert.strictEqual(evaluate(reopened, 'state.autoSettings.lastPrompt.length > 0'), true);
assert.strictEqual(evaluate(reopened, 'state.characters[0].fixedPrompt'), 'fixed c1');
assert.strictEqual(evaluate(reopened, 'state.characters[0].randomEnabled'), true);
assert.deepStrictEqual(JSON.parse(evaluate(reopened,
  'JSON.stringify(state.characters[0].randomCategories)')), ['characters', 'outfits']);
evaluate(reopened, 'window.NAIAutoUI.clearCopyrightFilter()');
assert.strictEqual(evaluate(reopened, 'window.NAIAutoUI.characterPool().length'), 454);

['#lyricSequenceModal', '#lyricReviewModal', '#promptSetModal', '#promptSetReviewModal', '#promptSetPromptModal', '#promptSetSourcePreviewModal', '#characterRandomModal', '#autoGroupActionModal', '#autoWorkPickerModal', '#autoEditModal', '#autoFullListModal', '#autoPreviewModal', '#autoDataModal', '#copyrightModal', '#backgroundSetupModal', '#positionModal', '#historyReuseModal', '#historyPromptModal', '#importModal', '#settingsModal', '#archiveModal', '#archivePreviewModal'].forEach(selector => {
  runtime.document.querySelector(selector).classList.add('hidden');
});
assert.strictEqual(evaluate(runtime, 'window.NAIApp.handleSystemBack()'), false);
runtime.document.querySelector('#archiveModal').classList.remove('hidden');
runtime.document.querySelector('#archivePreviewModal').classList.remove('hidden');
assert.strictEqual(evaluate(runtime, 'window.NAIApp.handleSystemBack()'), true);
assert.strictEqual(runtime.document.querySelector('#archivePreviewModal').classList.contains('hidden'), true,
  'system back did not close the archive original preview first');
assert.strictEqual(runtime.document.querySelector('#archiveModal').classList.contains('hidden'), false,
  'closing the archive original preview also closed the archive');
assert.strictEqual(evaluate(runtime, 'window.NAIApp.handleSystemBack()'), true);
assert.strictEqual(runtime.document.querySelector('#archiveModal').classList.contains('hidden'), true);
runtime.document.querySelector('#lyricSequenceModal').classList.remove('hidden');
runtime.document.querySelector('#lyricReviewModal').classList.remove('hidden');
assert.strictEqual(evaluate(runtime, 'window.NAIApp.handleSystemBack()'), true);
assert.strictEqual(runtime.document.querySelector('#lyricReviewModal').classList.contains('hidden'), true);
assert.strictEqual(runtime.document.querySelector('#lyricSequenceModal').classList.contains('hidden'), false,
  'system back closed the lyric editor before the review screen');
assert.strictEqual(evaluate(runtime, 'window.NAIApp.handleSystemBack()'), true);
assert.strictEqual(runtime.document.querySelector('#lyricSequenceModal').classList.contains('hidden'), true);
runtime.document.querySelector('#autoPreviewModal').classList.remove('hidden');
assert.strictEqual(evaluate(runtime, 'window.NAIApp.handleSystemBack()'), true);
assert.strictEqual(runtime.document.querySelector('#autoPreviewModal').classList.contains('hidden'), true);
runtime.document.querySelector('#characterRandomModal').classList.remove('hidden');
assert.strictEqual(evaluate(runtime, 'window.NAIApp.handleSystemBack()'), true);
assert.strictEqual(runtime.document.querySelector('#characterRandomModal').classList.contains('hidden'), true);
runtime.document.querySelector('#copyrightModal').classList.remove('hidden');
assert.strictEqual(evaluate(runtime, 'window.NAIApp.handleSystemBack()'), true);
assert.strictEqual(runtime.document.querySelector('#copyrightModal').classList.contains('hidden'), true);
runtime.document.querySelector('#settingsModal').classList.remove('hidden');
assert.strictEqual(evaluate(runtime, 'window.NAIApp.handleSystemBack()'), true);
assert.strictEqual(runtime.document.querySelector('#settingsModal').classList.contains('hidden'), true);
runtime.document.querySelector('#positionModal').classList.remove('hidden');
assert.strictEqual(evaluate(runtime, 'window.NAIApp.handleSystemBack()'), true);
assert.strictEqual(runtime.document.querySelector('#positionModal').classList.contains('hidden'), true);

runtime.document.querySelector('#backgroundSetupModal').classList.add('hidden');
runtime.dispatchWindowEvent('DOMContentLoaded');
assert.strictEqual(runtime.document.querySelector('#backgroundSetupModal').classList.contains('hidden'), false);
runtime.document.querySelector('#laterBackgroundSetup').onclick();
assert.strictEqual(runtime.backgroundDismissCount, 1);
runtime.document.querySelector('#openBackgroundExecutionSettings').onclick();
assert.strictEqual(runtime.backgroundRequestCount, 1);

function pngChunk(type, data) {
  const body = Buffer.from(data);
  const chunk = Buffer.alloc(12 + body.length);
  chunk.writeUInt32BE(body.length, 0);
  chunk.write(type, 4, 4, 'ascii');
  body.copy(chunk, 8);
  return chunk;
}

function stealthRgba(jsonValue, height = 32) {
  const payload = zlib.gzipSync(Buffer.from(JSON.stringify(jsonValue), 'utf8'));
  const length = Buffer.alloc(4);
  length.writeUInt32BE(payload.length * 8, 0);
  const encoded = Buffer.concat([Buffer.from('stealth_pngcomp', 'ascii'), length, payload]);
  const width = Math.ceil((encoded.length * 8) / height);
  const rgba = Buffer.alloc(width * height * 4, 255);
  for (let bitIndex = 0; bitIndex < encoded.length * 8; bitIndex += 1) {
    const x = Math.floor(bitIndex / height);
    const y = bitIndex % height;
    const bit = (encoded[bitIndex >> 3] >> (7 - (bitIndex & 7))) & 1;
    const alphaIndex = (y * width + x) * 4 + 3;
    rgba[alphaIndex] = (rgba[alphaIndex] & 0xfe) | bit;
  }
  return { rgba, width, height };
}

const compressedRaw = {
  prompt: 'compressed positive',
  uc: 'compressed negative',
  sampler: 'k_euler_ancestral',
  width: 832,
  height: 1216,
  steps: 28,
  scale: 6
};
const rawJson = JSON.stringify(compressedRaw);
const zTextData = Buffer.concat([
  Buffer.from('Comment\0', 'latin1'),
  Buffer.from([0]),
  zlib.deflateSync(Buffer.from(rawJson, 'utf8'))
]);
const iTextData = Buffer.concat([
  Buffer.from('Raw Parameters\0', 'utf8'),
  Buffer.from([1, 0, 0, 0]),
  zlib.deflateSync(Buffer.from(rawJson, 'utf8'))
]);
const compressedPng = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  pngChunk('zTXt', zTextData),
  pngChunk('iTXt', iTextData),
  pngChunk('IEND', Buffer.alloc(0))
]);

evaluate(runtime, 'extractPngText(new Uint8Array(' +
  JSON.stringify(Array.from(compressedPng)) + '))').then(extracted => {
  assert(extracted.includes(rawJson), 'compressed PNG metadata was not inflated');
  const parsed = evaluate(runtime, 'findNovelAIRawParameters(' + JSON.stringify(extracted) + ')');
  assert(parsed, 'compressed NovelAI Raw Parameters were not found');
  assert.strictEqual(parsed.prompt, 'compressed positive');
  const wrapped = JSON.stringify({ Comment: rawJson });
  const nested = evaluate(runtime, 'findNovelAIRawParameters(' + JSON.stringify(wrapped) + ')');
  assert(nested, 'nested string Raw Parameters were not found');
  assert.strictEqual(nested.uc, 'compressed negative');
  const stealthValue = { Comment: rawJson, Source: 'NovelAI' };
  const stealth = stealthRgba(stealthValue);
  const envelope = JSON.parse(evaluate(runtime, '(()=>{const value=unpackNovelAIStealthEnvelope(new Uint8Array(' +
    JSON.stringify(Array.from(stealth.rgba)) + '),' + stealth.width + ',' + stealth.height +
    ');return JSON.stringify({magic:value.magic,payload:Array.from(value.payload)})})()'));
  assert.strictEqual(envelope.magic, 'stealth_pngcomp');
  return evaluate(runtime, 'decodeNovelAIStealthPayload(' + JSON.stringify(envelope.magic) + ',new Uint8Array(' + JSON.stringify(envelope.payload) + '))');
}).then(stealthText => {
  const parsed = evaluate(runtime, 'findNovelAIRawParameters(' + JSON.stringify(stealthText) + ')');
  assert(parsed, 'NovelAI stealth alpha metadata was not found');
  assert.strictEqual(parsed.prompt, 'compressed positive');
  assert.strictEqual(parsed.uc, 'compressed negative');
  console.log('UI smoke tests passed: random character workflow, compressed and stealth metadata, contained layouts, settings, persistence, system back, and 2000 slider events');
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
