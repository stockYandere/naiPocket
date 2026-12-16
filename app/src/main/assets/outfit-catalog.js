// One outfit per concept. Korean name | search aliases | prompt tags.
// Editorial references: pixivision.net/ja/t/16, /ja/t/90, /ja/a/10584,
// /en/a/10939 and the app's bundled Danbooru general tags.
(function () {
  'use strict';
  var rows = `가면무도회|베네치아,마스커레이드|masquerade mask, evening gown, feather hair ornament, elbow gloves, pearl necklace
간호사|너스,간호복|nurse, nurse cap, collared dress, short sleeves, buttons, pantyhose
강시|중국강시|jiangshi costume, chinese hat, ofuda, wide sleeves, chinese knot
갸루|걸스패션,코갸루|gyaru, cardigan, plaid skirt, loose socks, scrunchie, loafers
고딕 로리타|고스로리,고스 로리타,고딕 드레스|gothic lolita, lace-trimmed dress, corset, hair flower, lace choker, headdress, mary janes
공주|프린세스,왕녀,공주 드레스|princess, tiara, puffy dress, layered skirt, puffy sleeves, pendant, elbow gloves
괴도|팬텀시프|top hat, domino mask, tailcoat, cape, bowtie, gloves
교복|블레이저 교복,하이틴|school uniform, blazer, plaid skirt, bowtie, kneehighs, loafers
군악대|마칭밴드,고적대|band uniform, shako cap, epaulettes, aiguillette, pleated skirt, knee boots
기모노|후리소데,일본 전통복|floral print kimono, furisode, obi, kanzashi, tabi, zouri
기사 드레스|여기사,갑옷 드레스,기사단장|knight, armored dress, pauldrons, gauntlets, cape, brooch
나비 요정|페어리,꽃의 요정|fairy, butterfly wings, flower-trimmed dress, flower wreath, anklet
닌자|쿠노이치,여닌자|ninja, scarf, sleeveless kimono, fishnets, arm guards, sash
댄서|벨리댄서,아라비안|dancer, arabian clothes, harem pants, veil, bracelet, anklet
동화 앨리스|앨리스,이상한 나라|pinafore dress, frilled apron, puffy short sleeves, hair bow, striped thighhighs, mary janes
디른들|디안들,독일 전통복|dirndl, puffy short sleeves, bodice, cross-laced clothes, apron, waist bow
레이싱 퀸|레이스퀸,레이싱 모델|race queen, cropped jacket, miniskirt, checkered clothes, knee boots, fingerless gloves
레트로 핀업|복고풍,빈티지|polka dot dress, halter dress, belt, hair scarf, sunglasses, pumps
록 밴드|록스타,펑크,락밴드|punk, leather jacket, plaid skirt, studded belt, fishnet pantyhose, combat boots
르네상스 귀족|귀족 영애,궁정 드레스|renaissance clothes, high collar, neck ruff, juliet sleeves, long dress, pearl necklace
마녀|위치,마법사|witch hat, capelet, asymmetrical dress, crescent hair ornament, lace-up boots
마법소녀|마법 소녀,변신 히로인|magical girl, heart brooch, layered skirt, puffy sleeves, detached sleeves, back bow, knee boots
메이드|클래식 메이드,하녀|victorian maid, maid headdress, long dress, frilled apron, long sleeves, neck ribbon
모리걸|숲속 소녀,모리계|mori kei, layered clothes, long skirt, knit sweater, lace trim, satchel
무녀|미코,신사 무녀|miko, red hakama, wide sleeves, hair ribbon, tabi, zouri
뮤지컬 디바|디바,가희,오페라|glitter dress, single-shoulder dress, side slit, feather boa, earrings, high heels
바니걸|토끼 소녀,버니걸|playboy bunny, rabbit ears, strapless leotard, bowtie, detached collar, wrist cuffs, pantyhose
바리스타|카페 점원,카페 유니폼|collared shirt, sleeves rolled up, vest, waist apron, necktie, name tag
바이커|라이더,모터사이클|biker clothes, leather pants, cropped jacket, fingerless gloves, belt, boots
발레리나|발레복,발레|ballet, tutu, leotard, ribbon, ballet slippers, pantyhose
뱀파이어|흡혈귀,드라큘라|vampire costume, high collar, cape, frilled shirt, corset, layered skirt, red gemstone
보헤미안|히피,보호룩|off-shoulder shirt, long skirt, floral print, fringe trim, necklace, sandals
비행사|파일럿,에비에이터|aviator cap, goggles on head, bomber jacket, scarf, gloves, lace-up boots
빨간 망토|붉은 망토,레드 라이딩 후드|red hood, red capelet, hood up, cross-laced dress, apron, ankle boots
사이버펑크|사이버,네온|cyberpunk, glowing clothes, cropped jacket, bodysuit, visor cap, platform boots
산타걸|크리스마스,산타|santa dress, santa hat, fur trim, belt, bell, boots
서커스 단장|링마스터,서커스|mini top hat, tailcoat, epaulettes, high-waist shorts, bowtie, knee boots
설녀|눈의 여왕,겨울 여왕|fur-trimmed kimono, snowflake print, snowflake hair ornament, wide sleeves, obi
세일러복|세라복,세일러 교복|serafuku, sailor collar, neckerchief, pleated skirt, kneehighs, loafers
수녀|시스터,수녀복|nun, habit, veil, long dress, cross necklace, wide sleeves
스튜어디스|승무원,항공 승무원|flight attendant, pillbox hat, ascot, pencil skirt, pantyhose, pumps
스팀펑크|증기기관|steampunk, goggles on head, gears, corset, high-low skirt, lace-up boots
스포티 스트리트|스트릿,애슬레저|track jacket, bike shorts, baseball cap, shoulder bag, sneakers
신부|웨딩,웨딩드레스,브라이덜|wedding dress, bridal veil, lace gloves, pearl necklace, hair flower, train
아오자이|베트남 전통복|ao dai, vietnamese clothes, high collar, long sleeves, side slit, pants
아이돌|무대 의상,아이돌 의상|idol clothes, mini crown, star brooch, layered skirt, frilled sleeves, asymmetrical gloves, ankle boots
양치기 소녀|양치기,시골 소녀|bonnet, gingham dress, puffy sleeves, waist apron, ribbon, boots
엘프 궁수|레인저,숲의 궁수|hooded cloak, tunic, leather belt, arm guards, lace-up boots, leaf hair ornament
여경|경찰,경찰 제복|police uniform, peaked cap, badge, necktie, pencil skirt, belt
여름 원피스|원피스,밀짚모자,바캉스,선드레스|sundress, straw hat, hat ribbon, floral print, sandals, basket
여신|그리스 여신,그리스 신화|ancient greek clothes, toga, laurel crown, armlet, sandals
여왕|퀸,왕비|crown, fur-trimmed cape, long dress, pendant, ornate clothes, gloves
오리엔탈 선녀|선녀,한푸,중국 선녀|hanfu, wide sleeves, long skirt, floating scarf, hair stick, tassel earrings
오피스룩|오피스 레이디,비서,정장|office lady, suit jacket, collared shirt, pencil skirt, pantyhose, high heels
우주비행사|우주복,우주인|spacesuit, space helmet, gloves, boots, shoulder patch
웨이트리스|다이너,패밀리 레스토랑|waitress, collared dress, short sleeves, waist apron, name tag, roller skates
유카타|여름 축제,마츠리|yukata, floral print, obi, hair flower, geta, drawstring bag
인도 무희|무희,인도 무희|indian clothes, sari, veil, forehead jewel, bangle, anklet
인어 공주|머메이드,인어|mermaid costume, mermaid dress, scales, shell hair ornament, pearl necklace
인형|구체관절 인형,돌 드레스|bonnet, frilled dress, puffy sleeves, back bow, lace-trimmed legwear, mary janes
장교|군복,군인,제복|military dress uniform, peaked cap, epaulettes, aiguillette, medal, boots
저승사자|사신,그림 리퍼|hooded cloak, hood up, torn clothes, long dress, chain, skull brooch
정글 탐험가|탐험가,사파리|pith helmet, safari jacket, shorts, utility belt, kneehighs, boots
지뢰계|지뢰,지뢰녀,지라이케이|jirai kei, frilled shirt, suspender skirt, heart brooch, lace choker, platform footwear
집사|여집사,버틀러|butler, tailcoat, vest, dress shirt, bowtie, gloves, dress pants
차이나 드레스|치파오,중국 드레스|china dress, mandarin collar, chinese knot, floral print, side slit, high heels
천사|엔젤,천사복|halo, angel wings, feather-trimmed dress, wide sleeves, anklet
체육복|트레이닝복,체육대회|gym uniform, track pants, track jacket, headband, sneakers
치어리더|응원단,치어걸|cheerleader, sleeveless shirt, pleated skirt, pom pom (cheerleading), wristband, sneakers
카우걸|서부극,웨스턴|cowboy hat, bandana, fringe trim, denim shorts, cowboy boots, belt buckle
카지노 딜러|딜러,트럼프|vest, dress shirt, bowtie, arm garter, miniskirt, diamond print, pantyhose
캠퍼스 프레피|프레피,대학생,아이비룩|argyle sweater vest, collared shirt, beret, pleated skirt, loafers, shoulder bag
크리스탈 드레스|보석 드레스,수정|glitter dress, layered dress, crystal earrings, tiara
키구루미|동물 잠옷,동물옷|kigurumi, animal hood, hood up, oversized clothes, slippers
탐정|명탐정,셜록|deerstalker, capelet, plaid coat, collared shirt, neck ribbon, ankle boots
테니스 선수|테니스복|tennis uniform, visor cap, polo shirt, pleated skirt, wristband, sneakers
테크웨어|전술복,테크룩|techwear, oversized clothes, jacket, cargo pants, belt, belt pouch, combat boots
토끼 시계공|시계 토끼,흰토끼|rabbit ears, top hat, waistcoat, ascot, pocket watch, tailcoat, frilled skirt
트렌치 시티룩|트렌치코트,가을 코디|trench coat, turtleneck sweater, jeans, handbag, ankle boots
파자마|잠옷,홈웨어|pajamas, striped pajamas, sleep mask, slippers
파티 드레스|칵테일 드레스,이브닝 드레스|cocktail dress, off-shoulder dress, handbag, pearl earrings, high heels
패션 모델|런웨이,하이패션|asymmetrical dress, single-shoulder dress, belt, hoop earrings, platform heels
페스티벌 룩|축제룩,여름 페스티벌|halter shirt, denim shorts, fringe trim, flower wreath, ankle boots
플라멩코|플라멩코 드레스,스페인 무희|flamenco dress, polka dot dress, frilled skirt, hair flower, hoop earrings, high heels
피겨 스케이터|피겨복,피겨스케이팅|figure skating dress, gradient dress, sequins, pantyhose, ice skates
하카마|다이쇼,하이카라|meiji schoolgirl uniform, hakama skirt, print kimono, hair bow, lace-up boots
한복|전통 한복,저고리|hanbok, korean clothes, long skirt, tassel, hair ribbon
해군|해군 제복,수병|naval uniform, sailor hat, double-breasted, buttons, gloves, skirt
해적 선장|해적,여해적,선장|pirate costume, tricorne, hat feather, frilled shirt, corset, sash, boots
화가|아틀리에,미술가|beret, smock, paint splatter, sleeves rolled up, overalls, sneakers`;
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
  window.NAIOutfits = { catalog: catalog, search: search };
}());
