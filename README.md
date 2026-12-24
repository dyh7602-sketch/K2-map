# 내 주변 지도

지구에서 지금 내 위치까지 내려와 동네 이름과 가까운 장소를 보여주는 웹앱. 서버, 인증키, 설치가 필요 없습니다.

- 시험: `npm test`
- 실행: 이 폴더를 `python3 -m http.server`로 연 뒤 `localhost:8000` 접속. 휴대폰에서는 https 주소여야 위치를 쓸 수 있습니다.
- 자료: [OpenFreeMap](https://openfreemap.org)·OpenStreetMap, [EOxCloudless](https://cloudless.eox.at)(비상업용), Nominatim(많은 사람이 쓰면 다른 방법이 필요합니다)
- 위치는 저장하지 않습니다. 동네 이름을 찾을 때 좌표를 Nominatim에 보내고, 지도 조각을 받을 때 보고 있는 지역이 지도 서비스에 전달됩니다.

## 사용 허가

이 저장소에는 사용 허가(라이선스)를 붙이지 않았습니다. 만든 사람의 허락 없이 복사하거나 배포하거나 사용할 수 없습니다. `vendor/`의 MapLibre GL은 그 자체의 라이선스를 따릅니다.
