// Shared Hangul/initial search for named prompt sets. Each line is name|aliases|tags.
(function () {
  'use strict';
  var initials = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  function compact(s) {
    return s.normalize('NFC').replace(/\s+/g, '').replace(/[ᄀ-ᄒ]/g, function (j) {
      return initials[j.charCodeAt(0) - 0x1100];
    });
  }
  function initial(c) {
    return initials[Math.floor((c.charCodeAt(0) - 0xac00) / 588)] || c;
  }
  // Support single initials, consecutive initials, ordinary words and mixed input.
  function matches(name, query) {
    if (query.length > name.length) return false;
    for (var i = 0; i < query.length; i++) {
      if (query[i] !== name[i] && query[i] !== initial(name[i])) return false;
    }
    return true;
  }
  window.NAIKoreanCatalog = function (rows) {
    var catalog = rows.split('\n').map(function (row) {
      var parts = row.split('|');
      return { name: parts[0], keys: [parts[0]].concat(parts[1].split(',')).map(compact), text: parts[2] };
    });
    function search(raw) {
      var query = compact(raw);
      if (!query) return [];
      var hits = [], aliases = [];
      catalog.forEach(function (item) {
        if (matches(item.keys[0], query)) hits.push(item);
        else if (item.keys.slice(1).some(function (name) { return matches(name, query); })) {
          aliases.push(item);
        }
      });
      // A lone consonant browses the names as displayed, in dictionary order.
      return query.length === 1 && initials.includes(query) ? hits : hits.concat(aliases);
    }
    return { catalog: catalog, search: search };
  };
  window.NAIKoreanCatalog.compact = compact;
  window.NAIKoreanCatalog.matches = matches;
}());
