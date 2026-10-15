"""Reproducible, editorially selected outfit and scenery combinations.

Variants are our component substitutions, not a claim that each was on a runway.
One line is one indivisible random prompt. Sources are in research/bundles-2026.md.
"""
from pathlib import Path
import json

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / 'app/src/main/assets/random'
records = []

def add(category, family, prompt, source):
    tokens = list(dict.fromkeys(t.strip() for t in prompt.split(',') if t.strip()))
    records.append(dict(category=category, family=family, prompt=', '.join(tokens), source=source))

# Four explicitly chosen lower-half combinations per top/layering formula.
# Format: family | upper half | four complete lower halves | accessories | source
tops = '''
카디건 데일리|cardigan, camisole|jeans, flats;pleated skirt, socks, loafers;long skirt, sneakers;pants, pumps|handbag|F1
니트와 셔츠|sweater, collared shirt|pleated skirt, loafers;jeans, sneakers;pants, oxfords;miniskirt, pantyhose, ankle boots|shoulder bag|F2
블레이저 캐주얼|blazer, t-shirt|jeans, sneakers;pants, loafers;miniskirt, knee boots;long skirt, flats|belt, handbag|F2
프렌치 스트라이프|striped shirt, long sleeves|jeans, flats;pants, loafers;long skirt, sandals;denim shorts, sneakers|shoulder bag|F3
폴로와 스커트|collared shirt, short sleeves|bubble skirt, sneakers;pleated skirt, sneakers;miniskirt, socks, loafers;long skirt, sneakers|handbag|F1
로맨틱 러플|frilled shirt|jeans, pumps;long skirt, sandals;miniskirt, mary janes;pants, flats|earrings|S
보헤미안 니트|sweater, ribbed sweater|long skirt, sneakers;long skirt, cowboy boots;jeans, ankle boots;denim shorts, sandals|necklace, shoulder bag|F1
가죽 재킷 믹스|jacket, leather jacket, t-shirt|long skirt, sneakers;jeans, ankle boots;miniskirt, knee boots;pants, loafers|belt, earrings|F1
청재킷 산책|jacket, denim jacket, camisole|long skirt, sandals;pants, sneakers;miniskirt, flats;denim shorts, sneakers|shoulder bag|S
탱크톱 미니멀|tank top|jeans, sandals;pants, flats;long skirt, sandals;pleated skirt, sneakers|necklace, handbag|F1
셔츠와 니트 조끼|collared shirt, sweater vest|pleated skirt, loafers;pants, oxfords;jeans, flats;miniskirt, socks, mary janes|belt, shoulder bag|F4
트렌치 레이어링|trench coat, collared shirt|jeans, flats;pants, loafers;long skirt, ankle boots;miniskirt, pantyhose, knee boots|handbag|F5
크롭 재킷|cropped jacket, blouse|jeans, pumps;pants, pumps;pleated skirt, flats;miniskirt, mary janes|earrings, handbag|F2
오프숄더 데이트|off-shoulder shirt, long sleeves|long skirt, sandals;jeans, pumps;miniskirt, knee boots;pants, flats|necklace|S
후드 스트리트|hoodie|jeans, sneakers;cargo skirt, sneakers;bike shorts, socks, sneakers;pleated skirt, sneakers|cap, backpack|S
스웨트 캐주얼|sweater, loose clothes|jeans, sneakers;long skirt, sneakers;pants, sneakers;miniskirt, socks, loafers|shoulder bag|S
스포츠 믹스|jacket, sportswear|sweatpants, sneakers;long skirt, sneakers;shorts, socks, sneakers;pleated skirt, sneakers|cap, shoulder bag|F6
보머 데일리|jacket, tank top|lowleg pants, jeans, sneakers;miniskirt, knee boots;long skirt, flats;pants, loafers|belt, shoulder bag|F7
터틀넥 오피스|turtleneck sweater|pants, loafers;long skirt, ankle boots;jeans, flats;miniskirt, pantyhose, knee boots|earrings, handbag|S
수트 재킷 포멀|suit jacket, blouse|pants, pumps;skirt, pumps;pleated skirt, loafers;long skirt, flats|brooch, handbag|S
웨이스트코트|waistcoat, sleeveless|pants, sandals;jeans, flats;long skirt, loafers;shorts, socks, loafers|belt, shoulder bag|S
시어 레이어링|blouse, see-through sleeves, camisole|long skirt, pumps;pants, pumps;jeans, flats;pleated skirt, sandals|necklace, handbag|F2
캐미솔과 셔츠|camisole, collared shirt, open shirt|jeans, sandals;long skirt, sandals;denim shorts, sneakers;pants, flats|shoulder bag|S
크롭톱 캐주얼|crop top|jeans, sneakers;cargo skirt, sneakers;long skirt, sandals;denim shorts, high tops|belt, shoulder bag|S
아란 니트 겨울|aran sweater, coat|jeans, ankle boots;long skirt, boots;pants, loafers;miniskirt, pantyhose, knee boots|scarf, handbag|F6
피코트 겨울|peacoat, turtleneck sweater|jeans, ankle boots;pleated skirt, pantyhose, loafers;pants, oxfords;long skirt, boots|scarf, gloves|S
더플코트 데일리|duffel coat, sweater|jeans, sneakers;plaid skirt, pantyhose, loafers;pants, ankle boots;long skirt, boots|scarf, handbag|S
케이프 니트|poncho, turtleneck sweater|jeans, knee boots;long skirt, ankle boots;pants, loafers;miniskirt, pantyhose, knee boots|handbag|S
프레피 타이|collared shirt, necktie, blazer|pleated skirt, loafers;pants, oxfords;plaid skirt, socks, mary janes;jeans, sneakers|shoulder bag|F2
드레스 셔츠|dress shirt, long sleeves|pants, pumps;jeans, flats;long skirt, sandals;pleated skirt, loafers|belt, earrings|S
여름 슬리브리스 니트|sleeveless turtleneck, ribbed sweater|long skirt, sandals;jeans, flats;shorts, loafers;pants, sandals|necklace, handbag|S
티셔츠와 스커트|t-shirt|long skirt, sneakers;pleated skirt, sneakers;bubble skirt, sneakers;miniskirt, sneakers|shoulder bag|F1
'''
for row in tops.strip().splitlines():
    family, upper, variants, extras, source = row.split('|')
    for lower in variants.split(';'):
        add('outfits', family, ', '.join([upper, lower, extras]), source)

