# 내 주변 지도

지구에서 지금 내 위치까지 내려와 동네 이름과 가까운 장소를 보여주는 웹앱. 서버, 인증키, 설치가 필요 없습니다.

- 시험: `npm test`
- 실행: 이 폴더를 `python3 -m http.server`로 연 뒤 `localhost:8000` 접속. 휴대폰에서는 https 주소여야 위치를 쓸 수 있습니다.
- 축제 이름과 장소: 문화체육관광부 「2026년 지역축제 개최 계획 현황(공개용)」에서 이름, 장소, 지역, 달만 옮김(`data/festivals.json`)
- 자료: [OpenFreeMap](https://openfreemap.org)·OpenStreetMap, [EOxCloudless](https://cloudless.eox.at)(비상업용), Nominatim(많은 사람이 쓰면 다른 방법이 필요합니다)
- 예스파크 건물 모양(`data/yespark-buildings.json`): [Shi et al.](https://zenodo.org/records/8174931), CC BY 4.0, [Overture Maps](https://overturemaps.org)에서 받아 모양을 단순하게 하고 높이는 짐작해 넣음
- 예스파크 가게·시설 이름(`data/yespark-places.json`): Overture Maps places — Meta, Microsoft(CDLA-Permissive-2.0), Foursquare(Apache-2.0)
- 위치는 저장하지 않습니다. 동네 이름을 찾을 때 좌표를 Nominatim에 보내고, 지도 조각을 받을 때 보고 있는 지역이 지도 서비스에 전달됩니다.

## ON-지기 연결판

`staff/`를 열면 회사 등록, 총괄 로그인, 연습(`?demo`) 중에서 고릅니다. `staff/?live`는 Firebase(Realtime Database, 로그인)로 여러 휴대폰을 잇습니다. `staff/live.js`의 연결 정보는 비밀이 아니며, 정보는 보안 규칙 `firebase/rules.json`이 지킵니다. 규칙 시험은 에뮬레이터를 켠 뒤 `node firebase/rules.check.mjs`.

다른 회사의 자료는 `lib/seal.js`가 휴대폰 안에서 잠근 뒤 보냅니다(AES-256-GCM, 회사 비밀번호로 잠근 열쇠). 저장소에는 상태와 시간만 그대로 남습니다.

## 사용 허가

이 저장소에는 사용 허가(라이선스)를 붙이지 않았습니다. 만든 사람의 허락 없이 복사하거나 배포하거나 사용할 수 없습니다. `vendor/`의 MapLibre GL, pdf.js, Tesseract.js와 한국어 글자 자료는 각자의 라이선스를 따릅니다(폴더 안의 LICENSE).
