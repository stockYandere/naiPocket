// Original ensembles of three adult women. Keep setting IDs and beat order stable:
// saved favorites and edits use those IDs. Each setting carries its own wardrobe.
// #theme|label   @key|location|shared tags|A|B|C   beat|shared action|A|B|C
(function(){
  'use strict';
  const source=`
#triangle|삼각관계 · 고백
@ferris|멈춘 관람차|ferris wheel gondola, city lights|$date|$date|$date
@wishes|소원 나무|shrine, prayer plaques, sunset|floral yukata|blue yukata|striped yukata
@petals|벚꽃길|cherry blossoms, falling petals|$date|$date|$date
@aquarium|해파리 수조 앞|aquarium, blue light, jellyfish|$date|$date|$date
@rose|장미 정원|rose garden, morning mist|$summer|$summer|$summer
@candle|생일 저녁|restaurant, candles, birthday cake|$gala|$gala|$gala
@lantern|등불 축제|floating lanterns, river, night|silk hanfu|embroidered robe|flowing skirt
@pier|고백의 부두|wooden pier, golden hour|$summer|$summer|$summer
@clock|약속의 시계탑|clock tower, snow, twilight|red scarf, coat|fur collar, cape|plaid muffler, duffel coat
@book|헌책방|bookstore, sunbeams, bookshelves|$date|$date|$date
동시에 내민 편지|yuri, two love letters|offering a red envelope, nervous smile|looking between two envelopes, surprised|offering a blue envelope, blushing
누구 손을 잡을까|yuri, outstretched hands|open palm, expectant smile|hesitating, hands close to chest, looking left|reaching out, biting lip
늦은 한 걸음|yuri, flower bouquet|source#holding hands, smiling|target#holding hands, looking back|hiding bouquet behind back, forced smile
대신 전한 마음|yuri, heart shaped gift box|hiding behind a friend, blushing|offering gift box, encouraging smile|accepting gift, looking past the messenger
한쪽만 들린 속삭임|yuri, secret confession|source#whispering, hand near mouth|target#whispering, wide eyes, blush|leaning closer, furrowed brow
#betrayal|NTR · 배신과 목격
@window|비 오는 창가|cafe window, raindrops, reflections|$date|$date|$date
@platform|막차 승강장|train platform, night, bokeh|black coat|plaid jacket|long scarf, trench coat
@suite|호텔 로비|hotel lobby, chandelier, marble floor|$gala|$gala|$gala
@backstage|커튼 틈새|backstage, red curtain, stage lights|$stage, idol clothes|$stage, star earrings|sleeveless shirt, crew headset
@wharf|불꽃이 꺼진 선착장|harbor, fireworks, night|red yukata|purple yukata|white yukata
@vault|가면무도회|palace ballroom, candlelight|$gala|$gala|$gala
@neon|네온 골목|neon signs, alley, puddles|$street|$street|$street
@exit|영화관 출구|cinema lobby, movie posters|$date|$date|$date
@lift|거울 엘리베이터|elevator, mirrored walls|$city|$city|$city
@promises|예식장 복도|wedding hall, flower arch|wedding dress, bare shoulders|white sleeveless suit|backless bridesmaid dress
커플 반지를 알아본 순간|yuri, matching rings|showing ring finger, fond smile|holding up a matching ring, blushing|looking at her own ring, shocked, trembling lips
들켜 버린 포옹|yuri, sudden reunion|source#hug, startled, looking back|target#hug, clinging, flushed cheeks|dropping a wrapped gift, tears in eyes
내가 준 목걸이|yuri, heart pendant|fastening a necklace, gentle smile|lifting own hair, closed eyes|recognizing the pendant, clenched fist
감추려던 손|yuri, tense silence|source#holding hands, looking away|target#holding hands, hiding joined hands behind back|pointing at their hands, hurt expression
돌아선 연인|yuri, torn photograph|target#grabbing another's sleeve, reaching after someone, guilty expression|source#grabbing another's sleeve, pleading|turning away, tearing a photo, crying
#friends|절친 · 장난과 응원
@photo|네 컷 사진관|photo booth, pastel background|$street, cat ears|$street, bunny ears|$street, beret
@terrace|옥상 피크닉|rooftop, picnic blanket, afternoon|$summer|$summer|$summer
@campus|대학 졸업식|university courtyard, confetti|graduation gown, red stole|graduation gown, mortarboard|graduation gown, blue stole
@bonfire|캠프파이어|campfire, glowing embers, forest|puffer vest|fleece jacket|striped poncho
@karaoke|노래방|karaoke room, disco lights|$street|$street|$street
@daisies|들꽃 언덕|flower field, summer clouds|$summer|$summer|$summer
@arcade|오락실|arcade, claw machine, colorful lights|$street|$street|$street
@fair|야시장|night market, food stalls|patterned yukata|mint yukata|pink jinbei
@paint|취미 미술실|art studio, canvases, paint splatter|$lounge, paint stained apron|$lounge, bandana|$lounge, apron
@reunion|동창 모임|private dining room, fairy lights|$date|$date|$date
세 명이 한 프레임에|group selfie, smartphone|holding phone high, wink|double peace sign, open mouth|leaning into frame, bunny ears gesture
무너지지 않는 우정|group hug|arm around shoulder, laughing|eyes closed, relieved smile|arms around friends, cheek to cheek
가운데만 모르는 장난|playful prank|finger to lips, mischievous grin|confused, head tilt|making horns behind another's head, stifling laughter
셋만의 약속|hands stacked together|palm down, confident grin|hand on top, looking down|reaching into center, bright smile
오늘은 네 편|comforting a friend|source#headpat, tender smile|target#headpat, wiping tears|offering tissue, worried eyebrows
#farewell|이별 · 재회와 화해
@gate|공항 출국장|airport terminal, luggage|$city|$city|$city
@train|시골 간이역|rural train station, autumn leaves|$date|$date|$date
@bus|새벽 정류장|bus stop, dawn, mist|blue parka|scarf, beige coat|striped sweater
@cross|건널목|railroad crossing, orange sky|$street|$street|$street
@quay|여객선 터미널|ferry terminal, ocean, seagulls|$summer|$summer|$summer
@move|이삿날|empty apartment, cardboard boxes|$active|$active|$active
@autumn|은행나무 길|golden ginkgo trees, fallen leaves|turtleneck, cape|brown trench coat|sweater vest
@dome|눈 내린 광장|town square, winter lights|fur trim coat|knit hat, padded jacket|earmuffs, red coat
@chapel|낡은 예배당|chapel, stained glass, dust motes|$gala|$gala|$gala
@beacon|등대 아래|lighthouse, waves, cloudy sky|oilskin coat|knit sweater|navy windbreaker
놓지 못한 소매|farewell, wind|target#grabbing another's sleeve, looking back|source#grabbing another's sleeve, teary eyes|holding out both arms, pleading
화해의 중재자|reconciliation, linked hands|reluctantly extending right hand|bringing two hands together, hopeful smile|extending left hand, apologetic expression
셋이 묻은 사진|old photograph|showing a worn photo|peering over shoulder, nostalgic smile|covering mouth, watery eyes
달려온 마지막 한 명|running reunion, motion blur|running, arms spread, crying with joy|opening arms, surprised smile|waving both hands overhead, laughing
울지 않기로 했는데|bittersweet goodbye|waving goodbye, looking back|covering eyes, trembling smile|arm around crying friend's shoulders, gentle smile
#idol|아이돌 · 센터 경쟁
@debut|데뷔 생방송|concert stage, pink spotlights|$stage, idol clothes|$stage, idol clothes|$stage, idol clothes
@mirror|거울 연습실|dance studio, wall mirror|$active|$active|$active
@encore|앙코르|stadium stage, glowsticks|cropped tour shirt, denim shorts|sleeveless tour shirt, ribbon|off-shoulder tour shirt, pleated skirt
@audition|최종 오디션|audition hall, bright lights|$active, numbered bib|$active, dance sneakers|$active, headband
@rooflive|게릴라 공연|rooftop stage, sunset skyline|$stage, leather wristband|$stage, star earrings|$stage, choker
@showcase|신곡 쇼케이스|stage, LED screen, smoke|$stage, metallic trim|$stage, silver belt|$stage, headset
@mascot|동물 콘셉트|pastel stage, balloons|cat ears, pink halter dress|bunny ears, off-shoulder dress|fox ears, orange sundress
@retro|복고 특집|disco stage, mirror ball|halter top, flared pants|sleeveless sequin jumpsuit|off-shoulder polka dot dress
@oceanlive|여름 무대|beach stage, tropical flowers|$swim, swimsuit cover-up|$swim, sailor collar|$swim, flower necklace
@winterlive|겨울 스페셜|snowflake decorations, stage|red velvet cape|white fur trim dress|green ribbon, velvet skirt
센터 쟁탈전|one microphone, rivalry|reaching for microphone, determined|holding microphone with both hands, flustered|leaning toward microphone, competitive grin
삼각 대형|synchronized dance, triangle formation|left arm extended, lunging|spinning, arms overhead|right arm extended, kneeling
무대 위 구조|stumbling, dynamic pose|catching a falling friend by the waist|losing balance, startled|grabbing outstretched hand, focused
마지막 하트|heart gesture, stage finale|forming half heart with left arm|finger heart, wink|forming half heart with right arm
센터를 양보한 날|spotlight, curtain call|gesturing toward center, proud smile|hand to chest, tears of joy|applauding, bittersweet smile
#quest|판타지 · 모험 파티
@ruin|석상 미궁|ancient ruins, stone statues|plate armor, cape|mage robe, pointed hat|leather armor, hood
@cavern|수정 동굴|crystal cave, blue glow|silver armor|star patterned cloak|leather jerkin
@tower|마탑 서고|magic library, floating books|knight uniform|purple witch dress|ranger outfit
@citadel|마왕성 문앞|gothic castle, red sky|black armor|white priestess robe|dark cloak
@ship|구름 범선|airship deck, sea of clouds|captain uniform|wind mage robe|aviator goggles, jacket
@shrine|여우 신전|torii, foxfire, bamboo|samurai armor|shrine maiden outfit|ninja outfit
@desert|모래 유적|desert ruins, dust storm|bronze cuirass|veiled sorceress|desert cloak, scarf
@ice|빙결 궁전|ice palace, icicles|fur mantle, armor|ice blue gown|fur hood, boots
@tree|세계수 뿌리|giant tree, luminous roots|elven armor|druid robe|green cape
@abyss|심해 신전|submerged temple, light rays, air bubble|scale armor|pearl headdress, robe|teal cloak
함정을 발견한 도적|glowing runes, trap|shield raised, guarding allies|holding staff, examining symbols|crouching, pointing at floor, alarmed
전열이 무너진 순간|magical barrier, sparks|kneeling, dented shield|hands raised, casting barrier|drawing bow over shoulder, aiming
치유의 대가|healing magic, green light|sitting, holding injured arm|glowing palms, exhausted|supporting healer, worried
전리품 분쟁|treasure chest, gold coins|arms crossed, stern gaze|holding jeweled crown, puzzled|hugging a sack of coins, sly smile
합동 필살기|magic circle, energy trails|sword thrust, shouting|channeling magic, flowing hair|releasing enchanted arrow, focused eyes
#heist|괴도 · 잠입과 추적
@museum|박물관 폐관 후|museum, display cases, night|dark catsuit, cape|white thief suit|black suit, earpiece
@opera|오페라 극장|opera house, red velvet|$gala, gloves|sleeveless tailcoat, top hat|$gala, choker
@casino|카지노 VIP룸|casino, roulette wheel, gold lights|$gala|$gala, earrings|sleeveless shirt, dealer vest
@mall|불 꺼진 쇼핑몰|empty shopping mall, skylight|hoodie, mask|black jumpsuit|security uniform
@traincar|호화 침대열차|luxury train corridor, window reflections|$gala|sleeveless pinstripe suit|conductor uniform
@rooftops|도시 옥상|night skyline, searchlights|black tactical suit|white cape, fedora|utility belt, trench coat
@server|데이터 금고|server room, blue lighting|utility jacket|black turtleneck, gloves|techwear, headset
@dragon|용궁 보물고|treasure vault, jewels|hooded cloak|white silk cape|red ninja suit
@cruise|유람선 연회장|cruise ship ballroom, moonlight|$gala|$gala, necklace|sleeveless sailor dress
@archive|비밀 기록실|archive room, metal shelves|gray suit, glasses|trench coat|military jacket
보석 바꿔치기|two similar gemstones, sleight of hand|offering fake gem, sly grin|palming real gem, smirk|looking over shoulder, finger to lips
경보음|red alarm light, motion lines|pulling companion forward|clutching briefcase, stumbling|looking back, running, hand to earpiece
설계도 위의 의견 충돌|blueprint, flashlight|pointing to escape route, frowning|unfolding blueprint, impatient|holding flashlight, shaking head
내통자의 정체|betrayal, hidden transmitter|holding tiny transmitter, accusatory glare|hands raised, guilty smile|blocking the exit, arms folded
탈출 3초 전|taut rope, wind|bracing feet, pulling rope|holding rope, leaning backward|jumping, reaching for rope
#ghost|괴담 · 초자연
@antique|골동품점|antique shop, porcelain dolls|long brown coat|white vintage dress|plaid waistcoat
@hospital|폐병동|abandoned hospital, broken lights|flashlight belt, jacket|flowing white gown|hooded sweatshirt
@maze|대나무 숲|bamboo forest, night fog|hakama|white kimono|dark haori
@tunnel|폐터널|abandoned tunnel, water reflections|utility vest|pale sundress|rain jacket
@hotel|13층 복도|old hotel corridor, dim wall lamps|trench coat|gothic dress|wool sweater
@shutter|심야 사진관|old photo studio, hanging portraits|photographer vest|antique lace gown|corduroy jacket
@carnival|멈춘 회전목마|abandoned carousel, mist|red hoodie|frilled ghost dress|varsity jacket
@woods|새벽 산장|wooden cabin, dark forest, moonlight|plaid shirt|white nightgown|fleece pullover
@crossing|막차가 끊긴 역|empty subway station, flickering lights|business suit|pale kimono|denim jacket
@attic|다락방|dusty attic, cobwebs, candlelight|sweater, jeans|white lace dress|overalls
사진에만 비친 친구|instant camera, apparition|staring at instant photo, wide eyes|translucent, floating, faint smile|peering over shoulder, mouth agape
움직이는 부적|floating paper talismans|holding talisman, shaking hands|surrounded by glowing seals, eyes closed|grabbing friend's wrist, anxious
겁쟁이의 방패|ghostly silhouette, eerie shadows|hiding behind companion, peeking|floating upside down, playful grin|arms spread, trying to look brave
사라지는 손끝|fading apparition, glowing particles|reaching forward, streaming tears|dissolving fingertips, sad smile|trying to catch particles, desperate
손전등이 비춘 정체|flashlight beam, long shadows|aiming flashlight, startled|shielding eyes, transparent body|clutching friend's shoulder, screaming
#trip|여행 · 길 잃은 셋
@airport|환승 대기|airport lounge, rolling luggage|$city|$city|$city
@paris|강변 산책|riverside promenade, stone bridge|$date|$date|$date
@beach|휴양지 해변|tropical beach, turquoise water|$swim|$swim|$swim
@alps|알프스 전망대|mountain overlook, snow peaks|red hiking jacket|down vest|beanie, windbreaker
@safari|사막 투어|sand dunes, sunset|sleeveless khaki shirt|headscarf, halter dress|tank top, light vest
@rain|장마 여행|rainy street, puddles|yellow raincoat|clear poncho|green rain boots, parka
@snowtrip|설원 마을|snowy village, warm window lights|red puffer jacket|white ski suit|fur lined coat
@canal|운하 골목|canal, pastel houses|$summer|$summer|$summer
@kyoto|전통 거리|wooden townhouses, paper lanterns|red floral kimono|indigo kimono|orange kimono
@dunes|별빛 캠핑장|campsite, mountain lake, starry sky|padded vest|fleece jacket|hooded poncho
거꾸로 든 지도|unfolded map|holding map upside down, serious|pointing in opposite direction, annoyed|laughing, turning map around
기념사진 타이머|camera tripod, countdown|running into frame, frantic|posing with peace sign|beckoning, laughing
간식 한 입|local pastry|source#feeding, teasing smile|target#feeding, open mouth|holding empty wrapper, pouting
꼬여버린 가방끈|tangled shoulder straps|pulling backpack strap, confused|caught between backpacks, embarrassed|untangling a buckle, concentrated
다음 행선지는|three postcards|showing a scenic postcard, hopeful|comparing two postcards, thoughtful|pointing to a destination, excited
#cafe|메이드 · 카페 소동
@butler|집사와 메이드|victorian tea room, ornate porcelain|off-shoulder black maid dress|sleeveless butler vest|sleeveless blue maid dress
@kitty|고양이 카페|cat cafe, paw print decorations|cat ears, sleeveless maid dress|cat ears, off-shoulder dress, bowtie|cat ears, pink apron, halter dress
@patisserie|마카롱 가게|pastel patisserie, cake display|chef hat, pink apron|baker uniform|frilled apron
@garden|정원 티파티|garden tea party, roses|$summer, white lace apron|$summer, maid headdress|$summer, green apron
@witchtea|마녀의 찻집|witch cafe, potion bottles|pointed hat, sleeveless dress, purple apron|off-shoulder witch dress|star print halter dress
@harbor|항구 카페|seaside cafe, sailboats|$summer, apron|$summer, blue apron|$summer, necklace
@diner|레트로 다이너|american diner, neon lights|sleeveless red waitress uniform|off-shoulder dress, checkered apron|pink halter dress, apron
@bistro|숲속 비스트로|rustic restaurant, hanging plants|linen apron|chef coat|brown vest, bowtie
@library|북카페|reading cafe, stacked books|sleeveless dress, glasses|sleeveless blouse, vest|camisole, apron, beret
@moon|달빛 디저트 바|moonlit cafe, silver trays|silver off-shoulder maid dress|sleeveless navy waistcoat|halter dress, crescent hairpin, apron
흔들리는 찻잔|tilting tray, flying teacup|stumbling, arms out, alarmed|catching a teacup, lunging|steadying a tray, surprised
신메뉴 평가|slice of cake, tasting spoons|holding cake plate, nervous|tasting cream, delighted|writing on notepad, serious
몰래 먹은 범인|whipped cream, empty plate|pointing at empty plate, scolding|cream on cheek, guilty smile|holding up mirror, laughing
마지막 딸기|one strawberry, three forks|reaching with fork, competitive|shielding strawberry, puffed cheeks|lifting strawberry with fork, smug
퇴근 전 건배|three teacups, steam|raising cup, relieved smile|clinking cups, closed eyes|holding cup in both hands, sleepy smile
#band|밴드 · 라이브
@garage|차고 합주실|garage, amplifiers, cables|$street|$street|$street
@rock|록 페스티벌|outdoor stage, sunset, crowd|$stage, studded choker|$stage, punk belt|$stage, wristbands
@basement|지하 라이브클럽|underground club, purple lights|$street, studded belt|$gala, choker|$stage, wristbands
@radio|라디오 공개방송|radio studio, acoustic panels|$street|$street|$street
@cosmic|우주 콘셉트 공연|cosmic stage, star projections|$stage, silver trim|$stage, holographic fabric|$stage, star hairpin
@goth|고딕 록의 밤|cathedral stage, candles|sleeveless black tailcoat|backless gothic gown|off-shoulder blouse, corset vest
@street|길거리 버스킹|city square, string lights|$street|$street|$street
@studio|첫 녹음|recording studio, glass partition|$street, headphones|$street, headphones|$street, headphones
@pub|재즈 바|jazz club, warm lighting|$gala, bowtie|$gala|$gala, pearl necklace
@summer|바닷가 공연|oceanfront stage, sea breeze|$swim, open hawaiian shirt|$summer|$swim, denim shorts
첫 소절 직전|guitar, microphone, drum kit|hand on guitar strings, looking at drummer|gripping microphone, deep breath|raising crossed drumsticks, countdown
폭주하는 기타 솔로|live music, motion lines|playing electric guitar, leaning back|pointing microphone at guitarist, grinning|striking cymbal, flying hair
갑자기 끊어진 줄|broken guitar string|inspecting guitar neck, alarmed|singing into microphone, encouraging glance|playing drums, focused
후렴의 눈맞춤|shared microphone|playing guitar, leaning toward microphone|singing, sharing microphone, eye contact|drumsticks raised, cheering
신곡 작곡 회의|sheet music, pencil|demonstrating guitar chords|writing lyrics, thinking|tapping rhythm with drumsticks
#sport|승부 · 라이벌
@run|육상 트랙|running track, stadium|red tank top, dolphin shorts|blue crop top, running shorts|green sleeveless jersey, bike shorts
@swim|수영장 벤치|indoor pool, lane ropes|red one-piece swimsuit, competition swimsuit|blue one-piece swimsuit, racerback|white one-piece swimsuit, black trim
@court|농구 코트|basketball court, hoop|$active|$active|$active
@tennis|테니스장|tennis court, net|visor, sleeveless tennis shirt|halter tennis dress|headband, tank top, pleated skirt
@fencing|펜싱 경기장|fencing piste, score lights|white fencing uniform|fencing jacket, red trim|fencing uniform, blue trim
@boxing|복싱 체육관|boxing gym, punching bags|red boxing shorts, tank top|black crop top, dolphin shorts|blue shorts, sleeveless top
@rink|빙상장|ice rink, cold mist|red backless skating dress|silver halter skating dress|blue off-shoulder skating dress
@equest|승마장|equestrian arena, white fence|riding jacket, gloves|riding vest, boots|riding helmet, blazer
@climb|클라이밍 짐|indoor climbing gym, colorful holds|climbing harness, tank top|sleeveless hoodie, chalk bag|crop top, leggings
@esport|e스포츠 결승|esports arena, monitors, RGB lights|red team jersey|black team jersey|blue team jersey
결승 전 신경전|intense rivalry|leaning forward, glaring|standing between rivals, arms extended|arms crossed, confident smirk
기록을 확인한 순간|digital scoreboard|pointing upward, astonished|hands on head, disbelief|both fists raised, cheering
패자의 악수|sportsmanship|source#handshake, exhausted smile|target#handshake, holding back tears|applauding, proud smile
작전 타임|strategy board|drawing arrows, intent expression|leaning over board, chin in hand|pointing at diagram, excited
시상대의 세 사람|medals, confetti|holding silver medal, wry smile|raising trophy, laughing|biting bronze medal, wink
#home|동거 · 소소한 일상
@flat|첫 자취방|small apartment, moving boxes|$lounge|$lounge|$lounge
@loft|복층 원룸|loft apartment, skylight|$sleep|$sleep|$sleep
@inn|온천 여행 숙소|ryokan room, tatami, futon|navy yukata|striped yukata|pink yukata
@holiday|크리스마스 파티|christmas tree, presents|reindeer sweater|santa hat, sweater|green pajamas
@rainyhome|장마철 거실|living room, rainy window|$sleep|$sleep|$sleep
@cottage|숲속 별장|log cabin, fireplace|$lounge|$lounge|$lounge
@penthouse|야경이 보이는 집|penthouse, floor to ceiling windows|$sleep|$sleep|$sleep
@beachhouse|바다 앞 펜션|beach house, ocean view|$sleep|$lounge|$summer
@retrohome|오래된 하숙집|retro room, sliding doors|$lounge|$lounge|$lounge
@gaming|게임 전용 방|gaming room, ambient lighting|$lounge|$lounge|$lounge
쿠션 쟁탈전|pillow fight, floating feathers|swinging a pillow, laughing|ducking, shielding head|holding pillow like a shield, grin
비밀 연애 발각|yuri, shared blanket|source#holding hands, blushing|target#holding hands, startled|lifting blanket corner, knowing smile
협동 게임 대참사|video game controllers|frantically pressing buttons, panicking|leaning forward, determined|pointing at screen, laughing
먼저 잠든 사람|sleepover, soft blanket|sleeping on friend's shoulder|sitting still, finger to lips|draping blanket over sleeping friend
간식 도둑 재판|empty snack bag, crumbs|holding empty bag, accusing gaze|crumbs around mouth, looking away|pointing at crumbs, amused
`;
  const groups=[], labels={}, rows=[];
  let group, settings=[];
  function expand(){
    for(const [id,location,scene,...outfits] of settings){
      for(const [j,[title,motion,...parts]] of beats.entries()){
        const [a,b,c]=parts.map((part,k)=>NAIThemeWardrobe.resolve(outfits[k],id,j,k)+', '+part);
        rows.push({id:'trio-'+id+'-'+j,group,setting:id,motion,
          title:location+' · '+title,scene:[scene,motion].join(', '),a,b,c});
      }
    }
  }
  const beats=[];
  for(const line of source.trim().split('\n')){
    if(line.startsWith('#')){
      expand();settings=[];beats.length=0;
      const [id,label]=line.slice(1).split('|');
      group=id;groups.push(id);labels[id]=label;
    }else if(line.startsWith('@')) settings.push(line.slice(1).split('|'));
    else beats.push(line.split('|'));
  }
  expand();
  window.NAITrioCatalog={groups,labels,rows};
}());
