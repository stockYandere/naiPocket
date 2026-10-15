(function () {
  'use strict';

  var MAX_LINES = 300;
  var MAX_LYRIC_LENGTH = 500;
  var MAX_PROMPT_LENGTH = 3000;
  var run = {
    active: false,
    waiting: false,
    stop: false,
    queue: [],
    position: 0,
    completed: 0,
    failures: 0,
    attempts: 0,
    currentIndex: -1,
    sentSignature: '',
    timer: null
  };
  var awaitingNotification = false;
  var pendingStart = null;
  var editorTabs = {};
  var REVIEW_PAGE_SIZE = 5;
  var reviewPage = 0;

  function query(selector, root) {
    return (root || document).querySelector(selector);
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function cleanFileBase(name) {
    var base = String(name || 'lyrics').replace(/\.[^.]+$/, '').trim();
    return base.slice(0, 80) || 'lyrics';
  }

  function normalizeStatus(value) {
    if (value === 'done' || value === 'failed') return value;
    if (value === 'generating' && run.active) return value;
    return 'pending';
  }

  function characterId(lineIndex, characterIndex) {
    return 'scene_char_' + lineIndex + '_' + characterIndex + '_' + Date.now().toString(36);
  }

  function normalizeSceneCharacters(item, lineIndex) {
    var source = Array.isArray(item.characters) ? item.characters : null;
    if (!source) {
      source = [{ positive: String(item.prompt || ''), negative: '' }];
    }
    var characters = source.slice(0, 32).map(function (character, characterIndex) {
      var value = character && typeof character === 'object' ? character : { positive: character };
      return {
        id: String(value.id || characterId(lineIndex, characterIndex)),
        presetId: String(value.presetId || '').slice(0, 100),
        presetName: String(value.presetName || '').slice(0, 80),
        presetPositive: String(value.presetPositive || '').slice(0, MAX_PROMPT_LENGTH),
        presetNegative: String(value.presetNegative || '').slice(0, MAX_PROMPT_LENGTH),
        positive: String(value.positive || '').slice(0, MAX_PROMPT_LENGTH),
        negative: String(value.negative || '').slice(0, MAX_PROMPT_LENGTH)
      };
    });
    if (!characters.length) {
      characters.push({
        id: characterId(lineIndex, 0), presetId: '', presetName: '',
        presetPositive: '', presetNegative: '', positive: '', negative: ''
      });
    }
    return characters;
  }

  function normalizeProject() {
    var source = state.lyricSequence && typeof state.lyricSequence === 'object'
      ? state.lyricSequence : {};
    var rawLines = Array.isArray(source.lines) ? source.lines : [];
    var lines = rawLines.slice(0, MAX_LINES).map(function (line, index) {
      var item = line && typeof line === 'object' ? line : { lyric: line };
      var lyric = String(item.lyric || '').trim().slice(0, MAX_LYRIC_LENGTH);
      if (!lyric) return null;
      return {
        id: String(item.id || ('lyric_' + index + '_' + Date.now().toString(36))),
        lyric: lyric,
        characters: normalizeSceneCharacters(item, index),
        status: normalizeStatus(item.status),
        cacheId: String(item.cacheId || ''),
        fileName: String(item.fileName || ''),
        seed: item.seed == null ? null : item.seed,
        error: String(item.error || '').slice(0, 300)
      };
    }).filter(Boolean);
    var current = Math.max(0, Math.min(lines.length - 1, Number(source.currentIndex) || 0));
    state.lyricSequence = {
      version: 3,
      sourceName: String(source.sourceName || ''),
      title: String(source.title || cleanFileBase(source.sourceName)).slice(0, 80),
      currentIndex: current,
      lines: lines,
      updatedAt: String(source.updatedAt || '')
    };
    return state.lyricSequence;
  }

  function project() {
    return normalizeProject();
  }

  function persist(flush) {
    var p = project();
    p.updatedAt = new Date().toISOString();
    if (!window.NAIDraft) return;
    NAIDraft.mark();
    if (flush === true) NAIDraft.flush();
  }

  function statusLabel(status) {
    if (status === 'done') return '완료';
    if (status === 'failed') return '실패';
    if (status === 'generating') return '생성 중';
    return '대기';
  }

  function statusCounts(p) {
    var done = 0;
    var failed = 0;
    p.lines.forEach(function (line) {
      if (line.status === 'done') done += 1;
      if (line.status === 'failed') failed += 1;
    });
    return { done: done, failed: failed };
  }

  function pageButtons(current, total) {
    if (!total) return '';
    var size = Math.min(5, total);
    var start = Math.max(0, Math.min(current - Math.floor(size / 2), total - size));
    var html = '<button class="lyric-page-button lyric-page-arrow" data-lyric-move="-1"' +
      (current <= 0 ? ' disabled' : '') + '>‹</button>';
    for (var index = start; index < start + size; index += 1) {
      html += '<button class="lyric-page-button' + (index === current ? ' active' : '') +
        '" data-lyric-page="' + index + '">' + (index + 1) + '</button>';
    }
    html += '<button class="lyric-page-button lyric-page-arrow" data-lyric-move="1"' +
      (current >= total - 1 ? ' disabled' : '') + '>›</button>';
    return html;
  }

  function characterLimit() {
    return String(state.model || '').indexOf('V4.5') >= 0 ? 6 : 32;
  }

  function presetPart(character) {
    if (window.NAIPresets && NAIPresets.resolveCharacter) {
      return NAIPresets.resolveCharacter(character);
    }
    return {
      id: String(character && character.presetId || ''),
      name: String(character && character.presetName || ''),
      positive: String(character && character.presetPositive || ''),
      negative: String(character && character.presetNegative || '')
    };
  }

  function combinePrompt(base, extra) {
    if (window.NAIPresets && NAIPresets.combine) return NAIPresets.combine(base, extra);
    base = String(base || '').trim().replace(/,\s*$/, '');
    extra = String(extra || '').trim().replace(/^\s*,\s*/, '');
    return base && extra ? base + ', ' + extra : (base || extra);
  }

  function composedCharacter(character) {
    var preset = presetPart(character || {});
    return {
      positive: combinePrompt(preset.positive, character && character.positive),
      negative: combinePrompt(preset.negative, character && character.negative)
    };
  }

  function snapshotSceneCharacters(line) {
    return (line && Array.isArray(line.characters) ? line.characters : []).map(function (character) {
      return {
        id: String(character.id || ''),
        presetId: String(character.presetId || ''),
        presetName: String(character.presetName || ''),
        presetPositive: String(character.presetPositive || ''),
        presetNegative: String(character.presetNegative || ''),
        positive: String(character.positive || ''),
        negative: String(character.negative || '')
      };
    });
  }

  function sceneSignature(line) {
    return JSON.stringify((line && Array.isArray(line.characters) ? line.characters : []).map(function (character) {
      var composed = composedCharacter(character);
      return {
        presetId: String(character.presetId || ''),
        positive: composed.positive,
        negative: composed.negative
      };
    }));
  }

  function markLinePending(line) {
    if (!line) return;
    if (line.status === 'done' || line.status === 'failed') line.status = 'pending';
    line.error = '';
  }

  var characterPage=0;
  function characterCards(line, disabled) {
    var pages=Math.max(1,Math.ceil(line.characters.length/2));characterPage=Math.min(characterPage,pages-1);
    return line.characters.map(function (character, characterIndex) {
      if(Math.floor(characterIndex/2)!==characterPage)return '';
      var tab = editorTabs[character.id] === 'negative' ? 'negative' : 'positive';
      var value = tab === 'negative' ? character.negative : character.positive;
      var preset = presetPart(character);
      var presetName = preset.name || '프리셋 없음';
      var presetSummary = preset.name
        ? presetName + ' · 특징은 자동 결합'
        : '직접 입력 모드 · 긍정 칸에 전체 캐릭터 프롬프트 입력';
      return '<section class="lyric-character-card" data-lyric-character-card="' + characterIndex + '">' +
        '<div class="lyric-character-head"><div class="lyric-character-identity"><strong>C' +
        (characterIndex + 1) + '</strong><span>' + escapeHtml(presetName) + '</span></div><div class="lyric-character-head-actions">' +
        '<button class="lyric-character-preset" data-select-lyric-preset="' + characterIndex + '"' +
        (disabled ? ' disabled' : '') + '>프리셋</button>' +
        (character.presetId ? '<button class="lyric-character-clear-preset" data-clear-lyric-preset="' +
          characterIndex + '"' + (disabled ? ' disabled' : '') + '>해제</button>' : '') +
        (line.characters.length > 1
          ? '<button class="lyric-character-delete" data-delete-lyric-character="' + characterIndex +
            '"' + (disabled ? ' disabled' : '') + '>삭제</button>' : '') + '</div></div>' +
        '<div class="lyric-character-preset-summary">' + escapeHtml(presetSummary) + '</div>' +
        '<div class="lyric-character-tabs"><button class="' + (tab === 'positive' ? 'active' : '') +
        '" data-lyric-character-tab="positive" data-lyric-character-index="' + characterIndex + '">장면·행동</button>' +
        '<button class="' + (tab === 'negative' ? 'active' : '') +
        '" data-lyric-character-tab="negative" data-lyric-character-index="' + characterIndex + '">추가 부정</button></div>' +
        '<textarea class="lyric-character-prompt" data-lyric-character-input="' + characterIndex +
        '" data-lyric-character-field="' + tab + '" maxlength="' + MAX_PROMPT_LENGTH + '"' +
        (disabled ? ' disabled' : '') + ' placeholder="C' + (characterIndex + 1) + ' ' +
        (tab === 'negative' ? '이 줄에서 추가할 부정 프롬프트' :
          (preset.name ? '이 줄의 장면·행동·표정·의상 변화' : '캐릭터 외형·행동·표정·의상·위치')) + '">' +
        escapeHtml(value) + '</textarea></section>';
    }).join('');
  }

  function render() {
    var p = project();
    var body = query('#lyricSequenceBody');
    var summary = query('#lyricSequenceSummary');
    if (!body || !summary) return;
    if (!p.lines.length) {
      summary.textContent = 'TXT 한 줄마다 이미지 한 장';
      body.innerHTML = '<div class="lyric-empty"><strong>가사 TXT를 불러오세요</strong>' +
        '<p>빈 줄은 제외되며, 가사의 각 줄이 이미지 한 장이 됩니다. 줄마다 한 명 이상의 캐릭터 프롬프트를 작성합니다.</p>' +
        '<button id="loadLyricSequence" class="action primary">가사 TXT 선택</button></div>';
      bindBody();
      return;
    }
    var counts = statusCounts(p);
    var index = Math.max(0, Math.min(p.currentIndex, p.lines.length - 1));
    p.currentIndex = index;
    var line = p.lines[index];
    var currentGenerating = run.active && run.currentIndex === index && !run.waiting;
    summary.textContent = p.sourceName + ' · ' + p.lines.length + '줄';
    body.innerHTML = '<div class="lyric-project">' +
      '<div class="lyric-project-bar"><div class="lyric-project-name">' + escapeHtml(p.title || p.sourceName) + '</div>' +
      '<div class="lyric-progress">완료 ' + counts.done + ' / ' + p.lines.length +
      (counts.failed ? ' · 실패 ' + counts.failed : '') + '</div>' +
      '<button id="openLyricReview" class="lyric-compact-button" aria-label="가사 전체 확인" title="가사 전체 확인">전체</button>' +
      '<button id="replaceLyricSequence" class="lyric-compact-button"' + (run.active ? ' disabled' : '') + '>새 가사</button></div>' +
      '<div class="lyric-page-bar">' + pageButtons(index, p.lines.length) + '</div>' +
      '<section class="lyric-line-card"><div class="lyric-scene-meta"><strong>' +
      (index + 1) + '번째 이미지</strong><span class="lyric-status ' + line.status + '">' +
      statusLabel(line.status) + '</span></div>' +
      '<div class="lyric-text">' + escapeHtml(line.lyric) + '</div></section>' +
      '<div class="lyric-character-tools"><strong>이 줄의 캐릭터 ' + line.characters.length + '명</strong><div>' +
      '<button id="copyCurrentCharacters" class="lyric-compact-button"' + (currentGenerating ? ' disabled' : '') +
      '>현재값 복사</button><button id="copyPreviousLyricCharacters" class="lyric-compact-button"' +
      (index <= 0 || currentGenerating ? ' disabled' : '') + '>이전 줄 복사</button></div></div>' +
      '<div class="ux-lyric-tools"><button id="lyricTags" class="lyric-compact-button">★ 태그·문구</button><button id="lyricCharPrev" class="lyric-compact-button">이전 캐릭터</button><span>'+(characterPage+1)+' / '+Math.max(1,Math.ceil(line.characters.length/2))+'</span><button id="lyricCharNext" class="lyric-compact-button">다음 캐릭터</button></div>' +
      '<div id="lyricCharacterScroll" class="lyric-character-scroll">' + characterCards(line, currentGenerating) +
      '<button id="addLyricCharacter" class="lyric-add-character"' +
      (currentGenerating || line.characters.length >= characterLimit() ? ' disabled' : '') +
      '>＋ 캐릭터 추가</button></div>' +
      '<div class="lyric-run-note">' + (run.active
        ? (run.waiting ? '다음 이미지 대기 중' : (run.completed + ' / ' + run.queue.length + ' 생성 진행 중'))
        : '메인 프롬프트는 공통 유지 · 이 줄의 캐릭터 프롬프트만 사용 · 결과 자동저장') + '</div>' +
      '<div class="lyric-run-bar">' + (run.active
        ? '<button id="stopLyricRun" class="action lyric-stop">연속 생성 중단</button>'
        : '<button id="generateLyricLine" class="action">이 줄 생성</button>' +
          '<button id="generateAllLyrics" class="action primary">미완료 줄 연속 생성</button>') + '</div></div>';
    bindBody();
    query('#lyricTags').onclick=function(){if(window.NAIUX)NAIUX.openTags('lyric');};query('#lyricCharPrev').disabled=!characterPage;query('#lyricCharNext').disabled=characterPage>=Math.ceil(line.characters.length/2)-1;query('#lyricCharPrev').onclick=function(){characterPage--;render();};query('#lyricCharNext').onclick=function(){characterPage++;render();};
  }

  function setCurrentIndex(index) {
    characterPage=0;
    var p = project();
    p.currentIndex = Math.max(0, Math.min(p.lines.length - 1, Number(index) || 0));
    persist(false);
    render();
  }

  function bindBody() {
    var load = query('#loadLyricSequence');
    var replace = query('#replaceLyricSequence');
    var review = query('#openLyricReview');
    if (load) load.onclick = chooseFile;
    if (replace) replace.onclick = chooseFile;
    if (review) review.onclick = openReview;
    Array.prototype.forEach.call(document.querySelectorAll('[data-lyric-page]'), function (button) {
      button.onclick = function () { setCurrentIndex(Number(button.dataset.lyricPage)); };
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-lyric-move]'), function (button) {
      button.onclick = function () {
        setCurrentIndex(project().currentIndex + Number(button.dataset.lyricMove));
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-lyric-character-tab]'), function (button) {
      button.onclick = function () {
        var p = project();
        var line = p.lines[p.currentIndex];
        var character = line && line.characters[Number(button.dataset.lyricCharacterIndex)];
        if (!character) return;
        editorTabs[character.id] = button.dataset.lyricCharacterTab === 'negative' ? 'negative' : 'positive';
        render();
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-lyric-character-input]'), function (input) {
      input.oninput = function () {
        var p = project();
        var line = p.lines[p.currentIndex];
        var character = line && line.characters[Number(input.dataset.lyricCharacterInput)];
        if (!character) return;
        var field = input.dataset.lyricCharacterField === 'negative' ? 'negative' : 'positive';
        character[field] = input.value.slice(0, MAX_PROMPT_LENGTH);
        markLinePending(line);
        persist(false);
      };
      input.onblur = function () { persist(true); };
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-select-lyric-preset]'), function (button) {
      button.onclick = function () {
        if (!window.NAIPresets || !NAIPresets.pickCharacter) {
          toast('캐릭터 프리셋을 불러오지 못했습니다.');
          return;
        }
        var characterIndex = Number(button.dataset.selectLyricPreset);
        NAIPresets.pickCharacter(function (preset) {
          var p = project();
          var line = p.lines[p.currentIndex];
          var character = line && line.characters[characterIndex];
          if (!character || !preset) return;
          character.presetId = String(preset.id || '');
          character.presetName = String(preset.name || '');
          character.presetPositive = String(preset.positive || '');
          character.presetNegative = String(preset.negative || '');
          markLinePending(line);
          persist(true);
          render();
          toast(preset.name + ' 프리셋을 이 줄 C' + (characterIndex + 1) + '에 연결했습니다.');
        });
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-clear-lyric-preset]'), function (button) {
      button.onclick = function () {
        var p = project();
        var line = p.lines[p.currentIndex];
        var character = line && line.characters[Number(button.dataset.clearLyricPreset)];
        if (!character) return;
        character.presetId = '';
        character.presetName = '';
        character.presetPositive = '';
        character.presetNegative = '';
        markLinePending(line);
        persist(true);
        render();
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-delete-lyric-character]'), function (button) {
      button.onclick = function () {
        var p = project();
        var line = p.lines[p.currentIndex];
        if (!line || line.characters.length <= 1) return;
        line.characters.splice(Number(button.dataset.deleteLyricCharacter), 1);
        markLinePending(line);
        persist(true);
        render();
      };
    });
    var addCharacter = query('#addLyricCharacter');
    if (addCharacter) addCharacter.onclick = function () {
      var p = project();
      var line = p.lines[p.currentIndex];
      if (!line || line.characters.length >= characterLimit()) return;
      line.characters.push({
        id: characterId(p.currentIndex, line.characters.length),
        presetId: '', presetName: '', presetPositive: '', presetNegative: '',
        positive: '', negative: ''
      });
      markLinePending(line);
      persist(true);
      render();
      var scroll = query('#lyricCharacterScroll');
      if (scroll) scroll.scrollTop = scroll.scrollHeight || 0;
    };
    var copyPrevious = query('#copyPreviousLyricCharacters');
    if (copyPrevious) copyPrevious.onclick = function () {
      var p = project();
      if (p.currentIndex <= 0) return;
      var current = p.lines[p.currentIndex];
      current.characters = p.lines[p.currentIndex - 1].characters.map(function (character, characterIndex) {
        return {
          id: characterId(p.currentIndex, characterIndex),
          presetId: character.presetId,
          presetName: character.presetName,
          presetPositive: character.presetPositive,
          presetNegative: character.presetNegative,
          positive: character.positive,
          negative: character.negative
        };
      });
      markLinePending(current);
      persist(true);
      render();
    };
    var copyCurrent = query('#copyCurrentCharacters');
    if (copyCurrent) copyCurrent.onclick = function () {
      var p = project();
      var current = p.lines[p.currentIndex];
      var source = Array.isArray(state.characters) ? state.characters.slice(0, characterLimit()) : [];
      current.characters = source.length ? source.map(function (character, characterIndex) {
        return {
          id: characterId(p.currentIndex, characterIndex),
          presetId: '',
          presetName: '',
          presetPositive: '',
          presetNegative: '',
          positive: String(character.positive || ''),
          negative: String(character.negative || '')
        };
      }) : [{
        id: characterId(p.currentIndex, 0), presetId: '', presetName: '',
        presetPositive: '', presetNegative: '', positive: '', negative: ''
      }];
      markLinePending(current);
      persist(true);
      render();
    };
    var single = query('#generateLyricLine');
    var all = query('#generateAllLyrics');
    var stop = query('#stopLyricRun');
    if (single) single.onclick = function () { start([project().currentIndex]); };
    if (all) all.onclick = startIncomplete;
    if (stop) stop.onclick = function () { stopRun('사용자 중단'); };
  }

  function chooseFile() {
    if (run.active) {
      toast('연속 생성을 중단한 뒤 새 가사를 불러와 주세요.');
      return;
    }
    query('#lyricSequenceFile').click();
  }

  function parseLyrics(text) {
    var output = [];
    String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).forEach(function (raw) {
      var lyric = raw.trim();
      if (!lyric || output.length >= MAX_LINES) return;
      output.push({
        id: 'lyric_' + output.length + '_' + Date.now().toString(36),
        lyric: lyric.slice(0, MAX_LYRIC_LENGTH),
        characters: [{
          id: characterId(output.length, 0), presetId: '', presetName: '',
          presetPositive: '', presetNegative: '', positive: '', negative: ''
        }],
        status: 'pending',
        cacheId: '',
        fileName: '',
        seed: null,
        error: ''
      });
    });
    return output;
  }

  async function importLyrics(file) {
    if (!file) return;
    if (!/\.txt$/i.test(file.name || '') && String(file.type || '') !== 'text/plain') {
      toast('TXT 가사 파일만 사용할 수 있습니다.');
      return;
    }
    var lines = parseLyrics(await file.text());
    if (!lines.length) {
      toast('가사 줄을 찾지 못했습니다.');
      return;
    }
    if (project().lines.length && !confirm('현재 가사와 작성한 프롬프트를 새 파일로 교체할까요?')) return;
    state.lyricSequence = {
      version: 3,
      sourceName: String(file.name || 'lyrics.txt'),
      title: cleanFileBase(file.name),
      currentIndex: 0,
      lines: lines,
      updatedAt: new Date().toISOString()
    };
    persist(true);
    render();
    toast(lines.length + '줄을 불러왔습니다.');
  }

  function open() {
    normalizeProject();
    render();
    query('#lyricSequenceModal').classList.remove('hidden');
  }

  function close() {
    closeReview();
    query('#lyricSequenceModal').classList.add('hidden');
    persist(true);
  }

  function isOpen() {
    var modal = query('#lyricSequenceModal');
    return !!modal && !modal.classList.contains('hidden');
  }

  function isReviewOpen() {
    var modal = query('#lyricReviewModal');
    return !!modal && !modal.classList.contains('hidden');
  }

  function reviewPrompt(line) {
    return (line && Array.isArray(line.characters) ? line.characters : []).map(function (character, index) {
      var composed = composedCharacter(character);
      return 'C' + (index + 1) + ' ' + (composed.positive || '프롬프트 없음');
    }).join(' · ');
  }

  function reviewPageButtons(current, total) {
    if (total <= 1) return '';
    var size = Math.min(5, total);
    var start = Math.max(0, Math.min(current - Math.floor(size / 2), total - size));
    var html = '<button data-lyric-review-move="-1"' + (current <= 0 ? ' disabled' : '') + '>‹</button>';
    for (var page = start; page < start + size; page += 1) {
      html += '<button class="' + (page === current ? 'active' : '') + '" data-lyric-review-page="' +
        page + '">' + (page + 1) + '</button>';
    }
    return html + '<button data-lyric-review-move="1"' +
      (current >= total - 1 ? ' disabled' : '') + '>›</button>';
  }

  function renderReview() {
    var p = project();
    var list = query('#lyricReviewList');
    var pages = query('#lyricReviewPages');
    var summary = query('#lyricReviewSummary');
    if (!list || !pages || !summary) return;
    var counts = statusCounts(p);
    var totalPages = Math.max(1, Math.ceil(p.lines.length / REVIEW_PAGE_SIZE));
    reviewPage = Math.max(0, Math.min(totalPages - 1, Number(reviewPage) || 0));
    var start = reviewPage * REVIEW_PAGE_SIZE;
    summary.textContent = p.lines.length + '줄 · 완료 ' + counts.done +
      (counts.failed ? ' · 실패 ' + counts.failed : '') + ' · 페이지 ' + (reviewPage + 1) + '/' + totalPages;
    list.innerHTML = p.lines.slice(start, start + REVIEW_PAGE_SIZE).map(function (line, offset) {
      var index = start + offset;
      var thumb = line.cacheId
        ? '<img class="lyric-review-thumb" src="' + escapeHtml(cachedImageUrl(line.cacheId)) + '" alt="' +
          (index + 1) + '번째 결과">'
        : '<div class="lyric-review-thumb empty">결과 없음</div>';
      return '<section class="lyric-review-row">' + thumb + '<div class="lyric-review-copy">' +
        '<div class="lyric-review-meta"><strong>' + (index + 1) + '번</strong><span class="lyric-status ' +
        line.status + '">' + statusLabel(line.status) + '</span></div>' +
        '<div class="lyric-review-lyric">' + escapeHtml(line.lyric) + '</div>' +
        '<div class="lyric-review-prompt">' + escapeHtml(reviewPrompt(line)) + '</div></div>' +
        '<button class="lyric-review-open" data-lyric-review-line="' + index + '">열기</button></section>';
    }).join('');
    pages.innerHTML = reviewPageButtons(reviewPage, totalPages);
    Array.prototype.forEach.call(document.querySelectorAll('[data-lyric-review-line]'), function (button) {
      button.onclick = function () { openLine(Number(button.dataset.lyricReviewLine)); };
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-lyric-review-page]'), function (button) {
      button.onclick = function () { reviewPage = Number(button.dataset.lyricReviewPage); renderReview(); };
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-lyric-review-move]'), function (button) {
      button.onclick = function () { reviewPage += Number(button.dataset.lyricReviewMove); renderReview(); };
    });
  }

  function openReview() {
    var p = project();
    if (!p.lines.length) {
      toast('먼저 가사를 불러와 주세요.');
      return;
    }
    reviewPage = Math.floor(p.currentIndex / REVIEW_PAGE_SIZE);
    renderReview();
    query('#lyricReviewModal').classList.remove('hidden');
  }

  function closeReview() {
    var modal = query('#lyricReviewModal');
    if (modal) modal.classList.add('hidden');
  }

  function openLine(index) {
    var p = project();
    if (!p.lines.length) return false;
    p.currentIndex = Math.max(0, Math.min(p.lines.length - 1, Number(index) || 0));
    closeReview();
    persist(false);
    render();
    query('#lyricSequenceModal').classList.remove('hidden');
    return true;
  }

  function resultLineIndex(meta) {
    var p = project();
    if (!meta || meta.lyricSequence !== true || !p.lines.length) return -1;
    var id = String(meta.lyricLineId || '');
    if (id) {
      var byId = p.lines.findIndex(function (line) { return String(line.id) === id; });
      if (byId >= 0) return byId;
    }
    if (String(meta.lyricSourceName || '') && String(meta.lyricSourceName) !== String(p.sourceName)) return -1;
    var byNumber = Number(meta.sequenceIndex) - 1;
    return Number.isInteger(byNumber) && byNumber >= 0 && byNumber < p.lines.length ? byNumber : -1;
  }

  function canReuseResult(meta) {
    return resultLineIndex(meta) >= 0;
  }

  function reuseResult(meta) {
    var index = resultLineIndex(meta);
    if (index < 0) return false;
    var p = project();
    var line = p.lines[index];
    var snapshot = Array.isArray(meta.lyricCharacters) && meta.lyricCharacters.length
      ? meta.lyricCharacters : (Array.isArray(meta.request && meta.request.characters)
        ? meta.request.characters.map(function (character) {
            return {
              presetId: '', presetName: '', presetPositive: '', presetNegative: '',
              positive: String(character && character.positive || ''),
              negative: String(character && character.negative || '')
            };
          }) : []);
    if (!snapshot.length) return false;
    line.characters = normalizeSceneCharacters({ characters: snapshot }, index);
    markLinePending(line);
    p.currentIndex = index;
    persist(true);
    closeReview();
    render();
    query('#lyricSequenceModal').classList.remove('hidden');
    toast((index + 1) + '번째 줄에 결과 프롬프트를 복원했습니다.');
    return true;
  }

  function firstMissingCharacterPrompt(indices) {
    var p = project();
    for (var position = 0; position < indices.length; position += 1) {
      var index = indices[position];
      var line = p.lines[index];
      if (!line || !line.characters.length) return { lineIndex: index, characterIndex: 0 };
      for (var characterIndex = 0; characterIndex < line.characters.length; characterIndex += 1) {
        if (!composedCharacter(line.characters[characterIndex]).positive) {
          return { lineIndex: index, characterIndex: characterIndex };
        }
      }
    }
    return null;
  }

  function startIncomplete() {
    var p = project();
    var indices = [];
    p.lines.forEach(function (line, index) {
      if (line.status !== 'done') indices.push(index);
    });
    if (!indices.length) {
      toast('모든 가사 줄의 생성이 완료되었습니다.');
      return;
    }
    start(indices);
  }

  function start(indices) {
    if (run.active || state.generating) {
      toast('이미 생성 작업이 진행 중입니다.');
      return;
    }
    if (window.NAIAutoUI && NAIAutoUI.isRunning && NAIAutoUI.isRunning()) {
      toast('일반 자동생성을 먼저 중단해 주세요.');
      return;
    }
    if (!window.AndroidNovelAI || !AndroidNovelAI.generateImage) {
      toast('Android APK에서 생성할 수 있습니다.');
      return;
    }
    if (AndroidNovelAI.hasToken && AndroidNovelAI.hasToken() !== true) {
      openSettings();
      toast('먼저 API 키를 연결해 주세요.');
      return;
    }
    indices = (indices || []).filter(function (index) {
      return Number.isInteger(index) && index >= 0 && index < project().lines.length;
    });
    if (!indices.length) return;
    var missing = firstMissingCharacterPrompt(indices);
    if (missing) {
      setCurrentIndex(missing.lineIndex);
      toast((missing.lineIndex + 1) + '번째 줄 C' + (missing.characterIndex + 1) +
        '의 캐릭터 프리셋을 선택하거나 프롬프트를 입력해 주세요.');
      return;
    }
    var account = accountValues();
    if (account.total != null && account.total < estimateAnlas()) {
      toast('Anlas가 부족합니다.');
      return;
    }
    pendingStart = indices.slice();
    if (AndroidNovelAI.prepareAutoGenerationNotification &&
        AndroidNovelAI.prepareAutoGenerationNotification() !== true) {
      awaitingNotification = true;
      toast('알림 권한을 허용하면 가사 연속 생성을 시작합니다.');
      return;
    }
    begin(indices);
  }

  function begin(indices) {
    pendingStart = null;
    awaitingNotification = false;
    clearTimeout(run.timer);
    run.active = true;
    run.waiting = false;
    run.stop = false;
    run.queue = indices.slice();
    run.position = 0;
    run.completed = 0;
    run.failures = 0;
    run.attempts = 0;
    run.currentIndex = -1;
    run.sentSignature = '';
    setGenerating(true);
    startForeground();
    render();
    next();
  }

  function notificationText() {
    if (run.stop) return '가사 시퀀스 중단 대기';
    if (run.waiting) return '다음 가사 이미지 대기';
    return '가사 이미지 생성 중';
  }

  function startForeground() {
    try {
      if (AndroidNovelAI.startAutoGenerationForeground) {
        AndroidNovelAI.startAutoGenerationForeground(
          run.completed, run.queue.length, false, notificationText());
      }
    } catch (ignored) {}
  }

  function updateForeground() {
    if (!run.active || run.stop) return;
    try {
      if (AndroidNovelAI.updateAutoGenerationForeground) {
        AndroidNovelAI.updateAutoGenerationForeground(
          run.completed, run.queue.length, false, notificationText());
      }
    } catch (ignored) {}
  }

  function stopForeground() {
    try {
      if (window.AndroidNovelAI && AndroidNovelAI.stopAutoGenerationForeground) {
        AndroidNovelAI.stopAutoGenerationForeground();
      }
    } catch (ignored) {}
  }

  function completeForeground(completed, target) {
    try {
      if (window.AndroidNovelAI && AndroidNovelAI.completeAutoGenerationForeground) {
        AndroidNovelAI.completeAutoGenerationForeground(completed, target, '가사 시퀀스 완료');
      }
    } catch (ignored) {}
  }

  function requestFor(line) {
    var request = window.NAIAutoUI && NAIAutoUI.buildRequest
      ? NAIAutoUI.buildRequest()
      : {
          prompt: state.mainPositive,
          negativePrompt: state.mainNegative,
          characters: state.characters.map(function (character) {
            return {
              positive: character.positive || '',
              negative: character.negative || '',
              x: character.x,
              y: character.y
            };
          }),
          model: modelWireId(state.model),
          sampler: state.sampler,
          width: state.width,
          height: state.height,
          steps: state.steps,
          scale: state.scale
        };
    var count = line.characters.length;
    request.prompt = String(state.mainPositive || '').trim();
    request.characters = line.characters.map(function (character, index) {
      var savedPosition = Array.isArray(state.characters) ? state.characters[index] : null;
      var composed = composedCharacter(character);
      return {
        positive: composed.positive,
        negative: composed.negative,
        x: savedPosition && Number.isFinite(Number(savedPosition.x))
          ? Number(savedPosition.x) : (index + 1) / (count + 1),
        y: savedPosition && Number.isFinite(Number(savedPosition.y))
          ? Number(savedPosition.y) : 0.5
      };
    });
    return request;
  }

  function next() {
    if (!run.active) return;
    if (run.stop || run.position >= run.queue.length) {
      finish(run.stop ? '사용자 중단' : '완료');
      return;
    }
    var p = project();
    var index = run.queue[run.position];
    var line = p.lines[index];
    var missingCharacter = !line ? 0 : line.characters.findIndex(function (character) {
      return !composedCharacter(character).positive;
    });
    if (!line || missingCharacter >= 0) {
      if (line) line.status = 'pending';
      if (line) p.currentIndex = index;
      persist(true);
      finish('프롬프트 입력 필요');
      return;
    }
    run.waiting = false;
    run.currentIndex = index;
    run.sentSignature = sceneSignature(line);
    line.status = 'generating';
    line.error = '';
    if (isOpen() && p.currentIndex === index) render();
    persist(true);
    updateForeground();
    try {
      var request = requestFor(line);
      state.pendingGenerationRequest = JSON.parse(JSON.stringify(request));
      AndroidNovelAI.generateImage(JSON.stringify(request));
    } catch (error) {
      handleError({ message: error.message || '요청 실패' });
    }
  }

  function preferredFileName(index, currentProject) {
    var p = currentProject || project();
    var digits = Math.max(3, String(p.lines.length).length);
    return cleanFileBase(p.title || p.sourceName) + '_' + String(index + 1).padStart(digits, '0') + '.png';
  }

  function handleSuccess(payload) {
    try {
      var result = JSON.parse(payload);
      if (!result.cacheId || !result.thumbnailDataUrl) throw new Error('임시 이미지 데이터가 없습니다.');
      var p = project();
      var index = run.currentIndex;
      var line = p.lines[index];
      if (!line) throw new Error('가사 줄을 찾을 수 없습니다.');
      var fileName = preferredFileName(index, p);
      var item = addGeneratedImage(result, generationResultMeta({
        fileName: fileName,
        preferredFileName: fileName,
        seed: result.seed,
        model: result.model,
        auto: true,
        lyricSequence: true,
        lyricLine: line.lyric,
        lyricLineId: line.id,
        lyricSourceName: p.sourceName,
        lyricProjectTitle: p.title,
        lyricCharacters: snapshotSceneCharacters(line),
        sequenceIndex: index + 1,
        generatedAt: new Date().toISOString()
      }));
      if (item && item.saveState !== 'saving' && item.saveState !== 'saved') {
        requestSaveItem(item, true);
      }
      line.status = sceneSignature(line) === run.sentSignature ? 'done' : 'pending';
      line.cacheId = String(result.cacheId || '');
      line.fileName = fileName;
      line.seed = result.seed == null ? null : result.seed;
      line.error = '';
      run.completed += 1;
      run.attempts = 0;
      run.position += 1;
      if (isOpen() && p.currentIndex === index && run.position < run.queue.length) {
        p.currentIndex = run.queue[run.position];
      }
      persist(true);
      if (run.stop || run.position >= run.queue.length) {
        finish(run.stop ? '사용자 중단' : '완료');
      } else {
        scheduleNext();
      }
    } catch (error) {
      handleError({ message: error.message || '생성 결과 처리 오류' });
    }
  }

  function errorObject(payload) {
    if (payload && typeof payload === 'object') return payload;
    try { return JSON.parse(payload); } catch (ignored) { return { message: String(payload || '') }; }
  }

  function handleError(payload) {
    state.pendingGenerationRequest = null;
    var error = errorObject(payload);
    var message = String(error.message || '알 수 없는 오류');
    var fatal = error.status === 401 || error.status === 402 || error.status === 403 ||
      /auth|token|anlas|subscription|quota/i.test(message);
    var p = project();
    var line = p.lines[run.currentIndex];
    run.attempts += 1;
    if (!fatal && !run.stop && run.attempts < 3) {
      if (line) line.status = 'pending';
      persist(true);
      toast('생성 오류 · 잠시 후 재시도합니다.');
      scheduleNext(true);
      return;
    }
    if (line) {
      line.status = 'failed';
      line.error = message.slice(0, 300);
    }
    run.failures += 1;
    run.attempts = 0;
    run.position += 1;
    persist(true);
    if (fatal || run.stop || run.position >= run.queue.length) {
      finish(fatal ? '인증 또는 잔여량 오류' : (run.stop ? '사용자 중단' : '완료'));
      toast(message);
    } else {
      scheduleNext();
    }
  }

  function scheduleNext(retryCurrent) {
    if (!run.active) return;
    run.waiting = true;
    clearTimeout(run.timer);
    updateForeground();
    if (isOpen()) render();
    var configured = Number(state.autoSettings && state.autoSettings.interval);
    var delay = Math.max(0.5, Math.min(10, Number.isFinite(configured) ? configured : 2));
    if (retryCurrent) delay = Math.max(delay, 1.5);
    run.timer = setTimeout(function () {
      run.waiting = false;
      next();
    }, delay * 1000);
  }

  function stopRun(reason) {
    if (!run.active) return;
    run.stop = true;
    clearTimeout(run.timer);
    stopForeground();
    if (run.waiting) finish(reason || '중단');
    else if (isOpen()) render();
  }

  function finish(reason) {
    clearTimeout(run.timer);
    var p = project();
    var current = p.lines[run.currentIndex];
    if (current && current.status === 'generating') current.status = 'pending';
    var completed = run.completed;
    var failures = run.failures;
    var target = run.queue.length;
    run.active = false;
    run.waiting = false;
    run.stop = false;
    run.queue = [];
    run.position = 0;
    run.currentIndex = -1;
    run.sentSignature = '';
    if (reason === '완료') completeForeground(completed, target);
    else stopForeground();
    setGenerating(false);
    persist(true);
    if (isOpen()) render();
    toast('가사 시퀀스 ' + reason + ' · ' + completed + '장' + (failures ? ' · 실패 ' + failures : ''));
  }

  function installPanelEntry() {
    var previousRender = renderPanel;
    var previousBind = bindPanel;
    renderPanel = function (number) {
      var html = previousRender(number);
      if (number !== 4) return html;
      return html.replace(
        '<button id="openAutoDataEditor" class="auto-small-button">데이터 관리</button>',
        '<div class="auto-head-actions"><button id="openLyricSequence" class="auto-small-button lyric-entry-button">가사 시퀀스</button>' +
        '<button id="openAutoDataEditor" class="auto-small-button">데이터 관리</button></div>'
      );
    };
    bindPanel = function (number) {
      previousBind(number);
      if (number === 4) {
        var button = query('#openLyricSequence', panelContent);
        if (button) button.onclick = open;
      }
    };
  }

  function installCallbacks() {
    var previousSuccess = window.NAIApp.onGenerationSuccess;
    var previousError = window.NAIApp.onGenerationError;
    window.NAIApp.onGenerationSuccess = function (payload) {
      if (run.active) return handleSuccess(payload);
      return previousSuccess.call(this, payload);
    };
    window.NAIApp.onGenerationError = function (payload) {
      if (run.active) return handleError(payload);
      return previousError.call(this, payload);
    };

    if (window.NAIAutoUI) {
      var previousPermission = NAIAutoUI.onNotificationPermissionResult;
      var previousStopFromNotification = NAIAutoUI.stopFromNotification;
      var previousStopFromNativeError = NAIAutoUI.stopFromNativeError;
      NAIAutoUI.onNotificationPermissionResult = function (granted) {
        if (awaitingNotification) {
          var indices = pendingStart;
          awaitingNotification = false;
          pendingStart = null;
          if (granted === true && indices && indices.length) begin(indices);
          else toast('알림 권한이 필요합니다.');
          return;
        }
        return previousPermission(granted);
      };
      NAIAutoUI.stopFromNotification = function () {
        if (run.active) return stopRun('알림에서 중단');
        return previousStopFromNotification();
      };
      NAIAutoUI.stopFromNativeError = function () {
        if (run.active) return finish('백그라운드 알림 오류');
        return previousStopFromNativeError();
      };
    }

    var previousBack = window.NAIApp.handleSystemBack;
    window.NAIApp.handleSystemBack = function () {
      if (isReviewOpen()) {
        closeReview();
        return true;
      }
      if (isOpen()) {
        close();
        return true;
      }
      return previousBack ? previousBack.call(this) : false;
    };
  }

  normalizeProject();
  installPanelEntry();
  installCallbacks();
  query('#closeLyricSequence').onclick = close;
  query('#closeLyricReview').onclick = closeReview;
  query('#lyricSequenceFile').onchange = function () {
    var file = this.files && this.files[0];
    this.value = '';
    if (file) importLyrics(file).catch(function (error) {
      toast('가사 파일 오류 · ' + (error.message || '읽을 수 없습니다.'));
    });
  };

  function onPresetChange(type, presetId) {
    if (type !== 'characters' || !presetId) return;
    var p = project();
    var changed = false;
    p.lines.forEach(function (line) {
      var usesPreset = line.characters.some(function (character) {
        return String(character.presetId || '') === String(presetId);
      });
      if (usesPreset) {
        markLinePending(line);
        changed = true;
      }
    });
    if (!changed) return;
    persist(true);
    if (isOpen()) render();
  }

  window.NAILyricSequence = {
    open: open,
    close: close,
    openLine: openLine,
    openReview: openReview,
    closeReview: closeReview,
    canReuseResult: canReuseResult,
    reuseResult: reuseResult,
    render: render,
    normalize: normalizeProject,
    parseLyrics: parseLyrics,
    buildRequest: function (index) {
      var p = project();
      var line = p.lines[Math.max(0, Math.min(p.lines.length - 1, Number(index) || 0))];
      return line ? requestFor(line) : null;
    },
    startIncomplete: startIncomplete,
    stop: stopRun,
    isRunning: function () { return run.active; },
    onPresetChange: onPresetChange,
    onSuccess: handleSuccess,
    onError: handleError
  };
}());