# Dress silhouettes: each variant has a purposeful layer/shoe pairing.
dresses = '''
슬립 드레스|dress, sleeveless dress, spaghetti strap|cardigan, flats, handbag;jacket, leather jacket, ankle boots, shoulder bag;blazer, pumps, earrings;shirt, open shirt, sneakers, shoulder bag|F1
플로럴 드레스|dress, floral print|sandals, straw hat, handbag;cardigan, flats, necklace;jacket, denim jacket, sneakers, shoulder bag;ankle boots, belt, shoulder bag|S
셔츠 드레스|dress, collared dress, buttons|belt, loafers, handbag;sneakers, shoulder bag;trench coat, ankle boots, handbag;sandals, straw hat, handbag|S
니트 드레스|sweater dress|knee boots, handbag;coat, ankle boots, scarf;flats, necklace, shoulder bag;sneakers, shoulder bag|S
러플 드레스|dress, frilled dress|mary janes, socks, hair ribbon;sandals, earrings, handbag;cardigan, flats, handbag;jacket, sneakers, shoulder bag|F1
이브닝 드레스|dress, long dress|pumps, necklace, earrings;stole, high heels, handbag;halterneck, sandals, bracelet;off shoulder, pumps, necklace|S
서머 선드레스|sundress|sandals, straw hat, shoulder bag;cardigan, flats, handbag;jacket, denim jacket, sneakers, shoulder bag;cross-laced sandals, necklace, handbag|S
미니 드레스|dress, short dress|blazer, knee boots, handbag;cardigan, mary janes, socks;jacket, leather jacket, ankle boots, shoulder bag;flats, hair ribbon, necklace|S
'''
for row in dresses.strip().splitlines():
    family, dress, variants, source = row.split('|')
    for variation in variants.split(';'):
        add('outfits', family, dress + ', ' + variation, source)

