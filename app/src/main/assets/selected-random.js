(function () {
  'use strict';
  var selectedText = '', lastCategory = 'outfits', lastGroups = Object.create(null);
  function q(s) { return document.querySelector(s); }
  function isOpen() { return !q('#selectedRandomModal').classList.contains('hidden'); }
  function clean(text) { return String(text || '').trim().replace(/^[,\s]+|[,\s]+$/g, ''); }
  function eligible(element) {
    return element && element.tagName === 'TEXTAREA' && element.id !== 'selectedRandomPrompt' && element.isConnected !== false;
  }
  function readSelection() {
    var input = document.activeElement;
    if (eligible(input) && typeof input.selectionStart === 'number') {
      return clean(input.value.slice(input.selectionStart, input.selectionEnd));
    }
    var selection = window.getSelection && window.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) return '';
    var node = selection.getRangeAt(0).commonAncestorContainer;
    var element = node.nodeType === 1 ? node : node.parentElement;
    if (!element || !element.closest || !element.closest('.auto-preview-category-row, #autoPreviewFullText, .history-prompt-block, .archive-prompt-block')) return '';
    return clean(selection.toString());
  }
  function positionAction() {
    var viewport = window.visualViewport;
    var bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
    q('#selectedRandomAction').style.top = Math.max(8, bottom - (viewport && viewport.height < window.innerHeight - 100 ? 48 : 104)) + 'px';
  }
  function updateSelection() {
    if (isOpen()) return;
    if (document.activeElement === q('#selectedRandomAction')) return;
    selectedText = readSelection();
    q('#selectedRandomAction').classList.toggle('hidden', !selectedText);
    if (selectedText) positionAction();
  }
  function renderGroups(preferred) {
    var category = q('#selectedRandomCategory').value, select = q('#selectedRandomGroup');
    var groups = NAIAutoUI.libraryGroups(category); select.innerHTML = '';
    groups.forEach(function (group) {
      var option = document.createElement('option'); option.value = group.id;
      option.textContent = group.name + ' · ' + group.entries.length + '개' + (group.enabled ? '' : ' · 사용 안 함'); select.appendChild(option);
    });
    var option = document.createElement('option'); option.value = '__new__'; option.textContent = '＋ 새 그룹'; select.appendChild(option);
    select.value = groups.some(function (group) { return group.id === preferred; }) ? preferred : (groups.find(function (group) { return group.enabled && !group.builtin; }) || groups.find(function (group) { return group.enabled; }) || groups[0] || {id:'__new__'}).id;
    groupChanged();
    q('#selectedRandomCopyrightField').classList.toggle('hidden', category !== 'characters');
  }
  function groupChanged() {
    q('#selectedRandomNewGroupField').classList.toggle('hidden', q('#selectedRandomGroup').value !== '__new__');
  }
  function open(text) {
    text = clean(text || selectedText); if (!text) { toast('추가할 단어들을 먼저 선택해 주세요.'); return false; }
    q('#selectedRandomPrompt').value = text;
    q('#selectedRandomCategory').value = lastCategory;
    q('#selectedRandomCopyright').value = ''; q('#selectedRandomNewGroup').value = '';
    renderGroups(lastGroups[lastCategory]);
    q('#selectedRandomAction').classList.add('hidden');
    var active = document.activeElement; if (active && active.blur) active.blur();
    q('#selectedRandomModal').classList.remove('hidden');
    return true;
  }
  function close() { q('#selectedRandomModal').classList.add('hidden'); q('#selectedRandomAction').classList.add('hidden'); selectedText = ''; }
  function add() {
    var category = q('#selectedRandomCategory').value, groupId = q('#selectedRandomGroup').value;
    var text = clean(q('#selectedRandomPrompt').value), work = q('#selectedRandomCopyright').value.trim();
    if (!text) { toast('추가할 프롬프트를 입력해 주세요.'); return; }
    if (text.length > 500) { toast('한 항목은 500자까지 추가할 수 있습니다. 선택 범위를 줄여 주세요.'); return; }
    if (work.length > 120) { toast('작품명은 120자까지 입력할 수 있습니다.'); return; }
    var beforeLibrary = JSON.parse(JSON.stringify(state.autoLibrary)), beforeSettings = JSON.parse(JSON.stringify(state.autoSettings));
    if (groupId === '__new__') {
      var name = q('#selectedRandomNewGroup').value.trim();
      if (!name) { toast('새 그룹 이름을 입력해 주세요.'); return; }
      if (state.autoLibrary.groups[category].length >= 100) { toast('분류별 그룹은 최대 100개입니다.'); return; }
      groupId = NAIAutoUI.addGroup(category, name, true).id;
    }
    var result = NAIAutoUI.appendRandomPrompt(category, groupId, text, category === 'characters' ? work : '');
    if (!result.saved || !result.added) {
      state.autoLibrary = beforeLibrary; state.autoSettings = beforeSettings;
      if (result.duplicates) toast('이 그룹에 같은 항목이 이미 있습니다.');
      else if (result.excluded) toast('이 항목은 추가할 수 없습니다.');
      else toast('저장하지 못했습니다. 다시 시도해 주세요.');
      return;
    }
    lastCategory = category; lastGroups[category] = groupId;
    close(); toast('선택한 단어들을 랜덤 목록의 한 항목으로 추가했습니다.');
  }
  q('#selectedRandomAction').onpointerdown = function (event) { event.preventDefault(); };
  q('#selectedRandomAction').onclick = function () { open(selectedText); };
  q('#closeSelectedRandom').onclick = close; q('#saveSelectedRandom').onclick = add;
  q('#selectedRandomCategory').onchange = function () { renderGroups(lastGroups[this.value]); };
  q('#selectedRandomGroup').onchange = groupChanged;
  q('#selectedRandomModal').addEventListener('click', function (event) { if (event.target === this) close(); });
  ['selectionchange','select','keyup','pointerup','touchend','input','focusin'].forEach(function (event) { document.addEventListener(event, updateSelection); });
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', positionAction); window.visualViewport.addEventListener('scroll', positionAction); }
  var oldBack = NAIApp.handleSystemBack;
  NAIApp.handleSystemBack = function () { if (isOpen()) { close(); return true; } return oldBack ? oldBack.call(this) : false; };
  q('#selectedRandomModal').classList.add('hidden');
  window.NAISelectedRandom = {open:open,close:close,isOpen:isOpen,readSelection:readSelection,updateSelection:updateSelection};
}());
