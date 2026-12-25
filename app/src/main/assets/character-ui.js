(function () {
  'use strict';

  function q(selector, root) {
    return (root || document).querySelector(selector);
  }

  function qa(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function clamp(value, min, max) {
    var number = Number(value);
    if (!Number.isFinite(number)) return min;
    return Math.max(min, Math.min(max, number));
  }

  function coordinate(value) {
    var number = Number(value);
    return Number.isFinite(number) ? clamp(number, 0, 1) : 0.5;
  }

  function characterEsc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  var RANDOM_CATEGORY_KEYS = [
    'characters', 'outfits', 'locations', 'emotions', 'actions', 'compositions', 'weather'
  ];

  function composeCharacterPositive(character) {
    var value = character && typeof character === 'object' ? character : {};
    var fixedPrompt = String(value.fixedPrompt || '').trim();
    var randomPrompt = String(value.randomPrompt || '').trim();
    if (!fixedPrompt) return randomPrompt;
    if (!randomPrompt) return fixedPrompt;
    return fixedPrompt.replace(/,\s*$/, '') + ', ' + randomPrompt.replace(/^\s*,\s*/, '');
  }

  function syncCharacterPositive(character) {
    if (!character || typeof character !== 'object') return '';
    character.positive = composeCharacterPositive(character);
    return character.positive;
  }

  function normalizeCharacter(character) {
    var value = character && typeof character === 'object' ? character : {};
    var legacyPositive = String(value.positive || '');
    var categories = Array.isArray(value.randomCategories)
      ? value.randomCategories.filter(function (category, index, values) {
        return RANDOM_CATEGORY_KEYS.indexOf(category) >= 0 && values.indexOf(category) === index;
      })
      : [];
    var sequentialCategories = Array.isArray(value.randomSequentialCategories)
      ? value.randomSequentialCategories.filter(function (category, index, values) {
        return categories.indexOf(category) >= 0 && values.indexOf(category) === index;
      })
      : [];
    var result = {
      randomSettingsId: typeof value.randomSettingsId === 'string' && value.randomSettingsId
        ? value.randomSettingsId : 'random_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 12),
      fixedPrompt: typeof value.fixedPrompt === 'string' ? value.fixedPrompt : legacyPositive,
      randomPrompt: typeof value.randomPrompt === 'string' ? value.randomPrompt : '',
      randomEnabled: value.randomEnabled === true,
      randomCosplay: value.randomCosplay === true,
      randomCategories: categories,
      randomSequentialCategories: sequentialCategories,
      negative: String(value.negative || ''),
      x: coordinate(value.x),
      y: coordinate(value.y)
    };
    syncCharacterPositive(result);
    return result;
  }

  function normalizeCharacterState() {
    if (!Array.isArray(state.characters)) state.characters = [];
    state.characters.forEach(function (character, index) {
      var normalized = normalizeCharacter(character);
      if (character && typeof character === 'object') {
        Object.keys(character).forEach(function (key) {
          if (!Object.prototype.hasOwnProperty.call(normalized, key)) delete character[key];
        });
        Object.assign(character, normalized);
      } else {
        state.characters[index] = normalized;
      }
    });
    state.positionMode = state.positionMode === 'custom' ? 'custom' : 'ai';
    state.positionsInitialized = state.positionsInitialized === true;
    state.currentCharacterIndex = Math.max(
      0,
      Math.min(Number(state.currentCharacterIndex) || 0, Math.max(0, state.characters.length - 1))
    );
    state.positionEditorIndex = Math.max(
      0,
      Math.min(Number(state.positionEditorIndex) || 0, Math.max(0, state.characters.length - 1))
    );
  }

  function characterLimit() {
    return String(state.model || '').indexOf('V4.5') >= 0 ? 6 : 32;
  }

  function characterSnippet(character, fallback) {
    var source = composeCharacterPositive(character).replace(/\s+/g, ' ').trim();
    if (!source) return fallback;
    return source.length > 18 ? source.slice(0, 18) + '…' : source;
  }

  function characterChipsHtml() {
    return state.characters.map(function (character, index) {
      var active = index === state.currentCharacterIndex ? ' active' : '';
      var label = 'C' + (index + 1) + ' · ' + characterSnippet(character, '비어 있음');
      return '<button class="character-chip' + active + '" data-character-index="' + index +
        '" title="캐릭터 ' + (index + 1) + '">' + characterEsc(label) + '</button>';
    }).join('');
  }

  function renderCharacterPanel() {
    normalizeCharacterState();
    var countLabel = state.characters.length + ' / ' + characterLimit();
    var header = '<div class="character-title-row"><h1>2. 캐릭터 프롬프트' +
      '<small>' + countLabel + '</small></h1>' +
      '<button id="addCharacter" class="character-add">＋ 추가</button></div>';

    if (!state.characters.length) {
      return '<div class="character-layout">' + header +
        '<div class="character-empty"><b>캐릭터 프롬프트가 없습니다.</b>' +
        '<span>캐릭터를 추가하면 각 인물의 긍정·부정 프롬프트와 위치를 따로 지정할 수 있습니다.</span>' +
        '<button id="emptyAddCharacter" class="character-add">＋ 첫 캐릭터 추가</button>' + undoDeleteHtml() + '</div></div>';
    }

    var index = state.currentCharacterIndex;
    var character = state.characters[index];
    var activeAi = state.positionMode === 'ai' ? ' active' : '';
    var activeCustom = state.positionMode === 'custom' ? ' active' : '';
    var gridDisabled = state.positionMode === 'custom' ? '' : ' disabled';
    var positiveActive = state.currentCharTab === 'positive' ? ' active' : '';
    var negativeActive = state.currentCharTab === 'negative' ? ' active' : '';
    var randomCount = character.randomCategories.filter(function (category) {
      return !character.randomCosplay || category !== 'outfits';
    }).length;
    var promptArea = state.currentCharTab === 'positive'
      ? '<div class="character-positive-fields">' +
        '<label class="character-prompt-block"><span>고정 프롬프트</span>' +
        '<textarea id="charFixedPrompt" aria-label="캐릭터 ' + (index + 1) +
        ' 고정 프롬프트">' + characterEsc(character.fixedPrompt) + '</textarea></label>' +
        '<div class="character-random-block' + (character.randomEnabled ? '' : ' random-off') + '"><div class="character-random-controls">' +
        '<button id="openCharacterRandomSettings" class="character-random-settings">' +
        (character.randomCosplay ? '랜덤 · 코스프레' : '랜덤 분류 설정') +
        '<small>' + randomCount + '개</small></button>' +
        '<label class="character-random-toggle"><input id="characterRandomEnabled" type="checkbox"' +
        (character.randomEnabled ? ' checked' : '') + '><span>랜덤 프롬프트 활성화</span></label></div>' +
        '<textarea id="charRandomPrompt" class="character-random-prompt" placeholder="랜덤 프롬프트 · 생성할 때 고른 태그가 여기에 들어갑니다" aria-label="캐릭터 ' + (index + 1) +
        ' 랜덤 프롬프트">' + characterEsc(character.randomPrompt) + '</textarea></div></div>'
      : '<div class="field character-prompt-field"><textarea id="charNegativePrompt" aria-label="캐릭터 ' +
        (index + 1) + ' 부정 프롬프트">' + characterEsc(character.negative) + '</textarea></div>';

    return '<div class="character-layout">' + header +
      '<div class="character-strip-row"><div class="character-strip" aria-label="캐릭터 선택">' + characterChipsHtml() + '</div>' +
      undoDeleteHtml() + (state.characters.length > 1 ? '<div class="character-order">' +
      '<button id="moveCharacterUp" aria-label="캐릭터 ' + (index + 1) + ' 앞으로"' + (index === 0 ? ' disabled' : '') + '>‹</button>' +
      '<button id="moveCharacterDown" aria-label="캐릭터 ' + (index + 1) + ' 뒤로"' +
      (index === state.characters.length - 1 ? ' disabled' : '') + '>›</button></div>' : '') + '</div>' +
      '<div class="character-tools">' +
      '<div class="position-setting"><span>위치</span><div class="position-choice">' +
      '<button id="positionAi" class="' + activeAi.trim() + '">AI 선택</button>' +
      '<button id="positionCustom" class="' + activeCustom.trim() + '">직접 지정</button>' +
      '<button id="openPositionEditor" aria-label="캐릭터 위치 편집" title="캐릭터 위치 편집"' +
      gridDisabled + '>▦</button></div></div>' +
      '<div class="character-tool-buttons">' +
      '<button id="deleteCharacter" class="character-delete" aria-label="캐릭터 ' + (index + 1) + ' 삭제">삭제</button></div></div>' +
      '<div class="tabs"><button class="tab-btn' + positiveActive +
      '" data-char-tab="positive">긍정</button><button class="tab-btn' + negativeActive +
      '" data-char-tab="negative">부정</button></div>' +
      promptArea + '</div>';
  }

  function suggestedPosition(index) {
    var column = index % 3;
    var row = Math.floor(index / 3);
    return {
      x: (column + 1) / 4,
      y: clamp(0.35 + row * 0.2, 0.08, 0.92)
    };
  }

  function addCharacter() {
    normalizeCharacterState();
    var limit = characterLimit();
    if (state.characters.length >= limit) {
      toast('현재 모델은 캐릭터를 최대 ' + limit + '명까지 사용할 수 있습니다.');
      return;
    }
    var position = suggestedPosition(state.characters.length);
    state.characters.push(normalizeCharacter({
      fixedPrompt: '', randomPrompt: '', randomEnabled: false, randomCategories: [],
      randomSequentialCategories: [],
      negative: '', x: position.x, y: position.y
    }));
    state.currentCharacterIndex = state.characters.length - 1;
    state.positionEditorIndex = state.currentCharacterIndex;
    state.currentCharTab = 'positive';
    openPanel(2);
  }

  var lastDeleted = null;
  var lastDeletedTimer = null;
  var UNDO_DELETE_MS = 8000;

  function undoDeleteHtml() {
    return lastDeleted ? '<button id="undoDeleteCharacter" class="character-undo">되돌리기</button>' : '';
  }

  function undoDeleteCharacter() {
    if (!lastDeleted) return;
    var restore = lastDeleted;
    lastDeleted = null;
    if (lastDeletedTimer) clearTimeout(lastDeletedTimer);
    var at = Math.min(restore.index, state.characters.length);
    state.characters.splice(at, 0, restore.character);
    state.currentCharacterIndex = at;
    state.positionEditorIndex = at;
    if (window.NAIDraft) NAIDraft.mark();
    openPanel(2);
    toast('캐릭터 ' + (at + 1) + '을 되돌렸습니다.');
  }

  function deleteCurrentCharacter() {
    if (!state.characters.length) return;
    var deletedNumber = state.currentCharacterIndex + 1;
    lastDeleted = { index: state.currentCharacterIndex, character: state.characters[state.currentCharacterIndex] };
    if (lastDeletedTimer) clearTimeout(lastDeletedTimer);
    lastDeletedTimer = setTimeout(function () {
      lastDeleted = null;
      if (state.activePanel === 2 && q('#undoDeleteCharacter', panelContent)) openPanel(2);
    }, UNDO_DELETE_MS);
    state.characters.splice(state.currentCharacterIndex, 1);
    state.currentCharacterIndex = Math.min(
      state.currentCharacterIndex,
      Math.max(0, state.characters.length - 1)
    );
    state.positionEditorIndex = state.currentCharacterIndex;
    openPanel(2);
    toast('캐릭터 ' + deletedNumber + '을 삭제했습니다.');
  }

  function moveCurrentCharacter(direction) {
    var from = state.currentCharacterIndex;
    var to = from + direction;
    if (to < 0 || to >= state.characters.length) return;
    var current = state.characters[from];
    state.characters[from] = state.characters[to];
    state.characters[to] = current;
    state.currentCharacterIndex = to;
    state.positionEditorIndex = to;
    openPanel(2);
  }

  function spreadCharacterPositions() {
    var count = state.characters.length;
    if (!count) return;
    var columns;
    if (count <= 3) {
      columns = count;
    } else {
      columns = Math.min(4, Math.ceil(Math.sqrt(count * 1.25)));
    }
    var rows = Math.ceil(count / columns);
    state.characters.forEach(function (character, index) {
      var row = Math.floor(index / columns);
      var column = index % columns;
      var itemsInRow = Math.min(columns, count - row * columns);
      character.x = Number(((column + 1) / (itemsInRow + 1)).toFixed(3));
      character.y = Number(((row + 1) / (rows + 1)).toFixed(3));
    });
    state.positionsInitialized = true;
  }

  function setPositionMode(mode) {
    if (mode === 'custom' && !state.positionsInitialized) {
      spreadCharacterPositions();
    }
    state.positionMode = mode === 'custom' ? 'custom' : 'ai';
    openPanel(2);
  }

  function persistCharacterSettings() {
    if (!window.NAIDraft) return;
    window.NAIDraft.mark();
    if (!window.NAIDraft.flush()) {
      toast('랜덤 설정을 저장하지 못했습니다. 저장 공간을 확인해 주세요.');
    }
  }

  function bindCharacterPanel() {
    normalizeCharacterState();
    var add = q('#addCharacter', panelContent);
    if (add) add.onclick = addCharacter;
    var undoDelete = q('#undoDeleteCharacter', panelContent);
    if (undoDelete) undoDelete.onclick = undoDeleteCharacter;
    var emptyAdd = q('#emptyAddCharacter', panelContent);
    if (emptyAdd) emptyAdd.onclick = addCharacter;

    qa('[data-character-index]', panelContent).forEach(function (button) {
      button.onclick = function () {
        state.currentCharacterIndex = Number(button.getAttribute('data-character-index')) || 0;
        state.positionEditorIndex = state.currentCharacterIndex;
        openPanel(2);
      };
    });

    if (!state.characters.length) return;

    var character = state.characters[state.currentCharacterIndex];
    if (state.currentCharTab === 'positive') {
      var fixedPrompt = q('#charFixedPrompt', panelContent);
      var randomPrompt = q('#charRandomPrompt', panelContent);
      var randomEnabled = q('#characterRandomEnabled', panelContent);
      var randomSettings = q('#openCharacterRandomSettings', panelContent);
      fixedPrompt.oninput = function () {
        character.fixedPrompt = fixedPrompt.value;
        syncCharacterPositive(character);
      };
      randomPrompt.oninput = function () {
        character.randomPrompt = randomPrompt.value;
        syncCharacterPositive(character);
      };
      randomEnabled.onchange = function () {
        character.randomEnabled = randomEnabled.checked === true;
        var block = randomEnabled.closest('.character-random-block');
        if (block) block.classList.toggle('random-off', !character.randomEnabled);
        persistCharacterSettings();
      };
      randomSettings.onclick = function () {
        if (window.NAIAutoUI && window.NAIAutoUI.openCharacterRandomSettings) {
          window.NAIAutoUI.openCharacterRandomSettings(state.currentCharacterIndex);
        } else {
          toast('랜덤 분류 설정을 불러오지 못했습니다.');
        }
      };
    } else {
      var negativePrompt = q('#charNegativePrompt', panelContent);
      negativePrompt.oninput = function () { character.negative = negativePrompt.value; };
    }

    qa('[data-char-tab]', panelContent).forEach(function (button) {
      button.onclick = function () {
        var tab = button.getAttribute('data-char-tab');
        if (tab === state.currentCharTab) return;
        state.currentCharTab = tab;
        openPanel(2);
      };
    });

    var moveUp = q('#moveCharacterUp', panelContent);
    var moveDown = q('#moveCharacterDown', panelContent);
    if (moveUp) moveUp.onclick = function () { moveCurrentCharacter(-1); };
    if (moveDown) moveDown.onclick = function () { moveCurrentCharacter(1); };
    q('#deleteCharacter', panelContent).onclick = deleteCurrentCharacter;
    q('#positionAi', panelContent).onclick = function () { setPositionMode('ai'); };
    q('#positionCustom', panelContent).onclick = function () { setPositionMode('custom'); };
    q('#openPositionEditor', panelContent).onclick = openPositionEditor;
  }

  var originalRenderPanel = renderPanel;
  var originalBindPanel = bindPanel;

  renderPanel = function (panelNumber) {
    if (panelNumber === 2) return renderCharacterPanel();
    return originalRenderPanel(panelNumber);
  };

  bindPanel = function (panelNumber) {
    if (panelNumber === 2) {
      bindCharacterPanel();
      return;
    }
    originalBindPanel(panelNumber);
    if (panelNumber === 3) {
      var model = q('#modelSelect', panelContent);
      if (model) {
        var originalChange = model.onchange;
        model.onchange = function (event) {
          if (originalChange) originalChange(event);
          var limit = characterLimit();
          if (state.characters.length > limit) {
            toast('V4.5는 앞의 캐릭터 ' + limit + '명까지만 지원합니다.');
          }
        };
      }
    }
  };

  function positionChipHtml(character, index) {
    var active = index === state.positionEditorIndex ? ' active' : '';
    var label = (index + 1) + ' · ' + characterSnippet(character, '캐릭터 ' + (index + 1));
    return '<button class="position-character-chip' + active + '" data-position-index="' +
      index + '">' + characterEsc(label) + '</button>';
  }

  function markerHtml(character, index) {
    var active = index === state.positionEditorIndex ? ' active' : '';
    return '<button class="position-marker' + active + '" data-marker-index="' + index +
      '" style="left:' + (coordinate(character.x) * 100) + '%;top:' +
      (coordinate(character.y) * 100) + '%" aria-label="캐릭터 ' + (index + 1) +
      ' 위치">' + (index + 1) + '</button>';
  }

  function fitPositionCanvas() {
    var modal = q('#positionModal');
    if (!modal || modal.classList.contains('hidden')) return;
    var area = q('#positionWorkarea');
    var canvas = q('#positionCanvas');
    var availableWidth = Math.max(80, area.clientWidth - 6);
    var availableHeight = Math.max(100, area.clientHeight - 6);
    var ratio = Math.max(0.2, Number(state.width) / Math.max(1, Number(state.height)));
    var width = availableWidth;
    var height = width / ratio;
    if (height > availableHeight) {
      height = availableHeight;
      width = height * ratio;
    }
    canvas.style.width = Math.floor(width) + 'px';
    canvas.style.height = Math.floor(height) + 'px';
  }

  function updatePositionSelection() {
    qa('[data-marker-index]', q('#positionCanvas')).forEach(function (marker) {
      marker.classList.toggle(
        'active',
        Number(marker.getAttribute('data-marker-index')) === state.positionEditorIndex
      );
    });
    qa('[data-position-index]', q('#positionCharacterStrip')).forEach(function (chip) {
      chip.classList.toggle(
        'active',
        Number(chip.getAttribute('data-position-index')) === state.positionEditorIndex
      );
    });
    var character = state.characters[state.positionEditorIndex];
    var readout = q('#positionReadout');
    if (character && readout) {
      readout.textContent = '캐릭터 ' + (state.positionEditorIndex + 1) +
        ' · 가로 ' + Math.round(coordinate(character.x) * 100) +
        '% · 세로 ' + Math.round(coordinate(character.y) * 100) + '%';
    }
  }

  function renderPositionEditor() {
    normalizeCharacterState();
    var strip = q('#positionCharacterStrip');
    var canvas = q('#positionCanvas');
    strip.innerHTML = state.characters.map(positionChipHtml).join('');
    canvas.innerHTML = state.characters.map(markerHtml).join('');
    qa('[data-position-index]', strip).forEach(function (chip) {
      chip.onclick = function () {
        state.positionEditorIndex = Number(chip.getAttribute('data-position-index')) || 0;
        state.currentCharacterIndex = state.positionEditorIndex;
        updatePositionSelection();
      };
    });
    qa('[data-marker-index]', canvas).forEach(function (marker) {
      marker.onclick = function (event) {
        event.preventDefault();
        state.positionEditorIndex = Number(marker.getAttribute('data-marker-index')) || 0;
        state.currentCharacterIndex = state.positionEditorIndex;
        updatePositionSelection();
      };
    });
    updatePositionSelection();
    requestAnimationFrame(fitPositionCanvas);
  }

  function openPositionEditor() {
    normalizeCharacterState();
    if (!state.characters.length) {
      toast('먼저 캐릭터를 추가해 주세요.');
      return;
    }
    if (!state.positionsInitialized) spreadCharacterPositions();
    state.positionMode = 'custom';
    state.positionEditorIndex = state.currentCharacterIndex;
    q('#positionModal').classList.remove('hidden');
    q('.app').classList.add('positioning');
    renderPositionEditor();
  }

  function closePositionEditor() {
    q('#positionModal').classList.add('hidden');
    q('.app').classList.remove('positioning');
    if (!panelView.classList.contains('hidden') && q('[data-panel="2"].active')) {
      openPanel(2);
    }
  }

  function updatePositionFromPointer(event) {
    var canvas = q('#positionCanvas');
    var rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    var character = state.characters[state.positionEditorIndex];
    if (!character) return;
    if (window.NAIDraft) NAIDraft.mark();
    character.x = Number(clamp((event.clientX - rect.left) / rect.width, 0.035, 0.965).toFixed(3));
    character.y = Number(clamp((event.clientY - rect.top) / rect.height, 0.035, 0.965).toFixed(3));
    var marker = q('[data-marker-index="' + state.positionEditorIndex + '"]', canvas);
    if (marker) {
      marker.style.left = (character.x * 100) + '%';
      marker.style.top = (character.y * 100) + '%';
    }
    updatePositionSelection();
  }

  var positionCanvas = q('#positionCanvas');
  var draggingPointer = null;
  positionCanvas.addEventListener('pointerdown', function (event) {
    var marker = event.target.closest('[data-marker-index]');
    if (marker) {
      state.positionEditorIndex = Number(marker.getAttribute('data-marker-index')) || 0;
      state.currentCharacterIndex = state.positionEditorIndex;
    }
    draggingPointer = event.pointerId;
    if (positionCanvas.setPointerCapture) positionCanvas.setPointerCapture(event.pointerId);
    updatePositionFromPointer(event);
    event.preventDefault();
  });
  positionCanvas.addEventListener('pointermove', function (event) {
    if (draggingPointer !== event.pointerId) return;
    updatePositionFromPointer(event);
    event.preventDefault();
  });
  function stopPositionDrag(event) {
    if (draggingPointer !== event.pointerId) return;
    draggingPointer = null;
    if (positionCanvas.releasePointerCapture &&
        positionCanvas.hasPointerCapture &&
        positionCanvas.hasPointerCapture(event.pointerId)) {
      positionCanvas.releasePointerCapture(event.pointerId);
    }
  }
  positionCanvas.addEventListener('pointerup', stopPositionDrag);
  positionCanvas.addEventListener('pointercancel', stopPositionDrag);

  q('#closePositionEditor').onclick = closePositionEditor;
  q('#finishPositionEditor').onclick = closePositionEditor;
  q('#spreadPositions').onclick = function () {
    spreadCharacterPositions();
    renderPositionEditor();
    toast('캐릭터 위치를 균등하게 배치했습니다.');
  };
  window.addEventListener('resize', function () {
    if (!q('#positionModal').classList.contains('hidden')) requestAnimationFrame(fitPositionCanvas);
  });

  mapNovelAIRawParameters = function (raw) {
    var positiveCaption = raw && raw.v4_prompt && raw.v4_prompt.caption
      ? raw.v4_prompt.caption : {};
    var negativeCaption = raw && raw.v4_negative_prompt && raw.v4_negative_prompt.caption
      ? raw.v4_negative_prompt.caption : {};
    var positiveCharacters = Array.isArray(positiveCaption.char_captions)
      ? positiveCaption.char_captions : [];
    var negativeCharacters = Array.isArray(negativeCaption.char_captions)
      ? negativeCaption.char_captions : [];
    var count = Math.max(positiveCharacters.length, negativeCharacters.length);
    var characters = [];
    for (var index = 0; index < count; index += 1) {
      var positiveItem = positiveCharacters[index] || {};
      var negativeItem = negativeCharacters[index] || {};
      var centers = Array.isArray(positiveItem.centers) && positiveItem.centers.length
        ? positiveItem.centers
        : (Array.isArray(negativeItem.centers) ? negativeItem.centers : []);
      var center = centers[0] || {};
      characters.push(normalizeCharacter({
        fixedPrompt: captionText(positiveItem),
        negative: captionText(negativeItem),
        x: coordinate(center.x),
        y: coordinate(center.y)
      }));
    }
    var useCoordinates = !!(raw && raw.v4_prompt && raw.v4_prompt.use_coords);
    var rawSteps = Number(raw && raw.steps);
    var rawScaleValue = raw && raw.scale != null
      ? raw.scale
      : (raw && raw.cfg_scale != null ? raw.cfg_scale : (raw && raw.prompt_guidance));
    var rawScale = Number(rawScaleValue);
    var dimensions = raw && typeof raw.resolution === 'object'
      ? raw.resolution
      : (raw && typeof raw.size === 'object' ? raw.size : {});
    return {
      mainPositive: positiveCaption.base_caption || raw.prompt || raw.description ||
        raw.positive_prompt || '',
      mainNegative: negativeCaption.base_caption || raw.uc || raw.negative_prompt ||
        raw.negativePrompt || '',
      characters: characters,
      positionMode: useCoordinates ? 'custom' : 'ai',
      model: raw.model_name || raw.model || raw.source || '',
      sampler: raw.sampler || raw.sampler_name || '',
      width: Number(raw.width || dimensions.width) || 0,
      height: Number(raw.height || dimensions.height) || 0,
      steps: Number.isFinite(rawSteps) ? rawSteps : null,
      scale: rawScaleValue != null && Number.isFinite(rawScale) ? rawScale : null,
      hasStructuredMeta: true
    };
  };

  q('#applyImport').onclick = function () {
    var meta = state.pendingImport;
    if (!meta) return;
    const replaceCharacters = q('#importCharacters').checked && (meta.characters.length || meta.promptCleanupApplied);
    if (replaceCharacters && window.NAIDuo && !NAIDuo.prepareManualEdit()) return;
    if (q('#importMainPositive').checked && (meta.mainPositive || meta.promptCleanupApplied)) {
      state.mainPositive = meta.mainPositive;
    }
    if (q('#importMainNegative').checked && (meta.mainNegative || meta.promptCleanupApplied)) {
      state.mainNegative = meta.mainNegative;
    }
    if (replaceCharacters) {
      var previousCharacters = state.characters.slice();
      state.characters = meta.characters.map(function (value, index) {
        return normalizeCharacter(window.NAIRandomPreferences
          ? NAIRandomPreferences.inherit(value, previousCharacters[index]) : value);
      });
      state.positionMode = meta.positionMode === 'custom' ? 'custom' : 'ai';
      state.positionsInitialized = state.positionMode === 'custom';
      state.currentCharacterIndex = 0;
      state.positionEditorIndex = 0;
    }
    if (q('#importSettings').checked) {
      // A Medium image's steps and sampler are the ones Medium pins, so they
      // leave the High values alone.
      var mediumImage = meta.model === 'NovelAI V5 Full' && meta.effort === 'medium';
      if (meta.model) state.model = meta.model;
      if (meta.model === 'NovelAI V5 Full' && meta.effort) state.effort = meta.effort;
      if (meta.sampler && !mediumImage) {
        state.sampler = window.NAISettings
          ? window.NAISettings.normalizeSampler(meta.sampler)
          : meta.sampler;
      }
      if (meta.width) state.width = meta.width;
      if (meta.height) state.height = meta.height;
      if (meta.steps != null && Number.isFinite(Number(meta.steps)) && !mediumImage) {
        state.steps = Math.round(clamp(Number(meta.steps), 1, 50));
      }
      if (meta.scale != null && Number.isFinite(Number(meta.scale))) {
        state.scale = Number(clamp(Number(meta.scale), 0, 10).toFixed(1));
      }
    }
    if (window.NAISeed) NAISeed.applyChoice('importSeed', meta.seed);
    if (window.NAIDraft) { NAIDraft.mark(); NAIDraft.flush(); }
    closeImport();
    toast('선택한 생성 정보와 캐릭터 위치를 적용했습니다.');
  };

  startGeneration = function () {
    if (state.generating) return;
    normalizeCharacterState();
    if (!window.AndroidNovelAI || !window.AndroidNovelAI.generateImage) {
      toast('Android APK에서 생성할 수 있습니다.');
      return;
    }
    if (!window.AndroidNovelAI.hasToken || window.AndroidNovelAI.hasToken() !== true) {
      openSettings();
      var status = q('#accountStatus');
      status.textContent = '먼저 API 키를 저장·연결해 주세요.';
      status.classList.add('bad');
      return;
    }
    var request;
    if (window.NAIDuo && NAIDuo.active()) {
      var pair = NAIDuo.draw();
      if (pair.error) { toast(pair.error); return; }
      request = pair.request;
    } else {
      var limit = characterLimit();
      if (state.characters.length > limit) {
        toast('현재 모델은 캐릭터를 최대 ' + limit + '명까지 지원합니다.');
        openPanel(2);
        return;
      }
      var emptyIndex = state.characters.findIndex(function (character) {
        return !composeCharacterPositive(character).trim();
      });
      if (emptyIndex >= 0) {
        state.currentCharacterIndex = emptyIndex;
        state.currentCharTab = 'positive';
        openPanel(2);
        toast('캐릭터 ' + (emptyIndex + 1) + '의 긍정 프롬프트를 입력하거나 삭제해 주세요.');
        return;
      }
      request = {
        prompt: state.mainPositive,
        negativePrompt: state.mainNegative,
        characters: state.characters.map(function (character) {
          syncCharacterPositive(character);
          return {
            positive: composeCharacterPositive(character),
            negative: character.negative || '',
            x: coordinate(character.x),
            y: coordinate(character.y)
          };
        }),
        positionMode: state.positionMode,
        model: modelWireId(state.model),
        sampler: state.sampler,
        width: state.width,
        height: state.height,
        steps: state.steps,
        scale: state.scale
      };
      if (window.NAISeed) NAISeed.applyToRequest(request);
    }
    state.pendingGenerationRequest = JSON.parse(JSON.stringify(request));
    setGenerating(true);
    toast('NovelAI 이미지를 생성하고 있습니다…');
    try {
      window.AndroidNovelAI.generateImage(JSON.stringify(request));
    } catch (error) {
      setGenerating(false);
      toast('생성 요청 실패 · ' + ((error && error.message) || '알 수 없는 오류'));
    }
  };

  q('#gen').onclick = startGeneration;
  normalizeCharacterState();
  window.NAICharacters = {
    categoryKeys: RANDOM_CATEGORY_KEYS.slice(),
    composePositive: composeCharacterPositive,
    syncPositive: syncCharacterPositive,
    normalizeCharacter: normalizeCharacter,
    normalizeState: normalizeCharacterState,
    requestCharacters: function () {
      normalizeCharacterState();
      return state.characters.map(function (character) {
        syncCharacterPositive(character);
        return {
          positive: character.positive,
          negative: character.negative,
          x: coordinate(character.x),
          y: coordinate(character.y)
        };
      });
    },
    refreshRandomPrompt: function (index) {
      if (state.activePanel !== 2 || Number(index) !== state.currentCharacterIndex) return;
      var input = q('#charRandomPrompt', panelContent);
      var character = state.characters[index];
      if (input && character) input.value = character.randomPrompt || '';
    }
  };
}());
