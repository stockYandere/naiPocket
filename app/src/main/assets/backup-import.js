/*
 * "백업 가져오기": merges a backup written by the Java-era NAI Pocket
 * (format "nai-pocket-backup") into the current lists without overwriting
 * anything the user already has.
 *
 * Merged: random library groups and entries, built-in group edits/toggles,
 * tag and character favorites, cleanup rules, presets and frequent words.
 */
(function () {
  'use strict';
  var FORMAT = 'nai-pocket-backup';
  var GROUP_LIMIT = 100;
  var LIST_LIMIT = 300;
  var SETTINGS_MAPS = ['builtinEnabled', 'builtin2Enabled', 'builtinRemoved', 'builtinEdits',
    'builtinGroupNames', 'builtinGroupRemoved', 'builtinGroupAdded', 'entryDisabled'];

  function q(selector) { return document.querySelector(selector); }
  function isObject(value) { return !!value && typeof value === 'object' && !Array.isArray(value); }
  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function key(text) { return String(text || '').trim().toLowerCase().replace(/\s+/g, ' '); }
  function newId(prefix) { return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8); }

  /** Adds keys the current value lacks; arrays are unioned. Current values win. */
  function fillMissing(current, incoming) {
    if (Array.isArray(current) && Array.isArray(incoming)) {
      incoming.forEach(function (item) {
        var text = JSON.stringify(item);
        if (!current.some(function (c) { return JSON.stringify(c) === text; })) current.push(clone(item));
      });
      return current;
    }
    if (!isObject(current) || !isObject(incoming)) return current;
    Object.keys(incoming).forEach(function (k) {
      if (!(k in current)) current[k] = clone(incoming[k]);
      else current[k] = fillMissing(current[k], incoming[k]);
    });
    return current;
  }

  function unionBy(current, incoming, identity, limit) {
    var list = Array.isArray(current) ? current : [];
    var seen = Object.create(null);
    list.forEach(function (item) { seen[identity(item)] = true; });
    var added = 0;
    (Array.isArray(incoming) ? incoming : []).forEach(function (item) {
      if (!item || list.length >= limit) return;
      var id = identity(item);
      if (seen[id]) return;
      seen[id] = true;
      list.push(clone(item));
      added++;
    });
    return {list: list, added: added};
  }

  function mergeLibrary(incoming, report) {
    if (!isObject(incoming) || !isObject(incoming.groups)) return;
    var categories = NAIAutoUI.categories.map(function (c) { return c.key; });
    categories.forEach(function (category) {
      var source = Array.isArray(incoming.groups[category]) ? incoming.groups[category] : [];
      var target = state.autoLibrary.groups[category];
      source.forEach(function (group) {
        if (!group || !Array.isArray(group.entries)) return;
        var existing = target.find(function (g) { return g.id === group.id; }) ||
          target.find(function (g) { return key(g.name) === key(group.name); });
        if (!existing) {
          if (target.length >= GROUP_LIMIT) { report.skippedGroups++; return; }
          var copy = clone(group);
          if (target.some(function (g) { return g.id === copy.id; })) copy.id = newId('import_' + category);
          target.push(copy);
          report.groups++;
          report.entries += copy.entries.length;
          return;
        }
        var prompts = Object.create(null), ids = Object.create(null);
        existing.entries.forEach(function (e) { prompts[key(e.prompt)] = true; ids[e.id] = true; });
        group.entries.forEach(function (entry) {
          var e = typeof entry === 'string' ? {prompt: entry} : entry;
          if (!e || !e.prompt || prompts[key(e.prompt)]) return;
          var copy = clone(e);
          if (!copy.id || ids[copy.id]) copy.id = newId(category);
          prompts[key(copy.prompt)] = true;
          ids[copy.id] = true;
          existing.entries.push(copy);
          report.entries++;
        });
      });
    });
  }

  function mergePreferences(prefs, report) {
    if (!isObject(prefs)) return;
    var settings = state.autoSettings;
    SETTINGS_MAPS.forEach(function (name) {
      if (isObject(prefs[name])) settings[name] = fillMissing(isObject(settings[name]) ? settings[name] : {}, prefs[name]);
    });
    var tags = unionBy(settings.tagFavorites, prefs.tagFavorites,
      function (f) { return (f.category || '') + '|' + key(f.prompt); }, LIST_LIMIT);
    settings.tagFavorites = tags.list;
    report.favorites += tags.added;
    var characters = unionBy(settings.characterFavorites, prefs.characterFavorites,
      function (f) { return key(f && (f.prompt || f.name || JSON.stringify(f))); }, LIST_LIMIT);
    settings.characterFavorites = characters.list;
    report.favorites += characters.added;
    var rules = unionBy(settings.cleanupRules, prefs.cleanupRules,
      function (r) { return key(typeof r === 'string' ? r : JSON.stringify(r)); }, LIST_LIMIT);
    settings.cleanupRules = rules.list;
  }

  function mergePresets(presets, report) {
    if (!isObject(presets)) return;
    if (!isObject(state.presets)) state.presets = {characters: [], styles: [], custom: []};
    ['characters', 'styles', 'custom'].forEach(function (type) {
      var merged = unionBy(state.presets[type], presets[type],
        function (p) { return p && p.id ? 'id:' + p.id : 'name:' + key(p && p.name); }, LIST_LIMIT);
      state.presets[type] = merged.list;
      report.presets += merged.added;
    });
  }

  function mergeWords(words, report) {
    if (!isObject(words) || !isObject(state.frequentWords)) return;
    ['main', 'characters'].forEach(function (scope) {
      var merged = unionBy(state.frequentWords[scope], words[scope],
        function (w) { return key(w && w.text); }, LIST_LIMIT);
      state.frequentWords[scope] = merged.list;
      report.words += merged.added;
    });
  }

  function summary(report) {
    var parts = [];
    if (report.groups) parts.push('그룹 ' + report.groups + '개');
    if (report.entries) parts.push('항목 ' + report.entries + '개');
    if (report.favorites) parts.push('즐겨찾기 ' + report.favorites + '개');
    if (report.presets) parts.push('프리셋 ' + report.presets + '개');
    if (report.words) parts.push('문구 ' + report.words + '개');
    return parts.length ? parts.join(' · ') + ' 가져옴' : '새로 추가할 항목이 없습니다 (이미 모두 있음)';
  }

  /** Returns the report, or throws with a user-facing message. */
  function importBackup(text) {
    var data;
    try { data = JSON.parse(text); } catch (e) { throw new Error('백업 파일을 읽을 수 없습니다.'); }
    if (!isObject(data) || data.format !== FORMAT) throw new Error('NAI Pocket 백업 파일이 아닙니다.');
    NAIAutoUI.ensureState();
    var before = clone({autoLibrary: state.autoLibrary, autoSettings: state.autoSettings,
      presets: state.presets, frequentWords: state.frequentWords});
    var report = {groups: 0, entries: 0, favorites: 0, presets: 0, words: 0, skippedGroups: 0};
    try {
      mergeLibrary(data.autoLibrary, report);
      mergePreferences(data.randomPreferences, report);
      mergePresets(data.presets, report);
      mergeWords(data.frequentWords, report);
      NAIAutoUI.ensureState();
      NAIDraft.mark();
      var saved = NAIDraft.flush() !== false;
      if (window.NAIRandomPreferences) saved = NAIRandomPreferences.flush() && saved;
      if (window.NAIFrequentWords) saved = NAIFrequentWords.flush() && saved;
      if (!saved) throw new Error('가져온 내용을 저장하지 못했습니다.');
    } catch (error) {
      Object.assign(state, before);
      throw error;
    }
    return report;
  }

  function refreshViews() {
    var modal = q('#autoDataModal');
    if (modal && !modal.classList.contains('hidden')) NAIAutoUI.openData(q('#autoDataCategory').value);
    if (state.activePanel) openPanel(state.activePanel);
  }

  function install() {
    var anchor = q('#importAutoFile');
    if (!anchor || q('#importBackupFile')) return;
    var button = document.createElement('button');
    button.id = 'importBackupFile';
    button.className = anchor.className;
    button.textContent = '백업 가져오기';
    button.title = '이전 NAI Pocket에서 저장한 백업 파일의 랜덤 목록·즐겨찾기를 추가합니다';
    anchor.insertAdjacentElement('afterend', button);
    var input = document.createElement('input');
    input.id = 'backupFileInput';
    input.type = 'file';
    input.className = 'hidden';
    input.accept = '.json,application/json';
    document.body.appendChild(input);
    button.onclick = function () {
      if (window.NAIAutoUI && NAIAutoUI.isRunning && NAIAutoUI.isRunning()) {
        toast('자동생성 중에는 가져올 수 없습니다.');
        return;
      }
      input.value = '';
      input.click();
    };
    input.onchange = function () {
      var file = input.files && input.files[0];
      if (!file) return;
      if (file.size > 16 * 1024 * 1024) { toast('백업 파일이 너무 큽니다.'); return; }
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var report = importBackup(String(reader.result || ''));
          refreshViews();
          toast(summary(report));
        } catch (error) {
          toast(error.message || '백업을 가져오지 못했습니다.');
        }
      };
      reader.onerror = function () { toast('백업 파일을 읽을 수 없습니다.'); };
      reader.readAsText(file);
    };
  }

  install();
  window.NAIBackupImport = {importBackup: importBackup, summary: summary};
}());
