// Selection references: pixivision.net/en/a/12033, /en/t/41, /en/t/853/,
// /en/a/10022 and /en/a/10855. Tag spellings are checked against tag-data.js.
// Category -> one optional Korean catalog. Never copy rows into the user's draft.
(function () {
  'use strict';
  window.NAISceneCatalogs = {
    compositions: { name: '인물 구도와 연출', source: NAIKoreanCatalog(`사선 반측면|반측면,삼사분면,쿼터뷰|three quarter view
뒷모습 너머 눈맞춤|뒤돌아보기,어깨 너머|from behind, looking back
아래에서 올려본 전신|로우앵글,저각|from below, full body
위에서 내려본 얼굴|하이앵글,부감|from above, close-up
위로 향한 옆얼굴|측면,프로필|profile, facing up
옆에서 본 전신|옆모습,측면 전신|from side, full body
기울인 허리 위 샷|더치앵글,사선|dutch angle, upper body
시선이 비껴가는 초상|시선,초상화|portrait, looking past viewer
압도적인 원경|초원경,익스트림 롱샷|very wide shot
소실점 구도|원근,투시|vanishing point
강제 원근법|원근감,착시|forced perspective
공기 원근법|공간감,먼 풍경|atmospheric perspective
흐린 전경|앞흐림,아웃포커스|blurry foreground
몽환적인 소프트 포커스|소프트포커스,연초점|soft focus
빛망울 보케|빛망울,보케|bokeh
주변부 흐림|가장자리,테두리 흐림|blurry edges
속도감 있는 잔상|모션 블러,잔상|motion blur
시선이 꽂히는 눈|눈 강조,눈동자|eye focus
눈동자 속 반사|눈에 비친,눈 속|eye reflection
머리카락 강조|헤어,머릿결|hair focus
의상 강조|옷,패션|clothes focus
손끝 강조|손,손짓|hand focus
반영 중심 구도|반사,비친 모습|reflection focus
거울을 보는 인물|거울상,거울 구도|mirror, looking at mirror
창밖에서 들여다보기|창문,유리 너머|from outside, window
하늘이 넓은 구도|하늘 강조,여백|sky focus
실루엣 구도|윤곽,그림자|silhouette
역광 인물|역광,후광|backlighting
측면 조명|사이드 라이트,옆빛|sidelighting
아래에서 비추는 빛|하부 조명,아래 조명|underlighting
렌즈에 번지는 빛|렌즈 플레어,빛 번짐|lens flare
이중 노출|중첩,겹쳐진 이미지|double exposure
회전 대칭|방사형,데칼코마니|rotational symmetry
확대 컷 겹치기|줌 레이어,확대 구도|zoom layer
폴라로이드 사진|즉석사진,인화 사진|polaroid photo
영화 필름 프레임|필름,영화 테두리|film strip border
꽃으로 감싼 테두리|꽃 프레임,플라워|floral border
장식 액자|화려한 테두리,액자|ornate border
원형 프레임|둥근 테두리,동그라미|round border
거꾸로 보는 세계|상하 반전,뒤집힌 구도|upside-down`) },
    locations: { name: '이야기가 있는 장소', source: NAIKoreanCatalog(`방과 후 옥상|학교 옥상,학교 펜스|school, rooftop, chain-link fence
음악실|피아노 교실,음악 교실|grand piano, sheet music, piano bench
미술실|미술 교실,화실|easel, canvas (object), art brush
과학실|학교 실험실,화학실|laboratory, test tube, microscope
방송부 부실|방송실,녹음실|recording studio, microphone, headphones
신발장 앞|현관,실내화,하굣길|school, locker, shoes
학교 수영장|학교 수영장,경영장|school, pool, pool ladder
체육관 코트|농구 코트,학교 체육관|basketball court, basketball hoop
학교 계단참|계단,교내 계단|school, stairs, window
만화 연구부|동아리방,만화부|clubroom, manga (object), bookshelf
철길 건널목|철도 건널목,기찻길|railroad crossing, railroad tracks
작은 간이역|시골역,승강장,플랫폼|train station, rural, bench
지하철역|전철역,지하철 승강장|subway station, train, platform
버스 정류장|버스정류소,정류소|bus stop, bench
육교 위|보행자 육교,보도교|pedestrian bridge, railing
도심 스크램블 교차로|횡단보도,시부야|crosswalk, traffic light, skyscraper
자판기 골목|음료수 자판기,골목길|vending machine, alley
코인 세탁소|빨래방,세탁방|laundromat, washing machine
네온 간판 거리|번화가,네온사인|neon lights, sign, street
복고풍 게임 센터|오락실,인형뽑기|arcade, crane game, stuffed toy
무대 뒤 분장실|대기실,백스테이지|dressing room, mirror, light bulb
라이브 하우스|밴드 공연장,콘서트|stage, drum set, amplifier
재즈 바|재즈 클럽,바 테이블|bar (place), saxophone, counter
디제이 부스|클럽,디제잉|turntable, record, disco ball
다다미 찻집|일본식 찻집,다실|tatami, sliding doors, tea set
료칸 툇마루|엔가와,여관|wooden floor, sliding doors, garden
여우 신사|이나리,신사 참배길|torii, fox statue, stone lantern
풍경 회랑|풍경 터널,유리 풍경|wind chime, wooden beam, hallway
강 위의 풍등|풍등,강가 등불|sky lantern, river
돌담 언덕길|골목 언덕,오르막길|hill, stone wall, utility pole
바닷가 철도|해안 철길,해안선|railroad tracks, ocean, horizon
시골 논둑길|시골길,논길|rice paddy, power lines, path
수국 계단|수국길,꽃 계단|hydrangea, stone stairs
등나무 꽃터널|등꽃,등나무 정원|wisteria, trellis, path
피안화 들판|꽃무릇,석산|red spider lily, flower field
은방울꽃 숲|꽃숲,숲속 꽃밭|lily of the valley, forest
연꽃 정자|연못,연화정|lotus, pond, gazebo
해바라기와 풍력 발전기|풍차,해바라기밭|sunflower field, wind turbine
얼어붙은 호수|얼어붙은 호수,빙판|frozen lake, pine tree
칼데라 호수|화산호,산정 호수|crater, lake, mountain
숲속 야영지|캠핑,텐트|tent, campfire, forest
설산 오두막|눈 덮인 산장,산속 별장|cabin, snow, pine tree
버려진 관람차|폐놀이공원,폐유원지|abandoned, ferris wheel, overgrown
이끼 낀 기찻길|폐철길,버려진 철도|railroad tracks, overgrown, moss
물에 잠긴 도시|침수 도시,수몰 도시|flood, cityscape, ruins
담쟁이 폐성당|폐허 성당,덩굴 성당|ruins, stained glass, ivy
성의 나선 계단|나선계단,고성|spiral staircase, castle
장미 무도회장|연회장,볼룸|ballroom, chandelier, rose
왕좌의 방|왕궁,옥좌|throne, pillar, carpet
연금술 공방|마녀의 작업실,포션|potion, cauldron, shelf
천체 관측탑|별 관측소,천문대|telescope, balcony, tower
시계탑 내부|톱니바퀴,태엽|clock tower, clock hands, gears
마법진 유적|마법 제단,고대 유적|magic circle, ruins, pillar
거대한 세계수|신목,생명의 나무|giant tree, plant roots, light particles
수정 동굴|수정 광산,보석 동굴|crystal, cave, water
달 위의 그네|달그네,초승달 그네|swing, crescent moon, sky
용궁 산호 정원|해저 궁전,산호 궁전|underwater, palace, coral
잠든 로봇 격납고|메카 격납고,정비고|hangar, mecha, cable
홀로그램 제어실|SF 관제실,미래 연구소|holographic monitor, computer, cable
옥상 위 위성 안테나|도시 옥상,통신탑|rooftop, satellite dish, cityscape`) },
    emotions: { name: '캐릭터 표정', source: NAIKoreanCatalog(`설레는 눈빛|반짝이는 눈,기대|sparkling eyes
사랑에 빠진 얼굴|반함,사랑|lovestruck
경이로운 감탄|감탄,황홀|awestruck
기쁨의 눈물|감격,행복의 눈물|happy tears
쿡쿡 웃기|키득키득,웃음|giggling
장난기 가득|짓궂은,고양이 입|:3
놀리기|약올리기,메롱|teasing
윙크|한쪽 눈 감기|one eye closed
자신만만한 도야가오|의기양양,도야가오|doyagao
호기심|궁금함,호기심 어린 눈|curious
결의|각오,결심|determined
눈을 가늘게 뜨기|실눈,의심|squinting
지토눈|지토메,반쯤 뜬 눈,못마땅|jitome
곁눈질|힐끗,옆눈|sideways glance
볼멘 얼굴|삐짐,토라짐|sulking
옅은 찡그림|살짝 찡그림|light frown
못마땅한 노려봄|째려보기,노려보기|glaring
험악한 표정|찌푸림,성난 얼굴|scowl
냉소|비웃음,조소|sneer
섬뜩한 웃음|광기,광소|crazy smile
얼굴에 드리운 그늘|흑화,어두운 얼굴|shaded face
움찔한 표정|아찔,움찔|wince
진땀|긴장,식은땀|nervous sweating
당황한 땀방울|땀,난감|sweatdrop
긴장한 미소|어색한 웃음,초조|nervous smile
억지 미소|애써 웃음,가짜 웃음|forced smile
귀까지 발그레|빨개진 귀,귀 홍조|ear blush
얼굴 가득 홍조|얼굴 빨개짐,부끄러움|full-face blush
살짝 물든 뺨|은은한 홍조,볼터치|light blush
수줍게 눈 감고 웃기|눈웃음,눈 감은 미소|closed eyes, light smile
말없이 한숨|한숨,체념|sigh
나른한 눈|반쯤 감은 눈,몽롱|half-closed eyes
아련한 미소|슬픈 미소,쓴웃음|sad smile
눈물이 차오름|울먹임,눈물 고임|tearing up
한 줄기 눈물|한쪽 눈물,눈물 한 방울|tears from one eye
흐느낌|오열,울음|sobbing
쓸쓸함|외로움,고독|lonely
풀이 죽은 표정|우울,침울|depressed
볼 빵빵|볼 부풀리기,빵빵한 볼|puffy cheeks
눈물 속 미소|울면서 웃기,눈물 맺힌 미소|tears, light smile
반짝이는 별눈|별 모양 눈동자,동경|star-shaped pupils
하트 눈동자|하트눈,사랑스러운 눈|heart-shaped pupils
지친 표정|피로,기진맥진|exhausted
시큰둥한 반응|정색,시큰둥|unamused
힘 빠진 눈|공허한 눈,생기 없는 눈|empty eyes
한쪽 눈썹만 들기|의아함,의심|raised eyebrow
멍하니 보기|멍때리기,넋 나감|blank stare
입술 쏙 내밀기|뽀뽀 입술,입술 내밀기|puckered lips`) },
    weather: { name: '날씨와 하늘빛', source: NAIKoreanCatalog(`맑게 갠 하늘|쾌청,청명|clear sky
한여름 뭉게구름|적란운,소나기 구름|summer, cumulonimbus cloud
하늘을 가른 비행운|비행기 구름,비행운|contrail
구름 위 운해|구름 바다,운해|above clouds
겹겹이 물든 하늘|그라데이션,색이 번진 하늘|gradient sky
구름 사이 빛내림|빛기둥,구름 틈 햇살|cloud, light rays
나뭇잎 사이 햇살|나무 그늘,얼룩 햇살,코모레비|dappled sunlight
눈부신 햇빛|햇빛 번짐,눈부심|sun glare
새벽 안개|물안개,이른 아침|dawn, fog
아침 이슬|이슬 맺힘,아침 햇살|morning, dew drop
바람에 흩날리는 꽃잎|꽃비,꽃바람|falling petals, wind
봄 벚꽃비|벚꽃,봄바람|spring (season), cherry blossoms, falling petals
가을 낙엽 바람|낙엽,단풍|autumn, falling leaves, wind
소나기 직전 먹구름|폭풍운,비구름|storm cloud
번개 치는 밤|뇌우,밤번개|night, lightning, dark clouds
햇빛 속 여우비|여우비,해비|rain, sunlight
빗속 물결|비 오는 날,빗방울|rain, ripples
비 갠 뒤 물웅덩이|비 온 뒤,비 그친 뒤,반영|after rain, puddle, reflection
비 끝에 뜬 무지개|무지개,비 갠 하늘|after rain, rainbow
짙은 안갯속 햇살|안개빛,빛안개|fog, light rays
서리 내린 아침|서리,첫서리|frost, morning
입김이 보이는 추위|입김,한겨울|cold, breath
눈꽃 흩날리는 밤|눈 오는 밤,밤눈|night, snowing, snowflakes
햇살에 빛나는 설경|설경,눈밭|snowscape, sunlight
빙정 반짝임|얼음 결정,다이아몬드 더스트|ice crystal, sparkle
바람에 몰아치는 눈|눈보라,폭설|snowstorm
노을 진 구름|저녁 구름,저녁노을|sunset, orange clouds
보랏빛 황혼|해질녘,황혼|twilight, purple sky
달이 뜬 땅거미|초저녁,초승달|dusk, crescent moon
어스름한 반달|달밤,반달|half moon, night sky
거대한 보름달|슈퍼문,달밤|huge moon, full moon
붉은 달|핏빛 달,블러드문|red moon
해를 가린 일식|일식,개기일식|solar eclipse
오로라|극광,북극광|aurora
은하수|은하,별이 가득한 하늘|milky way
유성우|별똥별,쏟아지는 별|meteor shower
혜성의 꼬리|혜성,꼬리별|comet, night sky
별의 궤적|별빛 궤적,장노출|star trail
별자리|별자리 하늘,성좌|constellation, starry sky
반딧불이의 여름밤|반딧불,개똥벌레|summer, night, fireflies`) }
  };
}());
