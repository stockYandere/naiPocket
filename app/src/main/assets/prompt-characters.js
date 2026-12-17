(function () {
  'use strict';
  var PAGE_SIZE = 6, candidates = [], page = 0, lastGroup = '', collectionScopes = null, scopeSelections = Object.create(null);
  function q(selector) { return document.querySelector(selector); }
  function canonical(value) {
    return String(value || '').trim().normalize('NFC').replace(/\\([()])/g, '$1')
      .replace(/\s+/g, '_').replace(/_*\(/g, '_(');
  }
  function identity(value) { return NAIAutoUI.characterIdentity(canonical(value)); }
  function tokens(text) {
    var result = [], start = 0, depth = 0;
    text = String(text || '').replace(/\\([()])/g, '$1');
    for (var i = 0; i < text.length; i++) {
      var c = text.charAt(i);
      if (c === '(') depth++;
      else if (c === ')') depth = Math.max(0, depth - 1);
      if ((c === ',' && depth === 0) || c === '\n' || c === '\r') {
        result.push(text.slice(start, i)); start = i + 1;
        if (c !== ',') depth = 0;
      }
    }
    result.push(text.slice(start)); return result;
  }
  function unwrap(text) {
    text = text.trim().replace(/^[{\[]+|[}\]]+$/g, '').trim()
      .replace(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)\s*::\s*/, '')
      .replace(/(?:::)+\s*$/, '').trim().replace(/^[{\[]+|[}\]]+$/g, '').trim();
    // An outer emphasis pair encloses the whole tag, including its copyright pair.
    while (text.charAt(0) === '(' && /\)\)$/.test(text)) {
      var depth = 0, whole = true;
      for (var i = 0; i < text.length - 1; i++) {
        if (text.charAt(i) === '(') depth++;
        else if (text.charAt(i) === ')') depth--;
        if (depth === 0) { whole = false; break; }
      }
      if (!whole) break;
      text = text.slice(1, -1).trim();
    }
    return text.replace(/^character\s*:\s*/i, '').trim();
  }
  function qualification(prompt) {
    var depth = 0, start = -1, end = -1;
    for (var i = 0; i < prompt.length; i++) {
      if (prompt.charAt(i) === '(') { if (depth === 0) start = i; depth++; }
      else if (prompt.charAt(i) === ')') { if (!depth) return null; depth--; if (!depth) end = i; }
    }
    if (depth || start < 1 || end !== prompt.length - 1) return null;
    var name = prompt.slice(0, start).replace(/_$/, ''), work = prompt.slice(start + 1, end);
    return name && work ? {name: name, work: work} : null;
  }
  function buildCatalog() {
    var catalog = Object.create(null);
    // One local index per operation; every prompt token uses a constant-time lookup.
    NAIAutoUI.characterCatalog().forEach(function (entry) {
      var k = identity(entry.prompt), old = catalog[k], qualified = qualification(canonical(entry.prompt));
      var score = (qualified ? 2 : 0) + (entry.copyright ? 1 : 0);
      if (!old || score > old.score) catalog[k] = {prompt: entry.prompt, copyright: entry.copyright || '', score: score};
    });
    return catalog;
  }
  function extract(texts, archiveCatalog, allTags) {
    var result = [], seen = Object.create(null), catalog = archiveCatalog || buildCatalog();
    (Array.isArray(texts) ? texts : [texts]).forEach(function (text) {
      tokens(text).forEach(function (token) {
        var explicit = /^(?:[\[{ ]*)character\s*:/i.test(token);
        token = unwrap(token);
        if (archiveCatalog) token = token.replace(/[ _]*\(cosplay\)$/i, '').trim();
        if (!token || /^(?:artist|style|lora|embedding|creator|copyright)\s*:/i.test(token)) return;
        var prompt = canonical(token), known = catalog[identity(prompt)], qualified = qualification(prompt);
        if (allTags) allTags.add(identity(prompt));
        if (!known && !(archiveCatalog && explicit) && (!qualified || /^(?:style|medium|cosplay|cosplayer|artist|place)$/i.test(qualified.work))) return;
        if (known) prompt = known.prompt;
        var work = known ? known.copyright : qualified ? qualified.work.replace(/_/g, ' ') : '';
        if (prompt.length > 500 || work.length > 120 || (!archiveCatalog && NAICharacterExclusions.isExcluded(prompt))) return;
        var k = identity(prompt); if (seen[k]) return; seen[k] = true;
        result.push({prompt: prompt, copyright: work, known: !!known, selected: !!known});
      });
    });
    return result;
  }
  function promptTexts(scope) {
    if (scope === 'main') return [state.mainPositive, state.mainNegative];
    var character = state.characters[state.currentCharacterIndex];
    return character ? [character.fixedPrompt, character.randomPrompt, character.negative] : [];
  }
  function selectedGroup() { return NAIAutoUI.libraryGroups('characters').find(function (g) { return g.id === q('#collectedCharacterGroup').value; }); }
  function updateSummary() {
    var selected = candidates.filter(function (entry) { return entry.selected; }).length;
    q('#collectedCharacterSummary').textContent = candidates.length + '개 발견 · ' + selected + '개 선택';
    q('#collectedCharacterAll').checked = candidates.length > 0 && selected === candidates.length;
    q('#collectedCharacterAll').disabled = !candidates.length;
    q('#addCollectedCharacters').disabled = !selected;
  }
  function renderRows() {
    var rows = q('#collectedCharacterRows'); rows.innerHTML = '';
    var g = selectedGroup(), existing = Object.create(null);
    if (g) g.entries.forEach(function (entry) { existing[identity(entry.prompt)] = true; });
    var pages = Math.max(1, Math.ceil(candidates.length / PAGE_SIZE));
    page = Math.max(0, Math.min(page, pages - 1));
    candidates.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).forEach(function (entry) {
      var row = document.createElement('label'); row.className = 'collected-character-row';
      var check = document.createElement('input'); check.type = 'checkbox'; check.checked = entry.selected;
      check.setAttribute('aria-label', entry.prompt + ' 추가 선택');
      check.onchange = function () { entry.selected = check.checked; updateSummary(); };
      var detail = document.createElement('span'), name = document.createElement('b'), info = document.createElement('small');
      name.textContent = entry.prompt;
      info.textContent = (entry.copyright || '저작권 정보 없음') + (existing[identity(entry.prompt)] ? ' · 이미 있음' : entry.known ? '' : ' · 확인 필요');
      detail.appendChild(name); detail.appendChild(info); row.appendChild(check); row.appendChild(detail); rows.appendChild(row);
    });
    if (!candidates.length) rows.innerHTML = '<p class="collected-character-empty">캐릭터 태그를 찾지 못했습니다.<br>예: eternity_(reverse:1999)<br>처음 보는 이름(저작권) 표기도 후보로 찾습니다.</p>';
    q('#collectedCharacterPage').textContent = (page + 1) + ' / ' + pages;
    q('#collectedCharacterPrev').disabled = page === 0; q('#collectedCharacterNext').disabled = page === pages - 1;
    updateSummary();
  }
  function renderGroups(preferred) {
    var select = q('#collectedCharacterGroup'), groups = NAIAutoUI.libraryGroups('characters'); select.innerHTML = '';
    groups.forEach(function (g) {
      var option = document.createElement('option'); option.value = g.id;
      option.textContent = g.name + ' · ' + g.entries.length + '개' + (g.enabled ? '' : ' · 사용 안 함'); select.appendChild(option);
    });
    var option = document.createElement('option'); option.value = '__new__'; option.textContent = '＋ 새 캐릭터 그룹'; select.appendChild(option);
    select.value = groups.some(function (g) { return g.id === preferred; }) ? preferred : (groups.find(function (g) { return g.enabled; }) || groups[0] || {id: '__new__'}).id;
    groupChanged();
  }
  function groupChanged() {
    var create = q('#collectedCharacterGroup').value === '__new__';
    q('#newCollectedGroupName').classList.toggle('hidden', !create);
    renderRows();
  }
  function open(scope) {
    collectionScopes = null; scopeSelections = Object.create(null);
    q('#collectedCharacterScopes').classList.add('hidden');
    q('.collect-characters-card').classList.remove('set-scope');
    candidates = extract(promptTexts(scope)); page = 0; q('#newCollectedGroupName').value = '';
    q('#collectCharactersHint').textContent = scope === 'main' ? '메인 긍정·부정에서 찾은 후보입니다.' : '현재 캐릭터의 고정·랜덤·부정에서 찾은 후보입니다.';
    renderGroups(lastGroup); q('#collectCharactersModal').classList.remove('hidden');
  }
  function selectScope(index) {
    if (!collectionScopes || !collectionScopes[index]) return;
    candidates.forEach(function (entry) { scopeSelections[identity(entry.prompt)] = entry.selected; });
    var scope = collectionScopes[index];
    candidates = extract(scope.texts).map(function (entry) {
      var k = identity(entry.prompt);
      if (Object.prototype.hasOwnProperty.call(scopeSelections, k)) entry.selected = scopeSelections[k];
      return entry;
    });
    page = 0; q('#collectCharactersHint').textContent = scope.hint;
    if(!window.NAIUX||!collectionScopes||collectionScopes.length>1){
    q('#collectedCharacterCurrent').classList.toggle('active', index === 0);
    q('#collectedCharacterWholeSet').classList.toggle('active', index === 1);
    q('#collectedCharacterCurrent').setAttribute('aria-pressed', String(index === 0));
    q('#collectedCharacterWholeSet').setAttribute('aria-pressed', String(index === 1));
    }
    renderRows();
  }
  function openPromptSet() {
    var sources = window.NAIPromptSet && NAIPromptSet.collectionSources();
    if (!sources || !sources.length) { toast('프롬프트 세트가 없습니다.'); return; }
    collectionScopes = sources; scopeSelections = Object.create(null); candidates = [];
    q('#collectedCharacterScopes').classList.remove('hidden');
    q('.collect-characters-card').classList.add('set-scope');
    q('#newCollectedGroupName').value = '';
    if(window.NAIUX)NAIUX.renderScope(q('#collectedCharacterScopes'),function(){collectionScopes=NAIPromptSet.collectionSources();selectScope(0);});
    selectScope(0); renderGroups(lastGroup); q('#collectCharactersModal').classList.remove('hidden');
  }
  function close() { q('#collectCharactersModal').classList.add('hidden'); collectionScopes = null; scopeSelections = Object.create(null); }
  function isOpen() { return !q('#collectCharactersModal').classList.contains('hidden'); }
  function addSelected() {
    var incoming = candidates.filter(function (entry) { return entry.selected; }); if (!incoming.length) return;
    var groupId = q('#collectedCharacterGroup').value;
    if (groupId === '__new__') {
      var name = q('#newCollectedGroupName').value.trim();
      if (!name) { toast('새 그룹 이름을 입력해 주세요.'); return; }
      if (state.autoLibrary.groups.characters.length >= 100) { toast('캐릭터 그룹은 100개까지 만들 수 있습니다.'); return; }
      groupId = NAIAutoUI.addGroup('characters', name).id; renderGroups(groupId);
    }
    var result = NAIAutoUI.appendCharacterTags(groupId, incoming); lastGroup = groupId;
    if (!result.saved) { toast('그룹 추가를 저장하지 못했습니다. 다시 추가를 눌러 주세요.'); renderRows(); return; }
    close(); toast('캐릭터 ' + result.added + '개 추가 · 중복 ' + result.duplicates + '개 제외' + (result.excluded ? ' · 제외 ' + result.excluded + '개' : ''));
  }
  var oldRender = renderPanel, oldBind = bindPanel;
  renderPanel = function (number) {
    var output = oldRender(number);
    if (number === 1 || (number === 2 && state.characters.length)) {
      output = output.replace(/<div class="tabs">([\s\S]*?)<\/div>/, '<div class="tabs prompt-character-tabs">$1<button id="collectPromptCharacters" class="prompt-character-trigger" title="프롬프트의 캐릭터를 그룹에 추가">그룹에 추가</button></div>');
    }
    return output;
  };
  bindPanel = function (number) { oldBind(number); if (number === 1 || (number === 2 && state.characters.length)) q('#collectPromptCharacters').onclick = function () { open(number === 1 ? 'main' : 'characters'); }; };
  var oldBack = NAIApp.handleSystemBack;
  NAIApp.handleSystemBack = function () { if (isOpen()) { close(); return true; } return oldBack ? oldBack.call(this) : false; };
  q('#closeCollectCharacters').onclick = close;
  q('#collectedCharacterCurrent').onclick = function () { selectScope(0); };
  q('#collectedCharacterWholeSet').onclick = function () { selectScope(1); };
  q('#collectedCharacterGroup').onchange = groupChanged;
  q('#collectedCharacterAll').onchange = function () { var checked = q('#collectedCharacterAll').checked; candidates.forEach(function (entry) { entry.selected = checked; }); renderRows(); };
  q('#collectedCharacterPrev').onclick = function () { page--; renderRows(); };
  q('#collectedCharacterNext').onclick = function () { page++; renderRows(); };
  q('#addCollectedCharacters').onclick = addSelected;
  q('#collectCharactersModal').addEventListener('click', function (event) { if (event.target.id === 'collectCharactersModal') close(); });
  q('#collectCharactersModal').classList.add('hidden');
  window.NAIPromptCharacters = {buildCatalog: buildCatalog, extract: extract, promptTexts: promptTexts, open: open, openPromptSet: openPromptSet, close: close, isOpen: isOpen};
}());
