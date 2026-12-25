(function () {
  'use strict';

  var SAMPLERS = [
    { value: 'k_euler_ancestral', label: 'Euler Ancestral' },
    { value: 'k_euler', label: 'Euler' },
    { value: 'k_dpmpp_2s_ancestral', label: 'DPM++ 2S Ancestral' },
    { value: 'k_dpmpp_2m_sde', label: 'DPM++ 2M SDE' },
    { value: 'k_dpmpp_2m', label: 'DPM++ 2M' },
    { value: 'k_dpmpp_sde', label: 'DPM++ SDE' }
  ];
  var MODELS = ['NovelAI V5 Full', 'NovelAI V5 Curated', 'NovelAI V4.5 Full'];
  var MAX_GUIDANCE = 10;
  var RESOLUTIONS = [
    { value: '832x1216', label: '세로 832 × 1216' },
    { value: '1216x832', label: '가로 1216 × 832' },
    { value: '1024x1024', label: '정사각형 1024 × 1024' },
    { value: '1536x1024', label: 'Large 가로 1536 × 1024 · Anlas' },
    { value: '1024x1536', label: 'Large 세로 1024 × 1536 · Anlas' },
    { value: '1472x1472', label: 'Large 정사각형 1472 × 1472 · Anlas' }
  ];
  var draftTimer = null;
  var draftDirty = false;
  var lastSerializedDraft = '';

  function query(selector, root) {
    return (root || document).querySelector(selector);
  }

  function clampValue(value, min, max) {
    var number = Number(value);
    if (!Number.isFinite(number)) return min;
    return Math.max(min, Math.min(max, number));
  }

  function htmlEscape(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function normalizeSampler(value) {
    var raw = String(value || '').trim();
    if (!raw) return '';
    var lower = raw.toLowerCase();
    var aliases = {
      'euler ancestral': 'k_euler_ancestral',
      'euler': 'k_euler',
      'dpm++ 2s ancestral': 'k_dpmpp_2s_ancestral',
      'dpm++ 2m sde': 'k_dpmpp_2m_sde',
      'dpm++ 2m': 'k_dpmpp_2m',
      'dpm++ sde': 'k_dpmpp_sde'
    };
    if (aliases[lower]) return aliases[lower];
    for (var index = 0; index < SAMPLERS.length; index += 1) {
      if (SAMPLERS[index].value === lower) return SAMPLERS[index].value;
    }
    return raw;
  }

  function supportedSampler(value) {
    var normalized = normalizeSampler(value);
    return SAMPLERS.some(function (sampler) { return sampler.value === normalized; })
      ? normalized : 'k_euler_ancestral';
  }

  function validResolution(width, height) {
    var w = Number(width);
    var h = Number(height);
    return Number.isInteger(w) && Number.isInteger(h) &&
      w >= 64 && h >= 64 && w <= 2048 && h <= 2048 &&
      w % 64 === 0 && h % 64 === 0 && w * h <= 3145728;
  }

  function normalizeSettingsState() {
    if (MODELS.indexOf(state.model) < 0) state.model = 'NovelAI V5 Full';
    state.effort = state.effort === 'medium' ? 'medium' : 'high';
    state.sampler = supportedSampler(state.sampler);
    if (!validResolution(state.width, state.height)) {
      state.width = 832;
      state.height = 1216;
    }
    state.steps = Math.round(clampValue(state.steps, 1, 50));
    state.scale = Number(clampValue(state.scale, 0, MAX_GUIDANCE).toFixed(1));
  }

  function optionsHtml(items, current) {
    return items.map(function (item) {
      return '<option value="' + htmlEscape(item.value) + '"' +
        (String(item.value) === String(current) ? ' selected' : '') + '>' +
        htmlEscape(item.label) + '</option>';
    }).join('');
  }

  function renderSettingsPanel() {
    normalizeSettingsState();
    var resolution = state.width + 'x' + state.height;
    var resolutionItems = RESOLUTIONS.slice();
    if (!RESOLUTIONS.some(function (item) { return item.value === resolution; })) {
      resolutionItems.push({ value: resolution, label: state.width + ' × ' + state.height });
    }
    var modelItems = MODELS.map(function (model) { return { value: model, label: model }; });
    // V5 Full only: Medium runs a distilled checkpoint whose sampling NovelAI pins.
    var effortAvailable = state.model === 'NovelAI V5 Full';
    var medium = effortAvailable && state.effort === 'medium';
    var steps = medium ? 14 : state.steps;
    var effortToggle = effortAvailable
      ? '<div class="effort-toggle" role="group" aria-label="생성 효과">' +
        ['high', 'medium'].map(function (effort) {
          var on = (effort === 'medium') === medium;
          return '<button type="button" data-effort="' + effort + '" aria-pressed="' + on + '"' +
            (on ? ' class="active"' : '') + '>' + (effort === 'medium' ? 'Medium' : 'High') + '</button>';
        }).join('') + '</div>'
      : '';
    return '<div class="generation-settings' + (medium ? ' medium-effort' : '') + '"><h1>3. 생성 설정</h1>' +
      '<div class="field-pair"><div class="field"><div class="model-label-row"><label for="modelSelect">모델</label>' +
      effortToggle + '</div>' +
      '<select id="modelSelect">' + optionsHtml(modelItems, state.model) + '</select></div>' +
      '<div class="field"><label for="samplerSelect">샘플러</label>' +
      '<select id="samplerSelect"' + (medium ? ' disabled' : '') + '>' +
      optionsHtml(SAMPLERS, medium ? 'k_euler_ancestral' : state.sampler) + '</select></div></div>' +
      (medium ? '<p class="effort-note"><strong>Medium</strong> 약 40% 저렴 · Steps·샘플러·부정 프롬프트는 ' +
        'NovelAI 고정값 · 뺄 태그는 긍정에 <code>-2::태그::</code></p>' : '') +
      '<div class="field"><label for="resolutionSelect">해상도</label>' +
      '<select id="resolutionSelect">' + optionsHtml(resolutionItems, resolution) + '</select></div>' +
      '<div class="generation-seed-row"><label for="seedFixed"><input id="seedFixed" type="checkbox"' +
      (state.seedFixed === true ? ' checked' : '') + (state.seedValue === null ? ' disabled' : '') +
      '><span>시드 고정</span></label><input id="seedNumber" type="text" inputmode="numeric" maxlength="10"' +
      ' aria-label="고정 시드 값" placeholder="시드 입력" value="' +
      (state.seedValue === null ? '' : state.seedValue) + '"></div>' +
      '<div class="tuning-field"><div class="tuning-label-row">' +
      '<label for="stepsRange">Steps</label>' +
      '<input id="stepsNumber" class="tuning-number" type="number" min="1" max="50" step="1" value="' +
      steps + '" inputmode="numeric" aria-label="Steps 값"' + (medium ? ' disabled' : '') + '></div>' +
      '<input id="stepsRange" class="tuning-range" type="range" min="1" max="50" step="1" value="' +
      steps + '"' + (medium ? ' disabled' : '') + '></div>' +
      '<div class="tuning-field"><div class="tuning-label-row">' +
      '<label for="guidanceRange">Prompt Guidance</label>' +
      '<input id="guidanceNumber" class="tuning-number" type="number" min="0" max="' + MAX_GUIDANCE + '" step="0.1" value="' +
      state.scale + '" inputmode="decimal" aria-label="Prompt Guidance 값"></div>' +
      '<input id="guidanceRange" class="tuning-range" type="range" min="0" max="' + MAX_GUIDANCE + '" step="0.1" value="' +
      state.scale + '"></div>' +
      '<label class="generation-auto-save" for="autoSaveGenerated"><span><strong>생성 이미지 자동저장</strong>' +
      '<small>생성 완료 시 갤러리의 NAI Pocket 폴더에 저장</small></span>' +
      '<input id="autoSaveGenerated" type="checkbox"' + (state.autoSaveGenerated === true ? ' checked' : '') + '></label></div>';
  }

  function roundedValue(rawValue, min, max, step) {
    var value = clampValue(rawValue, min, max);
    if (step >= 1) return Math.round(value);
    return Number((Math.round(value / step) * step).toFixed(4));
  }

  function bindTuning(numberSelector, rangeSelector, stateKey, min, max, step) {
    var numberInput = query(numberSelector, panelContent);
    var rangeInput = query(rangeSelector, panelContent);
    if (!numberInput || !rangeInput) return;

    function apply(rawValue, source, finalChange) {
      if (String(rawValue).trim() === '' || !Number.isFinite(Number(rawValue))) {
        if (finalChange) {
          numberInput.value = String(state[stateKey]);
          rangeInput.value = String(state[stateKey]);
        }
        return;
      }
      var value = roundedValue(rawValue, min, max, step);
      state[stateKey] = value;
      rangeInput.value = String(value);
      if (source === rangeInput || finalChange) numberInput.value = String(value);
      markDraftChanged();
      if (window.updateAnlasEstimate) window.updateAnlasEstimate();
      if (finalChange) flushDraft();
    }

    rangeInput.oninput = function () { apply(rangeInput.value, rangeInput, false); };
    rangeInput.onchange = function () { apply(rangeInput.value, rangeInput, true); };
    numberInput.oninput = function () { apply(numberInput.value, numberInput, false); };
    numberInput.onchange = function () { apply(numberInput.value, numberInput, true); };
    numberInput.onblur = function () { apply(numberInput.value, numberInput, true); };
  }

  function bindSettingsPanel() {
    var model = query('#modelSelect', panelContent);
    var sampler = query('#samplerSelect', panelContent);
    var resolution = query('#resolutionSelect', panelContent);
    var autoSaveGenerated = query('#autoSaveGenerated', panelContent);
    var seedFixed = query('#seedFixed', panelContent);
    var seedNumber = query('#seedNumber', panelContent);
    seedFixed.onchange = function () {
      state.seedFixed = seedFixed.checked === true && NAISeed.parse(state.seedValue) !== null;
      NAISeed.commit();
    };
    seedNumber.oninput = function () {
      var seed = NAISeed.parse(seedNumber.value);
      seedFixed.disabled = seed === null;
      if (seed !== null) {
        state.seedValue = seed;
        NAISeed.commit();
      } else if (seedNumber.value.trim() === '') {
        state.seedValue = null;
        state.seedFixed = false;
        seedFixed.checked = false;
        NAISeed.commit();
      }
    };
    seedNumber.onchange = seedNumber.onblur = function () {
      if (seedNumber.value.trim() !== '' && NAISeed.parse(seedNumber.value) === null) {
        toast('시드는 0~4294967295 사이의 정수로 입력해 주세요.');
      }
      seedNumber.value = state.seedValue === null ? '' : String(state.seedValue);
      seedFixed.disabled = state.seedValue === null;
      seedFixed.checked = state.seedFixed === true;
      NAISeed.commit();
    };
    model.onchange = function () {
      var hadEffort = state.model === 'NovelAI V5 Full';
      state.model = model.value;
      if (window.updateAnlasEstimate) window.updateAnlasEstimate();
      if (state.characters.length > (state.model.indexOf('V4.5') >= 0 ? 6 : 32)) {
        toast('V4.5는 앞의 캐릭터 6명까지만 지원합니다.');
      }
      markDraftChanged();
      flushDraft();
      // The effort toggle and the pinned fields only exist on V5 Full.
      if (hadEffort !== (state.model === 'NovelAI V5 Full')) openPanel(3);
    };
    Array.prototype.forEach.call(panelContent.querySelectorAll('[data-effort]'), function (button) {
      button.onclick = function () {
        if (state.effort === button.dataset.effort) return;
        state.effort = button.dataset.effort === 'medium' ? 'medium' : 'high';
        markDraftChanged();
        flushDraft();
        openPanel(3);
        toast(state.effort === 'medium'
          ? 'Medium 켬: 약 40% 저렴, Steps·샘플러·부정 프롬프트 고정'
          : 'High 켬: 지금까지와 같은 V5 Full 생성');
      };
    });
    sampler.onchange = function () {
      state.sampler = supportedSampler(sampler.value);
      markDraftChanged();
      flushDraft();
    };
    resolution.onchange = function () {
      var parts = resolution.value.split('x').map(Number);
      if (validResolution(parts[0], parts[1])) {
        state.width = parts[0];
        state.height = parts[1];
        if (window.updateAnlasEstimate) window.updateAnlasEstimate();
      }
      markDraftChanged();
      flushDraft();
    };
    autoSaveGenerated.onchange = function () {
      state.autoSaveGenerated = autoSaveGenerated.checked === true;
      markDraftChanged();
      flushDraft();
      toast(state.autoSaveGenerated ? '생성 이미지 자동저장을 켰습니다.' : '생성 이미지 자동저장을 껐습니다.');
    };
    bindTuning('#stepsNumber', '#stepsRange', 'steps', 1, 50, 1);
    bindTuning('#guidanceNumber', '#guidanceRange', 'scale', 0, MAX_GUIDANCE, 0.1);
    if (window.updateAnlasEstimate) window.updateAnlasEstimate();
  }

  var previousRenderPanel = renderPanel;
  var previousBindPanel = bindPanel;
  renderPanel = function (panelNumber) {
    if (panelNumber === 3) return renderSettingsPanel();
    return previousRenderPanel(panelNumber);
  };
  bindPanel = function (panelNumber) {
    if (panelNumber === 3) {
      bindSettingsPanel();
      return;
    }
    previousBindPanel(panelNumber);
  };

  var previousInferMetadata = inferMetadataFromText;
  inferMetadataFromText = function (text, width, height) {
    var inferred = previousInferMetadata(text, width, height);
    var cleaned = String(text || '').replace(/\s+/g, ' ');
    var stepsMatch = cleaned.match(/(?:^|[,{;\s])steps?\s*[:=]\s*["']?(\d{1,3})/i);
    var scaleMatch = cleaned.match(/(?:prompt[_ ]?guidance|guidance|cfg(?:[_ ]?scale)?|scale)\s*[:=]\s*["']?(-?\d+(?:\.\d+)?)/i);
    if (stepsMatch) {
      inferred.steps = roundedValue(stepsMatch[1], 1, 50, 1);
      inferred.hasStructuredMeta = true;
    }
    if (scaleMatch) {
      inferred.scale = roundedValue(scaleMatch[1], 0, MAX_GUIDANCE, 0.1);
      inferred.hasStructuredMeta = true;
    }
    if (inferred.sampler) inferred.sampler = normalizeSampler(inferred.sampler);
    return inferred;
  };

  function draftObject() {
    if (window.NAIDuo) NAIDuo.trackMain();
    var slots = window.NAIDuo ? NAIDuo.regular() : state;
    return {
      version: 10,
      mainPositive: String(state.mainPositive || ''),
      mainNegative: String(state.mainNegative || ''),
      characters: (Array.isArray(slots.characters) ? slots.characters : []).slice(0, 32).map(function (character) {
        var fixedPrompt = typeof (character && character.fixedPrompt) === 'string'
          ? character.fixedPrompt : String((character && character.positive) || '');
        var randomPrompt = typeof (character && character.randomPrompt) === 'string'
          ? character.randomPrompt : '';
        var positive = window.NAICharacters
          ? window.NAICharacters.composePositive({ fixedPrompt: fixedPrompt, randomPrompt: randomPrompt })
          : [fixedPrompt, randomPrompt].filter(Boolean).join(', ');
        return {
          randomSettingsId: String((character && character.randomSettingsId) || ''),
          positive: positive,
          fixedPrompt: fixedPrompt,
          randomPrompt: randomPrompt,
          randomEnabled: !!(character && character.randomEnabled),
          randomCosplay: !!(character && character.randomCosplay),
          randomCategories: Array.isArray(character && character.randomCategories)
            ? character.randomCategories.slice(0, 7) : [],
          randomSequentialCategories: Array.isArray(character && character.randomSequentialCategories)
            ? character.randomSequentialCategories.slice(0, 7) : [],
          negative: String((character && character.negative) || ''),
          x: Number(clampValue(character && character.x, 0, 1).toFixed(3)),
          y: Number(clampValue(character && character.y, 0, 1).toFixed(3))
        };
      }),
      positionMode: slots.positionMode === 'custom' ? 'custom' : 'ai',
      model: state.model,
      effort: state.effort === 'medium' ? 'medium' : 'high',
      sampler: state.sampler,
      width: state.width,
      height: state.height,
      steps: state.steps,
      scale: state.scale,
      autoSaveGenerated: state.autoSaveGenerated === true,
      seedPreferences: NAISeed.snapshot(),
      historyVisible: state.historyVisible !== false,
      historyFollowScroll: state.historyFollowScroll !== false,
      frequentWords: state.frequentWords || {version:1, main:[], characters:[]},
      autoSettings: state.autoSettings && typeof state.autoSettings === 'object' ? state.autoSettings : null,
      autoLibrary: state.autoLibrary && typeof state.autoLibrary === 'object' ? state.autoLibrary : null,
      lyricSequence: state.lyricSequence && typeof state.lyricSequence === 'object'
        ? state.lyricSequence : null,
      promptSet: state.promptSet && typeof state.promptSet === 'object'
        ? state.promptSet : null
    };
  }

  function resetSessionImageHistory(draft) {
    state.history = [];
    state.selectedHistoryId = null;
    state.historyOffset = 0;
    state.historyVisible = draft.historyVisible !== false;
  }

  function restoreDraft() {
    var bridge = window.AndroidNovelAI;
    if (!bridge || typeof bridge.loadDraft !== 'function') return;
    try {
      var raw = bridge.loadDraft();
      var draft = raw ? JSON.parse(raw) : {};
      if (!draft || typeof draft !== 'object') draft = {};
      if (typeof draft.mainPositive === 'string') state.mainPositive = draft.mainPositive;
      if (typeof draft.mainNegative === 'string') state.mainNegative = draft.mainNegative;
      if (Array.isArray(draft.characters)) {
        state.characters = draft.characters.slice(0, 32).map(function (character) {
          var item = character && typeof character === 'object' ? character : {};
          var legacyPositive = typeof item.positive === 'string' ? item.positive : '';
          return {
            randomSettingsId: String(item.randomSettingsId || ''),
            positive: legacyPositive,
            fixedPrompt: typeof item.fixedPrompt === 'string' ? item.fixedPrompt : legacyPositive,
            randomPrompt: typeof item.randomPrompt === 'string' ? item.randomPrompt : '',
            randomEnabled: item.randomEnabled === true,
            randomCosplay: item.randomCosplay === true,
            randomCategories: Array.isArray(item.randomCategories)
              ? item.randomCategories.slice(0, 7) : [],
            randomSequentialCategories: Array.isArray(item.randomSequentialCategories)
              ? item.randomSequentialCategories.slice(0, 7) : [],
            negative: typeof item.negative === 'string' ? item.negative : '',
            x: Number(clampValue(item.x == null ? 0.5 : item.x, 0, 1).toFixed(3)),
            y: Number(clampValue(item.y == null ? 0.5 : item.y, 0, 1).toFixed(3))
          };
        });
      }
      if (MODELS.indexOf(draft.model) >= 0) state.model = draft.model;
      state.effort = draft.effort === 'medium' ? 'medium' : 'high';
      state.sampler = supportedSampler(draft.sampler || state.sampler);
      if (validResolution(draft.width, draft.height)) {
        state.width = Number(draft.width);
        state.height = Number(draft.height);
      }
      if (draft.steps != null) state.steps = roundedValue(draft.steps, 1, 50, 1);
      if (draft.scale != null) state.scale = roundedValue(draft.scale, 0, MAX_GUIDANCE, 0.1);
      state.autoSaveGenerated = draft.autoSaveGenerated === true;
      if (draft.frequentWords && typeof draft.frequentWords === 'object') state.frequentWords = draft.frequentWords;
      state.historyFollowScroll = draft.historyFollowScroll !== false;
      if (draft.seedPreferences) NAISeed.restore(draft.seedPreferences);
      if (draft.autoSettings && typeof draft.autoSettings === 'object') state.autoSettings = draft.autoSettings;
      if (draft.autoLibrary && typeof draft.autoLibrary === 'object') state.autoLibrary = draft.autoLibrary;
      if (draft.lyricSequence && typeof draft.lyricSequence === 'object') {
        state.lyricSequence = draft.lyricSequence;
      }
      if (draft.promptSet && typeof draft.promptSet === 'object') {
        state.promptSet = draft.promptSet;
      }
      state.positionMode = draft.positionMode === 'custom' ? 'custom' : 'ai';
      state.positionsInitialized = state.positionMode === 'custom';
      state.currentCharacterIndex = Math.min(
        Number(state.currentCharacterIndex) || 0,
        Math.max(0, state.characters.length - 1)
      );
      state.positionEditorIndex = state.currentCharacterIndex;
      resetSessionImageHistory(draft);
      if (window.NAICharacters && window.NAICharacters.normalizeState) {
        window.NAICharacters.normalizeState();
      }
      normalizeSettingsState();
    } catch (ignored) {
      // A damaged draft never prevents the app from opening with its defaults.
    }
  }

  function markDraftChanged() {
    draftDirty = true;
    if (draftTimer) clearTimeout(draftTimer);
    draftTimer = setTimeout(flushDraft, 240);
  }

  function flushDraft() {
    if (draftTimer) {
      clearTimeout(draftTimer);
      draftTimer = null;
    }
    // Small permanent preferences must survive even if a large prompt draft fails.
    var preferencesSaved = !window.NAIRandomPreferences || NAIRandomPreferences.flush();
    var seedSaved = NAISeed.flush();
    var wordsSaved = !window.NAIFrequentWords || NAIFrequentWords.flush();
    if (!wordsSaved) toast('자주 쓰는 문구를 저장하지 못했습니다.');
    preferencesSaved = wordsSaved && preferencesSaved;
    if (!seedSaved) toast('시드 설정을 저장하지 못했습니다.');
    preferencesSaved = seedSaved && preferencesSaved;
    var bridge = window.AndroidNovelAI;
    if (!bridge || typeof bridge.saveDraft !== 'function') return false;
    var serialized;
    try {
      serialized = JSON.stringify(draftObject());
    } catch (ignored) {
      return false;
    }
    if (!draftDirty && serialized === lastSerializedDraft) return preferencesSaved;
    if (serialized === lastSerializedDraft) {
      draftDirty = false;
      return preferencesSaved;
    }
    var saved = bridge.saveDraft(serialized);
    if (saved !== false) {
      lastSerializedDraft = serialized;
      draftDirty = false;
      return preferencesSaved;
    }
    return false;
  }

  restoreDraft();
  if (window.NAIRandomPreferences) NAIRandomPreferences.initialize();
  NAISeed.initialize();
  lastSerializedDraft = JSON.stringify(draftObject());

  document.addEventListener('input', markDraftChanged, false);
  document.addEventListener('change', function () {
    markDraftChanged();
    flushDraft();
  }, false);
  // Selection, scrolling and thumbnail taps change only session state.
  // Keep the fallback for legacy buttons which mutate the draft directly.
  document.addEventListener('click', function (event) {
    if (event.target.closest && event.target.closest('#historySlots, #historyViewerModal, [data-panel], #saveCurrentImage')) return;
    if (!draftDirty) markDraftChanged();
  }, false);
  document.addEventListener('pointerup', function () {
    if (draftDirty) flushDraft();
  }, false);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) flushDraft();
  });
  window.addEventListener('pagehide', flushDraft);

  window.NAISettings = {
    samplers: SAMPLERS.slice(),
    normalizeSampler: normalizeSampler,
    renderPanel: renderSettingsPanel
  };
  window.NAIDraft = { mark: markDraftChanged, flush: flushDraft };
}());
