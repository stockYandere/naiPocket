(function () {
  'use strict';

  var lastSaved = '';
  state.seedFixed = false;
  state.seedValue = null;

  function parse(value) {
    if (typeof value !== 'number' && typeof value !== 'string') return null;
    var text = String(value).trim();
    if (!/^\d{1,10}$/.test(text)) return null;
    var number = Number(text);
    return Number.isInteger(number) && number >= 0 && number <= 4294967295 ? number : null;
  }

  function snapshot() {
    var seed = parse(state.seedValue);
    return { version: 1, fixed: state.seedFixed === true && seed !== null, value: seed };
  }

  function restore(value) {
    state.seedValue = parse(value && value.value);
    state.seedFixed = !!(value && value.fixed === true && state.seedValue !== null);
  }

  function flush() {
    var bridge = window.AndroidNovelAI;
    if (!bridge || typeof bridge.saveSeedPreferences !== 'function') return true;
    var serialized = JSON.stringify(snapshot());
    if (serialized === lastSaved) return true;
    try {
      if (bridge.saveSeedPreferences(serialized) === false) return false;
      lastSaved = serialized;
      return true;
    } catch (ignored) { return false; }
  }

  function initialize() {
    try {
      var raw = window.AndroidNovelAI && AndroidNovelAI.loadSeedPreferences
        ? AndroidNovelAI.loadSeedPreferences() : '';
      var saved = raw ? JSON.parse(raw) : null;
      if (saved && saved.version === 1) restore(saved);
    } catch (ignored) {}
    flush();
  }

  function commit() {
    if (window.NAIDraft) {
      NAIDraft.mark();
      NAIDraft.flush();
    } else if (!flush()) {
      toast('시드 설정을 저장하지 못했습니다.');
    }
  }

  function configureChoice(inputId, wrapId, hintId, value) {
    var seed = parse(value), input = document.querySelector('#' + inputId);
    input.checked = false;
    input.disabled = seed === null;
    document.querySelector('#' + wrapId).classList.toggle('disabled', seed === null);
    document.querySelector('#' + hintId).textContent = seed === null
      ? '시드 정보 없음 · 현재 시드 설정 유지'
      : '시드 ' + seed + ' · 미선택 시 현재 시드 설정 유지';
  }

  function applyChoice(inputId, value) {
    var input = document.querySelector('#' + inputId), seed = parse(value);
    if (!input.checked || input.disabled || seed === null) return false;
    state.seedValue = seed;
    state.seedFixed = true;
    commit();
    return true;
  }

  function fromHistory(item, request) {
    var seed = parse(item && item.meta && item.meta.seed);
    return seed !== null ? seed : parse(request && request.seed);
  }

  function applyToRequest(request) {
    var seed = parse(state.seedValue);
    if (state.seedFixed === true && seed !== null) request.seed = seed;
    else delete request.seed;
    return request;
  }

  var previousMap = mapNovelAIRawParameters;
  mapNovelAIRawParameters = function (raw) {
    var metadata = previousMap(raw);
    metadata.seed = parse(raw && raw.seed);
    return metadata;
  };
  var previousInfer = inferMetadataFromText;
  inferMetadataFromText = function (text, width, height) {
    var metadata = previousInfer(text, width, height);
    var match = String(text || '').match(/(?:^|[,{;\s])["']?seed["']?\s*[:=]\s*["']?(\d{1,10})(?=["',;\s}\]]|$)/i);
    metadata.seed = parse(match && match[1]);
    if (metadata.seed !== null) metadata.hasStructuredMeta = true;
    return metadata;
  };

  window.NAISeed = {
    parse: parse, snapshot: snapshot, restore: restore, initialize: initialize, flush: flush,
    configureChoice: configureChoice, applyChoice: applyChoice, fromHistory: fromHistory,
    applyToRequest: applyToRequest, commit: commit
  };
}());
