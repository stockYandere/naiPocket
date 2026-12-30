// Original solo situations. Inspiration and scope, not image or prompt imports:
// https://www.pixivision.net/ko/a/11393 (2025 editorial ranking)
// https://www.pixivision.net/en/a/10733 /6773 /10905 /9948 /10369 /7035
// https://snowmiku.com/about.html and https://piapro.jp/pages/official_collabo/2026snowmiku_c3hev/index
// Stable key + location index + beat index identify saved edits and stars.
// @key|location|setting|wardrobe|second location|setting|wardrobe
// beat|action|expression. Framing is drawn separately at request time.
(function(){
  'use strict';
  const source=`
#home|집순이 · 일상
@alarm|햇살 든 원룸|bedroom, morning sunlight, rumpled sheets|striped pajamas|다락방 침대|attic bedroom, skylight, quilt|oversized sleep shirt
알람 끄기|reaching for alarm clock|sleepy, half-closed eyes
이불 속 5분|pulling blanket over head|pout, closed eyes
기지개|stretching arms overhead|yawning, relaxed
늦잠 확인|sitting up, checking phone|wide eyes, open mouth
베개에 얼굴 묻기|burying cheek in pillow|contented smile
@breakfast|아침 식탁|sunlit kitchen table, jam jar|knitted cardigan, tank top|주말 브런치|balcony table, potted herbs|linen blouse, long skirt
식빵 한 입|biting buttered toast|cheerful
커피가 너무 써|sipping black coffee|grimacing, furrowed brow
달걀 노른자 톡|piercing fried egg with fork|curious, little smile
잼이 입가에|wiping jam from lip with napkin|embarrassed smile
첫 모금의 여유|cupping steaming mug in both hands|closed eyes, peaceful
@wash|옥상 빨랫줄|rooftop, laundry line, blue sky|rolled sleeves, jeans|정원 빨래|backyard, hanging sheets, sunlight|apron, cotton dress
바람에 날린 수건|lunging after flying towel|surprised
햇빛 냄새|pressing clean towel to cheek|eyes closed, soft smile
빨래집게 한가득|holding clothespins between lips, hanging shirt|focused
시트 사이|parting billowing sheets|playful grin
짝 잃은 양말|holding up mismatched socks|confused, raised eyebrow
@sofa|소파 휴일|living room, sofa, soft lamp|hoodie, lounge shorts|코타츠 저녁|kotatsu, tatami, tangerines|fleece pullover, sweatpants
드라마 반전|clutching remote control, leaning forward|shocked, parted lips
공포 영화|peeking over cushion|frightened, watery eyes
마지막 과자|turning empty snack bag upside down|disappointed
꾸벅꾸벅|dozing with book on chest|sleeping, relaxed
최애 등장|hugging cushion tightly|delighted, blush
@vanity|외출 준비|vanity table, cosmetics, morning light|robe, hair clips|피팅룸 거울|dressing room, light bulbs|off shoulder sweater, pleated skirt
립스틱 고르기|comparing two lipstick tubes|thoughtful
아이라인 집중|applying eyeliner, steadying elbow|one eye closed, focused
향수 한 번|spraying perfume on wrist|gentle smile
리본 매듭|tying hair ribbon with both hands|determined
귀걸이 확인|touching dangling earring, tilting head|satisfied smile
#urban|도시 · 통학과 퇴근
@rail|아침 전철|commuter train interior, morning sun|cardigan, collared shirt, shoulder bag|야근 후 막차|empty subway car, city lights|office suit, loose necktie
손잡이에 기대|holding overhead strap, swaying|weary
정거장 놓침|checking route map, rising abruptly|alarmed
창문에 이마 대기|resting forehead against window|wistful
이어폰 한쪽 빼기|removing one earbud|curious
무릎 위 가방|hugging handbag on lap, nodding off|sleepy
@crosswalk|시부야 횡단보도|crosswalk, digital billboards, noon|bomber jacket, pleated skirt|퇴근길 신호등|crosswalk, orange street lights, dusk|beige trench coat, slacks
깜빡이는 초록불|running across street, clutching bag|flustered
구두끈 매기|crouching, tying shoelaces at curb|focused
갑작스런 바람|holding down hat, windblown hair|startled
건너편 발견|waving one arm high|big smile
길 찾기|turning phone map sideways|puzzled, frown
@vending|심야 자판기|glowing vending machine, dark alley|oversized hoodie, sneakers|운동 뒤 한 캔|vending machine, sports field, sunset|track jacket, running shorts
동전 투입|sliding coin into slot|expectant smile
품절 표시|pressing empty drink button|pouting
차가운 캔|pressing cold soda can to cheek|relieved, closed eyes
거스름돈 찾기|bending over, checking coin return|suspicious
탄산 분수|opening fizzing can, soda spray|squeezing eyes shut, surprised
@shop|편의점 야식|convenience store, fluorescent lights|zip hoodie, sandals|휴게소 간식|roadside shop, snack shelves|quilted vest, striped shirt
삼각김밥 선택|comparing two rice balls|indecisive
신상 발견|pointing to colorful snack package|sparkling eyes
마지막 도시락|hugging boxed lunch|triumphant grin
지갑이 어디에|rummaging in tote bag|worried, sweatdrop
장바구니 과적|balancing pile of snacks|sheepish smile
@citybike|강변 자전거길|riverside bicycle path, reeds|windbreaker, bike shorts, helmet|언덕 위 골목|hillside street, stone walls|denim jacket, trousers, bicycle helmet
힘겨운 오르막|pushing bicycle uphill|exhausted, panting
바람을 가르며|pedaling bicycle, leaning forward|joyful
체인 고장|kneeling beside bicycle chain|annoyed
바구니 속 꽃|adjusting bouquet in bicycle basket|tender smile
잠깐의 정차|straddling bicycle, one foot down|relaxed smile
#date|데이트 · 설렘
@meet|역 앞 시계탑|station plaza, clock tower, sunlight|pink cardigan, white dress|크리스마스 약속|illuminated plaza, christmas tree|long coat, red scarf, mittens
기다리던 얼굴|raising hand in greeting|bright smile, blush
늦는다는 연락|checking wristwatch, holding phone|pout, furrowed eyebrows
옷매무새 정리|smoothing front of outfit|nervous smile
눈 마주치기 직전|hiding half of face behind phone|shy, blushing
먼저 손 내밀기|extending open hand toward viewer|warm smile
@dessert|딸기 파르페 데이트|dessert cafe, strawberry parfait|lace blouse, ribbon choker|바다 앞 디저트|seaside terrace, fruit parfait|sun hat, floral sundress
한 입 줄까|offering spoonful of cream toward viewer|teasing smile
숟가락 두 개|holding two dessert spoons|questioning look, blush
녹기 전에|scooping melting ice cream quickly|panicked
첫입의 행복|tasting parfait, hand on cheek|eyes closed, blissful smile
체리 장식|holding cherry by stem|playful wink
@aquarium|해파리 데이트|aquarium, jellyfish tank, blue glow|white turtleneck, blue skirt|터널 수족관|underwater tunnel, tropical fish|aqua dress, pearl earrings
유리 너머 인사|pressing palm against glass|wonder, parted lips
물고기 따라가기|tracing fish with fingertip|curious
같이 보자|pointing upward, beckoning|excited smile
기념사진 부탁|offering phone with both hands|bashful smile
물빛에 잠시|leaning against rail, face lit by ripples|serene
@parkdate|놀이공원 입구|amusement park gate, balloons|denim overalls, bunny ear headband|밤의 회전목마|illuminated carousel, carnival lights|pastel jacket, cat ear headband
두 장의 표|fanning two ride tickets|eager grin
머리띠를 써 봐|offering spare ear headband|mischievous smile
무서운 놀이기구|pointing at distant roller coaster|nervous, trembling lips
솜사탕 구름|peeking around pink cotton candy|playful smile
다음은 저기|pulling on bag strap, pointing ahead|excited, open mouth
@letter|벚꽃 고백|cherry blossom path, falling petals|white blouse, light cardigan|눈 내리는 고백|snowy park, streetlamp|duffle coat, plaid scarf
숨겨 둔 편지|hiding sealed letter behind back|blush, averted eyes
건네는 순간|offering love letter with both hands|nervous, hopeful eyes
다시 읽어 보기|unfolding handwritten letter|embarrassed, red cheeks
받은 답장|pressing envelope to chest|tears of joy, smile
도망치기 직전|turning away, clutching envelope|flustered, shy
#memory|비 오는 날 · 그리움
@rain|소나기 정류장|bus shelter, pouring rain, puddles|raincoat, rubber boots|비 내리는 상점가|shop awning, wet pavement, neon|long trench coat, ankle boots
빗줄기 재기|holding palm out into rain|curious
뒤집힌 우산|struggling with inverted umbrella|frustrated
젖은 머리끝|squeezing rainwater from hair|weary
우산 하나 더|holding two umbrellas, looking down the road|lonely
비가 그친 틈|closing wet umbrella, looking up|relieved smile
@phone|한밤의 통화|dark bedroom, phone glow|oversized sweatshirt|공중정원 통화|night rooftop garden, city lights|black coat, knitted scarf
받지 않는 전화|holding smartphone to ear|worried, biting lip
쓰다 지운 말|thumb hovering over phone screen|hesitant
낯익은 벨소리|grabbing ringing phone|wide eyes, hopeful
무음 모드|turning smartphone face down, lowering hand|sad, closed eyes
오래된 음성|listening to phone, covering mouth|tears, trembling smile
@keepsake|정리하던 서랍|wooden desk, open drawer, warm light|loose knit sweater|이사 전날|empty apartment, packing boxes|rolled sleeves, overalls
낡은 사진 한 장|holding faded photograph by corners|wistful smile
커플 반지|turning silver ring between fingers|downcast eyes
남겨진 목도리|hugging familiar scarf|closed eyes, crying
찢지 못한 편지|gripping crumpled letter|conflicted, clenched teeth
뚜껑을 닫고|closing keepsake box with both hands|tearful smile
@departure|떠나는 기차|railway platform, departing train|long wool coat, suitcase|마지막 배|harbor, departing ferry, seagulls|sailor collar dress, cardigan
끝까지 손 흔들기|waving goodbye, windblown hair|smile, tears
뒤늦게 달리기|running forward, reaching out|desperate
빈자리|sitting alone on bench, hands clasped|blank stare
환승표|folding paper ticket over and over|uneasy
작별 사진|lowering instant camera|bittersweet smile
@alone|빈 레스토랑|candlelit table, two place settings|velvet evening dress|기다리는 카페|window seat, two coffee cups, twilight|cable knit sweater, skirt
맞은편 빈 의자|staring at empty chair, chin in hand|disappointed
시들어 가는 꽃|plucking petals from rose|melancholy
마시지 않은 잔|tracing rim of untouched cup|distant gaze
취소 문자|reading phone under table|holding back tears
먼저 일어나기|picking up handbag, standing up|resolute expression
#campus|학교 · 동아리
@desk|창가 자리|classroom, open window, fluttering curtain|school uniform, cardigan|대학 강의실|lecture hall, wooden desk, sunlight|college sweatshirt, jeans
필기 따라잡기|writing rapidly in notebook|concentrated, furrowed brow
교과서 방패|hiding behind open textbook|sleepy eyes
지우개 가루|brushing eraser crumbs off page|satisfied smile
깜짝 질문|jumping up, gripping pencil|flustered, open mouth
종이비행기|folding a paper airplane under desk|mischievous grin
@library|도서관 서가|library, tall bookshelves, sunbeams|vest, collared shirt, glasses|헌책방 구석|antique bookstore, ladder, dust motes|beret, corduroy jacket
맨 위의 책|standing on tiptoe, reaching up for book|determined
쏟아지는 책|catching falling books|shocked
몰래 읽는 만화|hiding manga inside thick book|suppressed laughter
쉿|holding book to chest, finger to lips|gentle smile
책 속의 꽃|lifting pressed flower from pages|nostalgic
@artclub|미술부 석고상|art classroom, plaster busts, easel|paint stained apron, white shirt|야외 사생대회|park, portable easel, trees|smock, straw hat
거리 재기|holding pencil at arm's length|one eye closed, focused
붓 씻기|swirling paintbrush in water jar|calm
물감이 얼굴에|touching paint smear on cheek|surprised
색 섞기|mixing paint on palette|intent gaze
그림 공개|turning canvas toward viewer|proud smile
@bandroom|방과 후 피아노|music classroom, upright piano, sunset|sailor uniform, ribbon|음대 연습실|practice room, grand piano, sheet music|knit vest, black trousers
첫 건반|pressing a single piano key|hesitant
양손 연주|playing piano with both hands|eyes closed, serene
불협화음|lifting hands off keys|startled, grimacing
악보 넘기기|flipping sheet music, leaning forward|focused
연습 끝|resting head on folded arms beside keys|tired smile
@grad|졸업식 교문|school gate, cherry blossoms|graduation uniform, corsage|졸업식 캠퍼스|university courtyard, confetti|graduation gown, mortarboard
졸업장 자랑|raising diploma tube overhead|laughing
코르사주|touching flower pinned to chest|shy smile
기념 셀카|taking selfie with diploma|wink, grin
마지막 교정|pausing with diploma at side, looking back|wistful
작별 인사|bowing, holding diploma tightly|tears of joy
#cafe|메이드 · 디저트
@coffee|오픈 전 카페|espresso bar, morning light|barista apron, rolled sleeves|밤의 커피 바|wooden counter, warm pendant lights|black vest, bow tie
원두 향|smelling freshly ground coffee|contented smile
라테 아트|pouring heart shaped milk foam|focused, tongue slightly out
주문 확인|checking handwritten order slip|raised eyebrow
첫 잔 완성|presenting latte on saucer|welcoming smile
커피 사고|catching tipped paper cup|panicked
@maid|클래식 메이드 카페|victorian tearoom, roses|long black maid dress, white headdress|고양이 메이드 카페|pastel cafe, paw decorations|cat ear headband, frilled maid apron
어서 오세요|curtsying, holding skirt edges|polite smile
맛있어져라|forming heart with hands over omelette rice|playful wink
케첩 그림|drawing a ketchup cat with squeeze bottle|focused
위태로운 쟁반|balancing tilted tea tray|alarmed, sweatdrop
오늘의 메뉴|holding up small menu board|cheerful
@cake|겨울 파티시에|snowflake bakery, frosted windows|white chef hat, ice blue apron|딸기 공방|pink pastry kitchen, strawberries|pink chef jacket, gingham apron
크림 장식|piping cream roses onto cake|intense concentration
딸기 한 알|placing strawberry on cake with tongs|gentle smile
맛보기|tasting frosting from spoon|pleased, closed eyes
가루눈|sifting powdered sugar over cake|dreamy smile
상자 리본|tying satin bow on cake box|proud
@bread|새벽 제빵실|bakery, bread oven, wooden table|baker uniform, kerchief|시골 부엌|country kitchen, brick oven|linen apron, rolled sleeves
반죽 치대기|kneading dough, flour on cheek|determined
부푼 반죽|poking risen dough with fingertip|amused
오븐 확인|peering into oven wearing oven mitts|expectant
탄 식빵|holding blackened loaf with tongs|dismayed
갓 구운 빵|tearing steaming bread in half|happy smile
@tea|전통 찻집|teahouse, paper screens, bamboo|floral kimono, apron|연못 위 정자|lakeside pavilion, lotus pond|embroidered hanfu, hair ornament
찻잎 고르기|scooping loose tea leaves|thoughtful
찻물 따르기|tilting ceramic teapot|composed
잔을 내밀며|offering tea with both hands|warm smile
한 김 식히기|blowing across hot tea|pursed lips
차향에 눈 감기|lifting teacup close to nose|eyes closed, tranquil
#festival|벚꽃 · 여름 축제
@blossom|벚꽃 강변|riverbank, cherry blossoms, spring breeze|light trench coat, white skirt|꽃비 내리는 신사|shrine path, pink petals|sakura pattern kimono, obi
꽃잎 받기|cupping falling petals in palms|wonder
머리카락 속 봄|picking petal from hair|soft smile
꽃비 속 회전|twirling beneath blossoms, arms out|joyful
나뭇가지 사이|lifting blossom branch gently|curious
코끝의 꽃잎|crossing eyes at petal on nose|amused, blush
@omikuji|새해 신사|snowy shinto shrine, pine decorations|fur stole, furisode|가을 참배|torii, maple leaves, stone lanterns|dark kimono, patterned sash
운세 뽑기|shaking wooden fortune cylinder|hopeful
대길|holding unfolded fortune slip high|delighted
흉을 매듭짓기|tying paper fortune to rack|frustrated pout
소원 빌기|palms pressed together, head bowed|eyes closed, earnest
부적을 품고|clutching small embroidered charm|reassured smile
@stalls|여름 야시장|festival stalls, paper lanterns|goldfish print yukata, red obi|강변 불꽃축제|river festival, fireworks, night|navy yukata, flower hairpin
사과 사탕|biting candy apple|wide eyes, delight
가면 너머|lifting fox mask to forehead|sly smile
빙수 한 술|holding shaved ice, spoon in mouth|eyes squeezed shut, brain freeze
부채질|fanning flushed face with uchiwa|weary smile
종이풍선|bouncing water balloon on string|playful
@goldfish|금붕어 가판대|festival booth, goldfish pool, lantern light|yellow yukata, tied sleeves|온천가 여름밤|onsen market, goldfish tub, steam|striped jinbei, sandals
표적 발견|crouching over fish pool, paper scoop ready|focused
조심조심|sliding paper scoop below goldfish|holding breath, tense
찢어진 뜰채|lifting torn paper scoop|crestfallen
물방울 세례|shielding face from splashing water|startled laugh
한 마리 성공|holding up water bag with goldfish|proud grin
@spark|모래사장 불꽃|summer beach, starry night|short sleeve sundress, sandals|시골 마당 불꽃|country garden, dusk, fireflies|cotton yukata, wooden sandals
점화 순간|lighting handheld sparkler|nervous smile
빛의 원|drawing circle with sparkler|laughing
불똥 조심|holding sparkler away, leaning back|surprised
꺼져 가는 빛|crouching, watching last sparks|wistful
한 번 더|holding fresh bundle of sparklers|eager grin
#winter|할로윈 · 겨울
@pumpkin|할로윈 거리|pumpkin lanterns, cobblestone street|witch costume, crooked hat|유령 파티|haunted ballroom, candles, cobwebs|vampire cape, lace dress
사탕 주세요|holding out pumpkin candy bucket|cheeky grin
놀래키기|raising both hands like claws|mock scary face
몰래 한 알|unwrapping candy behind back|mischievous smile
잭오랜턴|peeking from behind carved pumpkin|wide eyes
사탕 수확|pouring candy into lap|delighted
@tree|성탄절 거실|christmas tree, fireplace|reindeer sweater, plaid skirt|겨울 쇼윈도|decorated shop, christmas tree, fairy lights|santa dress, white gloves
별을 달자|reaching up with golden star ornament|focused
전구에 엉켜|tangled in string lights|embarrassed grin
트리 아래 선물|kneeling, placing wrapped gift|warm smile
유리 장식|inspecting shiny bauble|wonder
방울 흔들기|shaking golden handbell|excited
@snow|첫눈 공원|snowy park, bare branches|pink puffer jacket, mittens|삿포로 눈길|snow festival, ice sculptures|white cape coat, earmuffs
첫눈 받기|opening hands to catch snowflakes|eyes closed, smile
눈덩이 준비|packing snowball between gloves|mischievous smirk
눈사람 단추|adding buttons to tiny snowman|gentle smile
발자국 남기기|stepping into deep fresh snow|surprised
손 녹이기|blowing warm breath into cupped gloves|shivering
@skate|호수 빙판|frozen lake, mountain reflection|knit hat, padded jacket, ice skates|야외 스케이트장|outdoor ice rink, winter lights|long scarf, coat, ice skates
첫발|balancing on skates, arms spread|nervous
빙판 질주|gliding on ice, leaning forward|exhilarated
한 바퀴|spinning on one skate|blissful smile
미끄러질 뻔|flailing arms, slipping on ice|alarmed
한숨 돌리기|bending forward, hands on knees|breathless grin
@cocoa|연말 마켓|winter market, wooden stalls, lights|wool coat, beret|설산 산장|log cabin porch, falling snow|fleece jacket, knit scarf
코코아 한 잔|hugging hot cocoa mug|relieved smile
마시멜로 건지기|scooping marshmallow with teaspoon|concentrated
너무 뜨거워|pulling hot mug away from lips|wincing
크림 콧수염|wiping cream from upper lip|laughing
눈 내리는 밤|warming hands on cup, gazing upward|peaceful
#trip|바다 · 혼자 떠난 여행
@coast|오키나와 백사장|white sand beach, turquoise waves|straw hat, white sundress|노을 진 해변|orange sunset, shore, foam|linen shirt, denim shorts
파도 피하기|jumping away from incoming wave|laughing
조개 귀걸이 흉내|holding seashell beside ear|playful smile
모래 위 낙서|kneeling, tracing heart in wet sand|daydreaming
바다를 향해|spreading arms to sea breeze|eyes closed, blissful
신발 한 손에|walking barefoot, carrying sandals|relaxed smile
@tour|운하 도시|canal, stone bridge, pastel houses|striped blouse, red beret|산복도로 여행|hillside village, colorful roofs|bucket hat, cargo pants
지도는 거꾸로|holding paper map upside down|confused
엽서와 비교|holding postcard up to skyline|fascinated
셀프 타이머|setting up pocket tripod|focused
길을 찾았다|folding street map, pointing ahead|relieved grin
돌계단 휴식|sitting on stone step, rubbing ankle|tired
@camp|호숫가 캠핑|lakeside campsite, pine forest, tent|puffer vest, plaid shirt|사막 캠프|desert camp, dunes, dusk|hooded poncho, boots
불씨 살리기|crouching, blowing on campfire embers|determined
마시멜로 굽기|toasting marshmallow on stick|eager
까맣게 탔어|holding burnt marshmallow|disappointed pout
랜턴 점검|adjusting camping lantern|focused gaze
별을 기다리며|leaning back in folding chair, blanket on lap|serene
@luggage|공항 출발층|airport terminal, runway window|cream tracksuit, crossbody bag|국제 열차역|grand station hall, departure board|double breasted coat, loafers
출발표 확인|comparing ticket to departure board|concentrating
여권 찾기|searching bag beside suitcase|panicked
여행의 시작|pulling rolling suitcase briskly|excited smile
연착 소식|sitting on suitcase, checking watch|frustrated
티켓 인증|holding passport and ticket beside face|proud wink
@onsen|노천 온천마을|steaming hot spring street, lanterns|striped yukata, haori|전통 여관|ryokan veranda, bamboo garden|floral yukata, obi
우유 한 병|drinking bottled milk, hand on hip|refreshed
수건 올리기|balancing folded towel on head|amused
나막신 고쳐 신기|bending to adjust sandal strap|focused
부채 뒤 미소|covering mouth with folding fan|bashful
기념품 고민|comparing two souvenir charms|thoughtful
#fashion|패션 · 콘셉트 화보
@qipao|홍등 거리|red lanterns, rain polished stones|red silk qipao, gold embroidery|비취 병풍|jade folding screen, peonies|teal brocade cheongsam, pearl earrings
비단 부채|opening round silk fan beside cheek|elegant smile
매듭 단추|adjusting collar knot|composed
비녀 끝 장식|touching jade hairpin|serene
양산 펼치기|spinning paper parasol on shoulder|playful
모란 한 송이|holding peony close to lips|dreamy
@coat|겨울 패션 위크|winter city avenue, pale sunlight|camel long coat, turtleneck|흑백 거리 화보|monochrome city, wet asphalt|black trench coat, leather gloves
깃을 세우고|turning up coat collar|confident
바람에 열린 자락|walking into wind, coat billowing|serious gaze
주머니에 두 손|hands in coat pockets, leaning on wall|aloof
단추 잠그기|buttoning coat at waist|thoughtful
선글라스 아래|lowering sunglasses with one hand|knowing smirk
@lace|장미 저택|victorian manor, crimson roses|gothic lolita, lace bonnet, black dress|인형의 방|antique doll room, velvet curtains|ivory lolita dress, ribbon headdress
찻잔과 새끼손가락|lifting porcelain teacup delicately|reserved smile
태엽 인형|posing with bent wrists, head tilted|doll-like blank expression
레이스 자락|pinching lace hem, curtsy|polite smile
토끼 인형|cradling stuffed rabbit|melancholy
리본 묶기|adjusting ribbon at neckline|shy
@street|하라주쿠 쇼윈도|colorful shops, stickers, neon|decora fashion, rainbow clips, layered skirt|그래피티 골목|graffiti wall, urban pavement|streetwear, oversized jacket, baggy jeans
스티커 꾸미기|pressing sticker onto phone case|focused
풍선껌|blowing pink bubblegum, hand on hip|cool expression
헤드폰 룩|adjusting colorful headphones|eyes closed, smile
브이 셀카|taking smartphone selfie, peace sign|wink
플랫폼 슈즈|crouching to tighten platform sneaker|determined
@studio|핑크 매거진|pink studio, heart balloons|high neck sleeveless top, pleated skirt|메탈릭 룩북|silver studio, iridescent curtains|metallic jacket, wide leg trousers
의자 화보|sitting backwards on chair, chin on wrists|confident smile
바람 기계|sweeping windblown hair away from eyes|intense gaze
선물 리본|holding ribbon in looping arc|delighted
프레임 놀이|making rectangle with fingers|one eye closed
촬영 중 쉬는 시간|sitting on floor hugging knees|relaxed laugh
#cosplay|코스프레 · 캐릭터 룩
@bunny|토끼 우체국|pastel post office, envelopes|rabbit ear headband, postal uniform|달토끼 배달부|moonlit rooftop, full moon|bunny ears, lunar cape, satchel
배달 왔어요|offering sealed envelope|cheerful
토끼 귀 정리|straightening one floppy ear|embarrassed
편지 분류|sorting colorful letters on lap|focused
날아간 우편물|reaching after fluttering envelopes|alarmed
하트 봉인|pressing heart sticker onto letter|affectionate smile
@neko|고양이의 오후|sunny bay window, cushions|cat ear hoodie, paw mittens|네온 고양이|neon lounge, star lights|cyber cat ears, paw gloves, cropped jacket
고양이 펀치|thrusting padded paw forward|playful grin
앞발 세수|rubbing cheek with paw mitten|eyes closed, content
실뭉치 추격|pouncing on rolling yarn ball|excited
발바닥 자랑|holding both paw gloves up|proud
꾸벅 인사|folding paws against chest, head tilted|sleepy smile
@angel|백색 성가대|cloud terrace, golden rays|angel wings, halo, white gown|타락 천사|ruined chapel, broken stained glass|black feathered wings, dark gown
깃털 하나|balancing loose feather on finger|wistful
날개 펼치기|unfurling wings, arms open|solemn
기도|interlacing fingers in prayer|closed eyes, peaceful
상처 난 날개|inspecting bent flight feather|pained
날아오르기|lifting off ground, feathers scattering|determined
@pirate|해적선 선장|wooden ship deck, billowing sails|tricorn hat, captain coat|보물섬 탐험|tropical shore, shipwreck|pirate bandana, sash, boots
망원경 너머|scanning horizon through spyglass|one eye closed, intent
금화 깨물기|biting gold coin|smug
나침반 고장|tapping brass compass|puzzled
보물지도 표시|drawing cross on parchment map|mischievous grin
승리의 깃발|raising skull flag into wind|triumphant laugh
@detective|빗속 사립탐정|foggy alley, gas lamps|deerstalker, checkered cape|괴도 추적|art museum, marble floor|fitted suit, detective trench coat
돋보기|examining tiny clue with magnifier|curious
증거 봉투|holding feather with tweezers|focused
수첩 정리|scribbling notes, pencil in hand|serious
퍼즐 완성|snapping fingers, raising head|confident grin
놓친 단서|kneeling, inspecting footprint|frustrated
#stage|아이돌 · 라이브
@idol|데뷔 무대|concert stage, pink lights, glowsticks|ruffled idol dress, ribbon|여름 페스티벌|outdoor stage, confetti, blue sky|sailor idol costume, star earrings
첫 소절|raising wireless microphone to lips|nervous smile
후렴 폭발|singing high note, arm reaching upward|eyes closed, passionate
팬 서비스|finger heart beside cheek, holding microphone|wink, blush
엔딩 요정|catching breath, fingers framing chin|radiant smile
앙코르 눈물|clutching microphone to chest|crying, joyful smile
@band|지하 클럽|rock stage, amplifiers, blue smoke|punk jacket, leather pants|루프톱 버스킹|rooftop stage, sunset skyline|band shirt, denim skirt
튜닝|turning guitar tuning peg|concentrated
리프 시작|strumming electric guitar, wide stance|confident
끊어진 줄|examining broken guitar string|dismayed
점프 솔로|jumping with electric guitar|exhilarated grin
피크 선물|holding guitar pick out toward viewer|warm smile
@dance|안무 연습실|mirror wall, wooden dance floor|cropped hoodie, sweatpants|댄스 챌린지|LED dance studio, phone tripod|track top, cargo pants
카운트 시작|counting beats on fingers|focused
턴 동작|spinning on one foot, hair flying|blissful
안무 실수|stumbling mid dance, hand over mouth|embarrassed laugh
바닥 동작|sliding onto one knee, arm extended|determined
연습 종료|sitting by water bottle, wiping sweat|exhausted smile
@violin|독주회|concert hall, grand piano, spotlight|navy evening gown|가을 거리 연주|autumn square, golden leaves|wool beret, velvet jacket
활에 송진|rubbing rosin on violin bow|focused
어깨 위 악기|lifting violin under chin|composed
빠른 악절|playing violin with sweeping bow|intense gaze
마지막 음|holding bow still above strings|closed eyes, serene
커튼콜|bowing with violin in hand|grateful smile
@dj|클럽 디제이|DJ booth, laser lights|reflective vest, large headphones|해변 디제이|sunset beach stage, speakers|tropical shirt, headphones
다음 트랙|holding one earcup, adjusting mixer|focused
드롭 직전|raising index finger over turntable|anticipatory grin
베이스에 맞춰|bobbing head, hand on fader|eyes closed, happy
스크래치|spinning vinyl record backwards|confident smirk
피날레|raising both arms above DJ deck|ecstatic
#creator|게임 · 오타쿠 취미
@stream|새벽 스트리밍|RGB gaming desk, microphone arm|cat headset, hoodie|대회 중계석|esports booth, monitors|team jersey, headset
방송 시작|waving into webcam|wide smile
집중 모드|leaning into monitor, gripping mouse|focused, narrowed eyes
한 끗 차이|hands on head, leaning back|disbelief
역전승|raising fists over keyboard|triumphant grin
후원 알림|making heart with hands near microphone|grateful, blush
@drawing|웹툰 마감|cluttered drawing desk, midnight|loose shirt, round glasses|일러스트 작업실|sunlit art studio, pen display|artist smock, hair clip
러프 잡기|sketching with stylus on drawing tablet|concentrated
손 풀기|stretching fingers above tablet|weary
저장 오류|staring at frozen screen, dropping stylus|horrified
색 고르기|tapping digital color wheel|thoughtful
완성 인증|showing tablet illustration|proud smile
@arcade|인형뽑기 데이트|claw machine, plush toys, arcade|pastel hoodie, plaid skirt|심야 오락실|neon arcade, crane game|black bomber jacket, headphones
각도 재기|pressing face near claw machine glass|squinting
버튼 누르기|slamming arcade button|determined
떨어지는 인형|reaching toward glass as plush slips|dismayed
상품 꺼내기|crouching at prize chute|eager smile
최애 인형 획득|hugging giant plush toy|tears of joy
@merch|동인 행사장|convention booth, acrylic stands|ita bag, graphic tee|최애 생일 카페|themed cafe, balloons, photocards|ribbon blouse, badge bag
랜덤팩 개봉|tearing open foil card pack|excited
중복 카드|showing two identical photo cards|pout
희귀 굿즈|holding sparkling collectible card high|astonished delight
가방 꾸미기|pinning round badge to bag|focused
인증샷|posing with acrylic stand beside cheek|beaming
@console|휴일 콘솔 게임|living room, TV glow, cushions|kigurumi pajamas|레트로 게임바|retro game room, CRT television|striped pullover, jeans
보스전|gripping gamepad, leaning forward|tense
점프 타이밍|tilting controller upward|open mouth, determined
세이브 실패|staring at controller in lap|devastated
엔딩 크레딧|wiping eyes while holding controller|tearful smile
한 판 더|holding spare gamepad toward viewer|challenging grin
#work|직업 · 일하는 순간
@lab|야간 연구실|science laboratory, glowing monitors|lab coat, safety glasses|온실 연구소|research greenhouse, glassware|white lab jacket, gloves
현미경 관찰|peering into microscope|concentrating
색이 바뀐 순간|holding luminous blue vial|surprised
기록 대조|comparing clipboard with display|skeptical
실험 성공|raising labeled sample tube|delighted grin
보안경 자국|lifting safety glasses, rubbing nose|tired smile
@florist|골목 꽃집|flower shop, buckets of roses|green apron, white blouse|야외 꽃시장|flower stall, striped awning|sun hat, linen apron
한 송이 고르기|inspecting rose petals|gentle smile
줄기 정리|trimming stems with floral shears|focused
포장지 접기|wrapping flowers in kraft paper|careful, calm
주문 완성|presenting ribbon tied bouquet|bright smile
꽃가루 재채기|covering nose with elbow, holding daisies|sneezing
@mechanic|오토바이 정비소|motorcycle garage, tool rack|mechanic coveralls, gloves|레이싱 피트|racing pit lane, tool cart|pit crew jumpsuit, headset
렌치 찾기|searching metal toolbox|impatient
볼트 조이기|turning socket wrench with both hands|gritted teeth
오일 얼룩|wiping grease from cheek|embarrassed smile
점검 완료|giving thumbs up, wrench on shoulder|confident grin
휴식 한 모금|sitting on tire, drinking water|relieved
@office|월요일 사무실|office desk, paperwork, daylight|office lady, white shirt, lanyard|심야 야근|dark office, desk lamp, skyline|suit vest, rolled sleeves
줄어들지 않는 서류|holding large stack of folders|overwhelmed
메일 전송|hesitating over enter key|nervous
전화 응대|holding receiver, taking notes|professional smile
결재 도장|stamping paperwork firmly|serious
드디어 퇴근|closing laptop, stretching|satisfied grin
@camera|여행 사진작가|old city street, golden hour|field jacket, camera strap|야생 사진작가|misty woodland, sun rays|khaki vest, hiking boots
렌즈 교체|mounting camera lens|focused
결정적 순간|crouching, aiming camera|one eye closed
배터리 경고|checking camera screen|alarmed
렌즈 먼지|polishing lens with cloth|meticulous, calm
인생 사진|showing photo on camera display|proud grin
#sport|스포츠 · 속도감
@tennis|테니스 코트|grass tennis court, summer|white tennis dress, visor|야간 테니스|hard court, floodlights|polo shirt, tennis skirt
서브 토스|tossing tennis ball upward, racket ready|focused
강한 스윙|hitting forehand, skirt in motion|determined
네트 앞 발리|lunging forward with racket|intense gaze
아웃 판정|pointing at baseline with racket|incredulous
매치 포인트|pumping fist, holding tennis racket|triumphant smile
@hoop|길거리 농구|outdoor basketball court, chain link fence|oversized basketball jersey, shorts|체육관 훈련|indoor gym, basketball hoop|team uniform, wristband
첫 드리블|dribbling basketball low|focused
슛 직전|bending knees, lifting basketball|serious
레이업|jumping with ball in one hand|determined
림을 맞고|watching bouncing basketball|frustrated
손끝 묘기|spinning basketball on finger|cocky grin
@running|강변 러닝|riverside running path, sunrise|windbreaker, running tights|트랙 훈련|athletic track, stadium seats|singlet, running shorts
워밍업|doing standing quad stretch|calm
기록 시작|tapping sports watch|focused
막판 스퍼트|sprinting, arms pumping|gritted teeth
기록 단축|raising arms while crossing finish marker|ecstatic
숨 고르기|bent over, hands on thighs|panting, tired
@board|스케이트 파크|concrete ramps, graffiti|helmet, elbow pads, oversized tee|노을진 보드워크|waterfront boardwalk, orange sky|hoodie, baggy jeans, sneakers
보드 출발|pushing off skateboard with one foot|eager smile
올리|jumping with skateboard in air|intense gaze
균형 잡기|balancing on rear skateboard wheels|nervous smile
착지 성공|crouching on rolling skateboard|relieved grin
집으로|carrying skateboard under arm|content
@archery|양궁장|outdoor archery range, target|archery uniform, arm guard|숲의 궁사|woodland training ground, straw target|leather bracers, ranger tunic
준비 자세|taking arrow from quiver|calm
집중의 순간|drawing bowstring to cheek|one eye narrowed
시위 놓기|releasing arrow, fingers extended|determined
과녁 확인|shading eyes, bow lowered|anxious
정중앙|pointing at bullseye, holding bow|proud smile
#magic|마법소녀 · 마녀
@transform|벚꽃 변신|pink magic circle, floating petals|ribbon magical girl dress, star brooch|달빛 변신|crescent moon, silver sparkles|lunar magical girl costume, tiara
변신 아이템|raising glowing compact|determined
리본의 궤적|spinning with ribbons swirling around arms|eyes closed, smiling
변신 완료|striking victory pose, wand held high|confident grin
마법 오작동|trying to catch runaway wand|panicked
힘이 다한 뒤|kneeling, holding dim brooch|exhausted
@broom|마녀의 우편 배달|rooftops, orange clouds, chimney smoke|witch hat, short cape, mail bag|보름달 비행|night sky, full moon, bats|black witch dress, striped stockings, witch hat
이륙 준비|gripping broom, one foot off ground|eager
구름 돌파|riding flying broom, leaning forward|exhilarated
모자가 날아가|reaching for windblown witch hat|shocked
균형을 잃고|wobbling sideways on broomstick|alarmed
달빛 산책|sitting sideways on flying broom|dreamy smile
@potion|숲속 마녀의 집|herb bundles, bubbling cauldron, cottage|witch robe, patched apron|연금술 공방|alchemy workshop, magic cauldron, crystals|embroidered cloak, leather gloves
별가루 한 꼬집|sprinkling sparkling powder into cauldron|focused
마법 수프|stirring cauldron with long spoon|thoughtful
보랏빛 연기|shielding face from purple smoke|startled
병에 담긴 별|holding starry potion against light|wonder
완성품 진열|placing corked potion on shelf|pleased smile
@cards|타로 가게|candlelit fortune teller room, velvet table|lace veil, star earrings|별의 신전|celestial temple, marble altar|constellation robe, gold circlet
운명의 카드|drawing one tarot card|solemn
카드 펼치기|fanning illustrated cards in one hand|mysterious smile
공중 배열|levitating cards in a circle|focused
뒤집힌 예언|staring at upside down tarot card|alarmed
비밀의 암시|holding card against lips|knowing smirk
@familiar|마법 학교|magic academy library, spellbooks|academy cape, pointed hat|요정의 숲|mushroom forest, glowing moss|leaf dress, flower crown
빛의 나비|balancing glowing butterfly on fingertip|delighted
도망가는 불빛|chasing tiny floating wisp|playful grin
손바닥 별|cupping a miniature star|tender smile
첫 번째 소환|casting spell over open book|nervous
장난스러운 마법|dodging stream of sparkles|laughing
#rpg|판타지 · 모험가
@knight|수호 기사|castle gate, blowing banners|silver plate armor, blue cape|추방 기사|ruined fortress, storm clouds|weathered armor, torn cloak
맹세|kneeling, sword tip on ground|solemn
검을 뽑다|drawing sword from scabbard|determined
방패 방어|bracing shield against sparks|gritted teeth
투구를 벗고|holding helmet beneath arm|exhausted smile
귀환|lifting sword in salute|proud
@thief|보석 괴도|moonlit museum, glass cases|white tailcoat, top hat, domino mask|황실 도적|royal treasury, gilded walls|hooded leather armor, half mask
보석 감정|holding gem to light|sly grin
망토 아래|slipping jewel into hidden pouch|alert
순찰 소리|pressed against pillar, listening|tense
빈 상자|opening empty jewel case|shocked
예고장|tossing calling card toward viewer|wink
@healer|신전 사제|white chapel, sunbeams|priestess robes, gold trim|숲의 치유사|sacred spring, fireflies|elven gown, vine bracelet
치유의 빛|casting green light between hands|gentle smile
기도의 구슬|counting prayer beads|closed eyes, tranquil
부서진 성물|holding cracked crystal|deep concern
수호막|raising both palms, protective barrier|determined
기력 소진|leaning on ornate staff|weary, relieved
@loot|초보 모험가|stone dungeon, torchlight|leather tunic, travel pack|노련한 탐험가|ancient jungle ruins, vines|explorer hat, utility belt
함정 확인|crouching, examining stone tile|suspicious
숨겨진 문|pressing carved stone switch|curious
상자 개봉|lifting treasure chest lid, gold light|astonished
보물 감별|weighing gold coins in palms|greedy grin
과적|struggling to lift stuffed treasure sack|strained smile
@royal|얼음 여왕|ice throne room, snow crystals|silver crown, blue velvet gown|장미 공주|royal garden, rose arch|gold tiara, crimson ball gown
왕관의 무게|steadying crown with both hands|uneasy
왕실 초상|standing still, hands folded at waist|regal expression
은밀한 서신|breaking wax seal on scroll|suspicious
백성에게|raising gloved hand in greeting|dignified smile
홀로 남아|holding crown against chest|lonely
#folklore|동양 판타지 · 요괴
@miko|신사의 무녀|shinto shrine, red torii, morning mist|miko, red hakama, white kosode|밤의 퇴마사|abandoned shrine, blue flames|dark hakama, talisman sash
부적 붙이기|pressing paper charm onto pillar|focused
정화 의식|waving ritual wand, paper streamers|serene
방울 소리|shaking kagura bells|eyes closed, calm
이상한 기척|turning suddenly, clutching talismans|alarmed
결계 완성|holding two fingers upright, glowing seals|confident
@fox|구미호 축제|shrine festival, paper lanterns|fox ears, fluffy tails, red kimono|여우 숲|cedar forest, blue mist|fox ears, silver tails, white haori
꼬리 빗기|brushing fluffy fox tail|contented smile
여우불|conjuring floating foxfire|sly grin
가면 벗기|tilting fox mask away from face|mysterious smile
귀가 쫑긋|perking fox ears, pausing mid step|curious
숨어든 여우|peeking through fluffy tails|playful
@sword|대나무 검객|bamboo grove, drifting leaves|black hakama, sword belt|눈밭의 낭인|snowy courtyard, stone lanterns|tattered haori, red scarf
발도 직전|thumb on sword guard, crouched stance|focused
일섬|slashing katana, flying leaves|fierce
칼날의 반사|inspecting polished sword blade|serious
납도|sliding katana into scabbard|eyes closed, composed
수련 후|sitting cross legged, sword across lap|tired smile
@fan|궁중 무희|ornate palace hall, lantern glow|embroidered hanbok, long ribbons|월하의 선녀|moonlit lotus lake, mist|flowing hanfu, silk shawl
부채 꽃|spreading two fans into flower shape|graceful smile
긴 소매 춤|sweeping long sleeves in an arc|blissful
발끝으로|balancing on one foot, fans extended|focused
눈웃음|hiding lower face behind painted fan|smiling eyes
끝인사|bowing deeply, folded fans together|gentle smile
@spirit|우물가 유령|old stone well, moonlight, fog|white burial robe, long sleeves|등불 요괴|empty alley, ghost lights|pale kimono, translucent shawl
장막을 지나|reaching through a ghostly veil, translucent hand|blank stare
길 잃은 혼|holding dim paper lantern|worried
사라지는 몸|watching fingertips dissolve into mist|sad smile
놀래 주기|floating upside down, reaching forward|mischievous grin
새벽이 오면|hugging knees, hovering over ground|lonely, tears
#future|사이버펑크 · SF
@pilot|메카 파일럿|mecha cockpit, orange displays|pilot suit, headset|우주 레이서|spaceship cockpit, star trails|racing suit, visor
출격 전|fastening seat harness|determined
교신|pressing radio earpiece|serious
급선회|pulling control stick, motion lines|gritted teeth
경보 발생|reaching for glowing emergency button|alarmed
귀환 신호|loosening harness, exhaling|relieved smile
@android|정비 중인 안드로이드|robotics lab, charging cables|synthetic skin, mechanical joints, white bodysuit|폐허의 기계 인형|abandoned factory, sparks|mechanical arms, worn utility coat
손가락 테스트|flexing mechanical fingers|curious
동력 확인|touching glowing chest core|focused
기억 복구|holding data chip near temple|dazed
자가 수리|adjusting exposed wrist mechanism|calm
처음 흘린 눈물|catching single tear with metal fingertip|surprised, watery eyes
@neon|네온 배달원|cyberpunk street, holographic billboards|reflective techwear, courier bag|궤도 정거장 배달|orbital station, panoramic stars|futuristic uniform, utility pack
경로 탐색|swiping holographic street map|focused
분실 경보|searching delivery bag frantically|panicked
인증 완료|scanning parcel barcode|pleased smile
소포 전달|offering glowing package|friendly smile
주문 폭주|balancing stack of shipping boxes|overwhelmed
@space|무중력 관측실|space station window, earth orbit|flight suit, mission patch|화성행 셔틀|spacecraft cabin, red planet|white space uniform, gloves
떠다니는 물방울|poking floating water sphere|delighted
무중력 독서|floating sideways, reading manual|concentrating
고향 별|resting hand against spacecraft window|wistful
공중제비|somersaulting in zero gravity|laughing
도구 회수|reaching for floating wrench|alarmed
@holo|가상현실 게임|virtual grid, luminous cubes|VR headset, neon tracksuit|디지털 아바타|glitch city, floating pixels|holographic jacket, translucent visor
접속|lowering visor over eyes|eager smile
메뉴 소환|spreading fingers across floating interface|focused
아이템 획득|holding glowing pixel heart|proud grin
화면 오류|waving at glitching hands|puzzled
로그아웃|lifting headset off forehead|relieved
#dream|몽환 · 뮤비 콘셉트
@cloud|하늘 위 추락|towering clouds, vivid blue sky, sun rays|flowing white dress, barefoot|노을 속 부유|orange cloud ocean, pink sky|long red dress, loose ribbons
구름에 닿기|floating horizontally, fingertips grazing cloud|peaceful smile
추락의 시작|falling backwards, hair rising|wide eyes, parted lips
마지막 기억|falling, clutching photograph to heart|tearful smile
하늘을 헤엄쳐|drifting among clouds, arms spread|joyful
놓아주는 순간|releasing paper plane in midair|eyes closed, bittersweet smile
@glass|수정 온실|crystal greenhouse, prism light|iridescent dress, transparent sleeves|거울 미궁|hall of mirrors, reflected light|black velvet gown, crystal earrings
빛을 잡다|catching rainbow light in palms|wonder
유리 너머|pressing fingers to glass surface|longing gaze
금이 가는 순간|pulling hand away from cracked glass|shocked
프리즘|turning crystal prism between fingers|curious
빛의 파편|shielding eyes from sparkling fragments|squinting, smile
@stars|별 낚시|rooftop, giant moon, starry sky|navy cape, gold embroidery|은하수 호수|mirror lake, milky way, wooden pier|silver gown, star hairpin
별을 건지다|lifting tiny glowing star with fishing line|delighted
별자리 연결|tracing constellation with fingertip|focused
별가루 모으기|collecting stardust in glass jar|gentle smile
별똥별 소원|clasping hands under shooting star|eyes closed, hopeful
마지막 별|releasing light from open jar|wistful
@flowers|푸른 수국|hydrangea garden, raindrops|lavender dress, ribbon belt|붉은 꽃바다|red spider lily field, twilight|black lace dress, long sleeves
꽃잎에 남긴 말|whispering into flower|soft smile
지나간 계절|watching petals slip through fingers|melancholy
꽃밭에 누워|lying among flowers, arms relaxed|eyes closed, tranquil
나비 손님|holding finger out to butterfly|astonished smile
꽃다발 속 편지|discovering folded note in bouquet|tears in eyes
@ocean|물에 잠긴 도시|underwater city, caustics, bubbles|billowing blue gown|심해의 도서관|submerged bookshelves, drifting pages|flowing white shirt, long skirt
떠오르는 편지|swimming toward floating envelope|urgent expression
공기 방울|watching bubbles escape lips|dreamy gaze
수면을 향해|kicking upward, arm extended to light|determined
느린 회전|floating weightlessly, hair swirling|eyes closed, serene
손에 남은 기억|cradling waterlogged diary|sorrowful
`;
  const groups=[], labels={}, rows=[];
  let group, key, settings, beat;
  for (const line of source.trim().split('\n')) {
    if(line.startsWith('#')){
      const [id,label]=line.slice(1).split('|');
      groups.push(id);labels[id]=label;group=id;
    }else if(line.startsWith('@')){
      const [id,place,scene,outfit,other,second,clothes]=line.slice(1).split('|');
      key=id;settings=[[place,scene,outfit],[other,second,clothes]];beat=0;
    }else{
      const [title,motion,mood]=line.split('|');
      settings.forEach(([place,scene,outfit],i)=>{
        rows.push({id:'solo-'+key+'-'+i+'-'+beat,group,setting:key,motion,mood,
          title:place+' · '+title,scene,a:[outfit,motion,mood].join(', ')});
      });
      beat++;
    }
  }
  // Draw camera angles and framing, excluding background replacements, poses
  // and multi-panel layouts from the general composition list.
  const fallback=['full body','upper body','cowboy shot','from side','from above',
    'from below','straight-on','three quarter view','dutch angle','wide shot','dynamic angle','profile'];
  const camera=new Set([...fallback,'portrait','close-up','pov','foreshortening','fisheye',
    'vanishing point','forced perspective','atmospheric perspective','very wide shot','centered',
    'symmetry','negative space','panorama','three-quarter view','wide angle','over the shoulder']);
  let previous='',sourcePool,frames;
  function frame(pool,retry) {
    if(retry && previous)return previous;
    if(sourcePool!==pool){
      sourcePool=pool;
      frames=[...new Set(pool.map(e=>e.prompt.toLowerCase().replace(/_/g,' ').trim())
        .filter(p=>p.split(/, */).every(t=>camera.has(t))))];
      if(!frames.length)frames=fallback;
    }
    const choices=frames.length===1?frames:frames.filter(f=>f!==previous);
    previous=choices[Math.floor(Math.random()*choices.length)];
    return previous;
  }
  window.NAISoloCatalog={groups,labels,rows,frame};
}());
