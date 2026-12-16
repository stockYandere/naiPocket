// References: https://safebooru.donmai.us/wiki_pages/tag_group:posture
// https://safebooru.donmai.us/wiki_pages/tag_group:gestures
// https://www.pixivision.net/en/t/171/ and https://www.pixivision.net/ko/a/9506
// One solo pose per row. Combine tags only to specify the pose itself.
(function () {
  'use strict';
  var seated = `와리자 · W자 앉기|더블유자,양옆으로 앉기,와리자|wariza
옆으로 다리 접기|요코즈와리,요코스와리,옆앉기,인어 앉기|yokozuwari
정좌로 무릎에 손 얹기|세이자,정좌,무릎 꿇고 앉기|seiza, hands on lap
양반다리|책상다리,아빠다리,가부좌|indian style
나비 앉기|나비자세,발바닥 맞대기|butterfly sitting
무릎 끌어안기|체육 앉기,다리 안기,무릎 안기|hugging own legs
무릎에 얼굴 기대기|무릎에 턱,무릎에 얼굴 묻기|head on knees
한쪽 무릎에 팔 걸치기|한쪽 무릎 세우기,팔 걸치기|knee up, arm on knee
다리 뻗고 뒤로 짚기|바닥에 손 짚기,롱시트|outstretched legs, arm support
다리 꼬고 턱 괴기|다리 꼬기,여왕 앉기|crossed legs, head rest
4자 다리 꼬기|사자 다리,숫자 사,발목 올리기|figure four sitting
옆으로 걸터앉기|의자 옆으로,의자에 옆으로 앉기|sitting sideways
의자 거꾸로 앉기|등받이,의자 반대로|sitting backwards
앉아서 다리 흔들기|다리 흔들기,발 흔들기|swinging legs
발목 교차하기|발목 꼬기,발목 모으기|crossed ankles
한쪽 무릎 꿇기|무릎 한쪽,기사 인사|on one knee`;

  var silhouette = `한쪽 다리에 체중 싣기|콘트라포스토,짝다리,모델|contrapposto
발끝으로 서기|까치발,발돋움|tiptoes
발끝 안으로 모으기|안짱다리,안짱발|pigeon-toed
한 손 허리에 얹기|허리에 한 손,모델 포즈|hand on own hip
머리 뒤와 허리에 손|한 손은 머리,한 손은 허리|arm behind head, hand on own hip
뒷짐 지고 몸 숙이기|뒷짐,고개 내밀기|leaning forward, arms behind back
몸을 옆으로 기울이기|옆으로 기울기,갸우뚱|leaning to the side
허리 비틀기|상체 비틀기,몸 비틀기|twisted torso
뒤돌아서는 순간|돌아서기,몸 돌리기|turning around
한쪽 팔꿈치 감싸기|팔꿈치 감싸기,팔꿈치 잡기|hand on own elbow
스스로 끌어안기|셀프 허그,자기 포옹|self hug
무릎 모으고 발 벌리기|무릎 모으기,발 벌리기|knees together feet apart
비스듬히 기대눕기|기대앉기,기대기|reclining
옆으로 누워 턱 괴기|옆으로 눕기,한 손으로 머리 받치기|on side, head rest
엎드려 양손으로 턱 괴기|엎드리기,꽃받침 엎드리기|on stomach, hands on own chin
웅크려 눕기|태아 자세,몸 말기|fetal position`;

  var portrait = `머리카락 귀 뒤로 넘기기|귀 뒤로,머리 넘기기|tucking hair
손끝으로 머리카락 돌리기|머리카락 꼬기,머리 돌돌|twirling hair
머리 묶기|머리끈,머리 올리기|tying hair
머리카락 휘날리며 넘기기|헤어 플립,머리 털기|hair flip
한 손으로 뺨 감싸기|볼에 손,한 손 볼 받침|hand on own cheek
꽃받침|턱에 양손,양손 턱받침|hands on own chin
양 볼 감싸기|양손 볼,볼 감싸기|hands on own cheeks
검지로 볼 콕|볼 찌르기,뺨에 손가락|finger to cheek
턱 끝에 검지 대기|턱에 손가락,생각하는 포즈|finger to own chin
쉿 비밀이야|쉿,비밀,입술에 손가락|shushing
입 가리기|입에 손,손으로 입 가리기|covering own mouth
손가락 틈으로 보기|빼꼼,엿보기|peeking through fingers
손으로 한쪽 눈 가리기|한쪽 눈,눈 가리기|hand over eye
손으로 햇빛 가리기|햇살 가리기,눈썹 위에 손|shading eyes
고개 뒤로 젖히기|고개 들기,머리 젖히기|head back
목에 살짝 손 얹기|목에 손,목덜미|hand on own neck`;

  var gestures = `고양이 앞발|냥냥,고양이 손,냥이|paw pose
토끼 귀 손짓|토끼 포즈,바니,토끼귀|rabbit pose
손가락 하트|핑거 하트,손가락하트|finger heart
양손 하트|손하트,두 손 하트|heart hands
머리 위 큰 하트|팔 하트,대형 하트|heart arms
눈 위 브이|브이 눈,눈가 브이|v over eye
양손 브이|더블 피스,쌍브이|double v
갸루 피스|갸루 브이,거꾸로 브이|gyaru v
손가락으로 프레임 만들기|손가락 액자,사진 프레임|finger frame
손키스 날리기|키스 날리기,손 키스|blowing kiss
두 검지 맞대기|손가락 맞대기,쭈뼛|index fingers together
볼 옆에 두 손 모으기|손 모아 기뻐하기,기쁨|hands clasped in delight
두 손 모아 기도하기|기도,소원 빌기|praying
두 손가락 경례|경례,가벼운 경례|two-finger salute
손으로 오케이|오케이,오케이 사인|ok sign
손을 내밀어 초대하기|손 내밀기,에스코트|offering hand`;

  var movement = `아가씨 웃음 포즈|오죠사마,영애,귀족 웃음|ojou-sama pose
치맛자락 잡고 인사|커트시,공주 인사,궁정 인사|curtsey
깜빡 실수한 포즈|도짓코,덜렁이|dojikko pose
양 주먹 쥐고 응원|간바레,간바루,파이팅|ganbaru pose
마법소녀 변신 포즈|변신,히어로|henshin pose
승리 포즈|빅토리,만세|victory pose
손끝으로 부르기|이리 와,손짓|beckoning
하늘 가리키기|위로 손가락,위를 가리키기|pointing up
자기 자신 가리키기|자신을 가리키기,내가|pointing at self
팔 벌려 균형 잡기|비행기,날개처럼|airplane arms
빙글 돌기|회전,턴|spinning
사뿐사뿐 스킵|스키핑,깡충걸음|skipping
양팔로 V자 만들기|브이 팔,양팔 만세|v arms
이쪽으로 달려오기|달려오기,달리기|running towards viewer
몸을 리듬에 맞춰 흔들기|춤,몸 흔들기,살랑살랑|swaying
두 팔 활짝 펼치기|팔 벌리기,팔 펼치기|spread arms`;

  window.NAIPoseCatalog = NAIKoreanCatalog([seated, silhouette, portrait, gestures, movement].join('\n'));
}());
