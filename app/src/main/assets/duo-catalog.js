// Motif references (pixivision): https://www.pixivision.net/en/a/6192 (interlocked fingers),
// /en/a/9931 (lap pillow), /en/a/3268 (fantasy), /ja/a/7138 (gaze), /ja/a/11471 (back-to-back),
// /en/a/10463 (red thread), /en/a/3478 (earphones), /ja/a/6303 (shared umbrella).
// Additional pose and location references (original prompts):
// https://expertphotography.com/best-friend-photoshoots
// https://www.flytographer.com/blog/best-vacation-photoshoot-poses/
// https://www.japan.travel/national-parks/parks/yambaru/see-and-do/mangrove-canoe-tour/
// https://www.pixivision.net/en/a/10810 and /en/a/10855
// General tags are checked against the bundled Danbooru snapshot in tests/duo-mode.js.
// Original duo scenes. Keep group keys, setting keys and row order stable:
// user edits, disabled groups and stars refer to them in saved drafts.
// #saved group|display name
// @setting|name|shared setting|outfit A|outfit B
// title|props|>A initiates / <B initiates / =both|A details|B details
// https://docs.novelai.net/en/image/multiplecharacters/#action-tags
(function () {
  'use strict';
  const groups = [], rows = [], labels = {};
  const sides = {'>':['source','target'], '<':['target','source'], '=':['mutual','mutual']};
  let group, setting, index;
  const source = `
#일상·친구|둘만의 일상
@bake|딸기 베이킹|kitchen, sunlight|sleeveless dress, frilled apron|camisole, apron
첫 딸기는 네게|strawberry|>feeding|holding fork, smile|open mouth, blush
볼에 묻은 생크림|whipped cream|>hand on another's cheek|leaning forward, smile|food on face, one eye closed, blush
오븐 앞 백허그|cookie|<hug from behind|oven mitts, looking back|closed eyes, happy
마지막 한 개는 네게|chocolate|>offering hand|holding pocky, smile|reaching, shy
포크를 든 채 멈칫|strawberry cake|<looking at another|holding fork, looking down|head rest, smile
@shop|커플룩 피팅|shop, mirror|off-shoulder shirt, pleated skirt|ribbed dress, short sleeves, beret
거울 속 커플 사진|matching outfits|=cheek-to-cheek|holding phone, one eye closed|leaning forward, v
넥 리본을 매주다|ribbon|>adjusting another's clothes|looking at another, leaning forward|looking up, blush
같은 반지를 낀 손|ring|=interlocked fingers|looking down, smile|blush, looking at another
커튼 사이로 손만|curtains|<sleeve grab|looking back, surprised|curtain grab, blush
베레모를 씌워주며|reflection|<dressing another|head tilt, shy|arm up, smile
@home|늦잠 잔 일요일|living room, couch|$sleep|$sleep
햇살 속 무릎베개|sunbeam|>lap pillow|sitting, looking down, smile|lying, sleeping
소파에서 담요 하나|blanket|<head on another's shoulder|smile, looking at another|closed eyes, blush
잠을 깨우지 않도록|pillow|>adjusting another's hair|leaning forward, smile|sleeping
고양이도 모르는 비밀|cat|>whispering in ear|hand up, smirk|blush, one eye closed
창문에 비친 우리|window, reflection|=hug|looking back, blush|closed eyes, smile
@flowers|연인의 꽃집|flower shop, flower|$summer, straw hat|$summer, apron
장미 한 송이로 고백|red rose|>giving|holding flower, nervous|hand on own chest, blush
귓가에 데이지|daisy|>adjusting another's hair|smile, leaning forward|hair flower, closed eyes
꽃다발 위로 마주친 눈|bouquet|=eye contact|holding bouquet, shy|head tilt, smile
꽃잎 사이의 이마|petals|=forehead-to-forehead|closed eyes, smile|blush, looking at another
화관을 다듬는 손|flower wreath|<hand on another's head|closed eyes, smile|arm up, looking at another
@market|벚꽃길 데이트|cherry blossoms, outdoors|$summer|$summer
딸기 사탕 한입|strawberry, candy|>feeding|holding food, one eye closed|open mouth, blush
바람에 날린 꽃잎|wind, petals|<hand in another's hair|floating hair, blush|smile, looking at another
그늘 아래 손깍지|dappled sunlight|=interlocked fingers|walking, looking at another|walking, blush
흩날리는 약속|pink flower|=pinky swear|smile, blush|looking at another, smirk
벚꽃비 속 깜짝 안기|falling petals|>princess carry|smile, looking at another|arms around neck, surprised
@rain|비 오는 귀갓길|rain, street, puddle|raincoat, pleated skirt|cardigan, plaid skirt
우산 하나 어깨 둘|reflection|=shared umbrella|holding umbrella, looking at another|blush, looking up
젖은 앞머리를 넘기며|wet|<adjusting another's hair|wet hair, one eye closed|smile, leaning forward
비가 그쳐도 처마 아래|shop, water drop|=side-by-side|looking up, hands in pockets|sideways glance, blush
빗속으로 달려|splashing|>grabbing another's hand|running, looking back, happy|running, surprised
네온빛 우산 아래|neon lights, umbrella|=kiss|holding umbrella, closed eyes|tiptoes, closed eyes
@books|오래된 책방|bookshelf, book|$date|$date
책장 사이에 갇혀|light particles|>kabedon|arm up, smirk|against wall, flustered
같은 페이지에 닿은 손|open book|<hand on another's hand|looking down, blush|looking at another, smile
책 너머로 한 번 더|covering face|>looking at another|holding book, sideways glance|reading, smile
시 한 줄을 귓가에|window shadow|>whispering in ear|holding book, smile|closed eyes, blush
사다리에서 내 품으로|ladder|>princess carry|looking up, surprised|arms around neck, blush
@laundry|흰 시트 사이|rooftop, clothesline|sundress, straw hat|off-shoulder dress, hair ribbon
시트가 걷힌 순간|white background, wind|=looking at another|sheet grab, surprised|floating hair, shy
하얀 천 너머 누구게|blue sky|<covering another's eyes|open mouth, smile|smirk, leaning forward
햇살 속 겹친 그림자|backlighting, shadow|=back-to-back|looking up, smile|closed eyes, blush
도망치지 마|laundry|>sleeve grab|reaching, blush|looking back, surprised
높이 안아 올려|cloud, sunlight|>waist hug|looking up, smile|arms around neck, happy
@salon|거울 앞 단장|mirror, dressing room|$date, earrings|$city
아침마다 머리 빗기|hair brush|>brushing another's hair|holding hair brush, smile|sitting, closed eyes
뒷목에 묶어준 리본|hair ribbon|<tying another's hair|sitting, blush|holding hair tie, looking down
립스틱을 발라주다가|lipstick|>hand on another's chin|makeup, leaning forward|parted lips, blush
목걸이를 채워주며|necklace|<adjusting another's clothes|holding own hair, looking back|behind another, smile
거울 속에서만 솔직하게|reflection|<behind another|looking at mirror, blush|looking at another, smile
@diner|한밤의 아이스크림 가게|cafe, ice cream, night|$street|$street
체리는 네 몫|cherry|>feeding|holding spoon, smile|open mouth, looking at another
빨대 두 개와 한 잔|milkshake, drinking straw|=looking at another|drinking, blush|drinking, smirk
입가의 아이스크림|ice cream cone|<finger to another's cheek|food on face, pout|one eye closed, smile
마감 직전의 고백|neon lights, confession|=holding hands|looking down, nervous|blush, smile
창가에 나란히|window, city lights|>head on another's shoulder|closed eyes, happy|holding ice cream, smile
@movein|첫 이삿날|cardboard box, indoors|$lounge|$lounge
상자 뒤에서 불쑥|open box|>reaching towards another|arms up, grin|sitting, on floor, surprised
가구를 밀다가|couch|=pushing|leaning forward, sweat|bent over, laughing
바닥에서 첫 저녁|pizza, sunset|=back-to-back|crossed legs, eating|knees up, holding can
@nightmart|새벽 편의점|convenience store, night|$street|$street
마지막 도시락 쟁탈전|bento, shelf|=tug of war|pulling, pout|leaning back, grin
천 원짜리 꽃다발|lollipop, counter|>offering hand|holding candy, one eye closed|hand over own mouth, blush
통유리 앞 라면|cup ramen, window|=side-by-side|holding chopsticks, looking back|eating, steam
@plantcare|베란다 텃밭|balcony, potted plant|$summer, sun hat|$lounge, apron
물뿌리개 습격|watering can, water drop|>pouring onto another|laughing, leaning forward|squatting, surprised
처음 열린 토마토|tomato, leaf|=heads together|pointing, excited|holding fruit, blush
덩굴 위로 손 뻗기|vines, sunlight|<hands on another's waist|tiptoes, arm up|standing, looking up
@records|중고 음반 가게|record, shop|$street|$street
같은 음반을 고른 날|shelf|=index fingers together|reaching, blush|reaching, surprised
헤드폰 너머의 박자|headphones, musical note|=pose imitation|hand on own hip, singing|pointing up, dancing
재킷으로 반만 가린 얼굴|covered mouth|<pointing at another|sideways glance, shy|laughing, closed eyes
@pup|강아지 산책 당번|park, dog, leash|$active|$active
강아지보다 먼저 달려|dirt road, motion blur|>chasing|running, outstretched arm|running, looking back
벤치 아래 도망자|bench|=heads together|kneeling, looking down|all fours, surprised
풀밭에 그대로 벌러덩|grass, autumn leaves|>head on another's stomach|on back, laughing|lying, hand on own face
@sewing|옷 수선실|sewing machine, thread|sleeveless dress, lace trim|halter dress, sash
등 뒤에서 허리 치수|tape measure|>hands on another's hips|kneeling, concentrating|outstretched arms, looking back
소매 끝에 꽂은 핀|needle, fabric|<holding another's wrist|spread fingers, nervous|bent over, closed mouth
한 뼘 긴 치맛단|frills, mirror|>adjusting another's clothes|sitting, on floor, looking up|skirt hold, embarrassed
@vending|자판기 불빛 아래|vending machine, night, alley|$street|$street
동전이 굴러간 쪽|coin, pavement|>hand on another's back|leaning forward, pointing|crawling, searching
차가운 캔으로 복수|can, condensation|<hand on another's neck|surprised, wide-eyed|holding can, smirk
한 모금 바꿔 마시기|soda bottle, city lights|=indirect kiss|drinking, closed eyes|holding bottle, blush
@supermarket|주말 장보기|supermarket, shopping cart|$city|$city
카트로 코너 돌기|motion lines|>pushing|running, grin|sitting, arms up
양손에 수박|watermelon, fruit|<hands on another's arms|holding fruit, struggling|reaching, worried
장바구니 한쪽씩|shopping bag, sunset|=walking|looking to the side, smile|looking down, blush
@deskjob|야근이 끝난 사무실|office, computer, night|$city|$city
의자를 빙글|office chair, spinning|>pushing|bent over, laughing|sitting, outstretched arms
책상에 엎드린 잠꾸러기|desk, coffee mug|<waking another|sleeping on desk, sleepy|holding cup, leaning forward
기획안이 통과된 순간|flying paper, window|=fist bump|standing, cheering|jumping, closed eyes
@bathdog|욕실의 강아지 세탁소|bathroom, dog, soap bubbles|$lounge|$lounge
거품 수염이 똑같아|bathtub, foam|=pose imitation|pout, hands on own hips|puffy cheeks, one eye closed
물 털기 삼 초 전|splashing, water|>protecting|kneeling, outstretched arms|squatting, closed eyes
수건 두 장의 구조대|towel, wet hair|<drying hair|sitting, holding animal|leaning forward, smile
@cleanup|대청소 소동|living room, cleaning|$lounge, apron|$lounge, bandana
빗자루로 록 콘서트|broom, sparkle|=singing|leaning back, holding broom, grin|kneeling, open mouth
마룻바닥 닦기 시합|wooden floor, cloth|=racing|all fours, determined|bent over, looking to the side
먼지투성이 휴식|dust, sunlight|=back-to-back|sitting, stretching|sitting, sleeping
@puzzle|거실의 게임 대결|television, game controller|$lounge|$lounge
마지막 한 판|split screen, lightning|=rivalry|leaning forward, clenched teeth|holding controller, serious
반칙이야|cushion|>covering another's eyes|behind another, smirk|sitting, surprised
승자에게 왕관을|crown, couch|<hands on another's head|arms up, smug|standing, pout
@brunch|작은 식탁의 브런치|table, pancake stack, morning|$lounge|$lounge
시럽이 넘치기 직전|honey, plate|>holding another's wrist|leaning forward, surprised|pouring, looking down
빵 한 조각의 줄다리기|toast, crumbs|=sharing food|biting, narrowed eyes|leaning forward, blush
설거지 순서 정하기|sink, dishes|=rock paper scissors|raised fist, grin|v, surprised
@busride|출근길 버스|bus interior, morning|$city|$city
급정거를 버티는 팔|holding strap, motion blur|>catching|arm up, frown|falling, surprised
뒷자리의 음악|earbuds, window, reflection|=shared earphones|looking outside, hand on own chin|closed eyes, humming
하차 벨까지 한 뼘|buttons, outstretched arm|<hand on another's arm|tiptoes, reaching|looking up, blush
@postbox|골목 우체통|mailbox (incoming mail), brick wall|beret, coat|duffel coat, mittens
서로에게 쓴 편지|envelope, snow|>giving|holding letter, shy|outstretched arms, happy
우표 붙인 손끝|postage stamp, letter|<guiding hand|looking down, smile|pointing, leaning forward
답장을 기다리다|lamppost, snowing, silhouette|=kiss|tiptoes, closed eyes|leaning forward, blush
@roofblanket|옥상 이불 말리기|rooftop, clothesline, blue sky|$lounge|$lounge
이불을 털자 쏟아진 햇빛|blanket, wind|=pulling|leaning back, smile|arms up, floating hair
시트 너머 그림자놀이|curtains, shadow, backlighting|=heart arms duo|arm up, tiptoes|standing, looking up
바람에 풀린 머리핀|hairclip|>hand on another's ear|arm up, grin|one eye closed, pout
@jazzbar|골목의 재즈 바|bar (place), piano, dim lighting|$gala|$gala
피아노 옆의 건배|wine glass, bokeh|=toasting (gesture)|arm up, smile|holding cup, blush
한 곡만 더|microphone, spotlight|>beckoning|singing, looking back|standing, shy
#데이트·백합|첫 데이트
@cafe|창가 데이트|cafe, window, sunlight|$date|$date
포크 끝의 딸기|strawberry shortcake|>feeding|holding fork, smile|open mouth, blush
커피 잔 뒤의 손깍지|coffee mug|=interlocked fingers|sitting, looking at another|sitting, looking to the side, blush
라테 위의 하트|latte art|=heart hands duo|one eye closed, smile|looking at another, happy
같은 빨대 앞에서|drinking straw|<looking at another|drinking, blush|smile, leaning on table
입가에 크림이 남았어|cream|<hand on another's cheek|food on face, surprised|leaning forward, smile
@wheel|관람차 꼭대기|ferris wheel, cityscape|$date|$date
도시 위의 첫 입맞춤|night, city lights|=kiss|closed eyes, leaning forward|blush, closed eyes
유리에 비친 눈맞춤|reflection, window|=looking at another|blush, sitting|smile, sitting
무서우면 안아도 돼|building, sky|>arm hug|closed eyes, flustered|smile, looking down
정상에서 건넨 편지|sunset, love letter|<giving|hand on own chest, surprised|holding letter, shy
불꽃이 터질 때|fireworks|>kissing forehead|leaning forward, closed eyes|looking up, blush
@festival|여름 축제|festival, paper lantern, night|floral print, yukata|yukata, hair flower
사과사탕을 건네는 사이|candy apple|>hand on another's hand|holding food, nervous|looking down, blush
불꽃보다 가까이|fireworks|>whispering in ear|smirk, leaning forward|surprised, blush
소매 끝을 놓지 마|crowd|>sleeve grab|nervous, reaching|looking back, smile
금붕어 너머로|goldfish, plastic bag|=forehead-to-forehead|closed eyes, happy|looking at another, smile
가면을 조금만 내려|fox mask|=eye contact|holding mask, smile|head tilt, blush
@picnic|들꽃 피크닉|flower field, picnic|$summer|$summer
나만의 여왕님|flower wreath|<dressing another|hair flower, happy|looking at another, arm up
풀잎 베개|grass, dappled sunlight|>lap pillow|looking down, sitting|lying, closed eyes
나비가 앉은 뺨|butterfly|>finger to another's cheek|smile, looking at another|one eye closed, surprised
도시락 속 하트|bento, heart-shaped food|<feeding|open mouth, one eye closed|chopsticks, smile
풀꽃 반지의 약속|ring, white flower|>hand on another's hand|kneeling, looking down|blush, smile
@snow|첫눈 내린 거리|snow, snowing, street|duffel coat, mittens|fur-trimmed coat, earmuffs
목도리 속 두 얼굴|red scarf|=shared scarf|smile, looking at another|blush, closed eyes
찬 손을 네 볼에|cold, breath|>hands on another's cheeks|smirk, smile|surprised, blush
눈 위의 발자국|footprints|<piggyback|arms around neck, happy|looking back, smile
앞머리에 앉은 눈송이|snowflakes|>adjusting another's hair|gloves, smile|one eye closed, blush
가로등 아래의 첫눈|lamppost, night|=hug|tears, smile|closed eyes, arms around waist
@oceanarium|푸른 수족관|aquarium, blue theme|$date|$date
가오리가 지나갈 때|manta ray|<holding another's arm|pointing, looking up|happy, looking up
해파리빛 셀카|jellyfish, selfie|=cheek-to-cheek|holding phone, smile|one eye closed, v
푸른 물결 뒤에서|fish, caustics|>hug from behind|closed eyes, smile|looking back, blush
유리 너머와 손바닥|glass, reflection|>hand on another's hand|spread fingers, looking down|smile, looking at another
유리에만 닿은 손|bubble, glass|=reaching towards another|spread fingers, looking up|open hand, smile
@platform|막차와 재회|train station, train|long coat, scarf|cardigan, pleated skirt
기다렸던 품|motion blur|=hug|running, crying|arms around neck, happy
첫차의 러브레터|sunrise, love letter|>giving|holding letter, blush|surprised, reaching
캐리어를 두고 달려와|suitcase|<princess carry|arms around neck, tears|smile, closed eyes
차창 양쪽의 손|window, reflection|=reaching towards another|open hand, tears|open hand, blush
마지막 열차를 보내고|night, train station platform|>hug from behind|crying, closed eyes|looking back, surprised
@nightwalk|강변 달빛|river, night, moonlight|$date|$date
난간 옆 어깨|railing|>head on another's shoulder|closed eyes, smile|looking at another, blush
둘만의 왈츠|bridge, city lights|=dancing|holding hands, smile|smile, looking at another
한 쪽씩 나눠 들은 노래|smartphone|=shared earphones|holding phone, looking down|closed eyes, happy
반쪽 하트가 만날 때|full moon|=heart hands duo|looking at another, happy|one eye closed, blush
내 재킷을 걸쳐줄게|wind|<adjusting another's clothes|clothes grab, surprised|smile, leaning forward
@cinema|비밀 영화관|movie theater, dark|$date|$date
팝콘 속에서 닿은 손|popcorn|>hand on another's hand|looking down, blush|surprised, looking at another
무서운 장면이 좋아|chair|<arm on another's shoulder|closed eyes, flustered|smile, looking at another
결말보다 네 대답|projector, light rays|>whispering in ear|leaning forward, looking at another|hand over own mouth, blush
울어도 괜찮아|handkerchief|<hand on another's cheek|streaming tears|wiping tears, smile
불이 켜지기 직전|backlighting|<holding another's wrist|looking down, nervous|sideways glance, blush
@garden|장미 정원|garden, rose, arch|$gala|$gala
등 뒤의 장미|red rose|>giving|holding flower, smile|surprised, blush
춤을 청하는 장갑|petals|>offering hand|bowing, smile|reaching, looking down
장미꽃 왈츠|fountain|=dancing|leaning forward, looking at another|dress lift, smile
벨벳 상자 속 약속|ring box, marriage proposal|>offering hand|kneeling, nervous|hands on own cheeks, tears
장미 덩굴 아래|vines, moonlight|=interlocked fingers|looking at another, smile|looking at another, blush
#장난·코믹|장난과 설렘
@pajama|별빛 파자마|bedroom, moonlight|$sleep|$sleep
베개 싸움 뒤의 휴전|pillow, feathers|=forehead-to-forehead|closed eyes, happy|puffy cheeks, pout
자는 줄 알았는데|blanket|<looking at another|one eye closed, smile|leaning forward, embarrassed
내 인형도 질투해|teddy bear|>arm hug|pout, looking at another|hugging object, surprised
별을 세다 잠들어|starry sky, window|>head on another's shoulder|sleeping|looking down, smile
아침을 조금만 미뤄|alarm clock, bed|<hug from behind|reaching, sleepy|closed eyes, pout
@arcade|게임센터 데이트|arcade, neon lights|$street|$street
인형보다 네가 좋아|toy, stuffed toy|>hug|happy, arms around neck|holding stuffed toy, surprised
댄스 게임의 마지막 포즈|music|=dancing|smile, arm up|one eye closed, happy
승자의 소원은 귓속말|game controller|<whispering in ear|holding controller, surprised|smirk, leaning forward
집중 못 하게 귓속말|video game|>whispering in ear|smirk, leaning forward|flustered, pout
내가 뽑은 토끼|stuffed rabbit|>giving|happy, holding stuffed toy|sparkling eyes, reaching
@photo|네 컷 사진|photo (object), pink background|$date|$date
토끼 귀 대신 반쪽 하트|rabbit ears|=heart hands duo|one eye closed, smile|blush, pout
볼 늘리기|heart|>cheek pinching|smirk, happy|puffy cheeks, one eye closed
눈을 가린 채 찰칵|lens flare|<covering another's eyes|open mouth, surprised|one eye closed, happy
셔터보다 먼저 웃은 쪽|camera|=looking at another|surprised, blush|laughing, head tilt
인화지 가득 두 볼|selfie, heart background|=cheek-to-cheek|pout, blush|one eye closed, smile
@camp|별을 보러 간 밤|camping, tent, starry sky|hoodie, shorts|poncho, hair ribbon
마시멜로를 식혀서|marshmallow, campfire|>feeding|blowing, smile|open mouth, happy
무서운 이야기는 핑계|flashlight|>hiding behind another|tears, pout|looking back, smirk
별똥별이 떨어질 때|shooting star|=pinky swear|closed eyes, smile|looking up, blush
담요를 둘이서|blanket|<arms around waist|holding cup, blush|closed eyes, smile
반딧불에 비친 옆얼굴|fireflies|>looking at another|head rest, smile|open hand, looking up
@sweets|발렌타인 공방|valentine, chocolate|camisole, frilled apron|heart apron, sleeveless shirt
하트 상자를 받아줘|heart-shaped box|>giving|holding gift, nervous|tears, happy
마지막 초콜릿은 반씩|heart-shaped chocolate|=sharing food|holding chocolate, blush|leaning forward, looking at another
초콜릿 묻은 코|food on face|<cheek poking|pout, one eye closed|smirk, happy
한 상자에 모인 손끝|pocky|=reaching towards another|holding pocky, surprised|blush, open hand
선물에 묶인 리본|gift box|<hand on another's wrist|holding gift, looking down|ribbon, smile
@wind|바람 부는 언덕|hill, wind, grass|$summer, sun hat|$summer
날아가기 전 붙잡은 건|hat|>grabbing another's arm|holding hat, surprised|looking back, floating hair
휘날리는 머리카락|sunset|<hand in another's hair|closed eyes, blush|smile, looking at another
비눗방울 너머|soap bubbles|=looking at another|blowing bubbles, happy|smile, open hand
손을 놓으면 날아갈까|blue sky, cloud|=holding hands|running, looking back|running, happy
꽃바람에 눈을 감으면|petals, backlighting|>hand on another's shoulder|looking at another, smile|closed eyes, floating hair
@catroom|고양이 카페|cat, cafe|$date, cat ears|$street, cat ear headphones
나도 쓰다듬어 줘|cat paw|>headpat|smile, looking down|closed eyes, pout
고양이보다 네 무릎|couch|>lap pillow|sitting, smirk|lying on lap, blush
고양이 흉내 내다|paw pose|=cheek-to-cheek|one eye closed, open mouth|blush, smile
리본을 매어 줄게|bell, neck ribbon|<adjusting another's clothes|looking up, blush|leaning forward, smile
낮잠 방해 금지|sleeping animal, window|>finger to another's mouth|shushing, looking at another|surprised, one eye closed
@magicshow|마술사의 연인|stage, spotlight, playing card|top hat, sleeveless shirt, vest|$stage, bowtie
눈을 뜨면 장미 한 송이|rose|>covering another's eyes|holding flower, smirk|closed eyes, smile
카드가 쏟아진 순간|confetti|>princess carry|smile, looking back|arms around neck, surprised
끝없이 이어진 붉은 실|thread|=interlocked fingers|looking down, nervous|smile, blush
귀 뒤의 하트|heart-shaped chocolate|>hand on another's ear|smirk, holding chocolate|surprised, blush
연막 뒤에서만 손깍지|smoke, star (symbol)|=interlocked fingers|holding hat, looking ahead|looking to the side, blush
#질투·갈등·얀데레|애틋한 재회
@message|마지막 메시지|rooftop, city lights, night|hooded jacket, skirt|coat, plaid scarf
답장 대신 찾아왔어|smartphone|<hug from behind|holding phone, surprised|closed eyes, tears
전화 너머 들리던 울음|cellphone|>hands on another's cheeks|looking at another, tears|crying, open mouth
떨리는 손을 덮고|railing|>hand on another's hand|smile, looking down|trembling, blush
화면 속 그 애는 누구야|cityscape|<sleeve grab|holding phone, looking back|pout, blush
새벽의 화해|wind|=forehead-to-forehead|tears, closed eyes|smile, closed eyes
@alley|비에 젖은 고백|rain, alley, neon lights|trench coat, skirt|sweater, plaid skirt
떠나는 소매를 붙잡고|puddle|>sleeve grab|reaching, tears|looking back, surprised
우산을 놓친 순간|umbrella|=hug|wet hair, closed eyes|crying, arms around neck
빗물인지 눈물인지|wet hair|<hand on another's face|tears, parted lips|wiping tears, looking at another
벽 앞에서 솔직하게|brick wall|>kabedon|wet, smile|against wall, blush
택시 대신 네 품으로|car, light rays|<grabbing another's hand|running, happy|running, looking back
@locket|다락방의 약속|indoors, wooden floor, sunbeam|$date|$date
같은 펜던트|locket|=looking at another|holding necklace, tears|hand on own chest, smile
어릴 적 사진 한 장|photo (object)|>head on another's shoulder|closed eyes, smile|holding photo, blush
되찾은 반지|wedding ring|<hand on another's hand|looking down, tears|kneeling, smile
풀렸던 리본을 다시|red ribbon|>tying another's hair|smile, looking down|sitting, tears
먼지 빛 속의 첫 키스|light particles|=kiss|leaning forward, closed eyes|closed eyes, tears
@quiet|장미 향 찻집|tea, teacup, window|$date|$date
식어 가는 홍차|rain|>reaching towards another|nervous, reaching|looking to the side, tears
잊지 못한 손길|table|<hand on another's hand|holding cup, surprised|leaning forward, blush
메마른 볼에 흐른 눈물|white rose|>hand on another's cheek|handkerchief, smile|closed eyes, tears
시선 피하지 마|sunset|<hand on another's chin|looking to the side, blush|leaning forward, looking at another
사과보다 달콤한 한 입|macaron|>feeding|smile, holding food|pout, open mouth
@curtain|라이벌의 커튼콜|backstage, curtains|$stage, idol clothes|$stage, idol clothes, gloves
왕관은 너에게|tiara|>dressing another|smile, tears|surprised, hand on own chest
무대에 오르기 직전|spotlight|=forehead-to-forehead|closed eyes, nervous|smile, blush
꽃다발에 숨긴 진심|bouquet|>giving|holding bouquet, shy|tears, smile
나만 봐 달라는 부탁|microphone|>holding another's wrist|blush, looking at another|looking back, surprised
떨림이 멎을 때까지|stage lights|=interlocked fingers|trembling, looking down|looking at another, smile
@stairs|석양의 계단참|stairs, sunset, window shadow|blouse, plaid skirt|cardigan, neck ribbon
한 계단 위에서 돌아보다|railing|<sleeve grab|looking back, parted lips|looking up, tears
먼저 내민 손|sunbeam|<offering hand|sitting on stairs, tears|standing, smile
그냥 지나치지 마|motion blur|>grabbing another's arm|flustered, reaching|looking back, blush
쪽지로는 못 한 말|love letter|>whispering in ear|holding letter, blush|flustered, parted lips
뒤돌아본 순간|backlighting|=imminent hug|looking back, tears|outstretched arms, reaching
@ribbon|운명의 붉은 실|string of fate, red ribbon|$gala|$gala
새끼손가락 끝의 인연|floating hair|=pinky swear|looking up, smile|looking down, blush
실을 따라간 끝|mirror, reflection|=looking at another|surprised, open hand|blush, tears
끊어지지 않는 매듭|rose petals|=interlocked fingers|closed eyes, tears|smile, looking at another
눈을 가려도 알아|blindfold|<hand on another's cheek|closed eyes, blush|leaning forward, looking at another
두 세계의 경계|broken glass|=reaching towards another|crying, open hand|floating hair, parted lips
@farewell|파도 앞에서|ocean, waves, twilight|off-shoulder dress, short sleeves|sundress, bare shoulders
돌려주지 못한 반지|ring|>hand on another's wrist|tears, looking at another|looking down, blush
마지막 한 걸음|footprints|<sleeve grab|looking back, parted lips|reaching, crying
편지가 날아가도|flying paper|>hug from behind|closed eyes, tears|tears, looking back
놓지 못한 소맷자락|wind, petals|>pulling another's clothes|looking down, tears|looking back, sad
늦지 않은 포옹|splashing|>hug|tears, reaching|surprised, outstretched arms
#학교·방과 후|방과 후 고백
@class|둘만 남은 교실|classroom, sunset|school uniform, neck ribbon|school uniform, cardigan
책상 밑의 비밀|school desk|=interlocked fingers|sitting, looking to the side|sitting, blush
칠판 앞 고백|chalkboard, confession|>giving|love letter, nervous|flustered, own hands clasped
창가 커튼 뒤의 신호|curtains, wind|>whispering in ear|hand over own mouth, smile|looking to the side, blush
잠든 줄 알고 바라본 옆얼굴|desk|<looking at another|head on table, one eye closed|head rest, smile
한 권으로 공부하다|open book|>head on another's shoulder|closed eyes, smile|looking at another, blush
@roof|옥상 점심시간|school, rooftop, chain-link fence|serafuku, red neckerchief|school uniform, sweater vest
달걀말이 한 조각|bento|>feeding|chopsticks, happy|open mouth, blush
빵 한 입에 가까워진 거리|bread|=sharing food|holding food, shy|leaning forward, happy
하늘에 쓴 약속|cloud, blue sky|=pinky swear|hand up, looking up|smile, looking at another
같은 음료의 두 빨대|juice, drinking straw|=forehead-to-forehead|drinking, blush|drinking, smile
종이 울려도 조금만|earphones, wind|=shared earphones|holding phone, smile|closed eyes, blush
@music|피아노 연탄곡|classroom, piano|blazer, bowtie|blouse, pleated skirt
겹쳐지는 건반 위의 손|piano keys|>guiding hand|looking down, playing piano|looking at another, blush
악보에 숨긴 고백|sheet music, love letter|<giving|surprised, sitting|blush, looking to the side
마지막 마디의 여운|piano bench|>head on another's shoulder|closed eyes, smile|sitting, looking back
활을 내린 뒤의 정적|violin, window|=eye contact|hand on own chest, nervous|holding instrument, smile
쉼표에 겹친 손끝|sunbeam|<hand on another's hand|playing piano, blush|looking down, smile
@library|서가의 비밀|library, bookshelf|school uniform, vest|blazer, glasses
조용히 해 줘|book stack|>finger to another's mouth|smirk, looking at another|blush, surprised
책 대신 널 보는 중|open book|<looking at another|reading, holding book|head rest, blush
포스트잇에 그린 마음|notebook, heart|>giving|holding paper, shy|hands on own cheeks, happy
잠든 사이 빌려준 어깨|desk|>head on another's shoulder|sleeping|reading, smile
높은 칸의 책을 꺼내다|ladder|>behind another|arm up, leaning forward|looking back, blush
@art|미술실의 모델|classroom, easel|apron, sleeves rolled up|school uniform, beret
모델의 시선을 고정하고|paintbrush|>hand on another's chin|holding paintbrush, looking at another|sitting, blush
물감 묻은 볼|paint|<drawing on another's face|one eye closed, pout|smile, leaning forward
완성한 건 네 초상화|portrait (object)|>giving|holding photo, blush|surprised, hand on own chest
데생 대신 잠든 너|sketchbook|<headpat|head on table, closed eyes|smile, looking down
캔버스 뒤 입맞춤|painting (object), backlighting|=kiss|closed eyes, leaning forward|tiptoes, closed eyes
@club|방송실의 비밀|microphone, headphones|school uniform, hairclip|school uniform, necktie
마이크가 꺼진 줄 알고|confession|>whispering in ear|blush, leaning forward|surprised, open mouth
신청곡은 너에게|musical note|=looking at another|singing, smile|listening, blush
대본 아래로 손을 뻗어|paper|=holding hands|holding paper, looking at another|blush, looking to the side
온에어 직전|recording|>finger to another's mouth|one eye closed, smirk|hand over own mouth, surprised
마지막 곡이 끝나면|window, sunset|<hand on another's ear|holding headphones, blush|leaning forward, smile
@schoolfest|문화제의 연인|festival, classroom|maid, frilled dress, maid headdress|suit, vest
발판에서 받아준 사람|banner|<princess carry|arms around neck, surprised|surprised, blush
풍선 뒤의 장난|heart balloon|<covering another's eyes|surprised, open mouth|smirk, happy
나비넥타이를 고쳐주다|bowtie|>adjusting another's clothes|leaning forward, blush|looking down, smile
주문하신 하트입니다|omelet, rice|=heart hands duo|one eye closed, happy|blush, looking at another
종이꽃이 흩날릴 때|confetti|=dancing|skirt hold, happy|holding hands, smile
@gate|졸업식 날|school, gate, cherry blossoms|school uniform, blazer|serafuku, ribbon
교문에서 달려와|petals|=hug|running, happy|tears, smile
졸업 사진의 두 볼|selfie|=cheek-to-cheek|holding phone, smile|tears, v
두 번째 단추|buttons|<giving|hands on own cheeks, blush|open hand, nervous
꽃다발을 안은 채 돌아보다|bouquet|>reaching towards another|outstretched hand, tears|holding bouquet, looking back
내년 봄에도|falling petals, sunlight|=pinky swear|smile, tears|looking at another, blush
#여행·관광|둘이 떠난 여행
@airport|공항의 연인|airport, airplane|$city|$city
탑승구 앞 마지막 포옹|sign|=hug|closed eyes, tears|looking back, sad
여권 사진 대신|selfie|=cheek-to-cheek|holding phone, happy|one eye closed, smile
캐리어에 앉은 너에게|suitcase|>adjusting another's clothes|scarf, leaning forward|sitting, looking up
목베개를 끼워주며|neck pillow|<adjusting another's clothes|sleepy, closed eyes|leaning forward, smile
도착 게이트 너머로|glass, reflection|=reaching towards another|open hand, surprised|smile, tears
@rail|야간열차|train interior, window|$city|$city
창에 비친 잠든 얼굴|reflection|>head on another's shoulder|sleeping|looking at another, smile
창에 비친 네 옆얼굴|pocky, reflection|>looking at another|sideways glance, blush|pocky in mouth, looking afar
터널 속에서만|dark|=kiss|closed eyes, leaning forward|tiptoes, blush
승차권에 적은 고백|ticket, pen|>giving|holding ticket, shy|surprised, blush
종점에 다다른 아침|sunrise|<headpat|sleepy, one eye closed|smile, looking down
@temple|단풍 든 신사|shrine, autumn leaves|floral print, kimono|hakama, hair flower
연애운 부적을 걸어주며|omamori|>giving|holding charm, nervous|happy, blush
같은 소원을 빌고|ema|=interlocked fingers|praying, closed eyes|looking at another, smile
석등 앞에서 멈춘 발걸음|stone lantern|<holding another's arm|looking back, smile|looking down, blush
토리이 뒤에서|torii|<hug from behind|surprised, looking back|smile, closed eyes
머리에 앉은 단풍잎|maple leaf|>adjusting another's hair|arm up, smile|blush, one eye closed
@venice|곤돌라의 연인|canal, gondola|$summer|$summer
다리 아래 잠깐의 어둠|bridge, shadow|=side-by-side|looking up, smile|sideways glance, blush
물결에 비친 손깍지|reflection|=interlocked fingers|looking down, smile|blush, looking at another
배가 흔들린 순간|splashing|<holding another's arm|looking back, surprised|one eye closed, flustered
가면을 벗은 두 사람|masquerade mask|=forehead-to-forehead|holding mask, happy|looking at another, blush
노을을 등지고|sunset|<head on another's shoulder|looking afar, smile|closed eyes, blush
@desert|별이 쏟아지는 오아시스|desert, starry sky|dancer, veil, crop top|halter shirt, harem pants, jewelry
모래언덕에서 손 내밀기|sand, footprints|>offering hand|looking back, smile|reaching, happy
별을 가리키는 손|milky way|<head on another's shoulder|pointing, looking up|closed eyes, smile
물병을 건네다 닿은 손|water bottle|>hand on another's hand|holding bottle, looking at another|drinking, blush
별빛 아래 맨발로|barefoot, moon|=dancing|arm up, happy|looking at another, smile
모래바람을 막아준 베일|wind|<hiding behind another|holding veil, looking at another|closed eyes, blush
@mountain|구름 위의 약속|mountain, sky|turtleneck, pleated skirt|poncho, boots
정상에서 둘만의 사진|cloud, selfie|=cheek-to-cheek|holding camera, smile|one eye closed, happy
따뜻한 컵 위의 손|steam, mug|>hand on another's hand|smile, looking at another|holding cup, blush
안개 속에서 찾은 너|fog|=imminent hug|surprised, reaching|outstretched arms, tears
걷기 힘들면 업어줄게|path|<piggyback|closed eyes, arms around neck|looking back, happy
첫 일출에 물든 볼|sunrise|>hand on another's cheek|looking at another, smile|blush, looking afar
@inn|여관의 달밤|tatami, shouji|yukata, obi|floral print, yukata
찻잔을 내려놓은 자리|green tea|=reaching towards another|seiza, open hand|holding cup, shy
베개를 나란히|futon, pillow|=forehead-to-forehead|lying, closed eyes|lying, looking at another
달빛이 들어오는 문|full moon|>hug from behind|closed eyes, blush|looking back, smile
머리끈을 풀어주며|hair tie|<holding another's hair|sitting, closed eyes|looking down, smile
과자를 반으로|taiyaki|=sharing food|holding food, happy|open mouth, looking at another
@city|도심 야경|city, night, neon lights|$city|$city
길을 잃어도 좋아|map|>arm hug|smile, closed eyes|holding map, surprised
택시 잡는 손을 붙들며|car|<hand on another's wrist|arm up, looking back|looking at another, blush
길거리 크레페|crepe|>feeding|holding food, one eye closed|open mouth, happy
카메라를 내린 순간|camera|=eye contact|holding camera, surprised|smile, head tilt
초록불이 끝나기 전에|crosswalk|=holding hands|running, looking back|running, laughing
@riverboat|숲속 카누 여행|river, forest, on boat|$active, sun hat|$active, braid
노 젓는 박자|paddle, reflection|=side-by-side|holding paddle, leaning forward|rowing, looking back
낮은 가지를 지나며|branch, leaf|>hand on another's head|bent over, holding branch|bent over, closed eyes
배 옆으로 다가온 새|bird, ripples|<hand over another's mouth|surprised, pointing|leaning forward, shushing
@beacon|등대 섬|lighthouse, ocean, rock|$summer|$summer
갈매기가 낚아챈 모자|seagull, wind|>grabbing another's arm|pulling, worried|reaching, tiptoes
망원경의 반대편|binoculars, horizon|=facing another|holding binoculars, pout|leaning forward, grin
돌길에서 업은 너|stone stairs, sunset|<piggyback|barefoot, holding shoes|walking, smile
@balloontrip|열기구 여행|hot air balloon, sky, basket|scarf, jacket|beret, capelet
바구니에 오르는 발|rope, grass|>helping|leaning forward, outstretched arm|climbing, reaching
바람에 흔들리는 순간|above clouds|<hands on another's arms|scared, closed eyes|looking down, smile
들판 위로 길어진 그림자|field, shadow|=waving|arm up, happy|leaning forward, open mouth
@mistfalls|폭포 탐방로|waterfall, moss, rock|raincoat, boots|hooded jacket, shorts
징검돌 사이|stream, splashing|>catching|standing, outstretched arms|jumping, floating hair
물안개 속 사진사|rainbow, fog|<taking picture|double v, grin|holding camera, kneeling
젖은 앞머리|wet hair, water drop|>drying hair|holding towel, leaning forward|one eye closed, blush
@lightfest|강가의 풍등 축제|lantern festival, night sky|floral print, hanfu|china dress, shawl
바람을 기다리는 등불|sky lantern, fire|=hand to hand|holding lantern, looking up|tiptoes, smile
물에 띄운 소원|lantern on liquid, river|<hand on another's back|kneeling, reaching|squatting, looking down
등불이 별이 될 즈음|bokeh, silhouette|=kiss|closed eyes, blush|leaning forward, hand on another's cheek
@biketour|풍차 마을 자전거길|windmill, bicycle, dirt road|$active, straw hat|$active, sneakers
꽃바구니를 앞에 달고|bicycle basket, tulip|=riding bicycle|leaning forward, looking back|waving, grin
펑크 난 바퀴|wheel, grass|<hand on another's shoulder|squatting, dirty hands|bent over, worried
밀밭 사이 지름길|wheat field, wind|>grabbing another's hand|running, arm behind back|holding hands, laughing
@glacier|빙하 호숫가|glacier, frozen lake|fur trim, coat|scarf, earmuffs
얼음 속을 들여다봐|ice, reflection|=heads together|on stomach, pointing down|kneeling, wide-eyed
눈밭에 남는 발자국|footprints, snow|>following|walking, outstretched arms|looking back, beckoning
오로라와 긴 노출|aurora, star trail|=shared scarf|sitting, looking up|leaning on person, closed eyes
@crossing|낯선 도시의 횡단보도|crosswalk, city, traffic light|$street|$street
보폭 맞춘 여행 사진|street|=walking|legs apart, looking back|holding suitcase, arm up
지도는 거꾸로|map, road sign|<pointing at another|holding map, confused|laughing, hand on own stomach
우산에 번지는 네온|rain, neon lights, reflection|=shared umbrella|holding umbrella, looking down|arm hug, blush
@dunetrip|붉은 협곡 트레킹|canyon, sand dune, sunlight|poncho, boots|sun hat, vest
내리막 달리기|dust cloud, motion blur|=racing|jumping, laughing|running, holding hat
모래바람을 가려줘|wind, sand|>protecting|holding scarf, squinting|hiding behind another, closed eyes
멀리 보이는 강줄기|river, cliff|<arm on another's shoulder|sitting, pointing|swinging legs, smile
@bamboopath|대숲 돌계단|bamboo forest, stone stairs|yukata, hair flower|kimono, obi
돌등롱 사이 숨바꼭질|stone lantern, dappled sunlight|>looking at another|peeking, smirk|looking around, confused
나막신이 벗겨져|geta, maple leaf|<holding another's foot|sitting on stairs, blush|kneeling, adjusting footwear
대나무 잎배|stream, leaf|=side-by-side|squatting, reaching, smile|kneeling, pointing, excited
@railbridge|산골 출렁다리|suspension bridge, valley|backpack, boots|jacket, skirt
아래를 보지 마|fog|>offering hand|looking back, walking|trembling, closed eyes
중간에서 멈춘 발|rope, river|<hand on another's arm|looking down, nervous|leaning forward, smile
끝까지 건넌 기념|mountain, camera, selfie|=victory pose|holding phone, v|arms up, laughing
@whaletour|고래 관찰선|ship, railing, ocean|$summer|$street
물기둥이 솟은 쪽|humpback whale, splashing|>hand on another's shoulder|pointing, open mouth|holding binoculars, surprised
갑판이 기울 때|waves, horizon|<hands on another's waist|falling, arms up|leaning back, sweat
손바닥 위 고래|whale|>taking picture|holding camera, one eye closed|open hand, grin
@flowertrip|보랏빛 꽃 언덕|lavender (flower), flower field|$summer, straw hat|$summer, hair ribbon
꽃 사이로 난 오솔길|path, hill|>chasing|running, floating hair|looking back, skirt hold
향기 나는 팔찌|flower bracelet, butterfly|<holding another's wrist|open hand, shy|tying, smile
머리를 맞댄 낮잠|cloud, grass|=heads together|on back, hat over eyes|lying, arms behind head
@postroad|해안 도로 여행|car, ocean, road|$street, sunglasses|$street
출발 전 길 찾기|car interior, map|>hand on another's arm|holding map, pointing, looking to the side|driving, smile
차창 너머 장난|window, reflection|=hand to hand|sitting, open hand|standing, leaning forward
해안 도로 피크닉|picnic, sandwich, sunset|=sharing food|sitting, swinging legs|holding food, eating
@portdawn|새벽 어시장|market, harbor|boots, skirt|cardigan, shoulder bag
펄떡이는 물고기|fish, splashing|>hiding behind another|surprised, clothes grab|laughing, arms up
꼬치구이의 김|market stall, steam|<feeding|open mouth, smile|holding skewer, blowing on food
부둣가 낚시|pier, fishing line|>hands on another's back|standing, leaning forward|holding fishing rod, leaning back
@highcamp|고산 캠프|tent, mountainous horizon|poncho, braid|sweater, boots
텐트 줄을 당겨|rope, wind|=pulling|leaning back, sweat|kneeling, determined
캠핑 의자에 겹쳐 앉아|camping chair, campfire|<sitting on lap|holding cup, surprised|wrapped in blanket, smile
새벽에 깨워 준 이유|sunrise, above clouds|>waking another|kneeling, pointing|yawning, stretching
@glassdome|식물원 유리 온실|greenhouse, plant|$summer|$summer
커다란 잎사귀 우산|leaf umbrella, rain|=shared umbrella|holding leaf, laughing|leaning forward, blush
유리 벽에 쓴 이름|glass writing, condensation|<finger to another's cheek|writing, surprised|grin, leaning forward
#수영장·해변|한여름의 연인
@shore|파도와 맨발|beach, waves, summer|$swim|$swim
물보라 뒤의 포옹|splashing|=hug|happy, wet hair|one eye closed, smile
파도를 넘는 순간|jumping, barefoot|=holding hands|arm up, happy|looking at another, smile
소라껍데기 너머 목소리|seashell|>whispering in ear|leaning forward, smile|closed eyes, blush
샌들을 벗고 달려|footprints|<grabbing another's hand|running, happy|running, looking back
젖은 모래 위의 공주님|sand|>princess carry|looking at another, smile|arms around neck, one eye closed
@sand|조개껍데기 해변|sand, ocean, blue sky|$swim|$swim
모래성 옆 작은 반지|bucket, ring|>offering hand|kneeling, open hand|blush, hand on own chest
네 이름 옆에 하트|heart|>guiding hand|squatting, smile|looking down, blush
둘이 묻어둔 약속|glass bottle|=pinky swear|sitting, smile|looking at another, blush
모래투성이 볼|dirty face|<hand on another's cheek|one eye closed, pout|happy, leaning forward
조개 장식을 꽂아줄게|shell, hair ornament|>adjusting another's hair|holding shell, leaning forward|closed eyes, blush
@pool|밤의 수영장|pool, night, reflection|$swim|$swim
수면에 번진 두 사람|ripples|=forehead-to-forehead|closed eyes, smile|looking at another, blush
풀 가장자리에서|poolside|>head on another's shoulder|sitting, closed eyes|sitting, looking at another
등 뒤의 폭죽 소리|fireworks|>hug from behind|looking up, happy|looking back, blush
불빛 아래의 스텝|bokeh|=dancing|barefoot, looking at another|barefoot, happy
수면에 겹친 두 그림자|pink theme, shadow|=side-by-side|sitting, looking down|sitting, sideways glance
@resort|바닷가 테라스|balcony, ocean, palm tree|$swim, bracelet|$swim, straw hat
체리 한 알의 유혹|tropical drink, cherry|>feeding|holding fruit, smirk|open mouth, blush
파라솔 그늘에서|parasol|<lap pillow|sleeping|sitting, smile
바람이 빼앗은 모자|wind|>grabbing another's arm|reaching, surprised|holding hat, happy
선글라스 속 눈맞춤|sunglasses|=looking at another|adjusting eyewear, smirk|leaning forward, blush
그늘을 만들어 주는 손|lounge chair|>hand on another's head|open hand, looking down|sleeping, smile
@lagoon|푸른 산호섬|tropical, island, water|$swim|$swim
작은 물고기 사이|tropical fish|=interlocked fingers|looking down, happy|smile, looking down
징검돌을 건너|rock|>offering hand|standing, smile|reaching, looking up
물속에서 손끝이 닿아|underwater, bubble|=reaching towards another|floating hair, blush|open hand, smile
섬의 요정에게 화관을|hibiscus|<dressing another|flower wreath, smile|arm up, blush
물안개 사이로|waterfall|=reaching towards another|wet hair, smile|open hand, surprised
@sunset|노을빛 모래사장|beach, sunset, backlighting|$swim|$swim
그림자가 입을 맞출 때|silhouette|>tiptoe kiss|tiptoes, blush|leaning forward, closed eyes
마지막 음이 사라진 뒤|acoustic guitar|<hand on another's shoulder|holding instrument, looking back|smile, blush
유리 조각 같은 눈물|lens flare|>hands on another's cheeks|smile, looking at another|tears, closed eyes
저녁 바다의 왈츠|reflection|=dancing|happy, looking up|smile, looking at another
돌아가는 길엔 업혀서|footprints|>piggyback|looking back, smile|arms around neck, closed eyes
#코스프레·이벤트|무대와 웨딩
@maid|메이드 카페|maid cafe, sunlight|maid, off-shoulder dress, maid headdress|sleeveless dress, lace trim, apron
딸기 케이크 서비스|cake|>feeding|holding fork, one eye closed|open mouth, smile
하트 주문|dessert|=heart hands duo|one eye closed, happy|blush, shy
그릇에 적어둔 고백|omurice, heart|>looking at another|holding plate, nervous|surprised, blush
사진에만 남은 눈길|photo (object)|<looking at another|paw pose, smile|sideways glance, blush
찻잔을 받는 손끝|tea set|>hand on another's hand|leaning forward, smile|holding cup, surprised
@idol|비밀 연애 중인 아이돌|concert, stage lights|$stage, idol clothes, hair bow|$stage, idol clothes
마이크 하나로 부르는 후렴|microphone|=forehead-to-forehead|singing, closed eyes|singing, looking at another
카메라 밖의 하이파이브|spotlight|=high five|one eye closed, happy|smile, looking at another
교차하는 안무|confetti|>hand on another's waist|dancing, looking at another|dancing, arm up
두 팔로 만든 하트|glowstick|=heart hands duo|smile, one eye closed|happy, blush
커튼콜에 숨긴 손깍지|stage, light particles|=interlocked fingers|tears, smile|looking back, happy
@witch|마녀의 할로윈|halloween, jack-o'-lantern|witch hat, black dress, off shoulder|cat ears, halter dress
사탕은 주머니 안에|candy|>giving|holding candy, smile|hands in pockets, blush
안 보이는 척|ghost|<hiding behind another|holding lantern, smirk|one eye closed, flustered
모자를 바꿔 쓴 둘|full moon|>adjusting another's clothes|arm up, happy|looking at another, blush
장난스러운 볼 찌르기|lollipop|<cheek poking|pout, one eye closed|holding lollipop, smirk
마법의 망토 속에서|bat (animal), moonlight|>hug from behind|smile, closed eyes|looking back, blush
@xmas|크리스마스 이브|christmas tree, christmas lights|santa dress, fur trim|reindeer antlers, sweater
리본을 풀기 전에|gift box|<covering another's eyes|holding gift, happy|leaning forward, smirk
별을 다는 너를 안고|star (symbol)|>arms around waist|looking up, happy|tiptoes, arm up
전구에 둘이 엉켜서|bokeh|=cheek-to-cheek|flustered, pout|happy, one eye closed
빨간 목도리 하나|red scarf, snowing|=shared scarf|blush, closed eyes|looking at another, smile
겨우살이 밑에 나란히|mistletoe|=back-to-back|looking up, blush|looking back, smile
@ball|자정의 가면무도회|ballroom, chandelier|$gala, masquerade mask|$gala, elbow gloves
첫 춤을 청합니다|sparkle|>offering hand|bowing, smile|reaching, shy
가면 벗은 자정|clock|<hand on another's chin|holding mask, blush|looking at another, leaning forward
부채 뒤 귓속말|folding fan|>whispering in ear|holding fan, smirk|blush, surprised
붉은 계단을 내려오며|stairs, red carpet|>holding another's arm|looking down, blush|smile, looking at another
마지막 왈츠|rose petals|=dancing|hand on another's waist, looking at another|skirt hold, smile
@hanbok|달 밝은 궁궐|palace, full moon, korean clothes|hanbok, braided ponytail|hanbok, hair flower
매듭을 고쳐주다가|ribbon|>adjusting another's clothes|looking down, smile|looking at another, blush
담장 뒤 숨은 두 사람|stone wall, bamboo|>finger to another's mouth|leaning forward, looking at another|surprised, parted lips
연못에 비친 약속|pond, reflection|=pinky swear|looking down, smile|blush, looking at another
등불을 든 채|paper lantern|>sleeve grab|reaching, shy|holding lantern, looking back
매화가 떨어진 손등|plum blossoms|<hand on another's hand|open hand, shy|looking down, smile
@expo|두 신부의 결혼식|wedding, church, stained glass|wedding dress, bridal veil, off shoulder|wedding dress, white gloves, backless dress
베일을 걷는 순간|backlighting|>hand in another's hair|arm up, smile|tears, blush
너의 손에 반지를|wedding ring|<hand on another's hand|hand up, tears|looking at another, smile
하객 앞 첫 키스|rose petals|=kiss|closed eyes, arms around neck|closed eyes, leaning forward
꽃다발을 던지기 전에|bouquet|>hug from behind|closed eyes, happy|holding bouquet, looking back
신부가 신부를 안고|confetti|>princess carry|smile, looking at another|arms around neck, happy
@circus|달빛 서커스|circus, stage, spotlight|top hat, tailcoat|tutu, star hair ornament
막이 내릴 때 잡은 손|playing card|=holding hands|bowing, smile|looking at another, blush
공중에서 만난 두 손|rope|=reaching towards another|upside-down, reaching|looking up, reaching
리본을 따라 한 바퀴|ribbon, confetti|=dancing|smile, looking at another|arm up, happy
모자에서 나온 장미|rose|>giving|holding flower, smirk|surprised, smile
커튼이 닫히는 순간|curtains|=hug|closed eyes, tears|smile, arms around neck
#판타지·이세계|판타지 백합
@spell|마법사의 서고|library, floating book, magic|witch hat, capelet|hooded cloak, dress
둘이서만 읽히는 주문|magic circle|>guiding hand|glowing hand, looking down|arm up, looking up
금지된 페이지|open book|<holding another's wrist|reaching, surprised|looking at another, nervous
별빛이 닿은 손끝|light particles|=reaching towards another|floating hair, looking at another|looking up, blush
마법이 풀리기 전에|clock, moonlight|<grabbing another's hand|reaching, surprised|looking back, tears
무중력의 키스|floating|=kiss|upside-down, closed eyes|floating hair, closed eyes
@potion|사랑의 묘약|potion, glass bottle, candle|apron, blouse, frills|witch hat, shawl
마시지 않아도 알아|heart|>whispering in ear|holding bottle, smirk|blush, surprised
분홍 연기 속 누구게|pink theme, smoke|<covering another's eyes|closed eyes, flustered|happy, leaning forward
머리칼에 남은 향기|purple flower|>holding another's hair|holding flower, smile|looking back, blush
물약보다 뜨거운 이마|steam|=forehead-to-forehead|worried, looking at another|blush, closed eyes
첫눈에 반하는 실험|sparkle|=looking at another|holding flask, surprised|hands on own cheeks, blush
@forest|반딧불 요정의 숲|forest, fairy wings, night|off-shoulder dress, flower wreath|short dress, leaf hair ornament, bare shoulders
길을 밝히는 반딧불|fireflies|>offering hand|looking back, smile|reaching, looking up
나뭇잎 위의 잠든 요정|leaf, water drop|>lap pillow|sitting, smile|lying, sleeping
두 날개의 포옹|butterfly|=hug|floating, happy|arms around neck, closed eyes
이슬 왕관을 네게|tiara|>dressing another|arm up, looking at another|kneeling, smile
나무 문을 열기 전에|door, vines|<sleeve grab|holding lantern, looking back|looking down, blush
@dragon|용과 공주|castle, treasure|dragon horns, dragon wings, dress|princess, tiara, gown
날개 안에 숨겨줄게|rain|>wing hug|smile, looking down|closed eyes, blush
뿔 사이 꽃 한 송이|white flower|<adjusting another's hair|kneeling, blush|holding flower, happy
구름 너머로 데려가|above clouds|>princess carry|flying, smile|arms around neck, looking up
황금보다 귀한 약속|gold, ring|=pinky swear|kneeling, smile|looking down, tears
왕좌를 나눠 앉아|throne|>hand on another's cheek|sitting, looking at another|sitting on lap, blush
@moon|달의 신전|full moon, temple, night sky|halter dress, gold, jewelry|veil, white dress, bare shoulders
별자리를 잇는 두 손|constellation|=interlocked fingers|looking up, smile|closed eyes, arm up
수면 위의 발레|reflection, water|=dancing|barefoot, looking up|barefoot, looking at another
봉인에 닿은 두 손|chain, light particles|=hand to hand|glowing hand, looking up|spread fingers, tears
달의 축복|halo|>hand on another's head|smile, looking down|kneeling, closed eyes
빛의 다리에서|starry sky, bridge|=imminent hug|outstretched arms, happy|running, tears
@skyship|구름 위의 비행선|airship, cloud, sky|steampunk, frilled shirt|pilot, goggles, jacket
키를 잡은 네 등 뒤|railing|>hug from behind|closed eyes, smile|looking back, blush
망원경보다 가까운 너|telescope|<looking at another|holding telescope, one eye closed|head tilt, smile
바람에 풀린 리본|wind, red ribbon|<tying another's hair|floating hair, looking back|looking at another, smile
하늘고래가 지날 때|whale|>head on another's shoulder|looking up, happy|pointing, smile
착륙하기 전의 한마디|sunset, lens flare|>whispering in ear|leaning forward, blush|closed eyes, smile
@mermaid|인어의 나라|underwater, coral, mermaid|pearl necklace, hair flower|gold, jewelry, shell hair ornament
조개 속 진주를 네게|pearl (gemstone), seashell|>giving|open hand, smile|reaching, surprised
물결 사이에 남은 눈빛|bubble|=eye contact|floating hair, smile|reaching, blush
물결에 흐르는 머리|caustics|<playing with another's hair|floating hair, closed eyes|smile, looking at another
산호 왕관을 고쳐주며|crown|>hand on another's head|looking down, smile|closed eyes, blush
해저 왈츠|fish, light rays|=dancing|holding hands, happy|smile, looking up
@bakery|천사와 악마의 약속|floating island, heaven|angel wings, halo, white dress, halterneck|demon wings, horns, black dress, backless dress
떨어지던 너를 안고|falling feathers|>princess carry|flying, surprised|arms around neck, tears
빛과 어둠의 경계|shadow, light rays|=back-to-back|closed eyes, tears|looking back, blush
검은 날개로 감싼 천사|eclipse|<wing hug|closed eyes, blush|smile, looking down
금단의 열매를 반씩|apple|>feeding|holding fruit, leaning forward|open mouth, blush
같은 하늘을 고른 날|sunrise, cloud|=interlocked fingers|flying, happy|flying, looking back
@mirrorworld|거울 너머의 세계|mirror, reflection, magic|white dress, bare shoulders, hair ornament|black dress, halterneck, choker
반대편에서 닿은 손|glass, light particles|=hand to hand|hand on glass, looking up|open hand, tears
금이 간 경계|broken glass, floating object|>pulling|leaning back, determined|reaching, surprised
거꾸로 흐르는 방|upside-down, ceiling|=symmetrical pose|floating, outstretched arms|standing, looking up
@lostchapel|버려진 예배당|ruins, stained glass, vines|veil, lace-trimmed dress, bare shoulders|backless dress, long dress
무너지는 아치 아래|debris, light rays|>protecting|arms up, serious|kneeling, closed eyes
먼지 위 발자국|footprints, dust|<following|walking, looking back|holding lantern, nervous
빛에 물든 서약|altar, rainbow|=kiss|closed eyes, tears|hands on another's face, smile
@clockhand|멈춰 버린 시계탑|clock tower, gears, steampunk|frilled shirt, corset|beret, vest
시곗바늘 위의 균형|clock, sky|>holding another's arm|balancing, outstretched arms|standing on one leg, looking down
시간을 되감는 열쇠|key, hourglass|=hand on another's hand|holding key, serious|glowing hand, blush
톱니바퀴를 뛰어넘어|sparks, motion blur|<chasing|jumping, looking back|running, reaching
@sporewood|거대 버섯 골짜기|giant mushroom, forest, firefly|fairy wings, leaf|elf, hooded cape
버섯 갓에서 점프|glowing, light particles|<catching|jumping, laughing|outstretched arms, worried
반딧불을 담은 병|glass bottle, bokeh|=heads together|holding bottle, wide-eyed|pointing, smile
작아지는 주문|size difference, mini person|>sitting on shoulder|crossed legs, happy|looking to the side, surprised
@starrail|은하 횡단 열차|train interior, galaxy, starry sky|conductor, gloves|sailor dress, star hair ornament
떠오르는 승차권|ticket, floating object|>reaching towards another|floating, arm up|holding ticket, upside-down
은하수를 지나는 창가|window, shooting star|=side-by-side|pointing, kneeling|hand on glass, smile
잠든 승객의 꿈|pillow, moonlight|<lap pillow|sleeping, curled up|sitting, stroking another's chin
@whaleflight|하늘고래의 등|flying whale, above clouds, fantasy|$summer|$summer
날개 구름 사이 질주|wind, blue sky|=running|grin, floating hair|looking back, holding hat
꼬리에서 미끄러져|falling, cloud|>grabbing another's hand|on stomach, reaching|legs up, surprised
해 질 녘 내려다본 도시|cityscape, sunset|=side-by-side|sitting, swinging legs, pointing|sitting, knees up, leaning on person
@crystalden|수정 동굴|cave, crystal, glowing|crystal earrings, robe|hood, short dress
빛을 모으는 손|light rays, magic circle|=index fingers together|glowing hand, smile|casting spell, serious
바닥이 투명해진 순간|reflection, water|<hands on another's waist|looking down, arms up|behind another, grin
공명하는 수정|sound effects, sparkle|>hands on another's head|bent over, worried|covering own ears, kneeling
@broomrace|밤하늘 빗자루 경주|broom riding, full moon, city lights|witch hat, cape|witch, striped thighhighs
굴뚝 사이 급선회|chimney, motion blur|=racing|leaning forward, holding broom|looking back, grin
날아간 모자|wind, starry sky|<pulling another's clothes|reaching, floating hair|pulling, scared
한 자루로 귀환|silhouette, sunrise|>arms around waist|behind another, sleepy|holding broom, smile
@lotuslake|연꽃에 사는 요정|lotus, pond, fairy wings|$summer, flower wreath|$summer, anklet
잎사귀를 배 삼아|lily pad, dragonfly|=back-to-back|sitting, holding stick|kneeling, pointing
이슬 방울로 장난|bubble, water drop|>blowing|pursed lips, smirk|one eye closed, surprised
물 위에 그리는 원|ripples, moonlight|=dancing|barefoot, spinning|tiptoes, holding hands
@cometfall|혜성의 꼬리|comet, space, star trail|magical girl, cape|angel wings, ribbon
별빛을 따라 활공|light trail|=flying|outstretched arms, laughing|arms behind back, looking to the side
부서진 별을 받아|star (symbol), sparkle|>throwing|outstretched arm, excited|open hands, catching
공전하는 두 사람|planet, floating hair|=holding hands|upside-down, smile|arched back, closed eyes
@inkdoor|그림 속 바다|painting (object), picture frame, ocean|apron, beret|mermaid, pearl necklace
붓끝에서 흘러나온 파도|waves, paintbrush|<splashing|holding paintbrush, surprised|laughing, leaning forward
액자를 넘는 손|portal (object), bubble|>pulling|leaning back, holding hands|reaching, wet hair
물감이 된 꼬리|paint splatter, rainbow|>holding another's tail|kneeling, wide-eyed|lying, looking back
@phantomstage|유령 오페라 극장|theater, ghost, stage|$gala, elbow gloves|$gala, veil
커튼이 저절로 열릴 때|curtains, spotlight|<presenting another|standing, surprised|floating, bowing
건반 위의 유령|grand piano, musical note|<guiding hand|playing piano, sitting|behind another, closed eyes
막이 내린 뒤|audience, rose petals|=bowing|holding bouquet, smile|holding hands, floating hair
@foxgate|여우비 내리는 문|torii, rain, sunlight, shrine|fox ears, fox tail|miko, red hakama
꼬리에 감긴 발목|puddle, reflection|>tail around another's leg|looking back, smirk|tiptoes, surprised
여우 가면 뒤의 정체|fox mask|<adjusting mask|one eye closed, blush|reaching, looking at another
백 개의 문을 달려|lantern|>beckoning|running, looking back|skirt hold, chasing
@skycitadel|공중 도시의 다리|floating island, castle, bridge|capelet, boots|long dress, crown
바람을 타고 착지|feathers, cloud|>princess carry|flying, determined|arms around neck, closed eyes
두 탑의 결투|sword, sparks|=duel|holding sword, swinging|blocking, serious
끝이 사라진 다리|debris, fog|<grabbing another's arm|leaning forward, surprised|pulling, shouting
@booksea|책들이 헤엄치는 밤|floating book, underwater, light rays|frilled shirt, ribbon|robe, pendant
책장을 따라 잠수|fish, bubble|=swimming|reaching, floating hair|holding book, looking up
물속에서 읽는 주문|open book, magic circle|>guiding hand|pointing, glowing hand, serious|reading, own hands together
쏟아지는 글자|runes, sparkle|<hand on another's ear|closed eyes, smile|leaning forward, whispering
@phoenix|불사조의 둥지|phoenix, fire, mountain|feather hair ornament, dress|cape, gold trim
알을 감싼 두 손|egg, glowing|=hand to hand|cupping hands, looking down|kneeling, smile
불꽃을 가르는 도약|sparks, motion lines|>carrying person|jumping, clenched teeth|arms around neck, closed eyes
새벽을 여는 날개|sunrise, falling feathers|<wing hug|looking up, tears|wings, outstretched arms
@winterorb|스노볼 안의 마을|snow globe, miniature, winter|fur trim, capelet|scarf, mittens
유리벽에 쌓이는 눈|snowflakes, glass|=hand to hand|hand on glass, surprised|tiptoes, smile
누군가 흔든 세상|upside-down, snowing|>holding another's wrists|floating, worried|falling, laughing
#스포츠·취미|무대 밖의 연인
@volley|노을빛 배구 코트|beach volleyball, net, sunset|sports bikini, bikini shorts|one-piece swimsuit, halterneck
승리의 세리머니|volleyball|=hug|jumping, happy|smile, arms around neck
리본 매듭은 단단히|hair tie|<tying another's hair|sitting, looking back|holding hair tie, looking at another
쉬는 시간의 수건|towel|>hand on another's cheek|wiping sweat, smile|one eye closed, blush
둘만의 하이파이브|sparkle|=high five|jumping, happy|one eye closed, smile
모래 위의 내민 손|sand|>offering hand|looking down, smile|sitting, reaching
@tennis|테니스부의 여름|tennis court, sunlight|tennis uniform, sleeveless, visor cap|tank top, pleated skirt
라켓을 쥔 두 손|tennis racket|>guiding hand|behind another, smile|holding racket, blush
네트 너머의 비밀|net|>whispering in ear|leaning forward, smirk|surprised, blush
시합 전 행운의 매듭|tennis ball|<tying another's hair|holding ball, smile|holding hair tie, looking down
신발끈을 매어주며|bench, shoes|>adjusting another's clothes|kneeling, looking down|sitting, blush
시원한 캔으로 장난|soda can|>cheek poking|holding can, happy|one eye closed, surprised
@dance|발레리나의 연인|ballet, mirror, wooden floor|tutu, hair ribbon|tutu, off shoulder, lace trim
손을 잡고 회전|ballet slippers|=dancing|arm up, smile|tiptoes, closed eyes
거울 속 똑같은 포즈|reflection|=back-to-back|arm up, looking at another|arm up, looking back
박자를 놓쳐도|sunbeam|>hand on another's waist|looking at another, surprised|leaning back, blush
마지막 딥|spotlight|>hand on another's back|leaning forward, smile|leaning back, looking at another
토슈즈의 리본|ribbon|<adjusting another's clothes|sitting, smile|kneeling, looking down
@pottery|도예 공방의 연인|pottery, workshop, sunlight|tank top, apron|camisole, overalls
물레 위의 손|clay|>guiding hand|behind another, leaning forward|sitting, blush
흙 묻은 뺨|dirty face|>finger to another's cheek|smirk, one eye closed|pout, blush
같은 무늬의 컵|mug, heart|>giving|holding cup, happy|looking at another, smile
가마 앞 따뜻한 포옹|fire, glowing|>hug from behind|closed eyes, happy|looking back, blush
앞치마 끈을 다시|bow|<adjusting another's clothes|looking back, smile|looking down, blush
@band|밴드부의 첫사랑|stage, amplifier|$street|$street
기타 솔로는 등을 맞대고|electric guitar, bass guitar|=back-to-back|playing instrument, happy|playing instrument, smile
이어폰으로 듣는 데모곡|musical note|=shared earphones|closed eyes, smile|blush, looking at another
마지막 음을 맞추는 시선|microphone|=eye contact|singing, smile|singing, blush
둘이 쓴 첫 곡|sheet music, piano|>head on another's shoulder|sleepy, smile|holding pen, looking down
앙코르가 끝난 무대 뒤|spotlight, confetti|<patting back|holding microphone, tears|smile, leaning forward
@canvas|두 사람의 아틀리에|easel, window, paintbrush|$date, beret, apron|$summer, hair ribbon
풍경보다 예쁜 너|sunset|=looking at another|holding paintbrush, blush|sitting, smile
손을 포개 그린 선|paint|>guiding hand|smile, looking down|holding paintbrush, looking at another
너의 뺨에 그린 하트|heart on cheek|<drawing on another's face|one eye closed, blush|holding paintbrush, smirk
나란히 놓인 초상화|portrait (object)|=cheek-to-cheek|holding photo, happy|surprised, smile
커튼 뒤 두 사람의 그림자|wind, curtains, shadow|=facing another|holding paintbrush, blush|floating hair, smile
@icepair|빙판 위의 듀엣|figure skating, ice, spotlight|ice skates, frilled dress|ice skates, sleeveless dress
한 발로 그린 원|spinning|=holding hands|standing on one leg, leaning back|outstretched leg, smile
허리 위로 번쩍|sparkle|>lifting person|looking up, arms up|arched back, outstretched arms
마지막 회전 뒤|petals|<catching|falling, surprised|bent over, serious
@relay|육상 계주|running track, stadium|track uniform, dolphin shorts|race bib, tank top, gym shorts
바통은 뒤로|relay baton, motion blur|>giving|running, holding baton|running, arm behind back
골인 직전 어깨를 나란히|finish line|=racing|leaning forward, running|running, clenched teeth
메달 두 개를 모아|medal, confetti|=fist bump|biting, happy|grin, sweat
@streetball|야외 농구장|basketball court, basketball hoop|$active|$active
낮게 파고드는 돌파|basketball (object)|>dodging|dribbling (basketball), bent over, running|spread legs, outstretched arms
블록을 뛰어넘어|basketball|<blocking|jumping, holding ball|midair, arms up
후프에 닿을 만큼|sunset|>carrying person|standing, smile|sitting on shoulder, reaching
@ribbonsport|리듬체조 마루|rhythmic gymnastics, ribbon baton|frilled dress, hair bun|leotard, hair ribbon
리본으로 그린 궤도|light trail|=symmetrical pose|jumping, split|midair, arched back
허리를 맞대고 회전|spinning|=back-to-back|standing on one leg, arm up|outstretched arms, closed eyes
서로의 스트레칭 코치|gym|>assisted stretching|kneeling, looking down|sitting, bent over
@rollers|해 질 녘 롤러장|roller skates, neon lights|$active, knee pads|$active, striped socks
뒤로 달리며 이끌기|skating|>pulling|looking back, leaning forward|outstretched arms, nervous
한 발로 턴|dynamic pose|=pose imitation|balancing, grin|standing on one leg, one eye closed
미끄럼 끝에 엉덩방아|motion lines|<grabbing another's arm|falling, legs up|surprised, leaning back
@waterduel|분수대 물총 결투|fountain, water gun, summer|$active|$active
등 맞대고 세 걸음|sunlight|=back-to-back|holding water gun, smirk|closed eyes, counting
물줄기를 피해서|water, dynamic pose|>splashing|aiming, laughing|dodging, jumping
두 손 든 항복|rainbow, water drop|<pointing at another|kneeling, hands up|grin, leaning forward
@archers|들판의 양궁장|archery, grass, target|sleeveless, pleated skirt|archery shooting glove, ponytail
시위를 같이 당겨|bow (weapon), arrow (projectile)|>guiding hand|behind another, serious|holding bow (weapon), one eye closed
과녁보다 빛나는 순간|arrow (projectile)|=high five|jumping, laughing|arm up, smile
바람의 방향을 알려줘|wind, cloud|<hand on another's shoulder|aiming, floating hair|pointing to the side, looking up
@dojo|대련하는 아침|dojo, wooden floor, sunlight|karate gi, black belt|karate gi, ponytail
주먹을 맞대고 시작|fighting stance|=fist bump|serious, sweat|grin, raised fist
발끝을 피하는 순간|speed lines|>high kick|standing on one leg, determined|dodging, leaning back
넘어지기 전에 잡아|motion blur|<holding another's wrists|falling, surprised|kneeling, pulling
@pingpong|숙소의 탁구대|table tennis, table tennis paddle|$active|$active
스매시와 수비|table tennis ball, net|=rivalry|swinging, jumping|squatting, serious
책상 밑에서 찾은 공|table|=forehead-to-forehead|all fours, surprised|kneeling, blush
득점 대신 벌칙|marker, heart on cheek|>drawing on another's face|smirk, leaning forward|pout, crossed arms
@soccerduo|잔디 구장|soccer field, soccer ball|sleeveless shirt, gym shorts|dolphin shorts, jersey
가로채기 한 발 전|grass, motion blur|>chasing|running, reaching|kicking, looking back
골대를 지켜라|net|<blocking|flying kick, midair|jumping, outstretched arms
골 세리머니|confetti|>piggyback|running, laughing|fist pump, happy
@ropejump|공터의 줄넘기|jump rope, playground|$active|$active
첫 박자를 맞춰|sneakers|=symmetrical pose|jumping, knees up, grin|jumping, legs together, surprised
엇갈리는 그림자|shadow, sunset|=side-by-side|midair, looking down|jumping, looking at another
발에 걸린 줄|rope, grass|>holding another's leg|kneeling, looking down|balancing, standing on one leg
@boardwalk|스케이트보드 공원|skateboard, graffiti|$active|$active
처음 올라선 보드|skateboarding|<hands on another's shoulders|balancing, outstretched arms|walking, smile
난간 위 점프|railing|>taking picture|squatting, holding camera|jumping, knees up
번갈아 타기|concrete|>offering hand|holding skateboard, leaning forward|sitting, arm up
@badminton|강둑의 배드민턴|badminton, river, blue sky|$active|$active
높이 뜬 셔틀콕|shuttlecock|=side-by-side|looking up, holding racket, tiptoes|jumping, swinging
둘 다 내 공|badminton racket, motion lines|=bumping|running, surprised|leaning forward, closed eyes
풀숲에 빠진 셔틀콕|bush|<pulling another's clothes|bent over, reaching|pulling, worried
@strikes|볼링장의 내기|bowling alley, bowling pin|$active|$active
첫 투구의 발끝|bowling ball|<cheering|throwing, standing on one leg|hands up, open mouth
스트라이크 기념 회전|bowling, motion blur|=dancing|spinning, grin|holding hands, laughing
점수판 앞에서|scoreboard, heart|=heart arms duo|arm up, one eye closed|leaning to the side, blush
@snowplay|눈밭의 추격전|snowball fight, winter, park|capelet, boots|scarf, pleated skirt
첫눈 뭉치를 던져|snowball|>throwing|running, laughing|dodging, surprised
눈사람 뒤 기습|snowman|<hiding behind another|looking back, nervous|holding snowball, smirk
눈 위에 천사 둘|snow|=heads together|on back, spread arms|lying, hands up
@aerial|공중 곡예의 밤|circus, spotlight, rope|frilled leotard, pantyhose|leotard, sash
허공에서 손을 낚아채|acrobatics|>catching|upside-down, reaching|midair, arm up
두 사람의 균형점|balancing|<lifting person|outstretched arms, split|standing, arms up
공중에서 잠깐|curtains, backlighting|=kiss|upside-down, closed eyes|standing, blush
@boxingpair|링 위의 약속|boxing ring, boxing gloves|tank top, boxing shorts|sports bra, dolphin shorts
가드를 올려|boxing, motion lines|>punching|leaning forward, clenched teeth|blocking, serious
종이 울린 뒤|sweat, towel|<arm on another's shoulder|sitting, exhausted|smile, leaning forward
`;
  for (const line of source.trim().split('\n')) {
    if (line.startsWith('#')) {
      const [key,label] = line.slice(1).split('|');
      group = key;
      groups.push(key);
      labels[key] = label;
    } else if (line.startsWith('@')) {
      setting = line.slice(1).split('|');
      index = 0;
    } else {
      const [key, location, settingTags, outfitA, outfitB] = setting;
      const [title, details, action, a, b] = line.split('|');
      const [sideA, sideB] = sides[action[0]], tag = '#' + action.slice(1);
      rows.push({
        id:key + '-' + index, group, title:location + ' · ' + title,
        scene:['yuri', settingTags, details].join(', '),
        a:[NAIThemeWardrobe.resolve(outfitA,key,index,0), sideA + tag, a].join(', '),
        b:[NAIThemeWardrobe.resolve(outfitB,key,index,1), sideB + tag, b].join(', ')
      });
      index++;
    }
  }
  window.NAIDuoCatalog = {groups, labels, rows};
}());