# Color is deliberately fixed only for sourced color-led looks, not every variant.
for family, prompt, source in [
    ('레드·핑크 톤 레이어링', 'pink shirt, red cardigan, pants, pumps, red-framed eyewear, handbag', 'F2'),
    ('화이트·가죽 대비', 'white shirt, white pants, leather jacket, belt, black sandals, socks', 'F2'),
    ('화이트 셔츠·레드 팬츠', 'white shirt, sleeveless shirt, blouse, see-through, red pants, pumps, necklace', 'F2'),
    ('핑크·버건디 대비', 'pink shirt, collared shirt, skirt, burgundy skirt, pumps, handbag', 'F8'),
]:
    add('outfits', family, prompt, source)

dates = '''
창가 카페|indoors, cafe, window, table, chair, potted plant
책 카페|indoors, cafe, bookshelf, table, chair
고양이 카페|indoors, cat cafe, cat, table, window
정원 카페|outdoors, cafe, garden, table, chair, flower
해변 카페|outdoors, cafe, beach, ocean, parasol, table
테라스 카페|outdoors, cafe, balcony, railing, potted plant
골목 카페|outdoors, cafe, alley, stone walkway, potted plant
카페 빗물 창|indoors, cafe, window, raindrops, table
베이커리 카페|indoors, bakery, cafe, bread, display case
레코드 카페|indoors, cafe, record store, vinyl record, table
레스토랑 창가|indoors, restaurant, window, table, wine glass
캔들 디너|indoors, restaurant, table, candle, wine glass
정원 레스토랑|outdoors, restaurant, garden, table, flower
강변 레스토랑|outdoors, restaurant, river, table, railing
해변 레스토랑|outdoors, restaurant, beach, ocean, table
호텔 라운지|indoors, hotel, sofa, window, table
루프톱|outdoors, rooftop, cityscape, railing, table
루프톱 바|outdoors, rooftop, bar, cityscape, wine glass
재즈 바|indoors, bar, piano, stage, table
아트 갤러리|indoors, art gallery, painting (object), picture frame, wall
미술관|indoors, museum, sculpture, window
도서관|indoors, library, bookshelf, table, window
동네 서점|indoors, bookstore, bookshelf, book
꽃집|indoors, flower shop, bouquet, potted plant
쇼핑몰|indoors, mall, escalator, shop
수족관|indoors, aquarium, fish, underwater
아케이드|indoors, arcade, arcade cabinet
볼링장|indoors, bowling alley, bowling ball
영화관|indoors, movie theater, seat, screen
극장|indoors, theater, stage, curtain
천문관|indoors, planetarium, star (sky), ceiling
전망대|indoors, observatory, window, cityscape
온실|indoors, greenhouse, plant, flower, glass
빙상장|indoors, skating rink, ice
공원 벤치|outdoors, park, bench, tree, path
공원 분수|outdoors, park, fountain, flower
정원 정자|outdoors, garden, gazebo, flower
장미 정원|outdoors, garden, rose, arch, path
강변 산책|outdoors, river, path, railing, tree
운하 산책|outdoors, canal, bridge, stone walkway
벚꽃 산책|outdoors, cherry blossoms, path, river
놀이공원|outdoors, amusement park, ferris wheel, carousel
회전목마|outdoors, amusement park, carousel
관람차|indoors, ferris wheel, window, cityscape
야시장|outdoors, market, market stall, lantern, street
축제 거리|outdoors, festival, lantern, market stall, food
해변 산책로|outdoors, beach, path, ocean, palm tree
항구 산책|outdoors, harbor, pier, sailboat
호숫가 산책|outdoors, lake, path, tree, bench
온천 마을|outdoors, onsen, river, bridge, lantern
'''
for row in dates.strip().splitlines():
    family, prompt = row.split('|')
    add('locations', family, prompt, 'P1/D1')

