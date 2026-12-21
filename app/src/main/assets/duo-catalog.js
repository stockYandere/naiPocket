// Original paired prompts. See https://docs.novelai.net/en/image/multiplecharacters/
// Group > setting (stable key, name, scene, outfits) > five distinct interactions.
// The setting key and row number are persisted. Append new rows without reordering.
(function () {
  'use strict';
  const groups = [], rows = [];
  const frames = ['upper body', 'from side', 'cowboy shot', 'from above', 'wide shot'];
  let group, setting, index;
  const source = `
#일상·친구
@bake|주말 베이킹|sunlit kitchen, morning, flour, mixing bowl|frilled apron, sundress|striped apron, rolled sleeves
반죽 맛보기|source#feeding, offering a spoonful of batter, smile|target#feeding, tasting from spoon, curious
밀가루 자국|source#hand on another's cheek, wiping flour off her friend's cheek|target#hand on another's cheek, flour on cheek, laughing
거품기 교대|source#giving, handing over a whisk, tired|target#giving, reaching for whisk, determined
쿠키 모양 대결|showing a cat cookie, proud|showing a lopsided cookie, embarrassed
갓 구운 빵|oven mitts, presenting a bread tray|leaning in, smelling bread, happy
@shop|편집숍|boutique, fitting room, afternoon, soft lighting|pleated skirt, blouse|knit dress, shoulder bag
원피스 골라주기|holding a dress against herself|thumbs up, smile
베레모 맞춰보기|source#adjusting clothes, adjusting her friend's beret|target#adjusting clothes, looking in mirror, blush
가격표의 충격|showing price tag, shocked|covering mouth, wide eyes
커플 가방|source#giving, offering a small handbag|target#giving, holding matching handbag, excited
리본 묶기|source#adjusting clothes, tying a bow on her friend's collar|target#adjusting clothes, chin up, gentle smile
@home|거실 휴일|cozy living room, sofa, rainy afternoon|oversized sweatshirt, shorts|soft cardigan, long skirt
영화의 반전|pointing at television, surprised|holding popcorn, stunned
담요 나누기|lifting one side of a blanket|snuggling under blanket, content
졸린 어깨|source#head on another's shoulder, sleeping on another's shoulder|target#head on another's shoulder, looking down at sleeping friend, smile
앨범 속 추억|showing a photo album|pointing at old photograph, laughing
고양이의 선택|holding out a cat toy|cat on lap, amused
@flowers|꽃집|flower shop, glass vases, morning sun|linen apron, puff sleeves|floral dress, straw hat
한 송이 선물|source#giving, offering a tulip|target#giving, accepting flower, blush
향기 비교|holding lavender under her friend's nose|smelling lavender, closed eyes
꽃다발 주문|presenting a bouquet|holding color swatches, thoughtful
꽃으로 귀 장식|source#touching another's hair, tucking a daisy behind her friend's ear|target#touching another's hair, tilting head, smile
리본 색 고르기|holding two ribbons apart|pointing at one ribbon, excited
@market|동네 시장|outdoor farmers market, sunny morning, fruit stall|gingham dress, hair ribbon|blouse, denim skirt, tote bag
복숭아 맛보기|source#feeding, offering a peach slice|target#feeding, taking a bite, pleased
장바구니 나눠 들기|carrying one basket handle, straining|lifting the other handle, laughing
수박 감별|tapping a watermelon, serious|leaning close to listen
사과 저글링|juggling apples, smug|arms out to catch a falling apple
장보기 목록|reading a shopping list|holding up a bunch of carrots, questioning
@rain|비 내리는 골목|rain, city street, dusk, wet pavement, reflections|trench coat, skirt|hooded jacket, boots
우산 나눠 쓰기|mutual#sharing umbrella, tilting it toward her friend|mutual#sharing umbrella, linking arms, grateful smile
웅덩이 건너기|source#outstretched hand, offering a hand across a puddle|target#outstretched hand, jumping over puddle, reaching out
손수건 건네기|source#giving, offering a handkerchief|target#giving, rain on face, surprised
처마 밑 대피|source#pulling, pulling her friend under an awning|target#pulling, running, looking back at rain
뒤집힌 우산|holding inverted umbrella, dismayed|trying to straighten umbrella ribs
@books|헌책방|old bookstore, tall shelves, warm afternoon light|pinafore dress, round glasses|knit sweater, plaid skirt
높은 책 꺼내기|reaching for a high shelf on tiptoe|steadying a step stool
같은 책 한 권|hand on a book spine, surprised|reaching for the same book, blush
시집 낭독|reading poetry aloud from a book|listening, eyes closed
책갈피 발견|showing a pressed flower between pages|peering over friend's shoulder
추천 도서 탑|adding a book to a stack|carrying a tall stack of books, overwhelmed
@laundry|옥상 빨래|rooftop clothesline, windy day, blue sky|rolled sleeves, flared skirt|striped shirt, overalls
시트 양끝 잡기|gripping one end of a billowing sheet|holding the other end, leaning back
날아가는 양말|pointing at a flying sock, alarmed|reaching up to catch sock
빨래집게 전달|source#giving, holding out a clothespin|target#giving, hanging a shirt, hand extended
수건 개기|folding a towel into a rabbit|watching closely, amazed
바구니 교대|source#giving, passing a laundry basket|target#giving, taking basket with both hands
@salon|외출 준비|bedroom vanity, mirror, soft daylight|lace collar, blouse|ruffled dress, ribbon
머리 땋기|source#braiding another's hair, focused|target#braiding another's hair, sitting still, smiling at mirror
핀 고르기|holding up two hair clips|pointing at star clip
볼터치 실습|source#applying makeup, applying blush with a brush|target#applying makeup, puffed cheeks, closed eyes
목걸이 잠그기|source#dressing another, fastening a necklace from behind|target#dressing another, lifting own hair, smiling
향수 시향|spraying perfume on a sample strip|leaning forward to smell it
@diner|심야 분식집|late night diner, window reflections, steam|hoodie, skirt|denim jacket, casual dress
매운맛 도전|target#giving, teary eyes, eating spicy noodles|source#giving, offering a glass of water
마지막 만두|holding dumpling with chopsticks|staring at dumpling, pleading
메뉴판 추천|pointing to a menu item|leaning in, curious
뜨거운 국물|blowing on soup spoon|holding bowl steady, worried
계산은 내가|holding out a banknote|blocking with own wallet, competitive grin
#데이트·백합
@cafe|창가 데이트|romantic cafe, window seat, golden hour, yuri|lace blouse, midi skirt|off shoulder sweater, hair bow
딸기 케이크 한입|source#feeding, holding fork, smile|target#feeding, open mouth, blush
라테 하트|showing heart shaped latte art|photographing her friend's cup
창문에 하트|drawing heart on fogged glass|tracing the heart from beside her
같은 빨대 색|lifting a milkshake with two straws|leaning toward second straw, shy
테이블 위 손끝|mutual#holding hands, reaching across table, nervous|mutual#holding hands, tender smile
@wheel|관람차|ferris wheel cabin, night skyline, city lights, yuri|ribbon dress, bolero|button cardigan, pleated skirt
정상에서 고백|holding a small letter to chest, blushing|listening, eyes wide
고소공포증|source#sleeve grab, gripping another's sleeve, anxious|target#sleeve grab, patting her hand, reassuring smile
야경 가리키기|pointing out cabin window|looking at reflection of her companion
이마 맞대기|mutual#forehead to forehead, closed eyes|mutual#forehead to forehead, blush
작은 기념품|presenting a star keychain|holding matching moon keychain, happy
@festival|여름 축제|summer festival, night, paper lanterns, yuri|floral yukata, obi|striped yukata, hair flower
사과사탕 나눔|source#feeding, offering candy apple|target#feeding, taking a bite, blush
불꽃놀이 약속|mutual#pinky swear, hooking pinkies, looking up|mutual#pinky swear, hooking pinkies, fireworks in eyes
소매를 잡고|source#holding hands, leading by the hand, looking back|target#holding hands, following, flustered smile
금붕어 뜨기|scooping goldfish, concentrated|holding small bowl, cheering
가면 뒤 미소|lowering a fox mask, wink|holding fan to face, blush
@picnic|꽃밭 피크닉|meadow, picnic blanket, spring sunshine, yuri|sundress, straw hat|puff sleeve dress, ribbon belt
화관 씌우기|source#dressing another, placing a flower crown on another|target#dressing another, bowing head, happy
무릎베개|source#lap pillow, giving lap pillow, looking down|target#lap pillow, head on another's lap, sleeping
나비가 내려앉은 순간|butterfly on nose, startled|raising finger to lips, amused
도시락 자랑|opening a heart shaped lunchbox|clasped hands, delighted
풀잎 반지|source#giving, slipping a grass ring onto a finger|target#giving, holding out hand, bashful
@snow|첫눈 산책|snowfall, winter park, street lamps, twilight, yuri|duffel coat, mittens|wool coat, earmuffs
긴 목도리 하나|mutual#sharing scarf, wrapping a long scarf around both|mutual#sharing scarf, leaning close
손 녹이기|mutual#holding hands, cupping another's hands, warm smile|mutual#holding hands, breathing into joined hands
발자국 따라 걷기|walking backward, beckoning|stepping into footprints
눈송이 털어주기|source#touching another's hair, brushing snow from another's hair|target#touching another's hair, closed eyes, faint smile
눈 위에 고백|drawing a heart in snow|crouching to add an arrow, blush
@oceanarium|수족관|aquarium tunnel, blue light, swimming fish, yuri|sailor collar dress|sheer shawl, long dress
가오리 그림자|pointing up at a manta ray|following her gaze, awe
해파리 앞 사진|source#taking picture, taking a candid photo, camera|target#taking picture, posing beside glowing jellyfish
물결 속 포옹|source#hug, hugging from behind|target#hug, surprised blush
유리 위 손바닥|palm against aquarium glass|placing hand beside hers, smile
펭귄 흉내|imitating a penguin, arms out|laughing, holding penguin plush
@platform|역에서 재회|train platform, sunset, departing train, yuri|long coat, satchel|floral skirt, cardigan
달려와 안기|mutual#hug, running into arms|mutual#hug, tears of joy
기다렸던 편지|holding an open envelope, teary smile|hands behind back, nervous
캐리어 끌어주기|taking suitcase handle|offering arm, grateful
차창 너머 인사|waving from inside train|palm on train window outside, bittersweet smile
한 걸음 늦은 선물|running with bouquet, out of breath|turning around, astonished
@nightwalk|강변 야경|riverside promenade, moonlight, bridge lights, yuri|belted dress, shawl|blouson, pleated skirt
난간 옆 어깨|source#head on another's shoulder, resting head on shoulder|target#head on another's shoulder, leaning on railing, soft smile
가로등 아래 춤|offering a dance, bowing|lifting skirt hem slightly, curtsy
이어폰 한 쪽|mutual#sharing earphones, offering an earbud|mutual#sharing earphones, wearing the other earbud, eyes closed
달빛 손하트|mutual#heart hands duo, making half a heart with hand|mutual#heart hands duo, completing a heart with her hand
바람을 막아주는 옷|source#adjusting clothes, draping jacket over her companion|target#adjusting clothes, clutching borrowed jacket, blush
@cinema|영화관|cinema seats, projector beam, dim light, yuri|knitted vest, blouse|hooded cardigan, dress
팝콘 속 손|reaching into popcorn tub, flustered|hand in same popcorn tub, surprised
무서운 장면|target#arm around shoulder, hiding face against shoulder|source#arm around shoulder, reassuring arm around shoulders
귓속말 감상평|source#whispering, whispering into another's ear|target#whispering, covering smile, blushing
엔딩의 눈물|target#giving, wiping tears, moved|source#giving, offering tissues, gentle smile
영화표 두 장|showing two ticket stubs|photographing tickets together
@garden|장미 정원|rose garden arch, sunset, petals, yuri|lace dress, gloves|chiffon gown, pearl earrings
장미 한 송이|source#giving, offering a single rose behind back|target#giving, peeking around her, playful smile
손등에 인사|bowing toward an offered hand|extending gloved hand, bashful
꽃길의 왈츠|mutual#dancing, leading a waltz, smiling|mutual#dancing, following a spin, flowing dress
비밀 상자|opening a small velvet box|hands over mouth, tears of joy
꽃잎 사이 약속|mutual#holding hands, facing another|mutual#holding hands, affectionate smile
#장난·코믹
@pajama|파자마 파티|cozy bedroom, night, fairy lights|striped pajamas|frilled pajamas, sleep mask on head
베개 공격|mutual#pillow fight, throwing a pillow, mischievous grin|mutual#pillow fight, blocking with pillow, laughing
잠든 척|pretending to sleep, one eye open|leaning close with feather, sly smile
이불 줄다리기|pulling blanket left, puffed cheeks|pulling blanket right, stubborn
유령 이불|under white sheet, spooky pose|hugging teddy bear, startled
알람 시계 전쟁|holding ringing alarm clock|covering ears with pillows
@arcade|오락실|arcade, neon lights, evening|cropped jacket, pleated skirt|hoodie, denim shorts
인형 뽑기 실패|hands on claw machine, despair|pointing at dropped plush, giggling
댄스 게임 엇박자|dancing confidently on arrows|stumbling on dance pad, flailing
레이싱 승부|steering arcade wheel, competitive grin|leaning into turn, frantic
리듬 게임 훈수|target#looking at another, pointing at rhythm game screen|source#looking at another, drumming rapidly, annoyed
경품 산더미|piling plush toys onto friend|buried in plush toys, bewildered
@photo|스티커 사진|photo booth, pastel curtains, flash|oversized sweater, bow|sailor blouse, skirt
토끼 귀 장난|making bunny ears behind another|posing innocently, peace sign
볼 늘리기|source#cheek pinching, grin|target#cheek pinching, pout
얼굴 가리기|holding silly sign in front of friend|peeking over sign, annoyed
엉뚱한 타이밍|sneezing, eyes shut|perfect idol pose, wink
콧수염 소품|target#looking at another, holding fake mustache under nose|source#looking at another, pointing, laughing hard
@camp|캠핑 소동|campsite, campfire, forest, night|flannel shirt, shorts|knit vest, cargo skirt
마시멜로 화재|holding flaming marshmallow, panic|blowing out tiny flame
무서운 이야기|flashlight under chin, eerie grin|clutching sleeping bag, terrified
벌레 출현|pointing at tiny beetle|jumping behind her friend
텐트 줄|tangled in tent rope, embarrassed|untangling rope, exasperated
연기 방향|fanning campfire smoke away|squinting in smoke, coughing
@sweets|디저트 대결|pastry cafe, afternoon, dessert table|beret, peter pan collar|bow blouse, suspender skirt
거대 파르페|presenting enormous parfait proudly|tiny spoon in hand, dumbfounded
마지막 딸기|stealing a strawberry with fork|reaching after fork, pout
크림 수염|cream mustache, innocent smile|showing a pocket mirror, giggling
레몬 도전|biting a lemon, puckered lips|counting down on fingers, laughing
숟가락 마술|balancing spoon on nose|trying same trick, crossed eyes
@wind|강풍 주의보|windy boardwalk, flying leaves, cloudy sky|buttoned coat, boots|cardigan, long skirt
모자 추격전|chasing a runaway hat|catching hat with both hands
바람 속 지도|face covered by unfolded map|pulling map off friend's face
비눗방울 역습|blowing bubbles against wind|popping bubbles around her friend
헝클어진 머리|target#touching another's hair, hair blown over face|source#touching another's hair, parting friend's hair, amused
종이봉투 탈출|holding torn shopping bag, alarmed|catching flying paper napkins
@catroom|고양이 카페|cat cafe, floor cushions, soft daylight|cat print dress|long sweater, leggings
고양이의 왕좌|target#taking picture, cat sitting on head, deadpan|source#taking picture, taking a phone picture, laughing
간식의 위력|surrounded by cats, treat bag|beckoning ignored cat, sulking
고양이 귀 흉내|hands like cat paws, grin|imitating cat ears, serious
장난감 낚시|waving feather wand|cat chasing feather onto lap, startled
꼬리 간지럼|cat tail tickling nose, about to sneeze|holding sleeping cat, worried
@magicshow|엉뚱한 마술|tiny stage, velvet curtain, spotlights|magician cape, top hat|sparkling assistant dress, bow
빈 모자|showing empty hat, nervous sweat|holding escaped rabbit, smug
카드 폭풍|playing cards scattering from hands|ducking under flying cards
끝없는 손수건|pulling a colorful scarf chain|wrapped in scarves, dizzy
사라진 동전|searching sleeves, confused|revealing coin behind friend's ear
마술봉 꽃다발|holding wand sprouting flowers, surprised|clapping enthusiastically
#질투·갈등·얀데레
@message|읽지 않은 메시지|dark room, phone glow, midnight|loose cardigan, camisole dress|oversized shirt, shorts
낯선 알림|staring at notification, jealous glare|turning phone face down, startled
답장 없는 밤|showing unanswered messages, teary eyes|avoiding eye contact, guilty
전화기 너머|holding phone to ear, uneasy|watching from doorway, expressionless
화면 가리기|leaning over shoulder, suspicious|covering screen with palm
무음의 사과|source#giving, offering phone, apologetic bow|target#giving, arms crossed, looking away
@alley|비 오는 갈림길|wet alley, neon reflections, rain, night|dark trench coat, ribbon|hooded raincoat, skirt
떠나는 소매|source#sleeve grab, clutching another's sleeve, pleading|target#sleeve grab, turning back, conflicted
우산 밖 한 걸음|holding umbrella out, worried|walking into rain, angry
젖은 사진|holding a soaked photograph, empty eyes|reaching for photograph, alarmed
골목의 그림자|peeking around corner, jealous|glancing over shoulder, uneasy
마지막 택시|opening taxi door, tearful|running up with umbrella, desperate
@locket|추억의 방|bedroom, dusty sunset, scattered keepsakes|lace collar dress|knitted vest, blouse
반쪽 펜던트|showing half a locket, hurt|hiding matching half in fist
찢어진 사진|holding torn photo, blank stare|gathering photo pieces, crying
반환한 선물|target#giving, pushing a gift box away|source#giving, holding out gift, shocked
기억의 리본|clutching old ribbon, obsessive smile|reaching toward ribbon, anxious
뒤집힌 액자|turning a framed photo away|watching with trembling lips
@quiet|고요한 찻집|empty tea room, rain on window, muted colors|high collar blouse, brooch|wrap dress, bracelet
식어버린 차|stirring untouched tea, cold stare|hands around cup, looking down
거짓말의 증거|sliding a receipt across table|pulling hand back, nervous
약속 취소|showing crossed out calendar, upset|bowing head, regretful
빈 의자의 거리|standing up abruptly, angry|reaching across table, pleading
화해의 설탕|source#giving, offering a sugar cube, timid|target#giving, holding out teaspoon, faint smile
@curtain|무대 뒤 라이벌|backstage, mirror bulbs, velvet curtain|sparkling stage dress, gloves|layered idol dress, hair bow
센터의 왕관|holding tiara, proud|watching through mirror, envy
뒤바뀐 배역|pointing at cast list, angry|holding script, stunned
억지 축하|source#giving, offering bouquet, forced smile|target#giving, accepting flowers, cautious
무대 직전 다툼|clutching microphone, glaring|pointing toward curtain, frustrated
떨리는 동료|target#holding hands, hands trembling, looking down|source#holding hands, taking her hands, sympathetic
@stairs|계단참 대치|stairwell, slanting light, late afternoon|tailored jacket, skirt|long cardigan, striped blouse
가로막힌 길|arms spread across doorway, stern|stopping one step below, startled
한 계단 거리|target#outstretched hand, sitting on stairs, hiding tears|source#outstretched hand, offering a hand from below
외면한 인사|holding up hand, hesitant|walking past, looking away
숨겨진 쪽지|showing a folded note, accusing|clutching bag, biting lip
돌아서서 후회|looking back with tears|descending stairs, shoulders slumped
@ribbon|집착의 실|surreal room, red threads, moon through window|gothic dress, lace cuffs|simple dress, ribbon sash
매듭의 끝|holding a spool, eerie smile|studying a loose red thread, uneasy
사진 벽|pointing at wall of portraits, delighted|backing away from photo wall, shocked
인형과 원본|hugging a doll resembling her friend|staring at doll, unnerved
열쇠의 주인|dangling antique key, empty eyes|checking locked door, anxious
거울의 눈빛|mutual#looking at another, standing behind friend, fixed smile|mutual#looking at another, meeting her gaze in mirror, fearful
@farewell|바닷가 이별|ocean pier, overcast sunset, wind|fluttering long dress|sailor collar blouse, skirt
돌려준 반지|source#giving, placing a ring in another's palm|target#giving, staring at palm, disbelief
놓아버린 손|fingers slipping away, eyes closed|hand still outstretched, tears
파도에 흩어진 편지|releasing loose letters into wind|chasing the flying pages
건너편을 향한 시선|speaking through tears, facing another|gazing out to sea, distant
뒤늦은 포옹|source#hug, apologetic tears|target#hug, surprised, softening gaze
#학교·방과 후
@class|교실 쉬는 시간|classroom, sunny windows, desks|school uniform, neck ribbon|school uniform, sweater vest
쪽지 돌리기|source#giving, sliding a folded note across desk|target#giving, opening note, curious
수학 풀이|explaining equation on chalkboard|taking notes, focused
지우개 반쪽|source#giving, offering half an eraser|target#giving, holding pencil, grateful
잠꾸러기 깨우기|source#hand on another's shoulder, tapping sleeping friend's shoulder|target#hand on another's shoulder, head on desk, sleepy
교과서 함께 보기|holding textbook open between desks|leaning closer to read
@roof|옥상 점심|school rooftop, chain link fence, noon, clouds|sailor uniform, bow|sailor uniform, cardigan
반찬 교환|offering rolled omelet with chopsticks|offering a rice ball
빵 봉지 구출|bread bag blown away, reaching|catching flying bag, smile
구름 모양 찾기|pointing at a cloud|shading eyes, looking up
음료수 건배|mutual#toasting, raising juice carton, grin|mutual#toasting, touching cartons, smiling
이어폰 감상|holding music player, selecting song|listening on headphones, nodding
@music|음악실|music classroom, sunset, grand piano|school blazer, pleated skirt|school cardigan, ribbon
피아노 연탄|playing lower piano keys|playing upper piano keys, smiling
악보 넘기기|turning sheet music page|playing piano, focused
합창 연습|conducting with hands|singing from songbook
바이올린 반주|playing violin beside piano|accompanying on piano, attentive
박자 세기|setting a metronome|tapping rhythm on desk, serious
@library|도서관 자습|school library, study lamps, dusk|school vest, tie|blazer, glasses
조용히 신호|finger to lips, stern|covering mouth, apologetic
시험 벼락치기|holding up flashcards|thinking hard, pencil in hand
노트 필기 비교|showing colorful notes|comparing with messy notebook, sheepish
졸음 방지|source#giving, offering a mint, wink|target#giving, rubbing eyes, yawning
도서 반납|scanning library book|placing books on counter
@art|미술부|art classroom, easels, afternoon sunshine|school uniform, paint apron|school uniform, smock
크로키 모델|sketching rapidly, charcoal|posing on stool, hand on chin
물감 섞기|mixing paint on palette|holding up color reference
초상화 공개|turning portrait around, nervous|recognizing herself, delighted
붓 씻기|target#giving, rinsing brushes in jar|source#giving, handing over stained brushes
벽화 마무리|painting stars on mural|holding paint pot below
@club|방송부|school broadcast studio, microphones, afternoon|uniform shirt, headphones|ribbon tie, sweater vest
방송 시작|counting down with fingers|leaning toward microphone, nervous
사연 읽기|reading a letter aloud|adjusting mixer, listening
대본 교체|source#giving, passing new script, urgent|target#giving, taking paper while speaking
노래 신청|showing a record sleeve|giving approval gesture, smile
방송 사고|pulling out cable by mistake|staring at silent microphone, shock
@schoolfest|학교 축제 준비|decorated classroom, paper garlands, morning|school blouse, apron|school uniform, sleeves rolled up
현수막 설치|standing on stool, hanging banner|holding stool steady, looking up
풍선 매듭|inflating balloon|holding bunch of tied balloons
포스터 붙이기|target#giving, smoothing poster on wall|source#giving, offering a strip of tape
메뉴판 쓰기|drawing cake on chalkboard|holding up real cake as model
종이꽃 장식|folding origami flowers|stringing paper flowers together
@gate|하굣길|school gate, cherry blossoms, golden hour|school uniform, satchel|blazer, school bag
기다린 친구|mutual#waving, waving by gate, bright smile|mutual#waving, running toward friend, waving back
단체 사진 대신 둘이|holding phone for selfie, smile|leaning into frame, peace sign
떨어진 학생증|source#giving, offering a found student card|target#giving, checking empty pocket, surprised
졸업 꽃다발|source#giving, presenting graduation bouquet|target#giving, holding diploma tube, tearing up
벚꽃비 배웅|tossing petals into air|spinning under petals, laughing
#여행·관광
@airport|공항 출발|airport terminal, dawn, panoramic windows|travel blazer, crossbody bag|knit dress, backpack
탑승구 찾기|pointing toward departure board|checking boarding passes, puzzled
출국 기념 사진|holding two passports for selfie|waving at phone camera
수하물 무게|lifting heavy suitcase, struggling|checking luggage scale, alarmed
목베개 선물|source#dressing another, placing neck pillow around friend|target#dressing another, yawning, grateful
비행기 발견|pointing at plane taking off|pressing face to terminal glass
@rail|기차 여행|scenic train carriage, countryside, morning|beret, linen blouse|knitted cardigan, travel skirt
창가 자리 양보|gesturing toward window seat|sitting down, thankful smile
도시락 개봉|opening train lunchbox|leaning over seat to peek
노선도 읽기|tracing route on map|comparing landmarks outside window
여행 일기|target#giving, writing in journal|source#giving, offering a ticket for scrapbook
종착역 기상|tapping wristwatch, worried|waking with messy hair
@temple|교토 골목|traditional wooden street, autumn, afternoon|patterned kimono, obi|floral kimono, parasol
부적 교환|source#giving, offering a lucky charm|target#giving, holding matching charm, smile
종이 운세|unfolding fortune slip, confused|reading over shoulder, laughing
석등 앞 기념사진|source#taking picture, framing photo with camera|target#taking picture, posing next to stone lantern
찻집으로 안내|lifting shop curtain, beckoning|stepping inside, curious
단풍잎 책갈피|catching a maple leaf|opening travel notebook for leaf
@venice|운하 여행|gondola, canal, stone arches, sunset|wide brim hat, sundress|wrap dress, silk scarf
다리 통과|pointing at low arch, warning|ducking beneath bridge
물 위의 손끝|trailing fingers in water|watching ripples, delighted
곤돌라 흔들림|target#holding arm, gripping edge, anxious|source#holding arm, holding friend's elbow, reassuring
가면 쇼핑 인증|holding ornate mask to face|raising matching mask, wink
노을 속 엽서|sketching buildings on postcard|pointing at distant bell tower
@desert|사막 투어|sand dunes, sunrise, clear horizon|flowing maxi dress, head scarf|linen tunic, sash, boots
모래언덕 등반|mutual#holding hands, reaching down from dune crest|mutual#holding hands, climbing up, grabbing hand
오아시스 발견|looking through binoculars|following direction, excited
물통 나누기|source#giving, passing metal canteen|target#giving, accepting canteen, relieved
모래 발자국|kneeling by animal tracks|comparing tracks to guidebook
사막의 바람|target#adjusting clothes, holding scarf against wind|source#adjusting clothes, securing friend's loose scarf
@mountain|고원 전망대|mountain overlook, misty sunrise, clouds below|fleece jacket, pleated skort|knit poncho, hiking boots
정상 인증|holding summit sign, proud|posing with victory sign beside friend
온기 나누기|pouring tea from thermos|holding travel cup in both hands
안개가 걷힌 순간|gesturing toward sea of clouds|lowering camera, awestruck
지친 등산객|target#giving, sitting on bench, exhausted|source#giving, offering a snack bar
전망 망원경|adjusting viewing telescope|waiting with a coin, eager
@inn|온천 여관|traditional inn, tatami, moonlit garden|cotton yukata, sash|patterned yukata, hairpin
차 따르는 손|pouring green tea|holding ceramic cup, smiling
다다미 보드게임|placing shogi piece, smug|studying board, frown
미닫이문 열기|sliding paper door open|admiring moonlit garden
이불 펼치기|unrolling futon|setting pillows side by side
여관 간식|splitting a sweet bun|holding out small plate
@city|낯선 도시|city crossroads, neon signs, rainy evening|cropped coat, tote bag|windbreaker, flared skirt
길 잃은 지도|reading map upside down|rotating friend's map, amused
택시 부르기|hailing a taxi|running up with luggage
거리 음식 추천|source#giving, offering a skewer|target#giving, holding a street food guide, smile
기념 도장|stamping souvenir passport|holding spare ink pad
야간 횡단보도|dashing across crosswalk, looking back|hurrying after friend, laughing
#수영장·해변
@shore|바닷가 물놀이|sandy beach, shallow waves, summer sun|sporty swimsuit, visor|frilled swimsuit, hair ribbon
물 뿌리기|source#splashing, splashing water at another, grin|target#splashing, shielding face from splash, laughing
파도 점프|mutual#holding hands, jumping over wave|mutual#holding hands, jumping together, delighted
조개껍질 선물|source#giving, offering a pink seashell|target#giving, holding out palms, amazed
떠내려간 샌들|pointing at floating sandal|reaching into water for sandal
바닷물 온도|testing water with foot, shivering|beckoning from water, smile
@sand|모래성 축제|beach, sandcastle, bright sky|sleeveless beach dress, sun hat|swimsuit, sarong
모래성 설계|drawing castle plan in sand|holding bucket, studying plan
깃발 꽂기|placing tiny flag on sandcastle|steadying sand tower
해자 만들기|digging a channel with shovel|pouring seawater from bucket
무너진 탑|staring at collapsed sand tower, shocked|offering spare sand mold
조개 장식|target#giving, arranging shells along castle wall|source#giving, handing over a starfish ornament
@pool|야외 수영장|outdoor swimming pool, clear day, sparkling water|one-piece swimsuit, goggles|striped swimsuit, swim cap
킥판 연습|guiding a kickboard, encouraging|kicking water, gripping board
입수 망설임|target#outstretched hand, sitting on pool edge, hesitant|source#outstretched hand, reaching up from pool, reassuring
고글 바로잡기|source#adjusting clothes, adjusting friend's goggles|target#adjusting clothes, eyes closed, thumbs up
튜브 밀기|pushing inflatable ring gently|sitting in swim ring, happy
수영 대결 도착|touching pool wall first, triumphant|surfacing beside winner, impressed
@resort|리조트 휴식|poolside, palm shade, afternoon|resort dress, sunglasses|swimsuit, beach robe
주스 건배|mutual#toasting, raising pineapple juice|mutual#toasting, raising coconut drink, smile
파라솔 각도|tilting parasol|pointing to sunny lounge chair
수건 전달|source#giving, offering fluffy towel|target#giving, drying hair, relieved
선글라스 교환|holding round sunglasses|offering heart shaped sunglasses
낮잠의 방해꾼|waving palm leaf fan|sleeping under hat, faint smile
@lagoon|산호섬 탐험|tropical lagoon, clear shallows, sunny morning|swimwear, snorkeling mask|sporty swimwear, goggles
열대어 발견|pointing down at striped fish|peering into clear water
오리발 신기|target#holding arm, balancing on one foot, putting on flipper|source#holding arm, supporting friend's arm
수중 카메라|source#taking picture, aiming waterproof camera|target#taking picture, posing in shallows, big smile
작은 게와 인사|holding tiny crab, proud|pulling hands back, startled
스노클 점검|checking snorkel strap|giving diving OK sign
@sunset|노을 해변|ocean shore, sunset, orange reflections|flowing beach dress|summer blouse, wrap skirt
모래 위 그림|drawing a star with driftwood|adding a crescent moon in sand
해변 기타|playing acoustic guitar|singing along, eyes closed
바다 유리 수집|showing sea glass against light|holding a jar of glass pieces
석양 실루엣|target#taking picture, jumping with arms spread|source#taking picture, photographing jump against sunset
돌아가는 발걸음|carrying sandals, beckoning|looking back at the setting sun
#코스프레·이벤트
@maid|메이드 카페|maid cafe, dessert stand, afternoon|frilled maid dress, headdress|ribbon dress, lace collar
케이크 서빙|source#serving food, presenting a cake on a tray, smile|target#serving food, reaching for dessert fork, excited
하트 주문|target#looking at another, making heart hands over plate|source#looking at another, imitating heart gesture, shy
오므라이스 장식|target#looking at another, drawing with ketchup on omelette|source#looking at another, watching closely, delighted
기념 체키|posing with cat paws|holding instant camera toward both
메뉴 소개|opening illustrated menu, polite bow|pointing at parfait, smile
@idol|아이돌 콘서트|concert stage, spotlights, confetti, night|idol dress, star hair clip|idol costume, layered skirt
듀엣 고음|singing into shared microphone|leaning toward microphone, harmonizing
엔딩 요정|making finger heart, wink|framing friend's face with hands
안무 교차|mutual#dancing, spinning with raised arm|mutual#dancing, dancing under partner's arm
팬서비스 하트|mutual#arm heart duo, raising one arm in half heart|mutual#arm heart duo, mirroring arm to complete heart
커튼콜|mutual#holding hands, holding partner's hand, bowing|mutual#holding hands, bowing together, happy tears
@witch|할로윈 거리|Halloween, jack-o-lanterns, moonlit street|witch costume, pointed hat|cat costume, cat ears, capelet
사탕 협상|source#giving, offering candy basket|target#giving, choosing a wrapped sweet
놀래키기|casting fake spell with wand|pretending to be enchanted, dizzy
모자 바꿔 쓰기|offering witch hat|handing over cat ear headband
호박 등불|holding glowing pumpkin lantern|peeking through carved pumpkin, grin
망토 수선|source#adjusting clothes, pinning a loose cape|target#adjusting clothes, holding collar still, grateful
@xmas|크리스마스 파티|Christmas tree, fireplace, snowy night|Santa dress, fur trim|reindeer costume, antler headband
몰래 둔 선물|hiding gift behind tree|peeking from behind curtain
별 장식 달기|placing star on treetop|steadying stepladder, smile
전구 줄 풀기|holding tangled string lights|unwinding lights, focused
양말 속 편지|pulling letter from stocking|pointing at signature, grin
캐럴 합창|ringing handbells|singing from carol book
@ball|가면무도회|ballroom, chandeliers, midnight|embroidered gown, feather mask|ruffled ball gown, lace mask
첫 춤 신청|mutual#holding hands, bowing with outstretched hand|mutual#holding hands, offering fingertips, smile
자정의 정체|taking off masquerade mask|recognizing friend, surprised
부채 속 대화|source#whispering, whispering behind folding fan|target#whispering, leaning closer, intrigued
계단 에스코트|target#holding arm, offering arm at staircase|source#holding arm, descending stairs
티아라 분실|finding tiara under table|checking hair, panicked
@hanbok|한옥 행사|hanok courtyard, spring daylight|floral hanbok, norigae|pastel hanbok, hair ribbon
옷고름 매기|source#adjusting clothes, tying another's hanbok ribbon|target#adjusting clothes, looking down, smile
투호 대결|throwing arrow toward traditional pot|counting arrows, cheering
제기차기|kicking a shuttlecock|counting on fingers, impressed
등불 행진|carrying silk lantern, looking back|following with paper lantern
한과 차림|arranging traditional sweets|pouring tea into porcelain cups
@expo|코스프레 행사장|convention hall, photo backdrop, bright lights|magical girl costume, wand|princess costume, tiara
포즈 맞추기|demonstrating wand pose|copying pose with fan
의상 리본 점검|source#adjusting clothes, fixing partner's back bow|target#adjusting clothes, looking over shoulder, relieved
소품 검수|showing a cracked prop wand|holding repair tape, determined
촬영 대기|holding queue number, excited|checking event program
굿즈 교환|mutual#exchanging gifts, offering character badge|mutual#exchanging gifts, holding out acrylic keychain
@circus|서커스 공연|circus tent, spotlights, evening|ringmaster tailcoat, top hat|performer dress, sequin skirt
등장 소개|gesturing grandly toward performer|taking a theatrical bow
후프 묘기|holding a decorated hoop|stepping through hoop gracefully
공중 리본|throwing a ribbon baton|catching baton, focused
쌓이는 모자|stacking top hats|balancing hats on head, nervous
피날레 꽃비|throwing petals over partner|spinning amid petals, laughing
#판타지·이세계
@spell|마법 도서관|floating books, moonlit library, glowing runes|witch dress, capelet|mage robe, star brooch
공중의 주문서|levitating an open spellbook|reading floating pages, amazed
금지된 책장|target#wrist grab, reaching for chained book|source#wrist grab, holding friend's wrist, warning
빛의 문자|drawing a rune with wand|tracing the same rune in air
작아진 사역마|holding a tiny winged cat|checking creature encyclopedia
뒤집힌 중력|target#pulling, floating upside down, shocked|source#pulling, pulling friend down by hand
@potion|연금술 공방|alchemy laboratory, glowing bottles, night|apothecary dress, apron|frilled blouse, corset skirt
물약 한 방울|adding liquid with dropper|watching cauldron change color
수상한 연기|stirring a bubbling potion|ducking under purple smoke
달빛 약초|holding luminous herb|grinding leaves in mortar
유리병 전달|pouring elixir through funnel|holding crystal vial steady
실험 성공|presenting a floating crystal, proud|writing formula, excited
@forest|요정의 숲|enchanted forest, sunbeams, glowing mushrooms|petal dress, fairy wings|leaf dress, flower crown
반딧불 길잡이|leading with glowing lantern|following fireflies, delighted
잠든 정령|cradling tiny sleeping spirit|placing leaf blanket over spirit
버섯 징검다리|jumping between giant mushrooms|waiting with arms out
이슬 왕관|source#dressing another, placing dew covered crown on friend|target#dressing another, kneeling beneath glowing flowers
나무 문 열기|turning acorn key in tree door|peeking through opening
@dragon|용의 보금자리|mountain nest, clouds, sunrise|adventurer dress, short cape|ranger tunic, belt pouch
알의 균열|pointing at cracking dragon egg|kneeling with folded blanket
아기 용 먹이|offering fruit to baby dragon|holding baby dragon gently
비행 연습|tossing feather into breeze|encouraging tiny dragon to fly
보물 발견|lifting a gold chalice|inspecting treasure map
손바닥 불꽃|holding tiny dragon breathing sparks|shielding eyebrows, laughing
@moon|달의 신전|marble temple, eclipse, starry sky|priestess gown, circlet|layered veil, ceremonial dress
별자리 의식|lifting crescent staff|projecting star map from palms
성수의 파문|touching sacred pool|watching vision appear in water
봉인 해제|pressing glowing stone into altar|opening ancient stone doors
달의 축복|source#hand on another's head, touching another's forehead, gentle|target#hand on another's head, kneeling, eyes closed, halo
빛의 다리|creating floating steps|stepping into air, cautious
@skyship|하늘 항해|fantasy airship deck, sunset, floating islands|aviator jacket, goggles|navigator dress, cape
구름바다 조타|steering wooden wheel|pointing toward floating island
망원경 교대|source#giving, offering brass spyglass|target#giving, reaching eagerly for spyglass
돛줄 묶기|pulling sail rope|tying a knot around post
하늘 고래|pointing at flying whale|looking up, dropping compass
바람의 나침반|holding spinning compass, confused|unfolding glowing sky chart
@mermaid|인어 왕국|underwater palace, coral, sun rays, bubbles|mermaid tail, pearl tunic|mermaid tail, shell crown, embroidered top
진주 조개|opening a giant clam|lifting luminous pearl, delighted
해마 행렬|guiding tiny seahorses|extending hand toward seahorse
거품 편지|blowing a glowing bubble|catching bubble containing a letter
산호 왕관|source#giving, offering coral crown|target#giving, bowing head, flowing hair
해저 왈츠|mutual#dancing, leading underwater dance|mutual#dancing, spinning in bubbles, smiling
@bakery|이세계 빵집|fantasy bakery, magical oven, morning|frilled baker apron, kerchief|traveler dress, small cape
날개 달린 빵|releasing winged bread|chasing flying bread with basket
별사탕 계산|holding out a tray of pastries|paying with star crystals
구름 반죽|kneading a fluffy cloud|catching drifting dough, surprised
용광로의 온도|opening glowing oven, oven mitts|fanning tiny fire elemental
마법 잼|spreading sparkling jam on bread|tasting a slice, starry eyes
#스포츠·취미
@volley|비치 발리볼|beach volleyball court, blue sky, sunlight|volleyball uniform, sports shorts|sleeveless team jersey, athletic shorts
스파이크 수비|spiking volleyball over net|crouching to receive ball
서브 준비|tossing ball for serve|ready stance across net
토스와 점프|setting ball upward|jumping to spike, determined
득점 하이파이브|mutual#high five, triumphant grin|mutual#high five, jumping happily
모래밭 구조|source#outstretched hand, offering hand after rally|target#outstretched hand, sitting in sand, reaching up
@tennis|테니스 코트|outdoor tennis court, late afternoon|tennis dress, visor|polo shirt, tennis skirt
포핸드 레슨|target#looking at another, demonstrating forehand swing|source#looking at another, mirroring racket grip, focused
네트 인사|mutual#handshake, offering handshake across net|mutual#handshake, shaking hands, smile
리턴 준비|serving tennis ball|waiting with racket in both hands
공 줍기|tossing loose tennis ball|catching ball in wire basket
휴식 시간|target#giving, sitting on bench, wiping forehead|source#giving, offering sports drink
@dance|댄스 스튜디오|dance studio, wall mirrors, daylight|dance top, flared skirt|practice dress, ballet flats
회전 연습|mutual#holding hands, guiding partner's raised hand|mutual#holding hands, turning on tiptoe
거울 안무|target#looking at another, demonstrating dance step, arms out|source#looking at another, mirroring partner's move
박자 놓치기|clapping to beat|stumbling mid step, embarrassed
마지막 딥|mutual#dancing, supporting partner's back|mutual#dancing, leaning back in dance pose
슈즈 매듭|source#adjusting clothes, adjusting friend's shoe ribbon|target#adjusting clothes, sitting on bench, grateful
@pottery|도예 공방|pottery workshop, clay wheel, afternoon|linen dress, apron|overalls, rolled sleeves
물레 중심 잡기|source#hand on another's hand, guiding friend's hands on clay|target#hand on another's hand, shaping wet clay, focused
찌그러진 컵|showing misshapen cup, sheepish|holding matching crooked cup, laughing
유약 선택|showing glaze samples|pointing at a ceramic tile
손잡이 붙이기|source#giving, offering clay handle|target#giving, supporting unfinished mug
도자기 그림|painting a bird on plate|holding reference sketch
@band|밴드 합주|rehearsal room, amplifiers, evening|graphic tee, pleated skirt|denim vest, shorts
기타 솔로|playing electric guitar, grin|keeping beat on drums
튜닝 맞추기|plucking guitar string|holding electronic tuner
후렴 화음|singing into microphone|singing harmony, playing bass
신곡 작곡|scribbling notes on music sheet|playing a keyboard chord
공연 순서|holding setlist up|pointing at first song, enthusiastic
@canvas|야외 사생|riverside easels, morning mist, autumn|beret, artist smock|knit cardigan, apron skirt
풍경 구도|framing landscape with fingers|positioning easel to match
수채화 시범|target#looking at another, laying watercolor wash on paper|source#looking at another, studying brush strokes
색연필 빌리기|source#giving, offering pencil case|target#giving, choosing a colored pencil
완성작 교환|showing landscape painting|revealing portrait of her friend
바람 속 스케치|holding sketchbook open against wind|clipping pages down, smile
`;
  for (const line of source.trim().split('\n')) {
    if (line.startsWith('#')) {
      group = line.slice(1);
      groups.push(group);
    } else if (line.startsWith('@')) {
      setting = line.slice(1).split('|');
      index = 0;
    } else {
      const [key, location, scene, outfitA, outfitB] = setting;
      const [title, actionA, actionB] = line.split('|');
      const frame = /jumping|dancing|spiking|running|climbing|footprints|stepping|waltz|standing on|swing|tiptoe|dipping|kneeling|on stairs/.test(actionA + ' ' + actionB)
        ? ['full body', 'from side, full body', 'dynamic angle', 'from above, full body', 'wide shot'][index]
        : frames[index];
      rows.push({id:key + '-' + index++, group, title:location + ' · ' + title,
        scene:scene + ', ' + frame,
        a:outfitA + ', ' + actionA, b:outfitB + ', ' + actionB});
    }
  }
  window.NAIDuoCatalog = {groups, rows};
}());
