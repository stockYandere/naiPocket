/*
 * Tag autocomplete: a row of suggestions right above the keyboard for every
 * prompt textarea. Tapping one replaces the tag being typed and adds ", ".
 *
 * Saved entries match from the first letter. Learned tags and the bundled
 * dictionary (tag-data.js) start at two letters. Long press hides an item.
 * The row stays up while a prompt field is focused and takes its own space
 * (--tag-suggest-space), so it never covers buttons or jumps while typing.
 */
(function () {
  'use strict';
  var MAX_SUGGESTIONS = 20, MAX_LEARNED = 3000, MAX_HIDDEN = 2000, MIN_QUERY = 2, LONG_PRESS_MS = 550;
  var SEPARATOR = /[,\n{}\[\]|]/;
  var bundled = null, bundledLoading = false;
  var activeInput = null, current = null, pressTimer = null, longPressed = false;
  var lastState = null; // input, value and caret of the last lookup; one keystroke fires several events

  function q(selector) { return document.querySelector(selector); }
  function key(text) {
    return String(text || '').normalize('NFC').toLowerCase().replace(/\\([()])/g, '$1')
      .replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // ---- learned tags -------------------------------------------------------

  var learnedKeys = new WeakMap();
  function memory() {
    var value = state.tagMemory && typeof state.tagMemory === 'object' ? state.tagMemory : {};
    if (!Array.isArray(value.tags)) value.tags = [];
    if (!Array.isArray(value.hidden)) value.hidden = [];
    value.version = 1;
    state.tagMemory = value;
    return value;
  }
  function hiddenSet() {
    var set = Object.create(null);
    memory().hidden.forEach(function (k) { set[k] = true; });
    return set;
  }

  /** Splits a prompt into plain tags: weights, braces and artist tags are dropped. */
  function promptTags(text) {
    return String(text || '').split(/::|[,\n{}\[\]|]/).map(function (part) {
      return part.replace(/^\s*[+-]?(?:\d+(?:\.\d*)?|\.\d+)\s*$/, '').replace(/\s+/g, ' ').trim();
    }).filter(function (tag) {
      return tag.length >= 2 && tag.length <= 80 && !/^artist\s*:/i.test(tag) &&
        (tag.match(/ /g) || []).length <= 5 && !/^[\d.\s:+-]+$/.test(tag);
    });
  }

  /** Called once per 생성 press with the prompts that were sent. */
  function learn(texts) {
    var store = memory(), hidden = hiddenSet(), byKey = Object.create(null), now = Date.now(), seen = Object.create(null);
    store.tags.forEach(function (entry) { byKey[key(entry[0])] = entry; });
    (Array.isArray(texts) ? texts : [texts]).forEach(function (text) {
      promptTags(text).forEach(function (tag) {
        var k = key(tag);
        if (!k || hidden[k] || seen[k]) return;
        seen[k] = true;
        var entry = byKey[k];
        if (entry) { entry[0] = tag; entry[1] += 1; entry[2] = now; }
        else { entry = [tag, 1, now]; byKey[k] = entry; store.tags.push(entry); }
      });
    });
    if (store.tags.length > MAX_LEARNED) {
      store.tags.sort(function (a, b) { return b[1] - a[1] || b[2] - a[2]; });
      store.tags.length = MAX_LEARNED;
    }
    if (window.NAIRandomPreferences) NAIRandomPreferences.flush();
    return Object.keys(seen).length;
  }

  function hide(text) {
    var store = memory(), k = key(text);
    if (!k) return;
    store.tags = store.tags.filter(function (entry) { return key(entry[0]) !== k; });
    if (store.hidden.indexOf(k) < 0) store.hidden.push(k);
    if (store.hidden.length > MAX_HIDDEN) store.hidden = store.hidden.slice(-MAX_HIDDEN);
    if (window.NAIRandomPreferences) NAIRandomPreferences.flush();
  }

  // ---- bundled Danbooru list ----------------------------------------------

  /** tag-data.js lines, most used first: <kind><tag>[\t<work>]; kind g/c/h/m. */
  function parseLine(line, rank) {
    var kind = line.charAt(0), parts = line.slice(1).split('\t'), name = parts[0].replace(/_/g, ' ');
    var work = (parts[1] || '').replace(/_/g, ' ');
    var text = kind === 'h' && work && !/\([^()]+\)$/.test(name) ? name + ' (' + work + ')' : name;
    return { text: text, key: key(text), kind: kind, rank: rank };
  }
  function parseBundled(raw) {
    return String(raw || '').split('\n').map(parseLine).filter(function (entry) { return entry.key; });
  }
  // Every adjacent pair is indexed, including matches inside words. Keep source
  // order in each bucket so the existing ranking and 120-hit limit are unchanged.
  function indexBundled(raw) {
    var lines = String(raw || '').split('\n'), pos = 0;
    var index = Object.create(null);
    function batch() {
      var end = Math.min(lines.length, pos + 800), until = Date.now() + 5;
      while (pos < end) {
        var line = lines[pos++];
        if (line.length < 2) continue;
        var item = parseLine(line, pos - 1), k = item.key;
        for (var j = 0; j + 1 < k.length; j++) {
          var pair = k.slice(j,j+2), bucket = index[pair] || (index[pair] = []);
          if (bucket[bucket.length-1] !== item) bucket.push(item);
        }
        if ((pos & 63) === 0 && Date.now() >= until) break;
      }
      if (pos < lines.length) { setTimeout(batch, 0); return; }
      bundled = index;
      bundledLoading = false;
      lastState = null;
      if (activeInput) update(activeInput);
    }
    batch();
  }
  function loadBundled() {
    if (bundled || bundledLoading) return;
    bundledLoading = true;
    if (typeof window.NAITagData === 'string') { indexBundled(window.NAITagData); return; }
    var script = document.createElement('script');
    script.src = 'tag-data.js';
    script.onload = function () { indexBundled(window.NAITagData); window.NAITagData = null; };
    script.onerror = function () { bundledLoading = false; };
    document.head.appendChild(script);
  }
  function warmup() {
    if (!library) library = buildLibrary();
    loadBundled();
  }
  if (window.requestIdleCallback) window.requestIdleCallback(warmup, {timeout:1500});
  else setTimeout(warmup, 450);

  // ---- matching -------------------------------------------------------------

  function score(candidateKey, query) {
    if (candidateKey.indexOf(query) === 0) return 0;
    if (candidateKey.indexOf(' ' + query) >= 0 || candidateKey.indexOf('(' + query) >= 0) return 1;
    return candidateKey.indexOf(query) >= 0 ? 2 : -1;
  }

  // Build once per library change. Never copy saved phrases into learned history.
  var library = null;
  function invalidateLibrary() {
    library = lastState = null;
    if (activeInput && activeInput === document.activeElement) update(activeInput);
  }

  function savedItem(text, kind, full) {
    return { text: text, key: key(text), kind: kind, full: full };
  }

  function buildLibrary() {
    var custom = [], defaults = [];
    function add(text, kind, personal, alias) {
      text = text.trim();
      if (!text) return;
      var parts = text.split(/::|[,\n{}\[\]|]/).map(function (t) { return t.trim(); })
        .filter(function (t) { return t && !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(t); });
      var whole = savedItem(text, kind, parts.length > 1);
      var tags = parts.map(function (part) { return savedItem(part, 'tag', false); })
        .filter(function (tag) { return tag.key !== whole.key; });
      var keys = [whole.key].concat(tags.map(function (t) { return t.key; }));
      if (alias) keys.push(key(alias));
      var korean = keys.filter(function (k) { return /[ㄱ-ㅎᄀ-ᄒ가-힣]/.test(k); }).map(NAIKoreanCatalog.compact);
      (personal ? custom : defaults).push({ whole: whole, tags: tags, keys: keys, korean: korean });
    }
    NAIAutoUI.forEachSuggestion(function (entry, category, personal) {
      // Keep the exact spelling of user presets, including underscores and weights.
      var text = personal ? entry.prompt : entry.prompt.replace(/_/g, ' ');
      add(text, category === 'characters' ? 'h' : 'random', personal, personal ? entry.copyright || entry.label : entry.copyright);
    });
    ['main', 'characters'].forEach(function (scope) {
      state.frequentWords[scope].forEach(function (word) { add(word.text, 'word', true); });
    });
    return { custom: custom.reverse(), defaults: defaults };
  }

  function libraryMatches(rows, query, personal) {
    var hits = [], korean = /[ㄱ-ㅎᄀ-ᄒ가-힣]/.test(query) && NAIKoreanCatalog.compact(query);
    rows.forEach(function (row) {
      var best = 3;
      if (korean) {
        if (row.korean.some(function (k) { return NAIKoreanCatalog.matches(k, korean); })) best = 0;
      } else {
        for (var i = 0; i < row.keys.length; i++) {
          var s = score(row.keys[i], query);
          if (s >= 0 && s < best) best = s;
          if (!best) break;
        }
      }
      if (best === 3 || (query.length === 1 && best === 2)) return;
      hits.push({ row: row, score: best });
    });
    hits.sort(function (a, b) { return a.score - b.score; });
    var results = [], related = [];
    hits.forEach(function (hit) {
      var row = hit.row;
      results.push(row.whole);
      row.tags.forEach(function (tag) {
        if (score(tag.key, query) === 0) results.push(tag);
        else if (personal) related.push(tag);
      });
    });
    return results.concat(related);
  }

  function suggest(query, present) {
    query = key(query);
    if (!query) return [];
    if (!library) library = buildLibrary();
    var hidden = hiddenSet(), seen = Object.assign(Object.create(null), present), result = [];
    function take(items) {
      for (var i = 0; i < items.length && result.length < MAX_SUGGESTIONS; i++) {
        var item = items[i], k = item.key || key(item.text);
        if (!k || seen[k] || hidden[k]) continue;
        seen[k] = true;
        result.push(item);
      }
    }
    take(libraryMatches(library.custom, query, true));
    if (window.NAIOutfits && /^[ㄱ-ㅎᄀ-ᄒ가-힣 ]+$/.test(query)) {
      // Keep the existing outfit replacement action and its complete list of aliases.
      var outfits = NAIOutfits.search(query).map(function (item) {
        return { kind: 'outfit', label: item.name, text: item.text };
      });
      outfits.forEach(function (item) { seen[key(item.text)] = true; });
      take(libraryMatches(library.defaults, query, false));
      return result.concat(outfits);
    }
    if (result.length === MAX_SUGGESTIONS) return result;
    var others = [];
    if (query.length >= MIN_QUERY) {
      var learned = [];
      memory().tags.forEach(function (entry) {
        var k = learnedKeys.get(entry);
        if (!k) { k = key(entry[0]); learnedKeys.set(entry,k); }
        var s = score(k, query);
        if (s < 0 || hidden[k] || seen[k]) return;
        learned.push({ text: entry[0], key: k, learned: true, score: s, count: entry[1], at: entry[2] });
      });
      learned.sort(function (a, b) { return a.score - b.score || b.count - a.count || b.at - a.at; });
      take(learned);
      (bundled && bundled[query.slice(0,2)] || []).some(function (entry) {
        if (seen[entry.key] || hidden[entry.key]) return false;
        var s = score(entry.key, query);
        if (s < 0) return false;
        others.push({ text: entry.text, key: entry.key, kind: entry.kind, score: s, rank: entry.rank });
        return others.length >= MAX_SUGGESTIONS * 6;
      });
      others.sort(function (a, b) { return a.score - b.score || a.rank - b.rank; });
      take(others.filter(function (item) { return item.score === 0; }).slice(0, 8));
    }
    if (result.length < MAX_SUGGESTIONS) take(libraryMatches(library.defaults, query, false));
    take(others);
    return result;
  }

  /** The tag around the caret: between separators (comma, newline, braces, "::"). */
  function tokenAt(value, caret) {
    var start = caret, end = caret;
    while (start > 0 && !SEPARATOR.test(value.charAt(start - 1))) start -= 1;
    var head = value.slice(start, caret), weight = head.lastIndexOf('::');
    if (weight >= 0) start += weight + 2;
    while (start < caret && /\s/.test(value.charAt(start))) start += 1;
    while (end < value.length && !SEPARATOR.test(value.charAt(end)) && value.slice(end, end + 2) !== '::') end += 1;
    while (end > caret && /\s/.test(value.charAt(end - 1))) end -= 1;
    return { start: start, end: end, query: value.slice(start, caret) };
  }

  function insert(input, token, text) {
    var value = input.value, after = value.slice(token.end);
    var before = value.slice(0, token.start);
    if (/[ㄱ-ㅎᄀ-ᄒ가-힣]/.test(token.query) && !/(?:^|[,\n{\[|]|::)\s*$/.test(before)) text = ', ' + text;
    if (/^\s*,/.test(after)) text = text.replace(/,\s*$/, '');
    var joined = /^\s*(?:,|::|[}\]\n|])/.test(after) || /,\s*$/.test(text) ? text : text + ', ';
    if (input.maxLength >= 0 && before.length + joined.length + after.length > input.maxLength) {
      toast('문구를 넣을 공간이 부족합니다.');
      return;
    }
    var caret = token.start + joined.length;
    if (joined === text) {
      var comma = after.match(/^\s*,\s?/);
      if (comma) caret += comma[0].length;
    }
    input.value = value.slice(0, token.start) + joined + after;
    if (input.setSelectionRange) input.setSelectionRange(caret, caret);
    // The field's own input handler stores the text, as if it had been typed.
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // Scope replacement to the same logical field, even after a tab redraw.
  function outfitTarget(input) {
    var id = input.id, data = input.dataset;
    if (id === 'mainPrompt') return 'main:' + state.currentMainTab;
    if (/^char(Fixed|Random|Negative)Prompt$/.test(id)) {
      var character = state.characters[state.currentCharacterIndex];
      return id + ':' + (character ? character.randomSettingsId : state.currentCharacterIndex);
    }
    if (id === 'setInlineMain' || id === 'setInlineCharacter' || id === 'promptSetPromptEditor') {
      var set = state.promptSet, item = set.items[set.currentIndex], target = data.outfitTarget;
      if (id !== 'promptSetPromptEditor') {
        var part = NAIPromptSet.inlineTarget(id);
        target = part.character ? 'C' + part.index + ':' + part.key :
          'main:' + (part.key === 'mainNegative' ? 'negative' : 'positive');
      }
      return 'set:' + item.id + ':' + target;
    }
    if (data.lyricCharacterInput != null) {
      var song = state.lyricSequence, line = song.lines[song.currentIndex];
      return 'lyric:' + line.id + ':' + line.characters[Number(data.lyricCharacterInput)].id + ':' + data.lyricCharacterField;
    }
    return id || 'other';
  }

  function insertOutfit(input, token, item) {
    var value = input.value, field = outfitTarget(input);
    var settings = state.autoSettings, history = Array.isArray(settings.outfitHistory) ? settings.outfitHistory : [];
    // Only replace a complete, previously inserted group. Never delete a tag
    // merely because it is a garment, or guess which of two copies is ours.
    var at = -1, previous;
    history.some(function (record) {
      if (!record || record.field !== field) return false;
      var current = NAIOutfits.catalog.find(function (row) { return row.name === record.name; });
      return [current && current.text, NAIOutfits.previousText(record.name)].some(function (text) {
        if (!text) return false;
        var start = value.indexOf(text), end = start + text.length;
        if (start < 0 || start !== value.lastIndexOf(text) ||
            !(end <= token.start || start >= token.end) ||
            !/(?:^|[,\n{\[|]|::)\s*$/.test(value.slice(0, start)) ||
            !/^\s*(?:$|[,\n}\]|]|::)/.test(value.slice(end))) return false;
        at = start;
        previous = text;
        return true;
      });
    });
    var before = value.slice(0, token.start), after = value.slice(token.end), result, caret;
    if (at < 0) {
      var prefix = /(?:^|[,\n{\[|]|::)\s*$/.test(before) ? '' : ', ';
      var suffix = /^\s*(?:,|::|[}\]\n|])/.test(after) ? '' : ', ';
      result = before + prefix + item.text + suffix + after;
      caret = result.length - after.length;
      if (!suffix) caret += (after.match(/^[ \t]*,[ \t]*/) || [''])[0].length;
    } else {
      if (at < token.start) before = before.slice(0, at) + item.text + before.slice(at + previous.length);
      else {
        var offset = at - token.end;
        after = after.slice(0, offset) + item.text + after.slice(offset + previous.length);
      }
      // Drop the search fragment and its extra separator, keeping a trailing
      // comma ready for the next tag. Keep weights around the original outfit.
      before = before.replace(/(?:[-+]?\d*\.?\d+::|[{\[])+\s*$/, function (open) {
        var rest = after;
        var markers = open.match(/::|[{\[]/g) || [];
        for (var i = markers.length - 1; i >= 0; i--) {
          var close = markers[i] === '::' ? '::' : markers[i] === '{' ? '}' : ']';
          if (!rest.startsWith(close)) return open;
          rest = rest.slice(close.length);
        }
        after = rest;
        return '';
      });
      if (/^[ \t]*,/.test(after) && /(?:^|[,\n])[ \t]*$/.test(before)) after = after.replace(/^[ \t]*,[ \t]*/, '');
      result = before + after;
      caret = before.length;
    }
    if (input.maxLength >= 0 && result.length > input.maxLength) {
      toast('의상을 넣을 공간이 부족합니다.');
      return;
    }
    var next = history.filter(function (r) { return r && !(r.field === field && r.name === item.label); });
    // A short history also covers undo and cancelled expanded editors.
    next.unshift({field: field, name: item.label});
    settings.outfitHistory = next.slice(0, 512);
    input.value = result;
    input.setSelectionRange(caret, caret);
    input.dispatchEvent(new Event('input', {bubbles: true}));
    if (input.value !== result) settings.outfitHistory = history;
    if (window.NAIDraft) NAIDraft.mark();
  }

  // ---- suggestion row -------------------------------------------------------

  function bar() {
    var element = q('#tagSuggest');
    if (element) return element;
    element = document.createElement('div');
    element.id = 'tagSuggest';
    element.className = 'tag-suggest hidden';
    element.setAttribute('role', 'listbox');
    element.setAttribute('aria-label', '태그 자동완성');
    // Keeps the textarea focused (and the keyboard up) while a chip is tapped.
    element.addEventListener('mousedown', function (event) { event.preventDefault(); });
    element.addEventListener('contextmenu', function (event) { event.preventDefault(); });
    document.body.appendChild(element);
    return element;
  }
  function position() {
    var element = q('#tagSuggest');
    if (!element || element.classList.contains('hidden')) return;
    var viewport = window.visualViewport;
    var bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
    element.style.top = Math.max(0, bottom - element.offsetHeight) + 'px';
  }
  // Panels re-render with innerHTML; a removed textarea loses focus without a focusout.
  var observer = window.MutationObserver ? new MutationObserver(function () { sync(); }) : null;
  function show() {
    var element = bar();
    if (!element.classList.contains('hidden')) return;
    element.classList.remove('hidden');
    document.documentElement.style.setProperty('--tag-suggest-space', element.offsetHeight + 'px');
    if (observer) observer.observe(document.body, { childList: true, subtree: true });
    position();
  }
  function close() {
    current = null;
    lastState = null;
    var element = q('#tagSuggest');
    if (!element || element.classList.contains('hidden')) return;
    element.classList.add('hidden');
    document.documentElement.style.setProperty('--tag-suggest-space', '0px');
    if (observer) observer.disconnect();
  }
  function sync() {
    var focused = document.activeElement;
    if (focused === activeInput && activeInput && activeInput.isConnected) return;
    if (isPromptField(focused)) { activeInput = focused; update(focused); return; }
    activeInput = null;
    close();
  }
  function bindChip(button, item) {
    button.onpointerdown = function () {
      longPressed = false;
      clearTimeout(pressTimer);
      if (item.kind === 'outfit') return;
      pressTimer = setTimeout(function () {
        longPressed = true;
        if (confirm("'" + item.text + "'을(를) 자동완성에서 숨길까요?\n다시 생성해도 배우지 않습니다.")) {
          hide(item.text);
          toast('자동완성에서 숨겼습니다.');
        }
        lastState = null;
        if (activeInput && activeInput.focus) activeInput.focus();
        if (activeInput) update(activeInput);
      }, LONG_PRESS_MS);
    };
    button.onpointerup = button.onpointercancel = button.onpointerleave = function () { clearTimeout(pressTimer); };
    button.onclick = function () {
      clearTimeout(pressTimer);
      if (longPressed) { longPressed = false; return; }
      if (!activeInput || !current) return;
      if (item.kind === 'outfit') insertOutfit(activeInput, current, item);
      else insert(activeInput, current, item.text);
      if (activeInput.focus) activeInput.focus();
      update(activeInput);
    };
  }
  function render(items) {
    var element = bar();
    element.innerHTML = '';
    if (!items.length) {
      var hint = document.createElement('span');
      hint.className = 'tag-suggest-hint';
      hint.textContent = '등록 항목은 한 글자부터 · 기본 사전은 두 글자부터';
      element.appendChild(hint);
    }
    items.forEach(function (item) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'tag-suggest-chip' + (item.learned ? ' learned' : '') + (item.kind === 'h' ? ' character' : '');
      button.textContent = item.label || item.text;
      if (item.full) {
        button.classList.add('full');
        button.title = item.text;
        button.setAttribute('aria-label', '전체 ' + item.text);
      }
      if (item.kind === 'outfit') {
        button.classList.add('outfit');
        button.title = item.text;
      }
      button.setAttribute('role', 'option');
      bindChip(button, item);
      element.appendChild(button);
    });
    element.scrollLeft = 0;
    show();
  }

  // On phones the row follows the keyboard: Back can hide it while the field keeps focus.
  // The keyboard either shrinks the WebView (IME insets) or only the visual viewport.
  var touch = 'ontouchstart' in window, fullHeight = { width: window.innerWidth, height: window.innerHeight };
  function keyboardOpen() {
    if (window.innerWidth !== fullHeight.width || window.innerHeight > fullHeight.height) {
      fullHeight = { width: window.innerWidth, height: window.innerHeight };
    }
    var viewport = window.visualViewport;
    return !touch || window.innerHeight < fullHeight.height - 120 ||
      !!viewport && viewport.height < window.innerHeight - 120;
  }

  function update(input) {
    if (!input || input !== document.activeElement || typeof input.selectionEnd !== 'number' || !keyboardOpen()) { close(); return; }
    var stateNow = { input: input, value: input.value, caret: input.selectionEnd, collapsed: input.selectionStart === input.selectionEnd };
    if (lastState && lastState.input === input && lastState.value === stateNow.value && lastState.caret === stateNow.caret &&
        lastState.collapsed === stateNow.collapsed && !bar().classList.contains('hidden')) return;
    lastState = stateNow;
    if (!stateNow.collapsed) { current = null; render([]); return; }
    var token = tokenAt(input.value, input.selectionEnd);
    // A Hangul query may be typed directly after an existing English tag.
    var korean = token.query.match(/[ㄱ-ㅎᄀ-ᄒ가-힣][ㄱ-ㅎᄀ-ᄒ가-힣 ]*$/);
    if (korean) {
      token.start += korean.index;
      token.end = input.selectionEnd + (input.value.slice(input.selectionEnd).match(/^[ㄱ-ㅎᄀ-ᄒ가-힣]*/) || [''])[0].length;
      token.query = korean[0];
    }
    if (/^artist\s*:/i.test(token.query)) { current = null; render([]); return; }
    var present = Object.create(null);
    promptTags(input.value.slice(0, token.start) + ',' + input.value.slice(token.end)).forEach(function (tag) { present[key(tag)] = true; });
    var items = suggest(token.query, present);
    current = items.length ? token : null;
    render(items);
  }

  function isPromptField(element) {
    return !!element && element.tagName === 'TEXTAREA' && !element.disabled && !element.readOnly;
  }
  document.addEventListener('focusin', function (event) {
    if (!isPromptField(event.target)) return;
    activeInput = event.target;
    loadBundled();
    update(activeInput);
  });
  document.addEventListener('focusout', function (event) {
    if (event.target !== activeInput) return;
    // A re-rendered panel may focus its new textarea right after; the delay also lets a tap
    // on a button finish before the layout gets the row's space back.
    setTimeout(sync, 200);
  });
  ['input', 'keyup', 'click'].forEach(function (type) {
    document.addEventListener(type, function (event) {
      if (event.target === activeInput) update(activeInput);
    });
  });
  document.addEventListener('selectionchange', function () {
    if (activeInput && document.activeElement === activeInput) update(activeInput);
  });
  window.addEventListener('resize', function () { if (activeInput) update(activeInput); });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', function () { if (activeInput) update(activeInput); position(); });
    window.visualViewport.addEventListener('scroll', position);
  }

  // Learn from what the user wrote (not from random picks) when 생성 starts:
  // capture sees the state before the button's handler, bubble sees it after.
  var generatingBeforeClick = true;
  function isGenerate(event) { return !!(event.target && event.target.closest && event.target.closest('#gen')); }
  document.addEventListener('click', function (event) {
    if (isGenerate(event)) generatingBeforeClick = !!state.generating;
  }, true);
  document.addEventListener('click', function (event) {
    if (!isGenerate(event) || generatingBeforeClick || !state.generating) return;
    generatingBeforeClick = true;
    var texts = [state.mainPositive, state.mainNegative];
    (state.characters || []).forEach(function (character) {
      texts.push(character.fixedPrompt, character.negative);
    });
    learn(texts);
  });

  window.NAITagAutocomplete = {
    invalidateLibrary: invalidateLibrary, learn: learn, hide: hide, suggest: suggest, tokenAt: tokenAt, promptTags: promptTags,
    parseBundled: parseBundled, update: update, close: close
  };
}());
