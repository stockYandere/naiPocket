(function () {
  'use strict';
  // Original combinations based on NovelAI's Coloring and Special effects guide:
  // https://docs.novelai.net/en/image/tutorial-artstyles/
  // Keep the setting, the cast and the time of day in the existing scene.
  const groups = [];
  function group(label, entries) {
    groups.push(entries.map(([name, swatches, prompt]) => ({
      label, name, swatches:swatches.split(' '), prompt
    })));
  }
  group('포인트 컬러', [
    ['진홍','ed2342','crimson red'], ['코발트','265dff','cobalt blue'],
    ['청록','00cbbb','turquoise'], ['금빛','ffca37','golden yellow'],
    ['자수정','a24dff','amethyst purple'], ['장미','ff5094','rose pink'],
    ['비취','16c47e','emerald green'], ['귤빛','ff7b1b','tangerine orange']
  ].map(([name,hex,color]) => [name+' 포인트','282a32 c4c6cb '+hex,
    'spot color, limited palette, A single '+color+' accent stands out against otherwise grayscale tones.']));

  group('선명한 원색', [
    ['주홍과 먹색','251e24 f23b22 fff3db','red theme, vivid vermilion, flat color, hard shadows'],
    ['청금석과 레몬','17256b 1754ee feda2a','blue theme, saturated blue and lemon yellow, high contrast'],
    ['초록과 산호','04664c 1de591 ff5a51','green theme, vivid coral highlights, sharp shadows'],
    ['마젠타와 청록','382746 ff1689 00dbdc','colorful, saturated magenta and cyan, hard lighting'],
    ['해바라기빛','503116 ffbe00 fff789','yellow theme, vivid color, bold shadows, bright highlights'],
    ['울트라마린','101a63 2436fd c7ebff','ultramarine blue, flat color, crisp white highlights'],
    ['오렌지와 남색','162853 ff651e ffb239','orange theme, deep navy shadows, high contrast'],
    ['삼원색','e12537 ffd42e 254dcf','limited palette, saturated primary colors, crisp cel shading']
  ]);
  group('파스텔', [
    ['복숭아 크림','f49d93 ffd7be fff3df','pastel colors, peach and cream, soft lighting'],
    ['민트 우유','91dacc c5efdb fffbea','pale color, mint green and ivory, diffuse light'],
    ['라일락 안개','b3a2de e3c6f6 f7eaff','purple theme, pastel colors, soft focus, lilac haze'],
    ['딸기 소다','f799b8 ffe4eb a9ddfa','pastel pink and sky blue, airy lighting, bloom'],
    ['버터 옐로','f6cd6c fce9ac fff8ed','pastel yellow, pale color, soft golden backlighting'],
    ['진주 하늘빛','8cc5e9 d9f1fc f1f2fc','aqua theme, pastel colors, pearly highlights'],
    ['장밋빛 베이지','b77a7e e5b4ad f5e4d4','muted color, dusty rose and beige, soft shadows'],
    ['살구와 연보라','b6a9db f8c1aa ffe4c0','pastel colors, apricot highlights, lavender shadows']
  ]);
  group('단색과 명암', [
    ['은빛 흑백','14171f 838994 eef0f3','greyscale, high contrast, silver highlights'],
    ['빛바랜 세피아','503323 b3875c f4dcae','sepia, muted color, subtle film grain'],
    ['잉크 블루','091336 23489a 92bbfa','blue theme, monochrome, deep ink shadows'],
    ['붉은 판화','390c12 b3212a ff8370','red theme, monochrome, flat color, high contrast'],
    ['옥빛 농담','0b3939 318884 b9efda','green theme, monochrome, jade tones, soft light'],
    ['보랏빛 명암','281545 8052ab d6baff','purple theme, monochrome, violet gradients'],
    ['백색광','9daec4 e2eaf3 ffffff','white theme, pale color, high key lighting'],
    ['흑연','121216 414249 a3a5af','black theme, greyscale, low key lighting']
  ]);
  group('네온', [
    ['시안과 핑크','14182e 00e7ff ff239c','neon lights, cyan and magenta rim lighting, dark shadows'],
    ['전기 보라','181331 843bff ec9eff','purple theme, electric violet glow, neon backlighting'],
    ['라임 라이트','15251c 9af51a e1ff99','neon green lighting, luminous lime edges, high contrast'],
    ['루비 네온','270e25 ff174d ff8774','red neon lighting, deep burgundy shadows, bloom'],
    ['푸른 잔광','09162d 175bff 81f2ff','blue neon glow, cyan highlights, bokeh'],
    ['호박빛 전광','37212c ff8927 ffff91','amber neon lighting, golden reflections, dark'],
    ['분홍빛 후광','3e154d ff36ba ffb8fb','pink theme, hot pink neon backlighting, bloom'],
    ['청록과 주황','053138 00c9ba ff783a','neon lights, teal shadows, orange rim light']
  ]);
  group('영화 조명', [
    ['청록과 호박빛','143840 528687 f7a458','cinematic lighting, teal shadows, amber highlights'],
    ['비스듬한 역광','412b31 de8d50 fff3b2','warm backlighting, long diagonal shadows, lens flare'],
    ['차가운 측광','0f1e36 56749b d7edff','cold side lighting, deep shadows, cinematic contrast'],
    ['은빛 윤곽','10151d 4a5568 ecf6ff','low key lighting, silver rim light, high contrast'],
    ['황금빛 광선','59392e e6a552 fff1bb','volumetric lighting, golden light rays, floating dust'],
    ['부드러운 필름','484c52 c79880 f7e3c4','muted color, warm diffuse light, fine film grain'],
    ['무대 집중광','201d2c 8d829b fff2e8','spotlight, chiaroscuro, soft falloff, vignette'],
    ['푸른 그림자','142654 677ebe ffc4b6','cinematic lighting, blue shadows, pale pink highlights']
  ]);
  group('몽환적인 빛', [
    ['오팔빛','93ede8 dac2ff fff4cd','iridescent light, opalescent highlights, soft bloom'],
    ['무지개 굴절','57cede ffca6b fb87c2','prismatic light, rainbow refraction, lens flare'],
    ['물결 반사광','17638d 65d9ec d6ffff','aqua theme, rippling caustic light, shimmering reflections'],
    ['반딧불빛','153440 4c9889 f8f583','dark teal tones, tiny golden light particles, bokeh'],
    ['보랏빛 별무리','472967 a879e8 ffdfed','violet light, diffraction spikes, sparkling bokeh'],
    ['장밋빛 안개','9f5e87 f5abc8 fff1f9','pink theme, luminous haze, soft focus, bloom'],
    ['얼음 결정','3b6da7 9adfff f4fdff','icy blue light, crystalline highlights, diffraction spikes'],
    ['흰빛의 여운','c9bdcf f7ded9 ffffff','pale color, glowing white backlight, soft focus']
  ]);

  function shuffled(values) {
    const out = values.slice();
    for (let i=out.length-1; i>0; i--) {
      const j = Math.floor(Math.random()*(i+1));
      [out[i],out[j]] = [out[j],out[i]];
    }
    return out;
  }
  let queue = [], last = null;
  function draw(retry) {
    if (retry && last) return last;
    if (!queue.length) {
      const decks = groups.map(shuffled);
      let previous = last?.label;
      // One of each family per round, with no repeat across round boundaries.
      while (decks.some(deck=>deck.length)) {
        const round = shuffled(decks.filter(deck=>deck.length).map(deck=>deck.pop()));
        if (round.length>1 && round[0].label===previous) [round[0],round[1]]=[round[1],round[0]];
        queue.push(...round);
        previous = round[round.length-1].label;
      }
    }
    last = queue.shift();
    return last;
  }
  window.NAIColorThemes = { rows:groups.flat(), draw };
}());
