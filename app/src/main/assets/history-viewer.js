(function () {
  'use strict';
  var previewItem = null;
  var previewList = null;
  var promptItem = null;
  var pointerActive = false, pointerMoved = false, pointerX = 0, pointerY = 0;
  function q(selector) { return document.querySelector(selector); }
  function isOpen() { return previewItem !== null && !q('#historyViewerModal').classList.contains('hidden'); }
  function items() { return previewList || state.history; }
  function previewIndex() {
    return previewItem ? items().findIndex(function (item) { return item.id === previewItem.id; }) : -1;
  }
  function updateSave() {
    if (!isOpen()) return;
    var status = previewItem.saveState || '', button = q('#saveHistoryViewerImage');
    button.textContent = status === 'saving' ? '저장 중…' : status === 'saved' ? '저장됨' : '저장하기';
    button.disabled = status === 'saving' || status === 'saved';
  }
  function refresh() {
    if (!isOpen()) return;
    var index = previewIndex(), count = items().length;
    var date = new Date(previewItem.meta && previewItem.meta.generatedAt || 0);
    var dateText = date.getTime() > 0 && !isNaN(date.getTime()) ? date.toLocaleString('ko-KR') + ' · ' : '';
    q('#historyViewerTitle').textContent = previewList ? '세트 결과 보기' : '생성 그림 보기';
    q('#historyViewerInfo').textContent = (previewList ? (previewItem.meta.sequenceIndex || index + 1) + '번 · ' : dateText) + (index >= 0 ? (index + 1) + ' / ' + count : '이전 생성 그림') + ' · 원본';
    // A record trimmed from the session can still be viewed/saved from its original cache.
    q('#historyViewerPrev').disabled = index === 0 || count === 0;
    q('#historyViewerNext').disabled = index < 0 || index >= count - 1;
    var source = previewItem.cacheId ? cachedImageUrl(previewItem.cacheId) : previewItem.src;
    if (q('#historyViewerImage').getAttribute('src') !== source) q('#historyViewerImage').setAttribute('src', source);
    updateSave();
  }
  function showItem(item) {
    if (!item) return false;
    previewItem = item;
    q('#historyViewerModal').classList.remove('hidden');
    if (!previewList) selectHistory(item.id);
    refresh();
    return true;
  }
  function open() {
    previewList = null;
    var item = selectedHistory();
    if (!item) return false;
    closeHistoryPrompt();
    return showItem(item);
  }
  function openFromPrompt() {
    var id = state.pendingHistoryItemId;
    var item = state.history.find(function (record) { return record.id === id; }) || (promptItem && promptItem.id === id ? promptItem : null);
    if (!item) return false;
    previewList = null;
    closeHistoryPrompt();
    promptItem = null;
    return showItem(item);
  }
  function openItems(list, index) {
    if (!Array.isArray(list) || !list.length || !list[index]) return false;
    previewList = list.slice();
    return showItem(previewList[index]);
  }
  function close() {
    q('#historyViewerModal').classList.add('hidden');
    q('#historyViewerImage').removeAttribute('src');
    previewItem = null;
    previewList = null;
  }
  function move(direction) {
    if (!isOpen()) return;
    var index = previewIndex();
    var list = items();
    var target = index < 0 ? (direction < 0 ? list.length - 1 : -1) : index + direction;
    if (target >= 0 && target < list.length) showItem(list[target]);
  }
  function save() {
    if (!isOpen()) return;
    requestSaveItem(previewItem, false);
    updateSave();
  }

  // One tap opens the image menu immediately; its explicit action opens the viewer.
  var previousOpenHistoryPrompt = openHistoryPrompt;
  openHistoryPrompt = function () {
    previousOpenHistoryPrompt();
    promptItem = !q('#historyPromptModal').classList.contains('hidden') ? selectedHistory() : null;
  };
  imagePaneImport.onpointerdown = function (event) {
    pointerActive = true; pointerMoved = event.isPrimary === false;
    pointerX = event.clientX; pointerY = event.clientY;
  };
  function trackPointer(event) {
    if (pointerActive && (Math.abs(event.clientX - pointerX) > 12 || Math.abs(event.clientY - pointerY) > 12)) {
      pointerMoved = true;
    }
  }
  imagePaneImport.onpointermove = trackPointer;
  imagePaneImport.onpointerup = function (event) { trackPointer(event); pointerActive = false; };
  imagePaneImport.onpointercancel = function () { pointerActive = false; pointerMoved = true; };
  imagePaneImport.onclick = function (event) {
    if (event && event.detail === 0) { pointerMoved = false; openHistoryPrompt(); return; }
    if (pointerMoved) { pointerMoved = false; return; }
    openHistoryPrompt();
  };
  imagePaneImport.ondblclick = null;
  currentImage.ondblclick = null;

  // Reuse the existing original-image save flow and keep both save buttons in sync.
  var previousSaveButton = updateSaveButton;
  updateSaveButton = function (item) { previousSaveButton(item); updateSave(); };
  var previousRender = renderCurrentImage;
  renderCurrentImage = function () { previousRender(); refresh(); };
  var previousSaved = completeCachedSave;
  completeCachedSave = function (cacheId, name) {
    if (previewItem && previewItem.cacheId === String(cacheId || '')) previewItem.saveState = 'saved';
    previousSaved(cacheId, name); updateSave();
  };
  var previousFailed = failCachedSave;
  failCachedSave = function (cacheId, message) {
    if (previewItem && previewItem.cacheId === String(cacheId || '')) previewItem.saveState = '';
    previousFailed(cacheId, message); updateSave();
  };
  ['onImageSaved', 'onImageSaveError'].forEach(function (name) {
    var previous = NAIApp[name];
    NAIApp[name] = function () {
      var pendingId = pendingLegacySaveId;
      previous.apply(this, arguments);
      if (previewItem && previewItem.id === pendingId) {
        previewItem.saveState = name === 'onImageSaved' ? 'saved' : '';
        updateSave();
      }
    };
  });
  var previousOpenPanel = openPanel;
  openPanel = function (number) { if (number !== 0) close(); previousOpenPanel(number); };
  q('#closeHistoryViewer').onclick = close;
  q('#historyViewerPrev').onclick = function () { move(-1); };
  q('#historyViewerNext').onclick = function () { move(1); };
  q('#saveHistoryViewerImage').onclick = save;
  q('#openHistoryViewerFromPrompt').onclick = openFromPrompt;
  q('#historyViewerModal').addEventListener('click', function (event) {
    if (event.target.id === 'historyViewerModal') close();
  });
  q('#historyViewerModal').classList.add('hidden');
  var previousBack = NAIApp.handleSystemBack;
  NAIApp.handleSystemBack = function () {
    if (isOpen()) { close(); return true; }
    return previousBack ? previousBack.apply(this, arguments) : false;
  };
  window.NAIHistoryViewer = { open: open, openFromPrompt: openFromPrompt, openItems: openItems, close: close, isOpen: isOpen };
}());
