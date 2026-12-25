(function () {
  'use strict';
  var PAGE_SIZE = 4, MANAGER_PAGE_SIZE = 6, LIMIT = 300, TEXT_LIMIT = 2000;
  var stripPages = {main: 0, characters: 0}, managerPage = 0;
  var managerScope = 'main', editingId = '', editorFromManager = false;
  var initialized = false, lastSaved = '';
  function q(selector) { return document.querySelector(selector); }
  function esc(value) { return String(value || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function scopeKey(scope) { return scope === 'characters' ? 'characters' : 'main'; }
  function id() { return 'word_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10); }
  function normalize(source) {
    source = source && typeof source === 'object' ? source : {};
    var result = {version: 1, main: [], characters: []};
    ['main', 'characters'].forEach(function (scope) {
      var seen = Object.create(null);
      (Array.isArray(source[scope]) ? source[scope] : []).slice(0, LIMIT).forEach(function (item) {
        if (!item || typeof item.text !== 'string' || !item.text.trim()) return;
        var wordId = String(item.id || id());
        if (seen[wordId]) wordId = id();
        seen[wordId] = true;
        result[scope].push({id: wordId, text: item.text.trim().slice(0, TEXT_LIMIT)});
      });
    });
    return result;
  }
  function snapshot() { return state.frequentWords; }
  function flush() {
    if (!initialized) return true;
    try {
      var serialized = JSON.stringify(snapshot());
      if (serialized === lastSaved) return true;
      if (!window.AndroidNovelAI || typeof AndroidNovelAI.saveFrequentWords !== 'function' || AndroidNovelAI.saveFrequentWords(serialized) !== true) return false;
      lastSaved = serialized;
      return true;
    } catch (_) { return false; }
  }
  function persist() {
    if (window.NAITagAutocomplete) NAITagAutocomplete.invalidateLibrary();
    var saved = flush();
    if (window.NAIDraft) { NAIDraft.mark(); NAIDraft.flush(); }
    if (!saved) toast('자주 쓰는 문구를 저장하지 못했습니다. 저장 공간을 확인해 주세요.');
    return saved;
  }
  function list(scope) { return state.frequentWords[scopeKey(scope)]; }
  function save(scope, text, wordId) {
    scope = scopeKey(scope); text = String(text || '').trim();
    if (!text || text.length > TEXT_LIMIT) { toast('문구를 1~' + TEXT_LIMIT + '글자로 입력해 주세요.'); return null; }
    var words = list(scope), item = words.find(function (word) { return word.id === wordId; });
    if (wordId && !item) return null;
    if (words.some(function (word) { return word.id !== wordId && word.text === text; })) { toast('같은 문구가 이미 등록되어 있습니다.'); return null; }
    if (!item && words.length >= LIMIT) { toast('자주 쓰는 문구는 ' + LIMIT + '개까지 등록할 수 있습니다.'); return null; }
    if (item) item.text = text;
    else { item = {id: id(), text: text}; words.push(item); }
    persist(); return item;
  }
  function remove(scope, wordId) {
    var words = list(scope), index = words.findIndex(function (item) { return item.id === wordId; });
    if (index < 0) return false;
    words.splice(index, 1); persist(); return true;
  }
  function shortLabel(text) { return Array.from(String(text).replace(/\s+/g, ' ').normalize('NFC')).slice(0, 3).join(''); }
  var lastFocusedInput = null;
  function promptInput(input, scope) {
    if (!input) return false;
    var ids = scope === 'main' ? ['mainPrompt'] : state.currentCharTab === 'positive' ? ['charFixedPrompt', 'charRandomPrompt'] : ['charNegativePrompt'];
    return ids.indexOf(input.id) >= 0 && input === q('#' + input.id);
  }
  function rememberFocus() {
    var input = document.activeElement;
    if (input && ['mainPrompt','charFixedPrompt','charRandomPrompt','charNegativePrompt'].indexOf(input.id) >= 0) lastFocusedInput = input;
  }
  function insert(scope, wordId) {
    scope = scopeKey(scope);
    if (state.activePanel !== (scope === 'main' ? 1 : 2)) return false;
    var item = list(scope).find(function (word) { return word.id === wordId; });
    if (!item) return false;
    var character = scope === 'characters' && state.characters[state.currentCharacterIndex];
    if (scope === 'characters' && !character) return false;
    var positive = scope === 'main' ? state.currentMainTab === 'positive' : state.currentCharTab === 'positive';
    var input = promptInput(document.activeElement, scope) ? document.activeElement : promptInput(lastFocusedInput, scope) ? lastFocusedInput : q(scope === 'main' ? '#mainPrompt' : positive ? '#charFixedPrompt' : '#charNegativePrompt');
    var field = scope === 'main' ? (positive ? 'mainPositive' : 'mainNegative') : (positive ? (input && input.id === 'charRandomPrompt' ? 'randomPrompt' : 'fixedPrompt') : 'negative');
    var target = scope === 'main' ? state : character;
    var hasFocus = promptInput(document.activeElement, scope) || promptInput(lastFocusedInput, scope);
    var base = hasFocus && input && typeof input.value === 'string' ? input.value : String(target[field] || '');
    // Insert literal text after the current selection/caret; never add punctuation.
    var at = hasFocus && input && typeof input.selectionEnd === 'number' ? Math.max(0, Math.min(base.length, input.selectionEnd)) : base.length;
    target[field] = base.slice(0, at) + item.text + base.slice(at);
    if (character && positive) NAICharacters.syncPositive(character);
    if (input) {
      input.value = target[field]; if (input.focus) input.focus();
      input.setSelectionRange(at + item.text.length, at + item.text.length); lastFocusedInput = input;
    }
    if (window.NAIDraft) { NAIDraft.mark(); if (!NAIDraft.flush()) toast('프롬프트를 저장하지 못했습니다.'); }
    return true;
  }
  ['focusin','select','selectionchange','keyup','pointerup','input'].forEach(function (event) { document.addEventListener(event, rememberFocus); });
  function stripHtml() {
    return '<div id="frequentWordsStrip" class="frequent-words-strip" aria-label="자주 쓰는 문구">' +
      '<button id="frequentWordsPrev" aria-label="이전 문구">‹</button><div id="frequentWordsItems" class="frequent-words-items"></div>' +
      '<button id="frequentWordsNext" aria-label="다음 문구">›</button>' +
      '<button id="addFrequentWord" aria-label="자주 쓰는 문구 등록" title="문구 등록">＋</button>' +
      '<button id="manageFrequentWords" aria-label="자주 쓰는 문구 수정·삭제" title="문구 수정·삭제">✎</button></div>';
  }
  function renderStrip(scope) {
    var items = q('#frequentWordsItems'); if (!items) return;
    var words = list(scope), pages = Math.max(1, Math.ceil(words.length / PAGE_SIZE));
    stripPages[scope] = Math.max(0, Math.min(stripPages[scope], pages - 1));
    items.innerHTML = '';
    words.slice(stripPages[scope] * PAGE_SIZE, (stripPages[scope] + 1) * PAGE_SIZE).forEach(function (item) {
      var button = document.createElement('button'); button.textContent = shortLabel(item.text);
      button.title = item.text; button.setAttribute('aria-label', item.text + ' 삽입'); button.dataset.wordId = item.id;
      button.onpointerdown = function (event) { rememberFocus(); event.preventDefault(); };
      button.onclick = function () { insert(scope, item.id); };
      button.oncontextmenu = function (event) { event.preventDefault(); openEditor(scope, item.id, false); };
      items.appendChild(button);
    });
    if (!words.length) { var hint = document.createElement('small'); hint.textContent = '자주 쓰는 문구'; items.appendChild(hint); }
    q('#frequentWordsPrev').disabled = stripPages[scope] === 0;
    q('#frequentWordsNext').disabled = stripPages[scope] >= pages - 1;
  }
  function bindStrip(scope) {
    if (!q('#frequentWordsStrip')) return;
    renderStrip(scope);
    q('#frequentWordsPrev').onclick = function () { stripPages[scope]--; renderStrip(scope); };
    q('#frequentWordsNext').onclick = function () { stripPages[scope]++; renderStrip(scope); };
    q('#addFrequentWord').onclick = function () { openEditor(scope, '', false); };
    q('#manageFrequentWords').onclick = function () { openManager(scope); };
  }
  function isOpen() { return !q('#frequentWordsModal').classList.contains('hidden'); }
  function close() { q('#frequentWordsModal').classList.add('hidden'); editingId = ''; }
  function refreshStrip() { if (state.activePanel === 1) renderStrip('main'); else if (state.activePanel === 2) renderStrip('characters'); }
  function renderManager() {
    editingId = ''; var words = list(managerScope), pages = Math.max(1, Math.ceil(words.length / MANAGER_PAGE_SIZE));
    managerPage = Math.max(0, Math.min(managerPage, pages - 1));
    q('#frequentWordsTitle').textContent = (managerScope === 'main' ? '메인' : '캐릭터') + ' · 자주 쓰는 문구';
    q('#frequentWordsBody').innerHTML = '';
    q('#frequentWordsBody').classList.remove('editor');
    words.slice(managerPage * MANAGER_PAGE_SIZE, (managerPage + 1) * MANAGER_PAGE_SIZE).forEach(function (item) {
      var button = document.createElement('button'); button.className = 'frequent-word-row'; button.textContent = item.text;
      button.onclick = function () { openEditor(managerScope, item.id, true); }; q('#frequentWordsBody').appendChild(button);
    });
    if (!words.length) q('#frequentWordsBody').innerHTML = '<p class="frequent-words-empty">등록된 문구가 없습니다.</p>';
    q('#frequentWordsPaging').classList.remove('hidden');
    q('#frequentWordsPage').textContent = (managerPage + 1) + ' / ' + pages;
    q('#frequentWordsPrevPage').disabled = managerPage === 0; q('#frequentWordsNextPage').disabled = managerPage >= pages - 1;
    q('#newFrequentWord').classList.remove('hidden');
  }
  function openManager(scope) { managerScope = scopeKey(scope); managerPage = 0; renderManager(); q('#frequentWordsModal').classList.remove('hidden'); }
  function openEditor(scope, wordId, fromManager) {
    managerScope = scopeKey(scope); var item = list(managerScope).find(function (word) { return word.id === wordId; });
    editingId = item ? item.id : ''; editorFromManager = fromManager;
    q('#frequentWordsTitle').textContent = editingId ? '자주 쓰는 문구 수정' : '자주 쓰는 문구 등록';
    q('#frequentWordsPaging').classList.add('hidden'); q('#newFrequentWord').classList.add('hidden');
    q('#frequentWordsBody').classList.add('editor');
    q('#frequentWordsBody').innerHTML = '<div class="frequent-word-editor"><textarea id="frequentWordText" maxlength="2000" aria-label="자주 쓰는 문구" placeholder="예: artist: 또는 -2::official art::"></textarea>' +
      '<div class="frequent-word-edit-actions"><button id="cancelFrequentWord" class="action">취소</button>' +
      (editingId ? '<button id="deleteFrequentWord" class="action danger">삭제</button>' : '') +
      '<button id="saveFrequentWord" class="action primary">저장</button></div></div>';
    q('#frequentWordText').value = item ? item.text : '';
    q('#cancelFrequentWord').onclick = function () { if (editorFromManager) renderManager(); else close(); };
    if (editingId) q('#deleteFrequentWord').onclick = function () { remove(managerScope, editingId); refreshStrip(); renderManager(); };
    q('#saveFrequentWord').onclick = function () { if (save(managerScope, q('#frequentWordText').value, editingId)) { refreshStrip(); renderManager(); } };
    q('#frequentWordsModal').classList.remove('hidden');
  }

  var oldRender = renderPanel, oldBind = bindPanel;
  renderPanel = function (number) {
    var html = oldRender(number);
    // The strip sits above the text box on every prompt screen.
    if (number === 1) return html.replace('class="prompt-layout"', 'class="prompt-layout frequent-main-layout"').replace('<div class="field">', stripHtml() + '<div class="field">');
    if (number === 2 && state.characters.length) {
      if (state.currentCharTab === 'positive') return html.replace(/<label class="character-prompt-block"><span>고정 프롬프트<\/span>(<textarea id="charFixedPrompt"[\s\S]*?<\/textarea>)<\/label>/,
        '<div class="character-prompt-block"><div class="character-fixed-heading"><span>고정 프롬프트</span>' + stripHtml() + '</div>$1</div>');
      return html.replace('class="field character-prompt-field"', 'class="field character-prompt-field frequent-negative-field"').replace('<textarea id="charNegativePrompt"', stripHtml() + '<textarea id="charNegativePrompt"');
    }
    return html;
  };
  bindPanel = function (number) { oldBind(number); if (number === 1) bindStrip('main'); else if (number === 2 && state.characters.length) bindStrip('characters'); };
  var oldBack = NAIApp.handleSystemBack;
  NAIApp.handleSystemBack = function () { if (isOpen()) { if (q('#frequentWordsBody').classList.contains('editor') && editorFromManager) renderManager(); else close(); return true; } return oldBack ? oldBack.call(this) : false; };
  q('#closeFrequentWords').onclick = close;
  q('#frequentWordsModal').addEventListener('click', function (event) { if (event.target.id === 'frequentWordsModal') close(); });
  q('#frequentWordsPrevPage').onclick = function () { managerPage--; renderManager(); };
  q('#frequentWordsNextPage').onclick = function () { managerPage++; renderManager(); };
  q('#newFrequentWord').onclick = function () { openEditor(managerScope, '', true); };
  q('#frequentWordsModal').classList.add('hidden');
  var source = state.frequentWords;
  try { var raw = AndroidNovelAI.loadFrequentWords(); var stored = raw && JSON.parse(raw); if (stored && stored.version === 1 && Array.isArray(stored.main) && Array.isArray(stored.characters)) source = stored; } catch (_) {}
  state.frequentWords = normalize(source); initialized = true; flush();
  window.NAIFrequentWords = {snapshot: snapshot, flush: flush, save: save, remove: remove, insert: insert, shortLabel: shortLabel, openManager: openManager, openEditor: openEditor, isOpen: isOpen, close: close};
}());
