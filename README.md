# 내 주변 지도

지구에서 지금 내 위치까지 내려와 동네 이름과 가까운 장소를 보여주는 웹앱. 서버, 인증키, 설치가 필요 없습니다.

- 시험: `npm test`
- 실행: 이 폴더를 `python3 -m http.server`로 연 뒤 `localhost:8000` 접속. 휴대폰에서는 https 주소여야 위치를 쓸 수 있습니다.
- 자료: [OpenFreeMap](https://openfreemap.org)·OpenStreetMap, [EOxCloudless](https://cloudless.eox.at)(비상업용), Nominatim(많은 사람이 쓰면 다른 방법이 필요합니다)
- 위치는 저장하지 않습니다. 동네 이름을 찾을 때 좌표를 Nominatim에 보내고, 지도 조각을 받을 때 보고 있는 지역이 지도 서비스에 전달됩니다.
