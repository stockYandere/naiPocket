(function () {
  'use strict';

  var TYPES = ['characters', 'styles', 'custom'];
  var activeType = 'characters';
  var editingId = '';
  var pickerCallback = null, listPage=0, listSearch='';

  function query(selector, root) {
    return (root || document).querySelector(selector);
  }

  function all(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function html(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function clamp(value, min, max) {
    var number = Number(value);
    if (!Number.isFinite(number)) return min;
    return Math.max(min, Math.min(max, number));
  }

  function newId(type) {
    return 'preset_' + type + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function cleanText(value, length) {
    return String(value == null ? '' : value).slice(0, length);
  }

  function normalizeCharacter(value) {
    value = value && typeof value === 'object' ? value : {};
    return {
      id: cleanText(value.id || newId('character'), 100),
      name: cleanText(value.name || '이름 없는 캐릭터', 80),
      positive: cleanText(value.positive, 3000),
      negative: cleanText(value.negative, 3000)
    };
  }

  function normalizeStyle(value) {
    value = value && typeof value === 'object' ? value : {};
    var width = Math.round(clamp(value.width, 64, 2048));
    var height = Math.round(clamp(value.height, 64, 2048));
    if (!width || !height || width % 64 || height % 64 || width * height > 3145728) {
      width = 832;
      height = 1216;
    }
    return {
      id: cleanText(value.id || newId('style'), 100),
      name: cleanText(value.name || '이름 없는 그림체', 80),
      mainPositive: cleanText(value.mainPositive, 5000),
      mainNegative: cleanText(value.mainNegative, 5000),
      model: ['NovelAI V5 Full', 'NovelAI V5 Curated', 'NovelAI V4.5 Full'].indexOf(value.model) >= 0
        ? value.model : 'NovelAI V5 Full',
      sampler: cleanText(value.sampler || 'k_euler_ancestral', 80),
      width: width,
      height: height,
      steps: Math.round(clamp(value.steps == null ? 23 : value.steps, 1, 50)),
      scale: Number(clamp(value.scale == null ? 7 : value.scale, 0, 10).toFixed(1))
    };
  }

  function normalizeCustom(value) {
    value = value && typeof value === 'object' ? value : {};
    var targets = ['mainPositive', 'mainNegative', 'characterPositive', 'characterNegative'];
    return {
      id: cleanText(value.id || newId('custom'), 100),
      name: cleanText(value.name || '이름 없는 사용자 프리셋', 80),
      prompt: cleanText(value.prompt, 5000),
      target: targets.indexOf(value.target) >= 0 ? value.target : 'mainPositive'
    };
  }

  function normalizeState() {
    var source = state.presets && typeof state.presets === 'object' ? state.presets : {};
    state.presets = {
      characters: (Array.isArray(source.characters) ? source.characters : []).slice(0, 200).map(normalizeCharacter),
      styles: (Array.isArray(source.styles) ? source.styles : []).slice(0, 100).map(normalizeStyle),
      custom: (Array.isArray(source.custom) ? source.custom : []).slice(0, 200).map(normalizeCustom)
    };
    return state.presets;
  }

  function typeLabel(type) {
    if (type === 'styles') return '그림체·설정';
    if (type === 'custom') return '사용자';
    return '캐릭터';
  }

  function targetLabel(target) {
    return ({
      mainPositive: '메인 긍정',
      mainNegative: '메인 부정',
      characterPositive: '캐릭터 긍정',
      characterNegative: '캐릭터 부정'
    })[target] || '메인 긍정';
  }

  function findCharacter(id) {
    return normalizeState().characters.find(function (preset) { return preset.id === String(id || ''); }) || null;
  }

  function combine(base, extra) {
    base = String(base || '').trim().replace(/,\s*$/, '');
    extra = String(extra || '').trim().replace(/^\s*,\s*/, '');
    if (!base) return extra;
    if (!extra) return base;
    return base + ', ' + extra;
  }

  function resolveCharacter(character) {
    var value = character && typeof character === 'object' ? character : {};
    var live = findCharacter(value.presetId);
    return {
      id: String(value.presetId || ''),
      name: live ? live.name : String(value.presetName || ''),
      positive: live ? live.positive : String(value.presetPositive || ''),
      negative: live ? live.negative : String(value.presetNegative || '')
    };
  }

  function markSaved(type, id, presetChanged) {
    if (window.NAIDraft) {
      NAIDraft.mark();
      NAIDraft.flush();
    }
    if (presetChanged !== false && window.NAILyricSequence && NAILyricSequence.onPresetChange) {
      NAILyricSequence.onPresetChange(type, id);
    }
  }

  function summary(item, type) {
    var value = '';
    if (type === 'characters') value = item.positive;
    if (type === 'styles') value = item.model + ' · ' + item.width + '×' + item.height + ' · Steps ' + item.steps;
    if (type === 'custom') value = targetLabel(item.target) + ' · ' + item.prompt;
    value = String(value || '').replace(/\s+/g, ' ').trim();
    return value || '내용 없음';
  }

  function currentList() {
    return normalizeState()[activeType];
  }

  function setTabsVisible(visible) {
    query('#presetTabs').classList.toggle('hidden', !visible);
  }

  function renderList() {
    editingId = '';
    var list = currentList().filter(function(item){return !listSearch||(item.name+' '+summary(item,activeType)).toLowerCase().indexOf(listSearch.toLowerCase())>=0;});
    var pages=Math.max(1,Math.ceil(list.length/6));listPage=Math.max(0,Math.min(listPage,pages-1));
    var body = query('#presetBody');
    var footer = query('#presetFooter');
    var chooser = typeof pickerCallback === 'function';
    query('#presetModalTitle').textContent = chooser ? typeLabel(activeType)+' 프리셋 선택' : '프리셋';
    query('#presetModalHint').textContent = chooser
      ? '선택한 프리셋을 편집 중인 대상에 적용합니다.'
      : typeLabel(activeType) + ' 프리셋 ' + list.length + '개';
    setTabsVisible(!chooser);
    all('[data-preset-tab]').forEach(function (button) {
      button.classList.toggle('active', button.dataset.presetTab === activeType);
    });
    if (!list.length) {
      body.innerHTML = '<div class="preset-empty"><strong>저장된 ' + typeLabel(activeType) +
        ' 프리셋이 없습니다.</strong><small>아래 버튼으로 첫 프리셋을 만들어 주세요.</small></div>';
    } else {
      body.innerHTML = '<div class="preset-list">' + list.slice(listPage*6,listPage*6+6).map(function (item) {
        return '<section class="preset-row"><div class="preset-row-text"><strong>' + html(item.name) +
          '</strong><small>' + html(summary(item, activeType)) + '</small></div><div class="preset-row-actions">' +
          '<button class="preset-use" data-use-preset="' + html(item.id) + '">' +
          (chooser ? '선택' : '사용') + '</button><button data-edit-preset="' + html(item.id) +
          '">수정</button><button class="preset-delete" data-delete-preset="' + html(item.id) +
          '">삭제</button></div></section>';
      }).join('') + '</div>';
    }
    footer.className = 'preset-footer';
    footer.innerHTML = '<div class="ux-pages"><button id="presetListPrev">이전</button><span>'+(listPage+1)+' / '+pages+'</span><button id="presetListNext">다음</button></div><button id="newPreset" class="action primary">새 ' + typeLabel(activeType) + ' 프리셋</button>';
    bindList();
    query('#presetListPrev').disabled=!listPage;query('#presetListNext').disabled=listPage>=pages-1;query('#presetListPrev').onclick=function(){listPage--;renderList();};query('#presetListNext').onclick=function(){listPage++;renderList();};
    query('#presetListSearch').classList.remove('hidden');
  }

  function option(value, current, label) {
    return '<option value="' + html(value) + '"' + (String(value) === String(current) ? ' selected' : '') +
      '>' + html(label || value) + '</option>';
  }

  function editorDefaults(type) {
    if (type === 'characters') {
      var character = Array.isArray(state.characters) && state.characters[state.currentCharacterIndex] || {};
      return normalizeCharacter({
        id: newId('character'),
        name: '',
        positive: character.fixedPrompt || character.positive || '',
        negative: character.negative || ''
      });
    }
    if (type === 'styles') {
      return normalizeStyle({
        id: newId('style'), name: '', mainPositive: state.mainPositive, mainNegative: state.mainNegative,
        model: state.model, sampler: state.sampler, width: state.width, height: state.height,
        steps: state.steps, scale: state.scale
      });
    }
    return normalizeCustom({ id: newId('custom'), name: '', prompt: '', target: 'mainPositive' });
  }

  function renderEditor(id) {
    query('#presetListSearch').classList.add('hidden');
    var existing = currentList().find(function (item) { return item.id === id; });
    var item = existing || editorDefaults(activeType);
    editingId = existing ? existing.id : '';
    var body = query('#presetBody');
    query('#presetModalTitle').textContent = (existing ? '프리셋 수정' : '새 프리셋') + ' · ' + typeLabel(activeType);
    query('#presetModalHint').textContent = activeType === 'styles'
      ? '그림체 프롬프트와 생성 설정을 한 번에 저장합니다.'
      : (activeType === 'characters' ? '캐릭터 이름과 고정 특징을 저장합니다.' : '원하는 위치에 덧붙일 프롬프트를 저장합니다.');
    setTabsVisible(false);
    var form = '<div class="preset-form"><label>프리셋 이름<input id="presetName" maxlength="80" value="' +
      html(item.name === '이름 없는 캐릭터' || item.name === '이름 없는 그림체' || item.name === '이름 없는 사용자 프리셋' ? '' : item.name) +
      '" placeholder="이름"></label>';
    if (activeType === 'characters') {
      form += '<label>캐릭터 특징<textarea id="presetPositive" maxlength="3000" placeholder="외형·머리·눈·기본 의상">' +
        html(item.positive) + '</textarea></label><label>캐릭터 부정 프롬프트<textarea id="presetNegative" maxlength="3000" placeholder="캐릭터별 제외 요소">' +
        html(item.negative) + '</textarea></label>';
    } else if (activeType === 'styles') {
      form += '<label>그림체·메인 긍정<textarea id="presetMainPositive" maxlength="5000">' + html(item.mainPositive) +
        '</textarea></label><label>메인 부정<textarea id="presetMainNegative" maxlength="5000">' + html(item.mainNegative) +
        '</textarea></label><div class="preset-form-grid"><label>모델<select id="presetModel">' +
        option('NovelAI V5 Full', item.model) + option('NovelAI V5 Curated', item.model) + option('NovelAI V4.5 Full', item.model) +
        '</select></label><label>샘플러<select id="presetSampler">' + samplerOptions(item.sampler) +
        '</select></label><label>해상도<select id="presetResolution">' + resolutionOptions(item.width + 'x' + item.height) +
        '</select></label><label>Steps<input id="presetSteps" type="number" min="1" max="50" value="' + item.steps +
        '"></label><label>Guidance<input id="presetScale" type="number" min="0" max="10" step="0.1" value="' + item.scale +
        '"></label></div>';
    } else {
      form += '<label>적용 위치<select id="presetTarget">' + option('mainPositive', item.target, '메인 긍정') +
        option('mainNegative', item.target, '메인 부정') + option('characterPositive', item.target, '캐릭터 긍정') +
        option('characterNegative', item.target, '캐릭터 부정') +
        '</select></label><label>추가할 프롬프트<textarea id="presetPrompt" maxlength="5000" placeholder="적용할 때 기존 내용 뒤에 추가됩니다.">' +
        html(item.prompt) + '</textarea></label>';
    }
    body.innerHTML = form + '</div>';
    var footer = query('#presetFooter');
    footer.className = 'preset-footer editing';
    footer.innerHTML = '<button id="cancelPresetEdit" class="action">취소</button><button id="savePreset" class="action primary">저장</button>';
    query('#cancelPresetEdit').onclick = renderList;
    query('#savePreset').onclick = saveEditor;
  }

  function samplerOptions(current) {
    var samplers = window.NAISettings && Array.isArray(NAISettings.samplers)
      ? NAISettings.samplers : [{ value: 'k_euler_ancestral', label: 'Euler Ancestral' }];
    return samplers.map(function (item) { return option(item.value, current, item.label); }).join('');
  }

  function resolutionOptions(current) {
    var values = [
      ['832x1216', '세로 832 × 1216'], ['1216x832', '가로 1216 × 832'],
      ['1024x1024', '정사각형 1024 × 1024'], ['1536x1024', 'Large 가로 1536 × 1024'],
      ['1024x1536', 'Large 세로 1024 × 1536'], ['1472x1472', 'Large 정사각형 1472 × 1472']
    ];
    if (!values.some(function (item) { return item[0] === current; })) values.push([current, current]);
    return values.map(function (item) { return option(item[0], current, item[1]); }).join('');
  }

  function saveEditor() {
    var name = query('#presetName').value.trim();
    if (!name) {
      toast('프리셋 이름을 입력해 주세요.');
      return;
    }
    var item;
    if (activeType === 'characters') {
      var positive = query('#presetPositive').value.trim();
      if (!positive) {
        toast('캐릭터 특징을 입력해 주세요.');
        return;
      }
      item = normalizeCharacter({ id: editingId || newId('character'), name: name, positive: positive, negative: query('#presetNegative').value });
    } else if (activeType === 'styles') {
      var mainPositive = query('#presetMainPositive').value.trim();
      if (!mainPositive) {
        toast('그림체·메인 긍정 프롬프트를 입력해 주세요.');
        return;
      }
      var parts = query('#presetResolution').value.split('x').map(Number);
      item = normalizeStyle({
        id: editingId || newId('style'), name: name, mainPositive: mainPositive,
        mainNegative: query('#presetMainNegative').value, model: query('#presetModel').value,
        sampler: query('#presetSampler').value, width: parts[0], height: parts[1],
        steps: query('#presetSteps').value, scale: query('#presetScale').value
      });
    } else {
      var prompt = query('#presetPrompt').value.trim();
      if (!prompt) {
        toast('추가할 프롬프트를 입력해 주세요.');
        return;
      }
      item = normalizeCustom({ id: editingId || newId('custom'), name: name, prompt: prompt, target: query('#presetTarget').value });
    }
    var list = currentList();
    var index = list.findIndex(function (value) { return value.id === editingId; });
    if (index >= 0) list[index] = item;
    else list.unshift(item);
    markSaved(activeType, item.id);
    toast('프리셋을 저장했습니다.');
    renderList();
  }

  function appendPrompt(current, addition) {
    return combine(current, addition);
  }

  function ensureCurrentCharacter() {
    if (!Array.isArray(state.characters)) state.characters = [];
    if (!state.characters.length) {
      state.characters.push({
        positive: '', fixedPrompt: '', randomPrompt: '', randomEnabled: false,
        randomCategories: [], randomSequentialCategories: [], negative: '', x: 0.5, y: 0.5
      });
      state.currentCharacterIndex = 0;
    }
    return state.characters[Math.max(0, Math.min(state.currentCharacterIndex, state.characters.length - 1))];
  }

  function applyGlobalCharacter(item) {
    var character = ensureCurrentCharacter();
    character.fixedPrompt = item.positive;
    character.negative = item.negative;
    character.positive = window.NAICharacters
      ? NAICharacters.composePositive(character) : combine(character.fixedPrompt, character.randomPrompt);
    markSaved('characters', item.id, false);
    toast(item.name + ' 캐릭터 프리셋을 적용했습니다.');
  }

  function applyStyle(item) {
    state.mainPositive = item.mainPositive;
    state.mainNegative = item.mainNegative;
    state.model = item.model;
    state.sampler = item.sampler;
    state.width = item.width;
    state.height = item.height;
    state.steps = item.steps;
    state.scale = item.scale;
    markSaved('styles', item.id, false);
    if (window.updateAnlasEstimate) updateAnlasEstimate();
    toast(item.name + ' 그림체·설정을 적용했습니다.');
  }

  function applyCustom(item) {
    if (item.target === 'mainPositive') state.mainPositive = appendPrompt(state.mainPositive, item.prompt);
    if (item.target === 'mainNegative') state.mainNegative = appendPrompt(state.mainNegative, item.prompt);
    if (item.target === 'characterPositive') {
      var positiveCharacter = ensureCurrentCharacter();
      positiveCharacter.fixedPrompt = appendPrompt(positiveCharacter.fixedPrompt || positiveCharacter.positive, item.prompt);
      positiveCharacter.positive = window.NAICharacters
        ? NAICharacters.composePositive(positiveCharacter) : combine(positiveCharacter.fixedPrompt, positiveCharacter.randomPrompt);
    }
    if (item.target === 'characterNegative') {
      var negativeCharacter = ensureCurrentCharacter();
      negativeCharacter.negative = appendPrompt(negativeCharacter.negative, item.prompt);
    }
    markSaved('custom', item.id, false);
    toast(item.name + ' 프리셋을 추가했습니다.');
  }

  function usePreset(id) {
    var item = currentList().find(function (value) { return value.id === id; });
    if (!item) return;
    if (typeof pickerCallback === 'function') {
      var callback = pickerCallback;
      close();
      callback(Object.assign({}, item));
      return;
    }
    if (activeType === 'characters') applyGlobalCharacter(item);
    else if (activeType === 'styles') applyStyle(item);
    else applyCustom(item);
    close();
    if (state.activePanel >= 1 && state.activePanel <= 3) openPanel(state.activePanel);
  }

  function deletePreset(id) {
    var list = currentList();
    var item = list.find(function (value) { return value.id === id; });
    if (!item || !confirm('“' + item.name + '” 프리셋을 삭제할까요?')) return;
    var index = list.indexOf(item);
    list.splice(index, 1);
    markSaved(activeType, id);
    toast('프리셋을 삭제했습니다. 기존 가사에는 마지막 저장값이 유지됩니다.');
    renderList();
  }

  function bindList() {
    all('[data-use-preset]', query('#presetBody')).forEach(function (button) {
      button.onclick = function () { usePreset(button.dataset.usePreset); };
    });
    all('[data-edit-preset]', query('#presetBody')).forEach(function (button) {
      button.onclick = function () { renderEditor(button.dataset.editPreset); };
    });
    all('[data-delete-preset]', query('#presetBody')).forEach(function (button) {
      button.onclick = function () { deletePreset(button.dataset.deletePreset); };
    });
    query('#newPreset').onclick = function () { renderEditor(''); };
  }

  function open(type, callback) {
    normalizeState();
    activeType = TYPES.indexOf(type) >= 0 ? type : 'characters';
    listPage=0;listSearch='';query('#presetListSearch').value='';
    pickerCallback = typeof callback === 'function' ? callback : null;
    renderList();
    query('#presetModal').classList.remove('hidden');
  }

  function createFromCurrent(type) {
    normalizeState();
    activeType = type === 'characters' ? 'characters' : 'styles';
    pickerCallback = null;
    renderEditor('');
    query('#presetModal').classList.remove('hidden');
  }

  function close() {
    query('#presetModal').classList.add('hidden');
    editingId = '';
    pickerCallback = null;
  }

  function isOpen() {
    return !query('#presetModal').classList.contains('hidden');
  }

  var previousRenderPanel = renderPanel;
  var previousBindPanel = bindPanel;
  renderPanel = function (number) {
    var output = previousRenderPanel(number);
    if (number === 1) {
      return output.replace('<h1>1. 메인 프롬프트</h1>',
        '<div class="preset-panel-title"><h1>1. 메인 프롬프트</h1><div class="preset-title-actions">' +
        '<button id="saveMainPreset" class="preset-mini-button">프리셋 저장</button>' +
        '<button id="loadMainPreset" class="preset-mini-button">프리셋 불러오기</button></div></div>');
    }
    if (number === 2) {
      output = output.replace('<button id="addCharacter" class="character-add">＋ 추가</button>',
        '<div class="preset-title-actions"><button id="loadCharacterPreset" class="preset-mini-button">불러오기</button><button id="addCharacter" class="character-add">＋ 추가</button></div>');
      return output.replace('<div class="character-tool-buttons">',
        '<div class="character-tool-buttons"><button id="saveCharacterPreset">프리셋 저장</button>');
    }
    if (number === 3) {
      return output.replace('<h1>3. 생성 설정</h1>',
        '<div class="preset-panel-title"><h1>3. 생성 설정</h1><button id="loadStylePreset" class="preset-mini-button">그림체 프리셋</button></div>');
    }
    return output;
  };
  bindPanel = function (number) {
    previousBindPanel(number);
    if (number === 1) {
      var saveMain = query('#saveMainPreset', panelContent);
      if (saveMain) saveMain.onclick = function () { createFromCurrent('styles'); };
      var loadMain = query('#loadMainPreset', panelContent);
      if (loadMain) loadMain.onclick = function () { open('styles'); };
    }
    if (number === 2) {
      var saveCharacter = query('#saveCharacterPreset', panelContent);
      if (saveCharacter) saveCharacter.onclick = function () { createFromCurrent('characters'); };
      var character = query('#loadCharacterPreset', panelContent);
      if (character) character.onclick = function () { open('characters', applyGlobalCharacter); };
    }
    if (number === 3) {
      var style = query('#loadStylePreset', panelContent);
      if (style) style.onclick = function () { open('styles'); };
    }
  };

  all('[data-preset-tab]').forEach(function (button) {
    button.onclick = function () {
      if (editingId || typeof pickerCallback === 'function') return;
      activeType = TYPES.indexOf(button.dataset.presetTab) >= 0 ? button.dataset.presetTab : 'characters';
      renderList();
    };
  });
  query('#openPresetsFromSettings').onclick = function () {
    closeSettings();
    open('characters');
  };
  query('#presetListSearch').oninput=function(){listSearch=this.value;listPage=0;renderList();};
  query('#closePresetModal').onclick = close;
  query('#presetModal').addEventListener('click', function (event) {
    if (event.target.id === 'presetModal') close();
  });

  var previousBack = window.NAIApp && NAIApp.handleSystemBack;
  if (window.NAIApp) {
    NAIApp.handleSystemBack = function () {
      if (isOpen()) {
        close();
        return true;
      }
      return previousBack ? previousBack.call(this) : false;
    };
  }

  normalizeState();
  window.NAIPresets = {
    openManager: function (type) { open(type || 'characters'); },
    createFromCurrent: createFromCurrent,
    pick: function(type,callback){open(type,callback);},
    pickCharacter: function (callback) { open('characters', callback); },
    getCharacter: findCharacter,
    resolveCharacter: resolveCharacter,
    combine: combine,
    normalizeState: normalizeState
  };
}());
