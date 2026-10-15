# 의상·장소 모음 — 2026-10-07

의상 164조합, 지구의 장소 140조합, 신비·우주 20조합. 수량을 채우기 위한 전체 곱집합이 아니라 상의별로 네 가지 하의·신발 조합을 선택했다. 조합은 직접 구성한 프롬프트이며 모든 조합이 기사에 그대로 소개되었다는 의미는 아니다. 액세서리만 있는 항목은 없다. 색상은 아래 색 대비 사례 네 가지에만 고정했다.

`bundle-catalog.json`에는 각 조합의 한국어 설명, 분류, 프롬프트, 참고 자료 코드가 있다. 앱용 TXT는 한 줄 전체가 하나의 랜덤 항목이다. 재생성은 `python3 tools/create_curated_bundles.py`.

## 의상 참고 자료

- F1: British Vogue, [The Skirt And Trainers Outfits Everyone Will Be Wearing In 2026](https://www.vogue.co.uk/article/skirt-and-trainer-outfits). 스커트와 운동화의 균형을 참고했다. 폴로·버블 스커트와 티셔츠·롱스커트 등으로 변형했다. 카디건 등 데일리 변형은 직접 선택한 응용 조합이다.
- F2: Vogue, [13 Fall 2026 Runway Trends and Styling Tricks](https://www.vogue.com/article/fall-2026-runway-styling-tricks). 셔츠·니트·블레이저 레이어링, 크롭 재킷, 시어 소재와 컬러 대비를 참고했다.
- F3: Harper's Bazaar, [NYFW Spring/Summer 2026 Outfit Ideas](https://www.harpersbazaar.com/fashion/trends/a67950333/new-york-fashion-week-inspired-outfits-spring-summer-2026/). 스트라이프 상의와 팬츠를 출발점으로 삼았다.
- F4: Vogue, [Spring 2026 Layering Tricks](https://www.vogue.com/article/spring-2026-layering-tricks). 셔츠와 니트 조끼의 겹쳐 입기를 참고했다.
- F5: Primark, [Ballet Flats for 2026](https://www.primark.com/en-us/a/inspiration/styling-and-looks/ballet-flats-trend). 트렌치와 팬츠·플랫 조합 및 메리제인 스타일링을 참고했다.
- F6: Marie Claire, [Fall 2026 Trends](https://www.marieclaire.com/fashion/fall-fashion/fall-2026-fashion-trends/). 니트와 스포츠 재킷 믹스를 참고했다.
- F7: Vogue, [Model Off-Duty Sneakers](https://www.vogue.com/article/sneaker-outfits-model-off-duty), 2026-10-02. 낮은 허리선의 데님과 재킷·운동화 조합을 참고했다.
- F8: Who What Wear, [Spring 2026 Color Combinations](https://www.whowhatwear.com/fashion/runway/color-combinations-2026). 분홍 셔츠와 버건디 스커트의 대비를 반영했다.
- S: 유행 순위가 아니라 편집 선택한 스탠다드 코디. 드레스·니트·셔츠·코트와 하의/신발의 조화에 중점을 뒀다.

## 장소·태그 참고 자료

- P1: JNTO, [Japan's Most Romantic Places](https://www.japan.travel/en/uk/inspiration/romantic-spots/), [Japanese Gardens](https://www.japan.travel/en/see-and-do/japanese-garden/), [Honeymoons](https://faq.japan-travel.jnto.go.jp/en/guide/honeymoon/). 온천 마을, 전망, 해변, 정원, 숲을 출발점으로 데이트 장면을 구성했다. 실내 데이트 50종의 일부는 일반적인 데이트 장소를 직접 선택한 것이다.
- P2: UNESCO, [Venice](https://whc.unesco.org/en/list/394/), [Plitvice Lakes](https://whc.unesco.org/en/list/98). 운하 도시 및 호수·숲·폭포의 풍경 구성을 참고했다. 플리트비체라는 별도 미확인 태그를 만들어 쓰지는 않았다.
- D1: Danbooru, [Locations](https://safebooru.donmai.us/wiki_pages/tag_group:locations), [Attire](https://safebooru.donmai.us/wiki_pages/tag_group:attire), [Tag Checklist](https://safebooru.donmai.us/wiki_pages/howto:tag_checklist). 장소 및 의복 이름의 기준 자료다.
- D2: Danbooru, [Real World Locations](https://safebooru.donmai.us/wiki_pages/tag_group:real_world_locations). 명소 이름 40조합에 사용했다. 일반 풍경 태그를 함께 넣었다. 모델이 실제 장소의 구조를 정확하게 재현한다고 보장할 수는 없다.
- 보충 확인: [sundress](https://safebooru.donmai.us/wiki_pages/sundress), [collared dress](https://safebooru.donmai.us/wiki_pages/collared_dress), [short dress](https://safebooru.donmai.us/wiki_pages/short_dress), [off shoulder](https://safebooru.donmai.us/wiki_pages/off_shoulder), [water lily flower](https://safebooru.donmai.us/wiki_pages/water_lily_flower), [vinyl record](https://safebooru.donmai.us/wiki_pages/vinyl_record), [science fiction](https://safebooru.donmai.us/wiki_pages/science_fiction), [glowing](https://safebooru.donmai.us/wiki_pages/glowing).

영어는 생성 프롬프트에 맞춰 밑줄 대신 공백으로 표기했다. 의상의 `denim jacket`, `leather jacket`, `burgundy skirt`는 소재/정확한 색감을 설명하는 일반 프롬프트 표현이며, 각각이 검증된 독립 Danbooru 태그라고 주장하지 않는다. `flats`는 일반 플랫 슈즈로 단순화해 발레 플랫/스니커리나의 특정 브랜드 제품을 강제하지 않았다. 장소는 장소 태그에 눈에 보이는 사물 요소를 조합했다. 신비·우주 항목은 장소 태그를 바탕으로 직접 만든 창작 풍경이다. 이 20개도 같은 장소 그룹 안에 포함된다.

## 앱 반영

의상 `의상 코디 모음`, 장소 `데이트·명소·풍경 모음` 그룹을 추가했다. 새 그룹은 처음에는 제외 상태이며 기존 그룹 및 사용자 선택은 유지한다. 사용자가 켠 뒤에는 켜짐/꺼짐과 항목 수정·삭제를 영구 설정에 저장한다. 목록을 길게 복제해 사용자 라이브러리를 덮어쓰지 않는다.
