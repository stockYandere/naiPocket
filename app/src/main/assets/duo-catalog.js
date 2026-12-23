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
// title|props and framing|>A initiates / <B initiates / =both|A details|B details
// https://docs.novelai.net/en/image/multiplecharacters/#action-tags
(function () {
  'use strict';
  const groups = [], rows = [], labels = {};
  const sides = {'>':['source','target'], '<':['target','source'], '=':['mutual','mutual']};
  let group, setting, index;
  const source = `
#일상·친구|둘만의 일상
@bake|딸기 베이킹|kitchen, sunlight|frilled apron, puffy sleeves|apron, sweater
첫 딸기는 네게|strawberry, upper body|>feeding|holding fork, smile|open mouth, blush
볼에 묻은 생크림|whipped cream, close-up|>hand on another's cheek|leaning forward, smile|food on face, one eye closed, blush
오븐 앞 백허그|cookie, dutch angle|<hug from behind|oven mitts, looking back|closed eyes, happy
마지막 한 개는 네게|chocolate, upper body|>offering hand|holding pocky, smile|reaching, shy
포크를 든 채 멈칫|strawberry cake, from side|<looking at another|holding fork, looking down|head rest, smile
@shop|커플룩 피팅|shop, mirror|pleated skirt, blouse|sweater dress, beret
거울 속 커플 사진|matching outfits, from below|=cheek-to-cheek|holding phone, one eye closed|leaning forward, v
넥 리본을 매주다|ribbon, from side|>adjusting another's clothes|looking at another, leaning forward|looking up, blush
같은 반지를 낀 손|ring, from side|=interlocked fingers|looking down, smile|blush, looking at another
커튼 사이로 손만|curtains, from side|<sleeve grab|looking back, surprised|curtain grab, blush
베레모를 씌워주며|reflection, upper body|<dressing another|head tilt, shy|arm up, smile
@home|늦잠 잔 일요일|living room, couch|oversized shirt, shorts|cardigan, frilled skirt
햇살 속 무릎베개|sunbeam, from side|>lap pillow|sitting, looking down, smile|lying, sleeping
소파에서 담요 하나|blanket, dutch angle|<head on another's shoulder|smile, looking at another|closed eyes, blush
잠을 깨우지 않도록|pillow, from above|>adjusting another's hair|leaning forward, smile|sleeping
고양이도 모르는 비밀|cat, dutch angle|>whispering in ear|hand up, smirk|blush, one eye closed
창문에 비친 우리|window, reflection, cowboy shot|=hug|looking back, blush|closed eyes, smile
@flowers|연인의 꽃집|flower shop, flower|floral dress, straw hat|lace trim, apron
장미 한 송이로 고백|red rose, from side|>giving|holding flower, nervous|hand on own chest, blush
귓가에 데이지|daisy, from side|>adjusting another's hair|smile, leaning forward|hair flower, closed eyes
꽃다발 위로 마주친 눈|bouquet, upper body|=eye contact|holding bouquet, shy|head tilt, smile
꽃잎 사이의 이마|petals, close-up|=forehead-to-forehead|closed eyes, smile|blush, looking at another
화관을 다듬는 손|flower wreath, upper body|<hand on another's head|closed eyes, smile|arm up, looking at another
@market|벚꽃길 데이트|cherry blossoms, outdoors|sundress, frills|long skirt, off-shoulder sweater
딸기 사탕 한입|strawberry, candy, upper body|>feeding|holding food, one eye closed|open mouth, blush
바람에 날린 꽃잎|wind, petals, from above|<hand in another's hair|floating hair, blush|smile, looking at another
그늘 아래 손깍지|dappled sunlight, dutch angle|=interlocked fingers|walking, looking at another|walking, blush
흩날리는 약속|pink flower, cowboy shot|=pinky swear|smile, blush|looking at another, smirk
벚꽃비 속 깜짝 안기|falling petals, full body|>princess carry|smile, looking at another|arms around neck, surprised
@rain|비 오는 귀갓길|rain, street, puddle|raincoat, pleated skirt|cardigan, plaid skirt
우산 하나 어깨 둘|reflection, cowboy shot|=shared umbrella|holding umbrella, looking at another|blush, looking up
젖은 앞머리를 넘기며|wet, from side|<adjusting another's hair|wet hair, one eye closed|smile, leaning forward
비가 그쳐도 처마 아래|shop, water drop, from side|=side-by-side|looking up, hands in pockets|sideways glance, blush
빗속으로 달려|splashing, from below|>grabbing another's hand|running, looking back, happy|running, surprised
네온빛 우산 아래|neon lights, umbrella, profile|=kiss|holding umbrella, closed eyes|tiptoes, closed eyes
@books|오래된 책방|bookshelf, book|long dress, frilled sleeves|pinafore dress, blouse
책장 사이에 갇혀|light particles, from below|>kabedon|arm up, smirk|against wall, flustered
같은 페이지에 닿은 손|open book, upper body|<hand on another's hand|looking down, blush|looking at another, smile
책 너머로 한 번 더|covering face, upper body|>looking at another|holding book, sideways glance|reading, smile
시 한 줄을 귓가에|window shadow, dutch angle|>whispering in ear|holding book, smile|closed eyes, blush
사다리에서 내 품으로|ladder, cowboy shot|>princess carry|looking up, surprised|arms around neck, blush
@laundry|흰 시트 사이|rooftop, clothesline|white dress, straw hat|sleeveless dress, hair ribbon
시트가 걷힌 순간|white background, wind, upper body|=looking at another|sheet grab, surprised|floating hair, shy
하얀 천 너머 누구게|blue sky, cowboy shot|<covering another's eyes|open mouth, smile|smirk, leaning forward
햇살 속 겹친 그림자|backlighting, shadow, profile|=back-to-back|looking up, smile|closed eyes, blush
도망치지 마|laundry, from side|>sleeve grab|reaching, blush|looking back, surprised
높이 안아 올려|cloud, sunlight, upper body|>waist hug|looking up, smile|arms around neck, happy
@salon|거울 앞 단장|mirror, dressing room|sweater dress, earrings|blouse, pencil skirt
아침마다 머리 빗기|hair brush, upper body|>brushing another's hair|holding hair brush, smile|sitting, closed eyes
뒷목에 묶어준 리본|hair ribbon, from above|<tying another's hair|sitting, blush|holding hair tie, looking down
립스틱을 발라주다가|lipstick, upper body|>hand on another's chin|makeup, leaning forward|parted lips, blush
목걸이를 채워주며|necklace, from above|<adjusting another's clothes|holding own hair, looking back|behind another, smile
거울 속에서만 솔직하게|reflection, from side|<behind another|looking at mirror, blush|looking at another, smile
@diner|한밤의 아이스크림 가게|cafe, ice cream, night|denim jacket, skirt|hoodie, shorts
체리는 네 몫|cherry, cowboy shot|>feeding|holding spoon, smile|open mouth, looking at another
빨대 두 개와 한 잔|milkshake, drinking straw, dutch angle|=looking at another|drinking, blush|drinking, smirk
입가의 아이스크림|ice cream cone, cowboy shot|<finger to another's cheek|food on face, pout|one eye closed, smile
마감 직전의 고백|neon lights, confession, from side|=holding hands|looking down, nervous|blush, smile
창가에 나란히|window, city lights, from side|>head on another's shoulder|closed eyes, happy|holding ice cream, smile
@movein|첫 이삿날|cardboard box, indoors|overalls, t-shirt|off shoulder, jeans
상자 뒤에서 불쑥|open box, from above|>reaching towards another|arms up, grin|sitting, on floor, surprised
가구를 밀다가|couch, full body|=pushing|leaning forward, sweat|bent over, laughing
바닥에서 첫 저녁|pizza, sunset, wide shot|=back-to-back|crossed legs, eating|knees up, holding can
@nightmart|새벽 편의점|convenience store, night|hoodie, short shorts|cardigan, long skirt
마지막 도시락 쟁탈전|bento, shelf, fisheye|=tug of war|pulling, pout|leaning back, grin
천 원짜리 꽃다발|lollipop, counter, profile|>offering hand|holding candy, one eye closed|hand over own mouth, blush
통유리 앞 라면|cup ramen, window, from behind|=side-by-side|holding chopsticks, looking back|eating, steam
@plantcare|베란다 텃밭|balcony, potted plant|sun hat, sundress|apron, sleeves rolled up
물뿌리개 습격|watering can, water drop, dutch angle|>pouring onto another|laughing, leaning forward|squatting, surprised
처음 열린 토마토|tomato, leaf, close-up|=heads together|pointing, excited|holding fruit, blush
덩굴 위로 손 뻗기|vines, sunlight, from below|<hands on another's waist|tiptoes, arm up|standing, looking up
@records|중고 음반 가게|record, shop|beret, striped shirt|denim jacket, skirt
같은 음반을 고른 날|shelf, hand focus|=index fingers together|reaching, blush|reaching, surprised
헤드폰 너머의 박자|headphones, musical note, full body|=pose imitation|hand on own hip, singing|pointing up, dancing
재킷으로 반만 가린 얼굴|covered mouth, close-up|<pointing at another|sideways glance, shy|laughing, closed eyes
@pup|강아지 산책 당번|park, dog, leash|track jacket, leggings|hoodie, pleated skirt
강아지보다 먼저 달려|dirt road, motion blur, from side|>chasing|running, outstretched arm|running, looking back
벤치 아래 도망자|bench, from below|=heads together|kneeling, looking down|all fours, surprised
풀밭에 그대로 벌러덩|grass, autumn leaves, from above|>head on another's stomach|on back, laughing|lying, hand on own face
@sewing|옷 수선실|sewing machine, thread|pinafore dress, blouse|dress, sash
등 뒤에서 허리 치수|tape measure, from behind|>hands on another's hips|kneeling, concentrating|outstretched arms, looking back
소매 끝에 꽂은 핀|needle, fabric, hand focus|<holding another's wrist|spread fingers, nervous|bent over, closed mouth
한 뼘 긴 치맛단|frills, mirror, full body|>adjusting another's clothes|sitting, on floor, looking up|skirt hold, embarrassed
@vending|자판기 불빛 아래|vending machine, night, alley|hoodie, shorts|knit sweater, jeans
동전이 굴러간 쪽|coin, pavement, perspective|>hand on another's back|leaning forward, pointing|crawling, searching
차가운 캔으로 복수|can, condensation, close-up|<hand on another's neck|surprised, wide-eyed|holding can, smirk
한 모금 바꿔 마시기|soda bottle, city lights, profile|=indirect kiss|drinking, closed eyes|holding bottle, blush
@supermarket|주말 장보기|supermarket, shopping cart|turtleneck, long skirt|shirt, high-waist shorts
카트로 코너 돌기|motion lines, fisheye|>pushing|running, grin|sitting, arms up
양손에 수박|watermelon, fruit, from above|<hands on another's arms|holding fruit, struggling|reaching, worried
장바구니 한쪽씩|shopping bag, sunset, from behind|=walking|looking to the side, smile|looking down, blush
@deskjob|야근이 끝난 사무실|office, computer, night|office lady, pencil skirt|blouse, vest
의자를 빙글|office chair, spinning, from above|>pushing|bent over, laughing|sitting, outstretched arms
책상에 엎드린 잠꾸러기|desk, coffee mug, profile|<waking another|sleeping on desk, sleepy|holding cup, leaning forward
기획안이 통과된 순간|flying paper, window, wide shot|=fist bump|standing, cheering|jumping, closed eyes
@bathdog|욕실의 강아지 세탁소|bathroom, dog, soap bubbles|sleeves rolled up, shorts|ponytail, t-shirt
거품 수염이 똑같아|bathtub, foam, close-up|=pose imitation|pout, hands on own hips|puffy cheeks, one eye closed
물 털기 삼 초 전|splashing, water, from side|>protecting|kneeling, outstretched arms|squatting, closed eyes
수건 두 장의 구조대|towel, wet hair, from above|<drying hair|sitting, holding animal|leaning forward, smile
@cleanup|대청소 소동|living room, cleaning|bandana, apron|tank top, overalls
빗자루로 록 콘서트|broom, sparkle, from below|=singing|leaning back, holding broom, grin|kneeling, open mouth
마룻바닥 닦기 시합|wooden floor, cloth, vanishing point|=racing|all fours, determined|bent over, looking to the side
먼지투성이 휴식|dust, sunlight, from above|=back-to-back|sitting, stretching|sitting, sleeping
@puzzle|거실의 게임 대결|television, game controller|oversized shirt, thighhighs|sweater, shorts
마지막 한 판|split screen, lightning, close-up|=rivalry|leaning forward, clenched teeth|holding controller, serious
반칙이야|cushion, dutch angle|>covering another's eyes|behind another, smirk|sitting, surprised
승자에게 왕관을|crown, couch, from below|<hands on another's head|arms up, smug|standing, pout
@brunch|작은 식탁의 브런치|table, pancake stack, morning|frilled dress, hairband|cardigan, ribbon
시럽이 넘치기 직전|honey, plate, from above|>holding another's wrist|leaning forward, surprised|pouring, looking down
빵 한 조각의 줄다리기|toast, crumbs, profile|=sharing food|biting, narrowed eyes|leaning forward, blush
설거지 순서 정하기|sink, dishes, cowboy shot|=rock paper scissors|raised fist, grin|v, surprised
@busride|출근길 버스|bus interior, morning|trench coat, scarf|jacket, shoulder bag
급정거를 버티는 팔|holding strap, motion blur, dutch angle|>catching|arm up, frown|falling, surprised
뒷자리의 음악|earbuds, window, reflection, from above|=shared earphones|looking outside, hand on own chin|closed eyes, humming
하차 벨까지 한 뼘|buttons, outstretched arm, from below|<hand on another's arm|tiptoes, reaching|looking up, blush
@postbox|골목 우체통|mailbox (incoming mail), brick wall|beret, coat|duffel coat, mittens
서로에게 쓴 편지|envelope, snow, profile|>giving|holding letter, shy|outstretched arms, happy
우표 붙인 손끝|postage stamp, letter, hand focus|<guiding hand|looking down, smile|pointing, leaning forward
답장을 기다리다|lamppost, snowing, silhouette, profile|=kiss|tiptoes, closed eyes|leaning forward, blush
@roofblanket|옥상 이불 말리기|rooftop, clothesline, blue sky|sleeveless dress|blouse, capri pants
이불을 털자 쏟아진 햇빛|blanket, wind, wide shot|=pulling|leaning back, smile|arms up, floating hair
시트 너머 그림자놀이|curtains, shadow, backlighting, full body|=heart arms duo|arm up, tiptoes|standing, looking up
바람에 풀린 머리핀|hairclip, close-up|>hand on another's ear|arm up, grin|one eye closed, pout
@jazzbar|골목의 재즈 바|bar (place), piano, dim lighting|black dress, earrings|waistcoat, bowtie
피아노 옆의 건배|wine glass, bokeh, profile|=toasting (gesture)|arm up, smile|holding cup, blush
한 곡만 더|microphone, spotlight, from behind|>beckoning|singing, looking back|standing, shy
#데이트·백합|첫 데이트
@cafe|창가 데이트|cafe, window, sunlight|lace trim, blouse|off-shoulder sweater, skirt
포크 끝의 딸기|strawberry shortcake, upper body|>feeding|holding fork, smile|open mouth, blush
커피 잔 뒤의 손깍지|coffee mug, upper body|=interlocked fingers|sitting, looking at another|sitting, looking to the side, blush
라테 위의 하트|latte art, from above|=heart hands duo|one eye closed, smile|looking at another, happy
같은 빨대 앞에서|drinking straw, dutch angle|<looking at another|drinking, blush|smile, leaning on table
입가에 크림이 남았어|cream, from above|<hand on another's cheek|food on face, surprised|leaning forward, smile
@wheel|관람차 꼭대기|ferris wheel, cityscape|beret, frilled dress|trench coat, skirt
도시 위의 첫 입맞춤|night, city lights, profile|=kiss|closed eyes, leaning forward|blush, closed eyes
유리에 비친 눈맞춤|reflection, window, from below|=looking at another|blush, sitting|smile, sitting
무서우면 안아도 돼|building, sky, from side|>arm hug|closed eyes, flustered|smile, looking down
정상에서 건넨 편지|sunset, love letter, from side|<giving|hand on own chest, surprised|holding letter, shy
불꽃이 터질 때|fireworks, close-up|>kissing forehead|leaning forward, closed eyes|looking up, blush
@festival|여름 축제|festival, paper lantern, night|floral print, yukata|yukata, hair flower
사과사탕을 건네는 사이|candy apple, from side|>hand on another's hand|holding food, nervous|looking down, blush
불꽃보다 가까이|fireworks, upper body|>whispering in ear|smirk, leaning forward|surprised, blush
소매 끝을 놓지 마|crowd, upper body|>sleeve grab|nervous, reaching|looking back, smile
금붕어 너머로|goldfish, plastic bag, close-up|=forehead-to-forehead|closed eyes, happy|looking at another, smile
가면을 조금만 내려|fox mask, profile|=eye contact|holding mask, smile|head tilt, blush
@picnic|들꽃 피크닉|flower field, picnic|straw hat, sundress|puffy sleeves, overalls
나만의 여왕님|flower wreath, cowboy shot|<dressing another|hair flower, happy|looking at another, arm up
풀잎 베개|grass, dappled sunlight, from side|>lap pillow|looking down, sitting|lying, closed eyes
나비가 앉은 뺨|butterfly, upper body|>finger to another's cheek|smile, looking at another|one eye closed, surprised
도시락 속 하트|bento, heart-shaped food, from side|<feeding|open mouth, one eye closed|chopsticks, smile
풀꽃 반지의 약속|ring, white flower, from side|>hand on another's hand|kneeling, looking down|blush, smile
@snow|첫눈 내린 거리|snow, snowing, street|duffel coat, mittens|fur-trimmed coat, earmuffs
목도리 속 두 얼굴|red scarf, upper body|=shared scarf|smile, looking at another|blush, closed eyes
찬 손을 네 볼에|cold, breath, upper body|>hands on another's cheeks|smirk, smile|surprised, blush
눈 위의 발자국|footprints, from below|<piggyback|arms around neck, happy|looking back, smile
앞머리에 앉은 눈송이|snowflakes, upper body|>adjusting another's hair|gloves, smile|one eye closed, blush
가로등 아래의 첫눈|lamppost, night, from above|=hug|tears, smile|closed eyes, arms around waist
@oceanarium|푸른 수족관|aquarium, blue theme|sailor dress, neck ribbon|sleeveless dress, shawl
가오리가 지나갈 때|manta ray, dutch angle|<holding another's arm|pointing, looking up|happy, looking up
해파리빛 셀카|jellyfish, selfie, upper body|=cheek-to-cheek|holding phone, smile|one eye closed, v
푸른 물결 뒤에서|fish, caustics, from side|>hug from behind|closed eyes, smile|looking back, blush
유리 너머와 손바닥|glass, reflection, cowboy shot|>hand on another's hand|spread fingers, looking down|smile, looking at another
유리에만 닿은 손|bubble, glass, from side|=reaching towards another|spread fingers, looking up|open hand, smile
@platform|막차와 재회|train station, train|long coat, scarf|cardigan, pleated skirt
기다렸던 품|motion blur, from side, full body|=hug|running, crying|arms around neck, happy
첫차의 러브레터|sunrise, love letter, upper body|>giving|holding letter, blush|surprised, reaching
캐리어를 두고 달려와|suitcase, full body|<princess carry|arms around neck, tears|smile, closed eyes
차창 양쪽의 손|window, reflection, from above, full body|=reaching towards another|open hand, tears|open hand, blush
마지막 열차를 보내고|night, train station platform, upper body|>hug from behind|crying, closed eyes|looking back, surprised
@nightwalk|강변 달빛|river, night, moonlight|shawl, long dress|jacket, skirt
난간 옆 어깨|railing, from above|>head on another's shoulder|closed eyes, smile|looking at another, blush
둘만의 왈츠|bridge, city lights, full body|=dancing|holding hands, smile|smile, looking at another
한 쪽씩 나눠 들은 노래|smartphone, cowboy shot|=shared earphones|holding phone, looking down|closed eyes, happy
반쪽 하트가 만날 때|full moon, from side|=heart hands duo|looking at another, happy|one eye closed, blush
내 재킷을 걸쳐줄게|wind, from side|<adjusting another's clothes|clothes grab, surprised|smile, leaning forward
@cinema|비밀 영화관|movie theater, dark|ribbed sweater, skirt|hoodie, hairclip
팝콘 속에서 닿은 손|popcorn, from side|>hand on another's hand|looking down, blush|surprised, looking at another
무서운 장면이 좋아|chair, from side|<arm on another's shoulder|closed eyes, flustered|smile, looking at another
결말보다 네 대답|projector, light rays, upper body|>whispering in ear|leaning forward, looking at another|hand over own mouth, blush
울어도 괜찮아|handkerchief, upper body|<hand on another's cheek|streaming tears|wiping tears, smile
불이 켜지기 직전|backlighting, upper body|<holding another's wrist|looking down, nervous|sideways glance, blush
@garden|장미 정원|garden, rose, arch|lace dress, gloves|layered dress, pearl necklace
등 뒤의 장미|red rose, dutch angle|>giving|holding flower, smile|surprised, blush
춤을 청하는 장갑|petals, from above|>offering hand|bowing, smile|reaching, looking down
장미꽃 왈츠|fountain, full body|=dancing|leaning forward, looking at another|dress lift, smile
벨벳 상자 속 약속|ring box, marriage proposal, cowboy shot|>offering hand|kneeling, nervous|hands on own cheeks, tears
장미 덩굴 아래|vines, moonlight, from side|=interlocked fingers|looking at another, smile|looking at another, blush
#장난·코믹|장난과 설렘
@pajama|별빛 파자마|pajamas, bedroom|polka dot, frills|striped pajamas, nightcap
베개 싸움 뒤의 휴전|pillow, feathers, profile|=forehead-to-forehead|closed eyes, happy|puffy cheeks, pout
자는 줄 알았는데|blanket, upper body|<looking at another|one eye closed, smile|leaning forward, embarrassed
내 인형도 질투해|teddy bear, from side|>arm hug|pout, looking at another|hugging object, surprised
별을 세다 잠들어|starry sky, window, upper body|>head on another's shoulder|sleeping|looking down, smile
아침을 조금만 미뤄|alarm clock, bed, upper body|<hug from behind|reaching, sleepy|closed eyes, pout
@arcade|게임센터 데이트|arcade, neon lights|cropped jacket, miniskirt|hoodie, hair bow
인형보다 네가 좋아|toy, stuffed toy, from above|>hug|happy, arms around neck|holding stuffed toy, surprised
댄스 게임의 마지막 포즈|music, full body|=dancing|smile, arm up|one eye closed, happy
승자의 소원은 귓속말|game controller, from side|<whispering in ear|holding controller, surprised|smirk, leaning forward
집중 못 하게 귓속말|video game, dutch angle|>whispering in ear|smirk, leaning forward|flustered, pout
내가 뽑은 토끼|stuffed rabbit, cowboy shot|>giving|happy, holding stuffed toy|sparkling eyes, reaching
@photo|네 컷 사진|photo (object), pink background|sailor collar, pleated skirt|sweater dress, heart earrings
토끼 귀 대신 반쪽 하트|rabbit ears, from side|=heart hands duo|one eye closed, smile|blush, pout
볼 늘리기|heart, from side|>cheek pinching|smirk, happy|puffy cheeks, one eye closed
눈을 가린 채 찰칵|lens flare, upper body|<covering another's eyes|open mouth, surprised|one eye closed, happy
셔터보다 먼저 웃은 쪽|camera, profile|=looking at another|surprised, blush|laughing, head tilt
인화지 가득 두 볼|selfie, heart background, cowboy shot|=cheek-to-cheek|pout, blush|one eye closed, smile
@camp|별을 보러 간 밤|camping, tent, starry sky|hoodie, shorts|poncho, hair ribbon
마시멜로를 식혀서|marshmallow, campfire, upper body|>feeding|blowing, smile|open mouth, happy
무서운 이야기는 핑계|flashlight, dutch angle|>hiding behind another|tears, pout|looking back, smirk
별똥별이 떨어질 때|shooting star, dutch angle|=pinky swear|closed eyes, smile|looking up, blush
담요를 둘이서|blanket, from side|<arms around waist|holding cup, blush|closed eyes, smile
반딧불에 비친 옆얼굴|fireflies, from above|>looking at another|head rest, smile|open hand, looking up
@sweets|발렌타인 공방|valentine, chocolate|frilled apron, hair ribbon|heart apron, blouse
하트 상자를 받아줘|heart-shaped box, cowboy shot|>giving|holding gift, nervous|tears, happy
마지막 초콜릿은 반씩|heart-shaped chocolate, upper body|=sharing food|holding chocolate, blush|leaning forward, looking at another
초콜릿 묻은 코|food on face, from side|<cheek poking|pout, one eye closed|smirk, happy
한 상자에 모인 손끝|pocky, from above|=reaching towards another|holding pocky, surprised|blush, open hand
선물에 묶인 리본|gift box, from side|<hand on another's wrist|holding gift, looking down|ribbon, smile
@wind|바람 부는 언덕|hill, wind, grass|sundress, sun hat|long skirt, blouse
날아가기 전 붙잡은 건|hat, from above, full body|>grabbing another's arm|holding hat, surprised|looking back, floating hair
휘날리는 머리카락|sunset, upper body|<hand in another's hair|closed eyes, blush|smile, looking at another
비눗방울 너머|soap bubbles, upper body|=looking at another|blowing bubbles, happy|smile, open hand
손을 놓으면 날아갈까|blue sky, cloud, full body|=holding hands|running, looking back|running, happy
꽃바람에 눈을 감으면|petals, backlighting, cowboy shot|>hand on another's shoulder|looking at another, smile|closed eyes, floating hair
@catroom|고양이 카페|cat, cafe|cat ears, cardigan|cat ear headphones, hoodie
나도 쓰다듬어 줘|cat paw, from side|>headpat|smile, looking down|closed eyes, pout
고양이보다 네 무릎|couch, from above|>lap pillow|sitting, smirk|lying on lap, blush
고양이 흉내 내다|paw pose, dutch angle|=cheek-to-cheek|one eye closed, open mouth|blush, smile
리본을 매어 줄게|bell, neck ribbon, from side|<adjusting another's clothes|looking up, blush|leaning forward, smile
낮잠 방해 금지|sleeping animal, window, upper body|>finger to another's mouth|shushing, looking at another|surprised, one eye closed
@magicshow|마술사의 연인|stage, spotlight, playing card|top hat, tailcoat|frilled dress, bowtie
눈을 뜨면 장미 한 송이|rose, upper body|>covering another's eyes|holding flower, smirk|closed eyes, smile
카드가 쏟아진 순간|confetti, from above, full body|>princess carry|smile, looking back|arms around neck, surprised
끝없이 이어진 붉은 실|thread, dutch angle|=interlocked fingers|looking down, nervous|smile, blush
귀 뒤의 하트|heart-shaped chocolate, from side|>hand on another's ear|smirk, holding chocolate|surprised, blush
연막 뒤에서만 손깍지|smoke, star (symbol), upper body|=interlocked fingers|holding hat, looking ahead|looking to the side, blush
#질투·갈등·얀데레|애틋한 재회
@message|마지막 메시지|rooftop, city lights, night|hooded jacket, skirt|coat, plaid scarf
답장 대신 찾아왔어|smartphone, cowboy shot|<hug from behind|holding phone, surprised|closed eyes, tears
전화 너머 들리던 울음|cellphone, from side|>hands on another's cheeks|looking at another, tears|crying, open mouth
떨리는 손을 덮고|railing, from side|>hand on another's hand|smile, looking down|trembling, blush
화면 속 그 애는 누구야|cityscape, upper body|<sleeve grab|holding phone, looking back|pout, blush
새벽의 화해|wind, from above|=forehead-to-forehead|tears, closed eyes|smile, closed eyes
@alley|비에 젖은 고백|rain, alley, neon lights|trench coat, skirt|sweater, plaid skirt
떠나는 소매를 붙잡고|puddle, upper body|>sleeve grab|reaching, tears|looking back, surprised
우산을 놓친 순간|umbrella, upper body|=hug|wet hair, closed eyes|crying, arms around neck
빗물인지 눈물인지|wet hair, from above|<hand on another's face|tears, parted lips|wiping tears, looking at another
벽 앞에서 솔직하게|brick wall, full body|>kabedon|wet, smile|against wall, blush
택시 대신 네 품으로|car, light rays, cowboy shot|<grabbing another's hand|running, happy|running, looking back
@locket|다락방의 약속|indoors, wooden floor, sunbeam|pinafore dress, lace trim|sweater, skirt
같은 펜던트|locket, close-up|=looking at another|holding necklace, tears|hand on own chest, smile
어릴 적 사진 한 장|photo (object), cowboy shot|>head on another's shoulder|closed eyes, smile|holding photo, blush
되찾은 반지|wedding ring, from side|<hand on another's hand|looking down, tears|kneeling, smile
풀렸던 리본을 다시|red ribbon, from side|>tying another's hair|smile, looking down|sitting, tears
먼지 빛 속의 첫 키스|light particles, from above|=kiss|leaning forward, closed eyes|closed eyes, tears
@quiet|장미 향 찻집|tea, teacup, window|gothic lolita, dress, lace trim|long dress, brooch
식어 가는 홍차|rain, cowboy shot|>reaching towards another|nervous, reaching|looking to the side, tears
잊지 못한 손길|table, upper body|<hand on another's hand|holding cup, surprised|leaning forward, blush
메마른 볼에 흐른 눈물|white rose, upper body|>hand on another's cheek|handkerchief, smile|closed eyes, tears
시선 피하지 마|sunset, from above|<hand on another's chin|looking to the side, blush|leaning forward, looking at another
사과보다 달콤한 한 입|macaron, dutch angle|>feeding|smile, holding food|pout, open mouth
@curtain|라이벌의 커튼콜|backstage, curtains|idol clothes, frills|idol clothes, gloves
왕관은 너에게|tiara, cowboy shot|>dressing another|smile, tears|surprised, hand on own chest
무대에 오르기 직전|spotlight, close-up|=forehead-to-forehead|closed eyes, nervous|smile, blush
꽃다발에 숨긴 진심|bouquet, cowboy shot|>giving|holding bouquet, shy|tears, smile
나만 봐 달라는 부탁|microphone, from side|>holding another's wrist|blush, looking at another|looking back, surprised
떨림이 멎을 때까지|stage lights, from side|=interlocked fingers|trembling, looking down|looking at another, smile
@stairs|석양의 계단참|stairs, sunset, window shadow|blouse, plaid skirt|cardigan, neck ribbon
한 계단 위에서 돌아보다|railing, from below|<sleeve grab|looking back, parted lips|looking up, tears
먼저 내민 손|sunbeam, upper body|<offering hand|sitting on stairs, tears|standing, smile
그냥 지나치지 마|motion blur, from above, full body|>grabbing another's arm|flustered, reaching|looking back, blush
쪽지로는 못 한 말|love letter, upper body|>whispering in ear|holding letter, blush|flustered, parted lips
뒤돌아본 순간|backlighting, from above, full body|=imminent hug|looking back, tears|outstretched arms, reaching
@ribbon|운명의 붉은 실|string of fate, red ribbon|black dress, choker|white dress, lace trim
새끼손가락 끝의 인연|floating hair, dutch angle|=pinky swear|looking up, smile|looking down, blush
실을 따라간 끝|mirror, reflection, cowboy shot|=looking at another|surprised, open hand|blush, tears
끊어지지 않는 매듭|rose petals, from side|=interlocked fingers|closed eyes, tears|smile, looking at another
눈을 가려도 알아|blindfold, from side|<hand on another's cheek|closed eyes, blush|leaning forward, looking at another
두 세계의 경계|broken glass, wide shot|=reaching towards another|crying, open hand|floating hair, parted lips
@farewell|파도 앞에서|ocean, waves, twilight|long dress, shawl|blouse, long skirt
돌려주지 못한 반지|ring, from side|>hand on another's wrist|tears, looking at another|looking down, blush
마지막 한 걸음|footprints, upper body|<sleeve grab|looking back, parted lips|reaching, crying
편지가 날아가도|flying paper, upper body|>hug from behind|closed eyes, tears|tears, looking back
놓지 못한 소맷자락|wind, petals, upper body|>pulling another's clothes|looking down, tears|looking back, sad
늦지 않은 포옹|splashing, dutch angle|>hug|tears, reaching|surprised, outstretched arms
#학교·방과 후|방과 후 고백
@class|둘만 남은 교실|classroom, sunset|school uniform, neck ribbon|school uniform, cardigan
책상 밑의 비밀|school desk, from above|=interlocked fingers|sitting, looking to the side|sitting, blush
칠판 앞 고백|chalkboard, confession, dutch angle|>giving|love letter, nervous|flustered, own hands clasped
창가 커튼 뒤의 신호|curtains, wind, upper body|>whispering in ear|hand over own mouth, smile|looking to the side, blush
잠든 줄 알고 바라본 옆얼굴|desk, profile|<looking at another|head on table, one eye closed|head rest, smile
한 권으로 공부하다|open book, from side|>head on another's shoulder|closed eyes, smile|looking at another, blush
@roof|옥상 점심시간|school, rooftop, chain-link fence|serafuku, red neckerchief|school uniform, sweater vest
달걀말이 한 조각|bento, upper body|>feeding|chopsticks, happy|open mouth, blush
빵 한 입에 가까워진 거리|bread, dutch angle|=sharing food|holding food, shy|leaning forward, happy
하늘에 쓴 약속|cloud, blue sky, upper body|=pinky swear|hand up, looking up|smile, looking at another
같은 음료의 두 빨대|juice, drinking straw, upper body|=forehead-to-forehead|drinking, blush|drinking, smile
종이 울려도 조금만|earphones, wind, from above|=shared earphones|holding phone, smile|closed eyes, blush
@music|피아노 연탄곡|classroom, piano|blazer, bowtie|blouse, pleated skirt
겹쳐지는 건반 위의 손|piano keys, dutch angle|>guiding hand|looking down, playing piano|looking at another, blush
악보에 숨긴 고백|sheet music, love letter, cowboy shot|<giving|surprised, sitting|blush, looking to the side
마지막 마디의 여운|piano bench, dutch angle|>head on another's shoulder|closed eyes, smile|sitting, looking back
활을 내린 뒤의 정적|violin, window, from above|=eye contact|hand on own chest, nervous|holding instrument, smile
쉼표에 겹친 손끝|sunbeam, from side|<hand on another's hand|playing piano, blush|looking down, smile
@library|서가의 비밀|library, bookshelf|school uniform, vest|blazer, glasses
조용히 해 줘|book stack, from side|>finger to another's mouth|smirk, looking at another|blush, surprised
책 대신 널 보는 중|open book, upper body|<looking at another|reading, holding book|head rest, blush
포스트잇에 그린 마음|notebook, heart, upper body|>giving|holding paper, shy|hands on own cheeks, happy
잠든 사이 빌려준 어깨|desk, upper body|>head on another's shoulder|sleeping|reading, smile
높은 칸의 책을 꺼내다|ladder, full body|>behind another|arm up, leaning forward|looking back, blush
@art|미술실의 모델|classroom, easel|apron, sleeves rolled up|school uniform, beret
모델의 시선을 고정하고|paintbrush, close-up|>hand on another's chin|holding paintbrush, looking at another|sitting, blush
물감 묻은 볼|paint, from above|<drawing on another's face|one eye closed, pout|smile, leaning forward
완성한 건 네 초상화|portrait (object), cowboy shot|>giving|holding photo, blush|surprised, hand on own chest
데생 대신 잠든 너|sketchbook, from side|<headpat|head on table, closed eyes|smile, looking down
캔버스 뒤 입맞춤|painting (object), backlighting, profile|=kiss|closed eyes, leaning forward|tiptoes, closed eyes
@club|방송실의 비밀|microphone, headphones|school uniform, hairclip|school uniform, necktie
마이크가 꺼진 줄 알고|confession, from side|>whispering in ear|blush, leaning forward|surprised, open mouth
신청곡은 너에게|musical note, cowboy shot|=looking at another|singing, smile|listening, blush
대본 아래로 손을 뻗어|paper, upper body|=holding hands|holding paper, looking at another|blush, looking to the side
온에어 직전|recording, upper body|>finger to another's mouth|one eye closed, smirk|hand over own mouth, surprised
마지막 곡이 끝나면|window, sunset, upper body|<hand on another's ear|holding headphones, blush|leaning forward, smile
@schoolfest|문화제의 연인|festival, classroom|maid, frilled dress, maid headdress|suit, vest
발판에서 받아준 사람|banner, full body|<princess carry|arms around neck, surprised|surprised, blush
풍선 뒤의 장난|heart balloon, from above|<covering another's eyes|surprised, open mouth|smirk, happy
나비넥타이를 고쳐주다|bowtie, dutch angle|>adjusting another's clothes|leaning forward, blush|looking down, smile
주문하신 하트입니다|omelet, rice, cowboy shot|=heart hands duo|one eye closed, happy|blush, looking at another
종이꽃이 흩날릴 때|confetti, wide shot|=dancing|skirt hold, happy|holding hands, smile
@gate|졸업식 날|school, gate, cherry blossoms|school uniform, blazer|serafuku, ribbon
교문에서 달려와|petals, from side, full body|=hug|running, happy|tears, smile
졸업 사진의 두 볼|selfie, upper body|=cheek-to-cheek|holding phone, smile|tears, v
두 번째 단추|buttons, from side|<giving|hands on own cheeks, blush|open hand, nervous
꽃다발을 안은 채 돌아보다|bouquet, profile|>reaching towards another|outstretched hand, tears|holding bouquet, looking back
내년 봄에도|falling petals, sunlight, upper body|=pinky swear|smile, tears|looking at another, blush
#여행·관광|둘이 떠난 여행
@airport|공항의 연인|airport, airplane|beret, coat|jacket, pleated skirt
탑승구 앞 마지막 포옹|sign, from above|=hug|closed eyes, tears|looking back, sad
여권 사진 대신|selfie, upper body|=cheek-to-cheek|holding phone, happy|one eye closed, smile
캐리어에 앉은 너에게|suitcase, profile|>adjusting another's clothes|scarf, leaning forward|sitting, looking up
목베개를 끼워주며|neck pillow, dutch angle|<adjusting another's clothes|sleepy, closed eyes|leaning forward, smile
도착 게이트 너머로|glass, reflection, cowboy shot|=reaching towards another|open hand, surprised|smile, tears
@rail|야간열차|train interior, window|long dress, cardigan|blouse, vest
창에 비친 잠든 얼굴|reflection, from side|>head on another's shoulder|sleeping|looking at another, smile
창에 비친 네 옆얼굴|pocky, reflection, from side|>looking at another|sideways glance, blush|pocky in mouth, looking afar
터널 속에서만|dark, close-up|=kiss|closed eyes, leaning forward|tiptoes, blush
승차권에 적은 고백|ticket, pen, from side|>giving|holding ticket, shy|surprised, blush
종점에 다다른 아침|sunrise, upper body|<headpat|sleepy, one eye closed|smile, looking down
@temple|단풍 든 신사|shrine, autumn leaves|floral print, kimono|hakama, hair flower
연애운 부적을 걸어주며|omamori, upper body|>giving|holding charm, nervous|happy, blush
같은 소원을 빌고|ema, from above|=interlocked fingers|praying, closed eyes|looking at another, smile
석등 앞에서 멈춘 발걸음|stone lantern, from side|<holding another's arm|looking back, smile|looking down, blush
토리이 뒤에서|torii, cowboy shot|<hug from behind|surprised, looking back|smile, closed eyes
머리에 앉은 단풍잎|maple leaf, dutch angle|>adjusting another's hair|arm up, smile|blush, one eye closed
@venice|곤돌라의 연인|canal, gondola|sundress, sun hat|sleeveless dress, shawl
다리 아래 잠깐의 어둠|bridge, shadow, upper body|=side-by-side|looking up, smile|sideways glance, blush
물결에 비친 손깍지|reflection, from side|=interlocked fingers|looking down, smile|blush, looking at another
배가 흔들린 순간|splashing, from side|<holding another's arm|looking back, surprised|one eye closed, flustered
가면을 벗은 두 사람|masquerade mask, from above|=forehead-to-forehead|holding mask, happy|looking at another, blush
노을을 등지고|sunset, from side|<head on another's shoulder|looking afar, smile|closed eyes, blush
@desert|별이 쏟아지는 오아시스|desert, starry sky|dancer, veil|harem pants, jewelry
모래언덕에서 손 내밀기|sand, footprints, upper body|>offering hand|looking back, smile|reaching, happy
별을 가리키는 손|milky way, upper body|<head on another's shoulder|pointing, looking up|closed eyes, smile
물병을 건네다 닿은 손|water bottle, from above|>hand on another's hand|holding bottle, looking at another|drinking, blush
별빛 아래 맨발로|barefoot, moon, full body|=dancing|arm up, happy|looking at another, smile
모래바람을 막아준 베일|wind, from above|<hiding behind another|holding veil, looking at another|closed eyes, blush
@mountain|구름 위의 약속|mountain, sky|turtleneck, pleated skirt|poncho, boots
정상에서 둘만의 사진|cloud, selfie, from below|=cheek-to-cheek|holding camera, smile|one eye closed, happy
따뜻한 컵 위의 손|steam, mug, cowboy shot|>hand on another's hand|smile, looking at another|holding cup, blush
안개 속에서 찾은 너|fog, wide shot|=imminent hug|surprised, reaching|outstretched arms, tears
걷기 힘들면 업어줄게|path, from side, full body|<piggyback|closed eyes, arms around neck|looking back, happy
첫 일출에 물든 볼|sunrise, profile|>hand on another's cheek|looking at another, smile|blush, looking afar
@inn|여관의 달밤|tatami, shouji|yukata, obi|floral print, yukata
찻잔을 내려놓은 자리|green tea, upper body|=reaching towards another|seiza, open hand|holding cup, shy
베개를 나란히|futon, pillow, upper body|=forehead-to-forehead|lying, closed eyes|lying, looking at another
달빛이 들어오는 문|full moon, upper body|>hug from behind|closed eyes, blush|looking back, smile
머리끈을 풀어주며|hair tie, from above|<holding another's hair|sitting, closed eyes|looking down, smile
과자를 반으로|taiyaki, from side|=sharing food|holding food, happy|open mouth, looking at another
@city|도심 야경|city, night, neon lights|leather jacket, skirt|sweater dress, boots
길을 잃어도 좋아|map, cowboy shot|>arm hug|smile, closed eyes|holding map, surprised
택시 잡는 손을 붙들며|car, from side|<hand on another's wrist|arm up, looking back|looking at another, blush
길거리 크레페|crepe, from side|>feeding|holding food, one eye closed|open mouth, happy
카메라를 내린 순간|camera, upper body|=eye contact|holding camera, surprised|smile, head tilt
초록불이 끝나기 전에|crosswalk, from side, full body|=holding hands|running, looking back|running, laughing
@riverboat|숲속 카누 여행|river, forest, on boat|sun hat, shorts|braid, tank top
노 젓는 박자|paddle, reflection, from above|=side-by-side|holding paddle, leaning forward|rowing, looking back
낮은 가지를 지나며|branch, leaf, from behind|>hand on another's head|bent over, holding branch|bent over, closed eyes
배 옆으로 다가온 새|bird, ripples, profile|<hand over another's mouth|surprised, pointing|leaning forward, shushing
@beacon|등대 섬|lighthouse, ocean, rock|sailor dress, boater hat|blouse, high-waist shorts
갈매기가 낚아챈 모자|seagull, wind, from below|>grabbing another's arm|pulling, worried|reaching, tiptoes
망원경의 반대편|binoculars, horizon, close-up|=facing another|holding binoculars, pout|leaning forward, grin
돌길에서 업은 너|stone stairs, sunset, from behind|<piggyback|barefoot, holding shoes|walking, smile
@balloontrip|열기구 여행|hot air balloon, sky, basket|scarf, jacket|beret, capelet
바구니에 오르는 발|rope, grass, perspective|>helping|leaning forward, outstretched arm|climbing, reaching
바람에 흔들리는 순간|above clouds, dutch angle|<hands on another's arms|scared, closed eyes|looking down, smile
들판 위로 길어진 그림자|field, shadow, from above|=waving|arm up, happy|leaning forward, open mouth
@mistfalls|폭포 탐방로|waterfall, moss, rock|raincoat, boots|hooded jacket, shorts
징검돌 사이|stream, splashing, full body|>catching|standing, outstretched arms|jumping, floating hair
물안개 속 사진사|rainbow, fog, from behind|<taking picture|double v, grin|holding camera, kneeling
젖은 앞머리|wet hair, water drop, close-up|>drying hair|holding towel, leaning forward|one eye closed, blush
@lightfest|강가의 풍등 축제|lantern festival, night sky|floral print, hanfu|china dress, shawl
바람을 기다리는 등불|sky lantern, fire, from below|=hand to hand|holding lantern, looking up|tiptoes, smile
물에 띄운 소원|lantern on liquid, river, from above|<hand on another's back|kneeling, reaching|squatting, looking down
등불이 별이 될 즈음|bokeh, silhouette, profile|=kiss|closed eyes, blush|leaning forward, hand on another's cheek
@biketour|풍차 마을 자전거길|windmill, bicycle, dirt road|straw hat, floral dress|sneakers, short shorts
꽃바구니를 앞에 달고|bicycle basket, tulip, from side|=riding bicycle|leaning forward, looking back|waving, grin
펑크 난 바퀴|wheel, grass, from above|<hand on another's shoulder|squatting, dirty hands|bent over, worried
밀밭 사이 지름길|wheat field, wind, wide shot|>grabbing another's hand|running, arm behind back|holding hands, laughing
@glacier|빙하 호숫가|glacier, frozen lake|fur trim, coat|scarf, earmuffs
얼음 속을 들여다봐|ice, reflection, from above|=heads together|on stomach, pointing down|kneeling, wide-eyed
눈밭에 남는 발자국|footprints, snow, from behind|>following|walking, outstretched arms|looking back, beckoning
오로라와 긴 노출|aurora, star trail, wide shot|=shared scarf|sitting, looking up|leaning on person, closed eyes
@crossing|낯선 도시의 횡단보도|crosswalk, city, traffic light|trench coat, handbag|beret, plaid skirt
보폭 맞춘 여행 사진|street, full body, from side|=walking|legs apart, looking back|holding suitcase, arm up
지도는 거꾸로|map, road sign, fisheye|<pointing at another|holding map, confused|laughing, hand on own stomach
우산에 번지는 네온|rain, neon lights, reflection, from behind|=shared umbrella|holding umbrella, looking down|arm hug, blush
@dunetrip|붉은 협곡 트레킹|canyon, sand dune, sunlight|poncho, boots|sun hat, vest
내리막 달리기|dust cloud, motion blur, from below|=racing|jumping, laughing|running, holding hat
모래바람을 가려줘|wind, sand, profile|>protecting|holding scarf, squinting|hiding behind another, closed eyes
멀리 보이는 강줄기|river, cliff, panorama|<arm on another's shoulder|sitting, pointing|swinging legs, smile
@bamboopath|대숲 돌계단|bamboo forest, stone stairs|yukata, hair flower|kimono, obi
돌등롱 사이 숨바꼭질|stone lantern, dappled sunlight, wide shot|>looking at another|peeking, smirk|looking around, confused
나막신이 벗겨져|geta, maple leaf, from above|<holding another's foot|sitting on stairs, blush|kneeling, adjusting footwear
대나무 잎배|stream, leaf, from side|=side-by-side|squatting, reaching, smile|kneeling, pointing, excited
@railbridge|산골 출렁다리|suspension bridge, valley|backpack, boots|jacket, skirt
아래를 보지 마|fog, vanishing point|>offering hand|looking back, walking|trembling, closed eyes
중간에서 멈춘 발|rope, river, from above|<hand on another's arm|looking down, nervous|leaning forward, smile
끝까지 건넌 기념|mountain, camera, selfie|=victory pose|holding phone, v|arms up, laughing
@whaletour|고래 관찰선|ship, railing, ocean|striped shirt, shorts|sailor collar, skirt
물기둥이 솟은 쪽|humpback whale, splashing, from behind|>hand on another's shoulder|pointing, open mouth|holding binoculars, surprised
갑판이 기울 때|waves, horizon, dutch angle|<hands on another's waist|falling, arms up|leaning back, sweat
손바닥 위 고래|whale, forced perspective, full body|>taking picture|holding camera, one eye closed|open hand, grin
@flowertrip|보랏빛 꽃 언덕|lavender (flower), flower field|white dress, straw hat|sundress, hair ribbon
꽃 사이로 난 오솔길|path, hill, from behind|>chasing|running, floating hair|looking back, skirt hold
향기 나는 팔찌|flower bracelet, butterfly, hand focus|<holding another's wrist|open hand, shy|tying, smile
머리를 맞댄 낮잠|cloud, grass, from above|=heads together|on back, hat over eyes|lying, arms behind head
@postroad|해안 도로 여행|car, ocean, road|sunglasses, off shoulder|sleeveless shirt, jeans
출발 전 길 찾기|car interior, map, from behind|>hand on another's arm|holding map, pointing, looking to the side|driving, smile
차창 너머 장난|window, reflection, profile|=hand to hand|sitting, open hand|standing, leaning forward
해안 도로 피크닉|picnic, sandwich, sunset, wide shot|=sharing food|sitting, swinging legs|holding food, eating
@portdawn|새벽 어시장|market, harbor|boots, skirt|cardigan, shoulder bag
펄떡이는 물고기|fish, splashing, dutch angle|>hiding behind another|surprised, clothes grab|laughing, arms up
꼬치구이의 김|market stall, steam, close-up|<feeding|open mouth, smile|holding skewer, blowing on food
부둣가 낚시|pier, fishing line, wide shot|>hands on another's back|standing, leaning forward|holding fishing rod, leaning back
@highcamp|고산 캠프|tent, mountainous horizon|poncho, braid|sweater, boots
텐트 줄을 당겨|rope, wind, from side|=pulling|leaning back, sweat|kneeling, determined
캠핑 의자에 겹쳐 앉아|camping chair, campfire, from above|<sitting on lap|holding cup, surprised|wrapped in blanket, smile
새벽에 깨워 준 이유|sunrise, above clouds, from behind|>waking another|kneeling, pointing|yawning, stretching
@glassdome|식물원 유리 온실|greenhouse, plant|sun hat, long dress|off-shoulder dress, earrings
커다란 잎사귀 우산|leaf umbrella, rain, from below|=shared umbrella|holding leaf, laughing|leaning forward, blush
유리 벽에 쓴 이름|glass writing, condensation, close-up|<finger to another's cheek|writing, surprised|grin, leaning forward
#수영장·해변|한여름의 연인
@shore|파도와 맨발|beach, waves, summer|sundress, frills, sun hat|shorts, off-shoulder shirt
물보라 뒤의 포옹|splashing, upper body|=hug|happy, wet hair|one eye closed, smile
파도를 넘는 순간|jumping, barefoot, upper body|=holding hands|arm up, happy|looking at another, smile
소라껍데기 너머 목소리|seashell, from above|>whispering in ear|leaning forward, smile|closed eyes, blush
샌들을 벗고 달려|footprints, full body|<grabbing another's hand|running, happy|running, looking back
젖은 모래 위의 공주님|sand, from above, full body|>princess carry|looking at another, smile|arms around neck, one eye closed
@sand|조개껍데기 해변|sand, ocean, blue sky|sailor dress, sun hat|long skirt, crop top
모래성 옆 작은 반지|bucket, ring, from above|>offering hand|kneeling, open hand|blush, hand on own chest
네 이름 옆에 하트|heart, cowboy shot|>guiding hand|squatting, smile|looking down, blush
둘이 묻어둔 약속|glass bottle, from side|=pinky swear|sitting, smile|looking at another, blush
모래투성이 볼|dirty face, from side|<hand on another's cheek|one eye closed, pout|happy, leaning forward
조개 장식을 꽂아줄게|shell, hair ornament, upper body|>adjusting another's hair|holding shell, leaning forward|closed eyes, blush
@pool|밤의 수영장|pool, night, reflection|sundress, flower bracelet|shorts, halterneck
수면에 번진 두 사람|ripples, close-up|=forehead-to-forehead|closed eyes, smile|looking at another, blush
풀 가장자리에서|poolside, upper body|>head on another's shoulder|sitting, closed eyes|sitting, looking at another
등 뒤의 폭죽 소리|fireworks, upper body|>hug from behind|looking up, happy|looking back, blush
불빛 아래의 스텝|bokeh, from above, full body|=dancing|barefoot, looking at another|barefoot, happy
수면에 겹친 두 그림자|pink theme, shadow, from side|=side-by-side|sitting, looking down|sitting, sideways glance
@resort|바닷가 테라스|balcony, ocean, palm tree|long dress, bracelet|sundress, straw hat
체리 한 알의 유혹|tropical drink, cherry, cowboy shot|>feeding|holding fruit, smirk|open mouth, blush
파라솔 그늘에서|parasol, from above|<lap pillow|sleeping|sitting, smile
바람이 빼앗은 모자|wind, cowboy shot|>grabbing another's arm|reaching, surprised|holding hat, happy
선글라스 속 눈맞춤|sunglasses, upper body|=looking at another|adjusting eyewear, smirk|leaning forward, blush
그늘을 만들어 주는 손|lounge chair, from above|>hand on another's head|open hand, looking down|sleeping, smile
@lagoon|푸른 산호섬|tropical, island, water|sundress, flower necklace|barefoot, white dress
작은 물고기 사이|tropical fish, upper body|=interlocked fingers|looking down, happy|smile, looking down
징검돌을 건너|rock, upper body|>offering hand|standing, smile|reaching, looking up
물속에서 손끝이 닿아|underwater, bubble, from below|=reaching towards another|floating hair, blush|open hand, smile
섬의 요정에게 화관을|hibiscus, upper body|<dressing another|flower wreath, smile|arm up, blush
물안개 사이로|waterfall, profile|=reaching towards another|wet hair, smile|open hand, surprised
@sunset|노을빛 모래사장|beach, sunset, backlighting|long dress, shawl|blouse, skirt
그림자가 입을 맞출 때|silhouette, full body|>tiptoe kiss|tiptoes, blush|leaning forward, closed eyes
마지막 음이 사라진 뒤|acoustic guitar, upper body|<hand on another's shoulder|holding instrument, looking back|smile, blush
유리 조각 같은 눈물|lens flare, from side|>hands on another's cheeks|smile, looking at another|tears, closed eyes
저녁 바다의 왈츠|reflection, cowboy shot|=dancing|happy, looking up|smile, looking at another
돌아가는 길엔 업혀서|footprints, wide shot|>piggyback|looking back, smile|arms around neck, closed eyes
#코스프레·이벤트|무대와 웨딩
@maid|메이드 카페|maid cafe, sunlight|maid, frilled dress, maid headdress|ribbon, lace trim, dress
딸기 케이크 서비스|cake, from side|>feeding|holding fork, one eye closed|open mouth, smile
하트 주문|dessert, from side|=heart hands duo|one eye closed, happy|blush, shy
그릇에 적어둔 고백|omurice, heart, upper body|>looking at another|holding plate, nervous|surprised, blush
사진에만 남은 눈길|photo (object), upper body|<looking at another|paw pose, smile|sideways glance, blush
찻잔을 받는 손끝|tea set, upper body|>hand on another's hand|leaning forward, smile|holding cup, surprised
@idol|비밀 연애 중인 아이돌|concert, stage lights|idol clothes, hair bow|idol clothes, frilled skirt
마이크 하나로 부르는 후렴|microphone, from above|=forehead-to-forehead|singing, closed eyes|singing, looking at another
카메라 밖의 하이파이브|spotlight, from side|=high five|one eye closed, happy|smile, looking at another
교차하는 안무|confetti, from below|>hand on another's waist|dancing, looking at another|dancing, arm up
두 팔로 만든 하트|glowstick, from side|=heart hands duo|smile, one eye closed|happy, blush
커튼콜에 숨긴 손깍지|stage, light particles, from side|=interlocked fingers|tears, smile|looking back, happy
@witch|마녀의 할로윈|halloween, jack-o'-lantern|witch hat, black dress|cat ears, capelet
사탕은 주머니 안에|candy, from side|>giving|holding candy, smile|hands in pockets, blush
안 보이는 척|ghost, close-up|<hiding behind another|holding lantern, smirk|one eye closed, flustered
모자를 바꿔 쓴 둘|full moon, upper body|>adjusting another's clothes|arm up, happy|looking at another, blush
장난스러운 볼 찌르기|lollipop, upper body|<cheek poking|pout, one eye closed|holding lollipop, smirk
마법의 망토 속에서|bat (animal), moonlight, from above|>hug from behind|smile, closed eyes|looking back, blush
@xmas|크리스마스 이브|christmas tree, christmas lights|santa dress, fur trim|reindeer antlers, sweater
리본을 풀기 전에|gift box, dutch angle|<covering another's eyes|holding gift, happy|leaning forward, smirk
별을 다는 너를 안고|star (symbol), wide shot|>arms around waist|looking up, happy|tiptoes, arm up
전구에 둘이 엉켜서|bokeh, upper body|=cheek-to-cheek|flustered, pout|happy, one eye closed
빨간 목도리 하나|red scarf, snowing, cowboy shot|=shared scarf|blush, closed eyes|looking at another, smile
겨우살이 밑에 나란히|mistletoe, from side|=back-to-back|looking up, blush|looking back, smile
@ball|자정의 가면무도회|ballroom, chandelier|evening gown, masquerade mask|frilled dress, elbow gloves
첫 춤을 청합니다|sparkle, from side|>offering hand|bowing, smile|reaching, shy
가면 벗은 자정|clock, close-up|<hand on another's chin|holding mask, blush|looking at another, leaning forward
부채 뒤 귓속말|folding fan, from side|>whispering in ear|holding fan, smirk|blush, surprised
붉은 계단을 내려오며|stairs, red carpet, upper body|>holding another's arm|looking down, blush|smile, looking at another
마지막 왈츠|rose petals, full body|=dancing|hand on another's waist, looking at another|skirt hold, smile
@hanbok|달 밝은 궁궐|palace, full moon, korean clothes|hanbok, braided ponytail|hanbok, hair flower
매듭을 고쳐주다가|ribbon, from above|>adjusting another's clothes|looking down, smile|looking at another, blush
담장 뒤 숨은 두 사람|stone wall, bamboo, dutch angle|>finger to another's mouth|leaning forward, looking at another|surprised, parted lips
연못에 비친 약속|pond, reflection, cowboy shot|=pinky swear|looking down, smile|blush, looking at another
등불을 든 채|paper lantern, dutch angle|>sleeve grab|reaching, shy|holding lantern, looking back
매화가 떨어진 손등|plum blossoms, cowboy shot|<hand on another's hand|open hand, shy|looking down, smile
@expo|두 신부의 결혼식|wedding, church, stained glass|wedding dress, bridal veil|wedding dress, white gloves
베일을 걷는 순간|backlighting, from side|>hand in another's hair|arm up, smile|tears, blush
너의 손에 반지를|wedding ring, from side|<hand on another's hand|hand up, tears|looking at another, smile
하객 앞 첫 키스|rose petals, from above|=kiss|closed eyes, arms around neck|closed eyes, leaning forward
꽃다발을 던지기 전에|bouquet, upper body|>hug from behind|closed eyes, happy|holding bouquet, looking back
신부가 신부를 안고|confetti, from below|>princess carry|smile, looking at another|arms around neck, happy
@circus|달빛 서커스|circus, stage, spotlight|top hat, tailcoat|tutu, star hair ornament
막이 내릴 때 잡은 손|playing card, upper body|=holding hands|bowing, smile|looking at another, blush
공중에서 만난 두 손|rope, from above, full body|=reaching towards another|upside-down, reaching|looking up, reaching
리본을 따라 한 바퀴|ribbon, confetti, full body|=dancing|smile, looking at another|arm up, happy
모자에서 나온 장미|rose, cowboy shot|>giving|holding flower, smirk|surprised, smile
커튼이 닫히는 순간|curtains, from side|=hug|closed eyes, tears|smile, arms around neck
#판타지·이세계|판타지 백합
@spell|마법사의 서고|library, floating book, magic|witch hat, capelet|hooded cloak, dress
둘이서만 읽히는 주문|magic circle, cowboy shot|>guiding hand|glowing hand, looking down|arm up, looking up
금지된 페이지|open book, from side|<holding another's wrist|reaching, surprised|looking at another, nervous
별빛이 닿은 손끝|light particles, from side, full body|=reaching towards another|floating hair, looking at another|looking up, blush
마법이 풀리기 전에|clock, moonlight, profile|<grabbing another's hand|reaching, surprised|looking back, tears
무중력의 키스|floating, upper body|=kiss|upside-down, closed eyes|floating hair, closed eyes
@potion|사랑의 묘약|potion, glass bottle, candle|apron, blouse, frills|witch hat, shawl
마시지 않아도 알아|heart, from above|>whispering in ear|holding bottle, smirk|blush, surprised
분홍 연기 속 누구게|pink theme, smoke, upper body|<covering another's eyes|closed eyes, flustered|happy, leaning forward
머리칼에 남은 향기|purple flower, from above|>holding another's hair|holding flower, smile|looking back, blush
물약보다 뜨거운 이마|steam, upper body|=forehead-to-forehead|worried, looking at another|blush, closed eyes
첫눈에 반하는 실험|sparkle, from below|=looking at another|holding flask, surprised|hands on own cheeks, blush
@forest|반딧불 요정의 숲|forest, fairy wings, night|flower wreath, white dress|short dress, leaf hair ornament
길을 밝히는 반딧불|fireflies, from side|>offering hand|looking back, smile|reaching, looking up
나뭇잎 위의 잠든 요정|leaf, water drop, from above, upper body|>lap pillow|sitting, smile|lying, sleeping
두 날개의 포옹|butterfly, from side|=hug|floating, happy|arms around neck, closed eyes
이슬 왕관을 네게|tiara, from side|>dressing another|arm up, looking at another|kneeling, smile
나무 문을 열기 전에|door, vines, from side|<sleeve grab|holding lantern, looking back|looking down, blush
@dragon|용과 공주|castle, treasure|dragon horns, dragon wings, dress|princess, tiara, gown
날개 안에 숨겨줄게|rain, full body|>wing hug|smile, looking down|closed eyes, blush
뿔 사이 꽃 한 송이|white flower, from above|<adjusting another's hair|kneeling, blush|holding flower, happy
구름 너머로 데려가|above clouds, full body|>princess carry|flying, smile|arms around neck, looking up
황금보다 귀한 약속|gold, ring, from above|=pinky swear|kneeling, smile|looking down, tears
왕좌를 나눠 앉아|throne, dutch angle|>hand on another's cheek|sitting, looking at another|sitting on lap, blush
@moon|달의 신전|full moon, temple, night sky|ancient greek clothes, gold, jewelry|veil, white dress
별자리를 잇는 두 손|constellation, cowboy shot|=interlocked fingers|looking up, smile|closed eyes, arm up
수면 위의 발레|reflection, water, wide shot|=dancing|barefoot, looking up|barefoot, looking at another
봉인에 닿은 두 손|chain, light particles, upper body|=hand to hand|glowing hand, looking up|spread fingers, tears
달의 축복|halo, upper body|>hand on another's head|smile, looking down|kneeling, closed eyes
빛의 다리에서|starry sky, bridge, from side, full body|=imminent hug|outstretched arms, happy|running, tears
@skyship|구름 위의 비행선|airship, cloud, sky|steampunk, frilled shirt|pilot, goggles, jacket
키를 잡은 네 등 뒤|railing, upper body|>hug from behind|closed eyes, smile|looking back, blush
망원경보다 가까운 너|telescope, upper body|<looking at another|holding telescope, one eye closed|head tilt, smile
바람에 풀린 리본|wind, red ribbon, from above|<tying another's hair|floating hair, looking back|looking at another, smile
하늘고래가 지날 때|whale, dutch angle|>head on another's shoulder|looking up, happy|pointing, smile
착륙하기 전의 한마디|sunset, lens flare, upper body|>whispering in ear|leaning forward, blush|closed eyes, smile
@mermaid|인어의 나라|underwater, coral, mermaid|pearl necklace, hair flower|gold, jewelry, shell hair ornament
조개 속 진주를 네게|pearl (gemstone), seashell, dutch angle|>giving|open hand, smile|reaching, surprised
물결 사이에 남은 눈빛|bubble, from above|=eye contact|floating hair, smile|reaching, blush
물결에 흐르는 머리|caustics, from side|<playing with another's hair|floating hair, closed eyes|smile, looking at another
산호 왕관을 고쳐주며|crown, upper body|>hand on another's head|looking down, smile|closed eyes, blush
해저 왈츠|fish, light rays, from below|=dancing|holding hands, happy|smile, looking up
@bakery|천사와 악마의 약속|floating island, heaven|angel wings, halo, white dress|demon wings, horns, black dress
떨어지던 너를 안고|falling feathers, full body|>princess carry|flying, surprised|arms around neck, tears
빛과 어둠의 경계|shadow, light rays, upper body|=back-to-back|closed eyes, tears|looking back, blush
검은 날개로 감싼 천사|eclipse, full body|<wing hug|closed eyes, blush|smile, looking down
금단의 열매를 반씩|apple, from above|>feeding|holding fruit, leaning forward|open mouth, blush
같은 하늘을 고른 날|sunrise, cloud, dutch angle|=interlocked fingers|flying, happy|flying, looking back
@mirrorworld|거울 너머의 세계|mirror, reflection, magic|white dress, hair ornament|black dress, choker
반대편에서 닿은 손|glass, light particles, profile|=hand to hand|hand on glass, looking up|open hand, tears
금이 간 경계|broken glass, floating object, dutch angle|>pulling|leaning back, determined|reaching, surprised
거꾸로 흐르는 방|upside-down, ceiling, wide shot|=symmetrical pose|floating, outstretched arms|standing, looking up
@lostchapel|버려진 예배당|ruins, stained glass, vines|veil, lace trim|cape, long dress
무너지는 아치 아래|debris, light rays, from below|>protecting|arms up, serious|kneeling, closed eyes
먼지 위 발자국|footprints, dust, from above|<following|walking, looking back|holding lantern, nervous
빛에 물든 서약|altar, rainbow, profile|=kiss|closed eyes, tears|hands on another's face, smile
@clockhand|멈춰 버린 시계탑|clock tower, gears, steampunk|frilled shirt, corset|beret, vest
시곗바늘 위의 균형|clock, sky, full body|>holding another's arm|balancing, outstretched arms|standing on one leg, looking down
시간을 되감는 열쇠|key, hourglass, hand focus|=hand on another's hand|holding key, serious|glowing hand, blush
톱니바퀴를 뛰어넘어|sparks, motion blur, perspective|<chasing|jumping, looking back|running, reaching
@sporewood|거대 버섯 골짜기|giant mushroom, forest, firefly|fairy wings, leaf|elf, hooded cape
버섯 갓에서 점프|glowing, light particles, from below|<catching|jumping, laughing|outstretched arms, worried
반딧불을 담은 병|glass bottle, bokeh, close-up|=heads together|holding bottle, wide-eyed|pointing, smile
작아지는 주문|size difference, mini person, from above|>sitting on shoulder|crossed legs, happy|looking to the side, surprised
@starrail|은하 횡단 열차|train interior, galaxy, starry sky|conductor, gloves|sailor dress, star hair ornament
떠오르는 승차권|ticket, floating object, fisheye|>reaching towards another|floating, arm up|holding ticket, upside-down
은하수를 지나는 창가|window, shooting star, from behind|=side-by-side|pointing, kneeling|hand on glass, smile
잠든 승객의 꿈|pillow, moonlight, from above|<lap pillow|sleeping, curled up|sitting, stroking another's chin
@whaleflight|하늘고래의 등|flying whale, above clouds, fantasy|capelet, boots|sundress, shawl
날개 구름 사이 질주|wind, blue sky, panorama|=running|grin, floating hair|looking back, holding hat
꼬리에서 미끄러져|falling, cloud, dutch angle|>grabbing another's hand|on stomach, reaching|legs up, surprised
해 질 녘 내려다본 도시|cityscape, sunset, from behind|=side-by-side|sitting, swinging legs, pointing|sitting, knees up, leaning on person
@crystalden|수정 동굴|cave, crystal, glowing|crystal earrings, robe|hood, short dress
빛을 모으는 손|light rays, magic circle, hand focus|=index fingers together|glowing hand, smile|casting spell, serious
바닥이 투명해진 순간|reflection, water, from above|<hands on another's waist|looking down, arms up|behind another, grin
공명하는 수정|sound effects, sparkle, profile|>hands on another's head|bent over, worried|covering own ears, kneeling
@broomrace|밤하늘 빗자루 경주|broom riding, full moon, city lights|witch hat, cape|witch, striped thighhighs
굴뚝 사이 급선회|chimney, motion blur, fisheye|=racing|leaning forward, holding broom|looking back, grin
날아간 모자|wind, starry sky, from below|<pulling another's clothes|reaching, floating hair|pulling, scared
한 자루로 귀환|silhouette, sunrise, wide shot|>arms around waist|behind another, sleepy|holding broom, smile
@lotuslake|연꽃에 사는 요정|lotus, pond, fairy wings|flower wreath, frills|floral dress, anklet
잎사귀를 배 삼아|lily pad, dragonfly, from above|=back-to-back|sitting, holding stick|kneeling, pointing
이슬 방울로 장난|bubble, water drop, close-up|>blowing|pursed lips, smirk|one eye closed, surprised
물 위에 그리는 원|ripples, moonlight, full body|=dancing|barefoot, spinning|tiptoes, holding hands
@cometfall|혜성의 꼬리|comet, space, star trail|magical girl, cape|angel wings, ribbon
별빛을 따라 활공|light trail, wide shot|=flying|outstretched arms, laughing|arms behind back, looking to the side
부서진 별을 받아|star (symbol), sparkle, from above|>throwing|outstretched arm, excited|open hands, catching
공전하는 두 사람|planet, floating hair, dutch angle|=holding hands|upside-down, smile|arched back, closed eyes
@inkdoor|그림 속 바다|painting (object), picture frame, ocean|apron, beret|mermaid, pearl necklace
붓끝에서 흘러나온 파도|waves, paintbrush, from side|<splashing|holding paintbrush, surprised|laughing, leaning forward
액자를 넘는 손|portal (object), bubble, perspective|>pulling|leaning back, holding hands|reaching, wet hair
물감이 된 꼬리|paint splatter, rainbow, from above|>holding another's tail|kneeling, wide-eyed|lying, looking back
@phantomstage|유령 오페라 극장|theater, ghost, stage|evening gown, elbow gloves|translucent, veil
커튼이 저절로 열릴 때|curtains, spotlight, wide shot|<presenting another|standing, surprised|floating, bowing
건반 위의 유령|grand piano, musical note, from above|<guiding hand|playing piano, sitting|behind another, closed eyes
막이 내린 뒤|audience, rose petals, from behind|=bowing|holding bouquet, smile|holding hands, floating hair
@foxgate|여우비 내리는 문|torii, rain, sunlight, shrine|fox ears, fox tail|miko, red hakama
꼬리에 감긴 발목|puddle, reflection, from below|>tail around another's leg|looking back, smirk|tiptoes, surprised
여우 가면 뒤의 정체|fox mask, close-up|<adjusting mask|one eye closed, blush|reaching, looking at another
백 개의 문을 달려|lantern, vanishing point|>beckoning|running, looking back|skirt hold, chasing
@skycitadel|공중 도시의 다리|floating island, castle, bridge|capelet, boots|long dress, crown
바람을 타고 착지|feathers, cloud, from below|>princess carry|flying, determined|arms around neck, closed eyes
두 탑의 결투|sword, sparks, full body|=duel|holding sword, swinging|blocking, serious
끝이 사라진 다리|debris, fog, from behind|<grabbing another's arm|leaning forward, surprised|pulling, shouting
@booksea|책들이 헤엄치는 밤|floating book, underwater, light rays|frilled shirt, ribbon|robe, pendant
책장을 따라 잠수|fish, bubble, wide shot|=swimming|reaching, floating hair|holding book, looking up
물속에서 읽는 주문|open book, magic circle, from above|>guiding hand|pointing, glowing hand, serious|reading, own hands together
쏟아지는 글자|runes, sparkle, close-up|<hand on another's ear|closed eyes, smile|leaning forward, whispering
@phoenix|불사조의 둥지|phoenix, fire, mountain|feather hair ornament, dress|cape, gold trim
알을 감싼 두 손|egg, glowing, hand focus|=hand to hand|cupping hands, looking down|kneeling, smile
불꽃을 가르는 도약|sparks, motion lines, dutch angle|>carrying person|jumping, clenched teeth|arms around neck, closed eyes
새벽을 여는 날개|sunrise, falling feathers, from behind|<wing hug|looking up, tears|wings, outstretched arms
@winterorb|스노볼 안의 마을|snow globe, miniature, winter|fur trim, capelet|scarf, mittens
유리벽에 쌓이는 눈|snowflakes, glass, fisheye|=hand to hand|hand on glass, surprised|tiptoes, smile
누군가 흔든 세상|upside-down, snowing, wide shot|>holding another's wrists|floating, worried|falling, laughing
#스포츠·취미|무대 밖의 연인
@volley|노을빛 배구 코트|beach volleyball, net, sunset|volleyball uniform, shorts|tank top, shorts
승리의 세리머니|volleyball, cowboy shot|=hug|jumping, happy|smile, arms around neck
리본 매듭은 단단히|hair tie, from side|<tying another's hair|sitting, looking back|holding hair tie, looking at another
쉬는 시간의 수건|towel, cowboy shot|>hand on another's cheek|wiping sweat, smile|one eye closed, blush
둘만의 하이파이브|sparkle, wide shot|=high five|jumping, happy|one eye closed, smile
모래 위의 내민 손|sand, from side|>offering hand|looking down, smile|sitting, reaching
@tennis|테니스부의 여름|tennis court, sunlight|tennis uniform, visor cap|polo shirt, pleated skirt
라켓을 쥔 두 손|tennis racket, upper body|>guiding hand|behind another, smile|holding racket, blush
네트 너머의 비밀|net, upper body|>whispering in ear|leaning forward, smirk|surprised, blush
시합 전 행운의 매듭|tennis ball, upper body|<tying another's hair|holding ball, smile|holding hair tie, looking down
신발끈을 매어주며|bench, shoes, upper body|>adjusting another's clothes|kneeling, looking down|sitting, blush
시원한 캔으로 장난|soda can, from above|>cheek poking|holding can, happy|one eye closed, surprised
@dance|발레리나의 연인|ballet, mirror, wooden floor|tutu, hair ribbon|tutu, off shoulder, lace trim
손을 잡고 회전|ballet slippers, full body|=dancing|arm up, smile|tiptoes, closed eyes
거울 속 똑같은 포즈|reflection, cowboy shot|=back-to-back|arm up, looking at another|arm up, looking back
박자를 놓쳐도|sunbeam, cowboy shot|>hand on another's waist|looking at another, surprised|leaning back, blush
마지막 딥|spotlight, from side|>hand on another's back|leaning forward, smile|leaning back, looking at another
토슈즈의 리본|ribbon, from side|<adjusting another's clothes|sitting, smile|kneeling, looking down
@pottery|도예 공방의 연인|pottery, workshop, sunlight|apron, blouse|overalls, sweater
물레 위의 손|clay, from side|>guiding hand|behind another, leaning forward|sitting, blush
흙 묻은 뺨|dirty face, upper body|>finger to another's cheek|smirk, one eye closed|pout, blush
같은 무늬의 컵|mug, heart, upper body|>giving|holding cup, happy|looking at another, smile
가마 앞 따뜻한 포옹|fire, glowing, from above|>hug from behind|closed eyes, happy|looking back, blush
앞치마 끈을 다시|bow, dutch angle|<adjusting another's clothes|looking back, smile|looking down, blush
@band|밴드부의 첫사랑|stage, amplifier|leather jacket, miniskirt|sleeveless shirt, pleated skirt
기타 솔로는 등을 맞대고|electric guitar, bass guitar, from above|=back-to-back|playing instrument, happy|playing instrument, smile
이어폰으로 듣는 데모곡|musical note, dutch angle|=shared earphones|closed eyes, smile|blush, looking at another
마지막 음을 맞추는 시선|microphone, from side|=eye contact|singing, smile|singing, blush
둘이 쓴 첫 곡|sheet music, piano, from side|>head on another's shoulder|sleepy, smile|holding pen, looking down
앙코르가 끝난 무대 뒤|spotlight, confetti, upper body|<patting back|holding microphone, tears|smile, leaning forward
@canvas|두 사람의 아틀리에|easel, window, paintbrush|beret, apron|long dress, hair ribbon
풍경보다 예쁜 너|sunset, cowboy shot|=looking at another|holding paintbrush, blush|sitting, smile
손을 포개 그린 선|paint, from side|>guiding hand|smile, looking down|holding paintbrush, looking at another
너의 뺨에 그린 하트|heart on cheek, from side|<drawing on another's face|one eye closed, blush|holding paintbrush, smirk
나란히 놓인 초상화|portrait (object), close-up|=cheek-to-cheek|holding photo, happy|surprised, smile
커튼 뒤 두 사람의 그림자|wind, curtains, shadow, profile|=facing another|holding paintbrush, blush|floating hair, smile
@icepair|빙판 위의 듀엣|figure skating, ice, spotlight|ice skates, frilled dress|ice skates, sleeveless dress
한 발로 그린 원|spinning, full body|=holding hands|standing on one leg, leaning back|outstretched leg, smile
허리 위로 번쩍|sparkle, from below|>lifting person|looking up, arms up|arched back, outstretched arms
마지막 회전 뒤|petals, from above|<catching|falling, surprised|bent over, serious
@relay|육상 계주|running track, stadium|track uniform, ponytail|race bib, gym shorts
바통은 뒤로|relay baton, motion blur, from side|>giving|running, holding baton|running, arm behind back
골인 직전 어깨를 나란히|finish line, perspective|=racing|leaning forward, running|running, clenched teeth
메달 두 개를 모아|medal, confetti, close-up|=fist bump|biting, happy|grin, sweat
@streetball|야외 농구장|basketball court, basketball hoop|basketball jersey, shorts|tank top, knee pads
낮게 파고드는 돌파|basketball (object), fisheye|>dodging|dribbling (basketball), bent over, running|spread legs, outstretched arms
블록을 뛰어넘어|basketball, from below|<blocking|jumping, holding ball|midair, arms up
후프에 닿을 만큼|sunset, full body|>carrying person|standing, smile|sitting on shoulder, reaching
@ribbonsport|리듬체조 마루|rhythmic gymnastics, ribbon baton|frilled dress, hair bun|leotard, hair ribbon
리본으로 그린 궤도|light trail, wide shot|=symmetrical pose|jumping, split|midair, arched back
허리를 맞대고 회전|spinning, from above|=back-to-back|standing on one leg, arm up|outstretched arms, closed eyes
서로의 스트레칭 코치|gym, from side|>assisted stretching|kneeling, looking down|sitting, bent over
@rollers|해 질 녘 롤러장|roller skates, neon lights|pleated skirt, knee pads|short shorts, striped socks
뒤로 달리며 이끌기|skating, vanishing point|>pulling|looking back, leaning forward|outstretched arms, nervous
한 발로 턴|dynamic pose, from below|=pose imitation|balancing, grin|standing on one leg, one eye closed
미끄럼 끝에 엉덩방아|motion lines, dutch angle|<grabbing another's arm|falling, legs up|surprised, leaning back
@waterduel|분수대 물총 결투|fountain, water gun, summer|crop top, shorts|sleeveless shirt, skirt
등 맞대고 세 걸음|sunlight, cowboy shot|=back-to-back|holding water gun, smirk|closed eyes, counting
물줄기를 피해서|water, dynamic pose, wide shot|>splashing|aiming, laughing|dodging, jumping
두 손 든 항복|rainbow, water drop, from above|<pointing at another|kneeling, hands up|grin, leaning forward
@archers|들판의 양궁장|archery, grass, target|sleeveless, pleated skirt|archery shooting glove, ponytail
시위를 같이 당겨|bow (weapon), arrow (projectile), profile|>guiding hand|behind another, serious|holding bow (weapon), one eye closed
과녁보다 빛나는 순간|arrow (projectile), dutch angle|=high five|jumping, laughing|arm up, smile
바람의 방향을 알려줘|wind, cloud, from behind|<hand on another's shoulder|aiming, floating hair|pointing to the side, looking up
@dojo|대련하는 아침|dojo, wooden floor, sunlight|karate gi, black belt|karate gi, ponytail
주먹을 맞대고 시작|fighting stance, close-up|=fist bump|serious, sweat|grin, raised fist
발끝을 피하는 순간|speed lines, full body|>high kick|standing on one leg, determined|dodging, leaning back
넘어지기 전에 잡아|motion blur, from above|<holding another's wrists|falling, surprised|kneeling, pulling
@pingpong|숙소의 탁구대|table tennis, table tennis paddle|polo shirt, shorts|sleeveless, pleated skirt
스매시와 수비|table tennis ball, net, dutch angle|=rivalry|swinging, jumping|squatting, serious
책상 밑에서 찾은 공|table, from below|=forehead-to-forehead|all fours, surprised|kneeling, blush
득점 대신 벌칙|marker, heart on cheek, close-up|>drawing on another's face|smirk, leaning forward|pout, crossed arms
@soccerduo|잔디 구장|soccer field, soccer ball|soccer uniform, kneehighs|shorts, jersey
가로채기 한 발 전|grass, motion blur, from side|>chasing|running, reaching|kicking, looking back
골대를 지켜라|net, wide shot|<blocking|flying kick, midair|jumping, outstretched arms
골 세리머니|confetti, from below|>piggyback|running, laughing|fist pump, happy
@ropejump|공터의 줄넘기|jump rope, playground|gym shorts, tank top|sportswear, ribbon
첫 박자를 맞춰|sneakers, full body|=symmetrical pose|jumping, knees up, grin|jumping, legs together, surprised
엇갈리는 그림자|shadow, sunset, from above|=side-by-side|midair, looking down|jumping, looking at another
발에 걸린 줄|rope, grass, dutch angle|>holding another's leg|kneeling, looking down|balancing, standing on one leg
@boardwalk|스케이트보드 공원|skateboard, graffiti|hoodie, miniskirt|crop top, baggy pants
처음 올라선 보드|skateboarding, from behind|<hands on another's shoulders|balancing, outstretched arms|walking, smile
난간 위 점프|railing, fisheye|>taking picture|squatting, holding camera|jumping, knees up
번갈아 타기|concrete, full body|>offering hand|holding skateboard, leaning forward|sitting, arm up
@badminton|강둑의 배드민턴|badminton, river, blue sky|tennis uniform, visor cap|sleeveless shirt, shorts
높이 뜬 셔틀콕|shuttlecock, from below|=side-by-side|looking up, holding racket, tiptoes|jumping, swinging
둘 다 내 공|badminton racket, motion lines, from above|=bumping|running, surprised|leaning forward, closed eyes
풀숲에 빠진 셔틀콕|bush, from behind|<pulling another's clothes|bent over, reaching|pulling, worried
@strikes|볼링장의 내기|bowling alley, bowling pin|polo shirt, pleated skirt|denim shorts, t-shirt
첫 투구의 발끝|bowling ball, vanishing point|<cheering|throwing, standing on one leg|hands up, open mouth
스트라이크 기념 회전|bowling, motion blur, wide shot|=dancing|spinning, grin|holding hands, laughing
점수판 앞에서|scoreboard, heart, cowboy shot|=heart arms duo|arm up, one eye closed|leaning to the side, blush
@snowplay|눈밭의 추격전|snowball fight, winter, park|capelet, boots|scarf, pleated skirt
첫눈 뭉치를 던져|snowball, foreshortening|>throwing|running, laughing|dodging, surprised
눈사람 뒤 기습|snowman, dutch angle|<hiding behind another|looking back, nervous|holding snowball, smirk
눈 위에 천사 둘|snow, from above|=heads together|on back, spread arms|lying, hands up
@aerial|공중 곡예의 밤|circus, spotlight, rope|frilled leotard, pantyhose|leotard, sash
허공에서 손을 낚아채|acrobatics, from below|>catching|upside-down, reaching|midair, arm up
두 사람의 균형점|balancing, full body|<lifting person|outstretched arms, split|standing, arms up
공중에서 잠깐|curtains, backlighting, profile|=kiss|upside-down, closed eyes|standing, blush
@boxingpair|링 위의 약속|boxing ring, boxing gloves|tank top, boxing shorts|sports bra, shorts
가드를 올려|boxing, motion lines, dutch angle|>punching|leaning forward, clenched teeth|blocking, serious
종이 울린 뒤|sweat, towel, from side|<arm on another's shoulder|sitting, exhausted|smile, leaning forward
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
        id:key + '-' + index++, group, title:location + ' · ' + title,
        scene:['yuri', settingTags, details].join(', '),
        a:[outfitA, sideA + tag, a].join(', '),
        b:[outfitB, sideB + tag, b].join(', ')
      });
    }
  }
  window.NAIDuoCatalog = {groups, labels, rows};
}());
