// One outfit per concept. Korean name | search aliases | prompt tags.
// Editorial references: pixivision.net/ja/t/16, /ja/t/90, /ja/a/10584,
// /en/a/10939 and the app's bundled Danbooru general tags.
(function () {
  'use strict';
  // Further references: pixivision.net/en/t/36/ and /en/a/7579.
  var rows = `가든 티파티|애프터눈 티,정원 파티|floral print dress, picture hat, hat flower, lace gloves, pearl earrings
가면무도회|베네치아,마스커레이드|masquerade mask, evening gown, feather hair ornament, elbow gloves, pearl necklace
간호사|너스,간호복|nurse, nurse cap, collared dress, short sleeves, buttons, pantyhose
강시|중국강시|jiangshi costume, chinese hat, ofuda, wide sleeves, chinese knot
갸루|걸스패션,코갸루|gyaru, cardigan, plaid skirt, loose socks, scrunchie, loafers
고딕 로리타|고스로리,고스 로리타,고딕 드레스|gothic lolita, lace-trimmed dress, corset, hair flower, lace choker, headdress, mary janes
고양이 후드|냥이 후드,고양이 귀,네코|cat hood, hoodie, oversized clothes, sleeves past fingers, striped socks, sneakers
공주|프린세스,왕녀,공주 드레스|princess, tiara, puffy dress, layered skirt, puffy sleeves, pendant, elbow gloves
교복|블레이저 교복,하이틴|school uniform, blazer, plaid skirt, bowtie, kneehighs, loafers
구름 홈웨어|수면 반바지,홈웨어|cloud print, hooded cardigan, lace-trimmed shorts, pom pom (clothes), slippers
기모노|후리소데,일본 전통복|floral print kimono, furisode, obi, kanzashi, tabi, zouri
나비 요정|페어리,꽃의 요정|fairy, butterfly wings, flower-trimmed dress, flower wreath, anklet
노르딕 겨울 여행|설원,겨울 코디|fur hat, duffel coat, scarf, mittens, snow boots
눈꽃 케이프|겨울 망토,설원 공주|fur-trimmed capelet, sweater dress, snowflake choker, mittens, ankle boots
달의 사제|달빛 신관,달의 여사제|priestess, crescent hair ornament, veil, long dress, detached sleeves, armlet
댄서|벨리댄서,아라비안|dancer, arabian clothes, harem pants, veil, bracelet, anklet
동화 앨리스|앨리스,이상한 나라|pinafore dress, frilled apron, puffy short sleeves, hair bow, striped thighhighs, mary janes
디른들|디안들,독일 전통복|dirndl, puffy short sleeves, bodice, cross-laced clothes, apron, waist bow
디스코 댄서|디스코,나팔바지,복고 댄스|halterneck, crop top, bell-bottoms, platform footwear, hoop earrings
디제이|네온 디제이,클럽|dj, headphones around neck, off-shoulder shirt, shorts, leg warmers, sneakers
딸기 쇼트케이크|딸기 케이크,디저트룩|food-themed clothes, strawberry print, frilled apron, layered skirt, bow hairband, mary janes
라이프가드|구조대원,해변 구조원|one-piece swimsuit, whistle, high-waist shorts, sandals
레몬 피크닉|피크닉룩,깅엄체크|gingham skirt, front-tie top, lemon earrings, boater hat, sandals
레이스 카디건|시스루 가디건,레이어드 카디건|open cardigan, see-through sleeves, lace-trimmed camisole, long skirt, pendant
레이싱 퀸|레이스퀸,레이싱 모델|race queen, cropped jacket, miniskirt, checkered clothes, knee boots, fingerless gloves
레인코트|비옷,우비,장화|raincoat, hood up, rubber boots, transparent umbrella
레트로 핀업|복고풍,빈티지|polka dot dress, halter dress, belt, hair scarf, sunglasses, pumps
로맨틱 양산형|양산형,료산가타,리본 블라우스|blouse, neck ribbon, high-waist skirt, heart belt, bow hairband, mary janes
롤러 디스코|롤러걸,롤러스케이트|roller skates, halter shirt, high-waist shorts, striped socks, hair ribbon
르네상스 귀족|귀족 영애,궁정 드레스|renaissance clothes, high collar, neck ruff, juliet sleeves, long dress, pearl necklace
리듬체조 선수|체조복,체조 선수|rhythmic gymnastics, leotard, asymmetrical clothes, glitter, hair ribbon, ballet slippers
리본 코케트|코케트,발목 리본|bow camisole, lace trim, bubble skirt, ribbon-trimmed socks, ankle ribbon, mary janes
리조트 맥시|휴양지,맥시 드레스|strapless dress, long dress, gradient dress, wide brim, straw hat, wedge heels
마녀|위치,마법사|witch hat, capelet, asymmetrical dress, crescent hair ornament, lace-up boots
마도학자|마법학교,마법 학자|hooded robe, sweater vest, collared shirt, necktie, pleated skirt, emblem
마린 원피스|세일러 원피스,마린룩|sailor dress, sailor collar, neck ribbon, pleated skirt, boater hat, loafers
마법소녀|마법 소녀,변신 히로인|magical girl, heart brooch, layered skirt, puffy sleeves, detached sleeves, back bow, knee boots
마술사|스테이지 매직,일루셔니스트|top hat, corset, cape, playing card, elbow gloves, fishnet pantyhose
마츠리 축제복|핫피,여름 축제복|happi, headband, sarashi, shorts, tabi, sandals
메이드|클래식 메이드,하녀|victorian maid, maid headdress, long dress, frilled apron, long sleeves, neck ribbon
모던 차이나|차이나풍,중화풍 투피스|mandarin collar, sleeveless shirt, chinese knot, pleated skirt, hair ornament, ankle boots
모리걸|숲속 소녀,모리계|mori kei, layered clothes, long skirt, knit sweater, lace trim, satchel
무녀|미코,신사 무녀|miko, red hakama, wide sleeves, hair ribbon, tabi, zouri
문학소녀|책벌레,독서가|round eyewear, cable knit, cardigan, long skirt, satchel, loafers
물의 정령|물의 요정,운디네|liquid dress, water, pearl earrings, anklet, barefoot
뮤지컬 디바|디바,가희,오페라|glitter dress, single-shoulder dress, side slit, feather boa, earrings, high heels
바니걸|토끼 소녀,버니걸|playboy bunny, rabbit ears, strapless leotard, bowtie, detached collar, wrist cuffs, pantyhose
바드|음유시인,방랑 악사|bard, beret, hat feather, puffy sleeves, vest, capelet, harp
바리스타|카페 점원,카페 유니폼|collared shirt, sleeves rolled up, vest, waist apron, necktie, name tag
바이올리니스트|바이올린,클래식 연주회|single-shoulder dress, satin, hair flower, pearl earrings, violin
발레리나|발레복,발레|ballet, tutu, leotard, ribbon, ballet slippers, pantyhose
발레코어|발레 연습복,발레리나룩|cropped sweater, camisole, layered skirt, leg warmers, ballet slippers, hair ribbon
발코니 가운|로브,실크 가운|robe, wide sleeves, satin, sash, lace trim, slippers
배구 선수|배구,배구부,배구복|volleyball uniform, tight shirt, short shorts, knee pads, sneakers
백리스 이브닝|등파인 드레스,백리스,이브닝 드레스|backless dress, long dress, satin, pearl necklace, tassel earrings, high heels
백의 연구원|과학자,연구원,박사|scientist, lab coat, turtleneck, id card, pants, loafers
뱀파이어|흡혈귀,드라큘라|vampire costume, high collar, cape, frilled shirt, corset, layered skirt, red gemstone
버블 팝|버블 스커트,팝 코디|cropped jacket, bubble skirt, striped thighhighs, star earrings, platform footwear
버섯 요정|버섯 모자,숲의 요정|mushroom hat, polka dot, capelet, pumpkin-shaped pants, striped socks, ankle boots
별자리 점성술사|점술가,별점,타로|constellation costume, star print, veil, circlet, tarot card, armlet
보헤미안|히피,보호룩|off-shoulder shirt, long skirt, floral print, fringe trim, necklace, sandals
봄꽃 데이트|봄나들이,데이트룩|cardigan on shoulders, sleeveless shirt, floral print skirt, shoulder bag, flats
비치 파레오|파레오,비치웨어,해변|one-piece swimsuit, sarong, hibiscus, sun hat, anklet, sandals
빨간 망토|붉은 망토,레드 라이딩 후드|red hood, red capelet, hood up, cross-laced dress, apron, ankle boots
사슴 정령|숲의 수호자,사슴 요정|deer antlers, hair flower, leaf skirt, corset, vines, barefoot
사이버펑크|사이버,네온|cyberpunk, glowing clothes, cropped jacket, pleated skirt, star choker, platform boots
산타걸|크리스마스,산타|santa dress, santa hat, fur trim, belt, bell, boots
서스펜더 쇼츠|멜빵 반바지,브런치|blouse, sleeves rolled up, suspender shorts, boater hat, loafers
서스펜더 스커트|멜빵치마,서스펜더 치마|suspender skirt, high collar, lace shirt, juliet sleeves, neck ribbon, ankle boots
서커스 단장|링마스터,서커스|mini top hat, tailcoat, epaulettes, high-waist shorts, bowtie, knee boots
서퍼|서핑,서핑 보드|sports bikini, side-tie shorts, anklet, surfboard, barefoot
설녀|눈의 여왕,겨울 여왕|fur-trimmed kimono, snowflake print, snowflake hair ornament, wide sleeves, obi
세일러복|세라복,세일러 교복|serafuku, sailor collar, neckerchief, pleated skirt, kneehighs, loafers
소악마|데빌걸,꼬마 악마|small horns, bat wings, heart choker, frilled corset, high-low skirt, lace-up boots
수국 아가씨|수국,플라워 보닛|hydrangea, bonnet, empire waist, puffy sleeves, long dress, ribbon trim
수녀|시스터,수녀복|nun, habit, veil, long dress, cross necklace, wide sleeves
스위트 로리타|아마로리,달콤한 로리타|sweet lolita, candy print, puffy dress, frilled hairband, wrist cuffs, mary janes
스튜어디스|승무원,항공 승무원|flight attendant, pillbox hat, ascot, pencil skirt, pantyhose, pumps
스팀펑크|증기기관,빅토리안|steampunk, gears, mini hat, corset, high-low skirt, lace-up boots
시스루 블라우스|오간자,퍼프 블라우스|blouse, see-through sleeves, puffy long sleeves, high-waist pants, belt, pumps
신부|웨딩,웨딩드레스,브라이덜|wedding dress, bridal veil, lace gloves, pearl necklace, hair flower, train
아가일 카페룩|베레모,카페 데이트|beret, argyle sweater, collared shirt, button up skirt, pantyhose, lace-up boots
아오자이|베트남 전통복|ao dai, vietnamese clothes, high collar, long sleeves, side slit, pants
아이돌|무대 의상,아이돌 의상|idol clothes, mini crown, star brooch, layered skirt, frilled sleeves, asymmetrical gloves, ankle boots
아이스크림 판매원|아이스크림,소다 가게|paper hat, striped shirt, bowtie, waist apron, pleated skirt, ice cream cone
약초상|약사,약초사|hooded capelet, pinafore dress, leather belt, pouch, basket, herb
양치기 소녀|양치기,시골 소녀|bonnet, gingham dress, puffy sleeves, waist apron, ribbon, boots
어깨트임 원피스|어깨 틈,컷아웃 원피스|shoulder cutout, turtleneck dress, long sleeves, belt, thigh boots
엔젤릭 하프 연주자|하프 연주자,천상의 악사|feather-trimmed dress, winged hairband, high-low skirt, back ribbon, harp
여경|경찰,경찰 제복|police uniform, peaked cap, badge, necktie, pencil skirt, belt
여름 원피스|원피스,밀짚모자,바캉스,선드레스|sundress, straw hat, hat ribbon, floral print, sandals, basket
여신|그리스 여신,그리스 신화|ancient greek clothes, toga, laurel crown, armlet, sandals
여왕|퀸,왕비|crown, fur-trimmed cape, long dress, pendant, ornate clothes, gloves
여우 가면 신령|여우신,키츠네,여우 가면|fox mask, haori, kimono, shimenawa, bell, geta
연금술사|포션,알케미스트|capelet, apron, belt pouch, potion, gloves, ankle boots
오리엔탈 선녀|선녀,한푸,중국 선녀|hanfu, wide sleeves, long skirt, floating scarf, hair stick, tassel earrings
오이란|기모노풍,에도|oiran, ornate clothes, obi, hair stick, kanzashi, platform footwear
오프숄더 니트|오프숄더 스웨터,어깨 니트|off-shoulder sweater, ribbed sweater, miniskirt, pendant, thighhighs, ankle boots
오피스룩|오피스 레이디,비서,정장|office lady, suit jacket, collared shirt, pencil skirt, pantyhose, high heels
와이투케이|Y2K,밀레니엄|y2k fashion, tinted eyewear, crop top, lowleg pants, star necklace, platform footwear
요가복|필라테스,애슬레저,요가|sports bra, yoga pants, high-waist pants, barefoot
요정 날개 망토|나방 요정,나비 케이프|moth wings, hooded capelet, fur collar, layered dress, ribbon choker
웨이트리스|다이너,패밀리 레스토랑|waitress, collared dress, short sleeves, waist apron, name tag, roller skates
유령 극장 가수|오페라의 유령,팬텀|half mask, high collar, cape, lace dress, rose, choker
유메카와|꿈귀여움,유메카와이|yume kawaii, oversized clothes, sweater, frilled shorts, star hair ornament, striped socks, platform footwear
유카타|여름 축제,마츠리|yukata, floral print, obi, hair flower, geta, drawstring bag
육상 선수|육상부,러닝,달리기|track and field, track uniform, crop top, short shorts, sneakers
은방울꽃 요정|은방울꽃,꽃요정|lily of the valley, flower dress, flower underskirt, bell, leaf hair ornament, flower anklet
의사|닥터,여의사|doctor, lab coat, collared shirt, stethoscope, pencil skirt, pumps
이집트 신관|파라오,아누비스,고대 이집트|ancient egyptian clothes, collar, circlet, armlet, sandals
인도 무희|무희,인도 무희|indian clothes, sari, veil, forehead jewel, bangle, anklet
인어 공주|머메이드,인어|mermaid costume, mermaid dress, scales, shell hair ornament, pearl necklace
인형|구체관절 인형,돌 드레스|bonnet, frilled dress, puffy sleeves, back bow, lace-trimmed legwear, mary janes
잉글리시 로즈|장미 드레스,로즈 가든|rose print, off-shoulder dress, corset, lace-trimmed gloves, hair flower, high heels
재즈 싱어|재즈 가수,플래퍼|sleeveless dress, fringe trim, feather hair ornament, pearl necklace, elbow gloves, high heels
제과사|파티시에,셰프,요리사|chef hat, double-breasted, neckerchief, apron, gingham skirt, whisk
중화 찻집|중화풍 찻집,차이나 카페|chinese clothes, mandarin collar, puffy sleeves, frilled apron, short dress, chinese knot
지뢰계|지뢰,지뢰녀,지라이케이|jirai kei, frilled shirt, suspender skirt, heart brooch, lace choker, platform footwear
차이나 드레스|치파오,중국 드레스|china dress, mandarin collar, chinese knot, floral print, side slit, high heels
천사|엔젤,천사복|halo, angel wings, feather-trimmed dress, wide sleeves, anklet
체리 걸|체리,과일 레트로|cherry print, tied shirt, high-waist shorts, hoop earrings, hair scarf, sandals
체육복|트레이닝복,체육대회|gym shirt, tight shirt, shorts, ankle socks, sneakers
초승달 잠옷|나이트가운,잠옷 원피스|frilled nightgown, nightcap, moon print, lace trim, slippers
치어리더|응원단,치어걸|cheerleader, sleeveless shirt, pleated skirt, pom pom (cheerleading), wristband, sneakers
카라 니트 투피스|니트 셋업,니트 투피스|collared sweater, skirt set, ribbed sweater, miniskirt, belt, knee boots
카우걸|서부극,웨스턴|cowboy hat, bandana, fringe trim, denim shorts, cowboy boots, belt buckle
카지노 딜러|딜러,트럼프|vest, dress shirt, bowtie, arm garter, miniskirt, diamond print, pantyhose
캠퍼스 프레피|프레피,대학생,아이비룩|argyle sweater vest, collared shirt, beret, pleated skirt, loafers, shoulder bag
케이블 니트 베스트|꽈배기 니트,니트 베스트|cable knit, sweater vest, oversized shirt, puffy sleeves, kneehighs, loafers
케이프 코트|망토 코트,겨울 데이트|capelet, double-breasted, coat, plaid scarf, beret, gloves, knee boots
크리스탈 드레스|보석 드레스,수정|glitter dress, layered dress, crystal earrings, tiara
클래식 백조|백조,스완|feather dress, strapless dress, feather hair ornament, pearl choker, sheer gloves
키구루미|동물 잠옷,동물옷|kigurumi, animal hood, hood up, oversized clothes, slippers
탐정|명탐정,셜록|deerstalker, capelet, plaid coat, collared shirt, neck ribbon, ankle boots
테니스 선수|테니스복,테니스부|tennis uniform, sleeveless shirt, pleated skirt, wristband, sneakers
텐시카이와이|천사계,사이버 서브컬처|tenshi kaiwai, oversized clothes, track jacket, headphones, leg warmers, platform footwear
토끼 시계공|시계 토끼,흰토끼|rabbit ears, top hat, waistcoat, ascot, pocket watch, tailcoat, frilled skirt
토끼 카페|토끼 앞치마,토끼 메이드|rabbit ear hairband, heart apron, puffy sleeves, gingham dress, bowtie, ribbon-trimmed socks
트렌치 시티룩|트렌치코트,가을 코디|trench coat, turtleneck sweater, jeans, handbag, ankle boots
트위드 셋업|투피스,셋업|skirt suit, cropped jacket, buttons, pearl necklace, handbag, pumps
파자마|잠옷,홈웨어|pajamas, striped pajamas, sleep mask, slippers
파티 드레스|칵테일 드레스,이브닝 드레스|cocktail dress, off-shoulder dress, handbag, pearl earrings, high heels
패션 모델|런웨이,하이패션|asymmetrical dress, single-shoulder dress, belt, hoop earrings, platform heels
페스티벌 룩|축제룩,여름 페스티벌|halter shirt, denim shorts, fringe trim, flower wreath, ankle boots
페어리코어|숲속 소녀,요정룩|asymmetrical skirt, lace shirt, layered clothes, butterfly hair ornament, ribbon choker, sandals
프렌치 걸리|프렌치걸리,파리 소녀|french girly, blouse, neck ribbon, plaid skirt, beret, shoulder bag, mary janes
플라멩코|플라멩코 드레스,스페인 무희|flamenco dress, polka dot dress, frilled skirt, hair flower, hoop earrings, high heels
피겨 스케이터|피겨복,피겨스케이팅|figure skating dress, gradient dress, sequins, pantyhose, ice skates
하와이안 훌라|훌라,하와이|hawaiian clothes, grass skirt, lei, hibiscus, anklet
하카마|다이쇼,하이카라|meiji schoolgirl uniform, hakama skirt, print kimono, hair bow, lace-up boots
하트 키치|하트룩,키치|heart print, cardigan, pleated skirt, heart earrings, hairclip, platform footwear
한복|전통 한복,저고리|hanbok, korean clothes, long skirt, tassel, hair ribbon
한여름 데님|데님룩,청치마|off-shoulder shirt, denim skirt, belt, hair scarf, sneakers
해변 셔츠룩|비치 셔츠,휴양지 셔츠|open shirt, camisole, denim shorts, eyewear on head, sandals
현대 와풍|와양절충,기모노 드레스|kimono dress, obi, high-low skirt, lace trim, lace-up boots
홀터넥 플리츠|홀터넥 원피스,홀터넥 드레스|halter dress, empire waist, pleated dress, ankle strap, sandals
화가|아틀리에,미술가|beret, smock, paint splatter, sleeves rolled up, overalls, sneakers
화원 플로리스트|플로리스트,꽃집|floral print shirt, waist apron, long skirt, hair scarf, flower basket
후드 판초|숲길 산책,판초|hood, poncho, pom pom (clothes), shorts, patterned legwear, fur boots
휘핑크림 드레스|크림 드레스,케이크|layered dress, frilled sleeves, lace-trimmed skirt, back bow, mini hat, ribbon-trimmed socks`;
  window.NAIOutfits = NAIKoreanCatalog(rows);
}());
