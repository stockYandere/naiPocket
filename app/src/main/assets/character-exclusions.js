(function () {
  'use strict';
  // Old bundled/research entries only. Do not infer gender from a feminine name.
  var excluded = [
    'scaramouche_(genshin_impact)', 'kagamine_len', 'kaito_(vocaloid)',
    'getian_(reverse:1999)', 'pavia_(reverse:1999)', '6_(reverse:1999)',
    'a_knight_(reverse:1999)', 'medicine_pocket', 'x_(reverse:1999)',
    'ezra_theodore', 'ulrich_(reverse:1999)', 'cheng_heguang',
    'name_day_(reverse:1999)', 'click_(reverse:1999)', 'zima_(reverse:1999)',
    'han_zhang_(reverse:1999)', 'zhongli_(genshin_impact)',
    'neuvillette_(genshin_impact)', 'wriothesley_(genshin_impact)',
    'alhaitham_(genshin_impact)', 'kaveh_(genshin_impact)', 'kaeya_(genshin_impact)',
    'diluc_(genshin_impact)', 'tartaglia_(genshin_impact)', 'xiao_(genshin_impact)',
    'venti_(genshin_impact)', 'kinich_(genshin_impact)', 'ororon_(genshin_impact)',
    'kamisato_ayato', 'arataki_itto', 'thoma_(genshin_impact)', 'cyno_(genshin_impact)',
    'lyney_(genshin_impact)', 'dainsleif_(genshin_impact)', 'capitano_(genshin_impact)',
    'aventurine_(honkai:_star_rail)', 'jing_yuan_(honkai:_star_rail)',
    'dr._ratio_(honkai:_star_rail)', 'sunday_(honkai:_star_rail)',
    'boothill_(honkai:_star_rail)', 'jiaoqiu_(honkai:_star_rail)',
    'luocha_(honkai:_star_rail)', 'moze_(honkai:_star_rail)',
    'gepard_landau', 'argenti_(honkai:_star_rail)', 'phainon_(honkai:_star_rail)',
    'anaxa_(honkai:_star_rail)', 'kevin_kaslana', 'welt_yang',
    'jiyan_(wuthering_waves)', 'brant_(wuthering_waves)', 'xiangli_yao',
    'scar_(wuthering_waves)', 'von_lycaon', 'lighter_(zenless_zone_zero)',
    'asaba_harumasa', 'seth_lowell', 'hugo_vlad', 'astolfo_(fate)', 'felix_argyle'
  ];
  function normalized(value) { return String(value || '').trim().toLowerCase().replace(/\s+/g, '_'); }
  function isExcluded(prompt) {
    return String(prompt || '').split(',').some(function (part) {
      var tag = normalized(part);
      return excluded.indexOf(tag) >= 0 || /(?:^|_)\(male\)(?:_|$)/.test(tag)
        || /^(?:[1-9]boy|[1-9]boys|male_focus)$/.test(tag);
    });
  }
  window.NAICharacterExclusions = { isExcluded: isExcluded, tags: excluded.slice() };
}());