nature = '''
바닷가 모래사장|outdoors, beach, sand, ocean, waves
조개 해변|outdoors, beach, seashell, sand, waves
바위 해안|outdoors, shore, rock, ocean, waves
해안 절벽|outdoors, cliff, ocean, horizon
등대 해안|outdoors, lighthouse, cliff, ocean
해안 동굴|outdoors, cave, shore, ocean
열대 섬|outdoors, island, beach, palm tree, ocean
산호 바다|underwater, coral, fish, seafloor
맹그로브 숲|outdoors, wetland, tree, river
바닷가 부두|outdoors, pier, ocean, railing
모래톱|outdoors, beach, sand, island, ocean
언덕 위 바다|outdoors, hill, grass, ocean, horizon
산속 호수|outdoors, lake, mountain, forest
호숫가 오두막|outdoors, lake, hut, forest
호수 목조 부두|outdoors, lake, dock, wooden bridge
수련 연못|outdoors, pond, water lily flower, garden
연못 돌다리|outdoors, pond, stone walkway, garden
강 계곡|outdoors, river, valley, mountain
작은 개울|outdoors, stream, rock, forest
폭포 산책길|outdoors, waterfall, path, forest
다단 폭포|outdoors, waterfall, lake, rock, forest
숲속 폭포|outdoors, waterfall, forest, moss
대나무 숲|outdoors, bamboo forest, path
숲속 오솔길|outdoors, forest, path, tree
숲속 목조 다리|outdoors, forest, wooden bridge, stream
고목 숲|outdoors, forest, tree, moss
숲속 나무집|outdoors, forest, treehouse, wooden bridge
꽃밭 길|outdoors, flower field, path, hill
해바라기 밭|outdoors, flower field, sunflower, path
튤립 정원|outdoors, garden, tulip, path
보라 꽃밭|outdoors, flower field, purple flower, hill
들꽃 초원|outdoors, meadow, flower, grass
밀밭|outdoors, wheat field, path, rural
논과 산|outdoors, rice paddy, mountain, rural
풍차 초원|outdoors, windmill, grasslands, flower
언덕 마을|outdoors, hill, village, stone walkway
산악 마을|outdoors, mountain, village, path
산 능선|outdoors, mountain, mountainous horizon, grass
알프스 초원|outdoors, meadow, mountain, flower
빙하 호수|outdoors, glacier, lake, mountain
설산 계곡|outdoors, mountain, snow, valley
설경 온천|outdoors, onsen, snow, mountain
단풍 숲길|outdoors, forest, autumn leaves, path
단풍 호수|outdoors, lake, autumn leaves, mountain
해안 사구|outdoors, beach, sand, hill, ocean
사막 오아시스|outdoors, desert, oasis, palm tree
협곡 강|outdoors, canyon, river, cliff
물 동굴|cave, water, rock
염호 반영|outdoors, salt flats, water, reflection
화산 풍경|outdoors, volcano, mountain, rock
'''
for row in nature.strip().splitlines():
    family, prompt = row.split('|')
    add('locations', family, prompt, 'P1/P2/D1')

