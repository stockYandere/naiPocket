(function () {
  'use strict';
  var lastSaved = '';
  var initialized = false;
  var categoryKeys = NAICharacters.categoryKeys;

  function config(character) {
    var c = character || {};
    var categories = Array.isArray(c.randomCategories) ? c.randomCategories.filter(function (key, i, all) {
      return categoryKeys.indexOf(key) >= 0 && all.indexOf(key) === i;
    }) : [];
    return {
      randomSettingsId: String(c.randomSettingsId || ''),
      randomEnabled: c.randomEnabled === true,
      randomCosplay: c.randomCosplay === true,
      randomCategories: categories,
      randomSequentialCategories: Array.isArray(c.randomSequentialCategories)
        ? c.randomSequentialCategories.filter(function (key, i, all) {
          return categories.indexOf(key) >= 0 && all.indexOf(key) === i;
        }) : []
    };
  }

  function inherit(value, previous) {
    // Image metadata changes prompts, not the user's random-selection controls.
    return previous ? Object.assign({}, value, config(previous)) : value;
  }

  function snapshot() {
    NAICharacters.normalizeState();
    var settings = state.autoSettings || {};
    return {
      version: 1,
      cleanupRules: Array.isArray(settings.cleanupRules)?settings.cleanupRules.slice(0,300):[],
      uxPreferences: settings.uxPreferences||{},
      characters: (window.NAIDuo ? NAIDuo.regular() : state).characters.map(config),
      builtinEnabled: settings.builtinEnabled || {},
      builtin2Enabled: settings.builtin2Enabled || {},
      builtinRemoved: settings.builtinRemoved || {},
      builtinEdits: settings.builtinEdits || {},
      builtinGroupNames: settings.builtinGroupNames || {},
      builtinGroupRemoved: settings.builtinGroupRemoved || {},
      builtinGroupAdded: settings.builtinGroupAdded || {},
      characterAddWork: settings.characterAddWork || '',
      searchByPickedWork: settings.searchByPickedWork === true,
      workPickerOrder: Array.isArray(settings.workPickerOrder)?settings.workPickerOrder:[],
      entryDisabled: settings.entryDisabled || {},
      characterFavorites: Array.isArray(settings.characterFavorites) ? settings.characterFavorites.slice(0,300) : [],
      tagFavorites: Array.isArray(settings.tagFavorites) ? settings.tagFavorites.slice(0,300) : null,
      tagMemory: state.tagMemory && typeof state.tagMemory === 'object' ? state.tagMemory : null
    };
  }

  function flush() {
    if (!initialized) return true;
    var bridge = window.AndroidNovelAI;
    if (!bridge || typeof bridge.saveRandomPreferences !== 'function') return false;
    try {
      var serialized = JSON.stringify(snapshot());
      if (serialized === lastSaved) return true;
      if (bridge.saveRandomPreferences(serialized) !== true) return false;
      lastSaved = serialized;
      return true;
    } catch (ignored) { return false; }
  }

  function initialize() {
    var saved = null;
    try {
      var raw = window.AndroidNovelAI.loadRandomPreferences();
      saved = raw ? JSON.parse(raw) : null;
    } catch (ignored) {}
    if (saved && saved.version === 1 && Array.isArray(saved.characters)) {
      // A missing/damaged draft can lose prompts but cannot reset saved controls.
      while (state.characters.length < Math.min(saved.characters.length, 32)) {
        state.characters.push(NAICharacters.normalizeCharacter({}));
      }
      state.characters.forEach(function (character, index) {
        var stored = saved.characters.find(function (entry) {
          return entry && entry.randomSettingsId === character.randomSettingsId;
        }) || saved.characters[index];
        if (stored) Object.assign(character, config(stored));
      });
      if (!state.autoSettings || typeof state.autoSettings !== 'object') state.autoSettings = {};
      if (typeof saved.characterAddWork === 'string') state.autoSettings.characterAddWork = saved.characterAddWork.slice(0,120);
      if (typeof saved.searchByPickedWork === 'boolean') state.autoSettings.searchByPickedWork = saved.searchByPickedWork;
      if (Array.isArray(saved.workPickerOrder)) state.autoSettings.workPickerOrder=saved.workPickerOrder.filter(function(value){return typeof value==='string'});
      if (Array.isArray(saved.characterFavorites)) state.autoSettings.characterFavorites = saved.characterFavorites.slice(0,300);
      if(Array.isArray(saved.cleanupRules))state.autoSettings.cleanupRules=saved.cleanupRules.slice(0,300);
      if(saved.uxPreferences&&typeof saved.uxPreferences==='object')state.autoSettings.uxPreferences=saved.uxPreferences;
      if (Array.isArray(saved.tagFavorites)) state.autoSettings.tagFavorites = saved.tagFavorites.slice(0,300);
      if (saved.tagMemory && typeof saved.tagMemory === 'object') state.tagMemory = saved.tagMemory;
      ['builtinEnabled', 'builtin2Enabled', 'builtinRemoved', 'builtinEdits', 'builtinGroupNames', 'builtinGroupRemoved', 'builtinGroupAdded', 'entryDisabled'].forEach(function (key) {
        if (saved[key] && typeof saved[key] === 'object' && !Array.isArray(saved[key])) {
          state.autoSettings[key] = saved[key];
        }
      });
    }
    NAICharacters.normalizeState();
    initialized = true;
    // Migrate existing v0.11.14 selections as-is, including explicit OFF/empty.
    flush();
  }

  window.NAIRandomPreferences = { initialize: initialize, flush: flush, inherit: inherit };
}());
