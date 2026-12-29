# 온지기 2 — 본래 온지기의 복사본 (새 Firebase 창고용)

- 2026-12-29 main(4ca98f2)의 `staff/ lib/ k2/ firebase/`를 그대로 복사했다. 본래 앱 파일은 바꾸지 않았다.
- 바꾼 것만: 경로(vendor·data·duet·docs는 한 칸 위), 기기에 남기는 이름 `onj-` → `on2t-`, 앱 이름(아이콘) "ON-지기2", Firebase 설정(`staff/live.js` CONFIG), 규칙 게시 화면의 콘솔 링크.
- 다시 만들기: 프로젝트 파일의 `onjigi-copy/make-copy.py` (본래 앱이 바뀌면 다시 돌려 맞춘다).
- 나중 계획(아직 안 만듦): 창고 여러 개를 메뉴에서 골라 들어가고, 표시 이름을 앱에서 바꾸는 구조.