# Existing Danbooru landmark names, paired with distinctive visual components.
landmarks = '''
에펠탑 공원|outdoors, eiffel tower, park, tree
에펠탑 강변|outdoors, eiffel tower, river, bridge
루브르|outdoors, louvre pyramid, architecture, fountain
개선문|outdoors, arc de triomphe, street, architecture
베르사유 정원|outdoors, palace of versailles, garden, fountain
몽생미셸|outdoors, mont st-michel, island, ocean
노트르담|outdoors, notre dame de paris, river, bridge
콜로세움|outdoors, colosseum, ruins, stone walkway
피렌체 두오모|outdoors, florence cathedral, town square
피사의 사탑|outdoors, leaning tower of pisa, grass
베네치아 운하|outdoors, venice, canal, bridge
베네치아 강변|outdoors, venice, canal, boat, architecture
밀라노 두오모|outdoors, milan cathedral, town square
노이슈반슈타인|outdoors, neuschwanstein castle, mountain, forest
사그라다 파밀리아|outdoors, sagrada familia, architecture
프라하 구시가지|outdoors, old town square, prague, architecture
런던 시계탑|outdoors, elizabeth tower, river, architecture
버킹엄 궁전|outdoors, buckingham palace, garden
스톤헨지|outdoors, stonehenge, grasslands
이스탄불|outdoors, hagia sophia, architecture
타지마할|outdoors, taj mahal, garden, water, reflection
앙코르와트|outdoors, angkor wat, ruins, tree
보로부두르|outdoors, borobudur temple, mountain, architecture
페트라|outdoors, petra, canyon, ruins
만리장성|outdoors, great wall of china, mountain
후지산 호수|outdoors, mount fuji, lake, reflection
후지산 벚꽃|outdoors, mount fuji, cherry blossoms, lake
후시미이나리|outdoors, fushimi inari taisha, torii, path
히메지성|outdoors, himeji castle, cherry blossoms
오사카성|outdoors, osaka castle, garden, pond
도쿄타워|outdoors, tokyo tower, cityscape
도쿄 스카이트리|outdoors, tokyo skytree, river, cityscape
금문교|outdoors, golden gate bridge, ocean, cliff
브루클린 다리|outdoors, brooklyn bridge, river, cityscape
그랜드캐니언|outdoors, grand canyon, canyon, river
나이아가라|outdoors, niagara falls, waterfall, river
마추픽추|outdoors, machu picchu, ruins, mountain
우유니|outdoors, salar de uyuni, salt flats, reflection
시드니 항구|outdoors, sydney opera house, harbor, sailboat
울루루|outdoors, uluru, desert, rock
'''
for row in landmarks.strip().splitlines():
    family, prompt = row.split('|')
    add('locations', family, prompt, 'D2')

fantasy = '''
구름 위 섬|floating island, sky, cloud, waterfall
공중 정원|floating island, garden, flower, cloud
떠 있는 성|floating castle, sky, cloud, bridge
공중 도시|floating city, tower, sky, cloud
공중 숲|floating island, forest, waterfall, sky
공중 유적|floating island, ruins, stone walkway, cloud
수중 도시|underwater city, underwater, architecture, fish
수중 궁전|underwater city, castle, coral, underwater
우주 정거장|space station, space, planet, star (sky)
우주 전망실|spacecraft interior, window, space, planet
달 기지|science fiction, moon, crater, dome, space
외계 사막|science fiction, desert, planet, space
외계 바위 협곡|science fiction, canyon, rock, planet
외계 수정 동굴|science fiction, cave, crystal, glowing
외계 버섯 숲|science fiction, forest, mushroom, glowing
외계 바다|science fiction, ocean, planet, horizon
소행성 정거장|space station, asteroid, space, star (sky)
우주 엘리베이터|space elevator, science fiction, planet, space
별 사이 떠 있는 유적|floating island, ruins, space, star (sky)
외계 온실|science fiction, greenhouse, plant, window, planet
'''
for row in fantasy.strip().splitlines():
    family, prompt = row.split('|')
    add('fantasy', family, prompt, 'D1/editorial')

for category, filename in [('outfits','outfit-coordinates-2026.txt'),('locations','location-dates-scenery.txt')]:
    chosen = [r['prompt'] for r in records if r['category'] == category or (category == 'locations' and r['category'] == 'fantasy')]
    assert len(chosen) == len(set(chosen))
    assert all(len(x) <= 500 for x in chosen)
    assert len(chosen) <= 300
    (DEST / filename).write_text('\n'.join(chosen) + '\n', encoding='utf-8')
    print(filename, len(chosen))
(ROOT/'research').mkdir(exist_ok=True)
(ROOT/'research/bundle-catalog.json').write_text(json.dumps(records,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
