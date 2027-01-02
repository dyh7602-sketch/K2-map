# LTE 무전기 수준으로 가는 길 (2027-01-02에 찾음)

목표: 누르면 바로 켜지고, 말이 바로 들리고, 잠가도 끊기지 않는다. LTE 무전기와 같거나 더 좋게.

## 1. LTE 무전기는 무엇이 다른가
| | LTE 무전기 | 지금 ON-지기 (웹) |
|---|---|---|
| 프로그램 | 기기에 깔린 앱. 늘 켜져 있다 | 크롬 안의 화면. 잠그면 휴대폰이 재울 수 있다 |
| 단추 | 기기에 붙은 PTT 단추 | 화면 단추, 이어폰 단추 |
| 목소리 모양 | 압축 음성을 아주 잘게 | 압축 음성(ADPCM)을 0.12초씩 |
| 길 | 조각이 하나 없어져도 기다리지 않는 길(UDP) | 순서를 꼭 지키는 길(웹소켓). 전파가 나쁘면 밀린다 |
| 통신망 | 나라 재난망은 무전에 먼저 길을 내준다 | 일반 데이터. 이것은 돈을 내도 앱이 바꿀 수 없다 |

표준(3GPP TS 22.179, 6.15절)은 네 가지를 잰다: ① 누르고 말해도 된다는 신호까지 ② 연결까지 합친 시간 ③ 입에서 귀까지 ④ 늦게 들어온 사람이 듣기까지.
- 입에서 귀까지 0.3초 안이라는 숫자는 논문(arXiv 2205.03932 검색 결과)에서 보았다. 표준 원문은 이곳에서 열리지 않아 **직접 확인하지 못했다.**
- 우리 앱: 시험 컴퓨터 안에서 누른 뒤 상대 삑 0.02~0.16초, 목소리 0.24~0.37초. 진짜 통신망에서는 여기에 전파 시간이 더해진다. **진짜 휴대폰에서는 재지 못했다.**

## 2. 지금 웹에서 바꾼 것 (401번)
- 말을 끝내고 1~2초 동안 다시 누르기가 먹지 않던 것을 없앴다. 앞의 말은 뒤에서 따로 가고 새 무전이 바로 켜진다.

## 3. 설치하는 앱(안드로이드)으로 가면 필요한 것
| 필요한 것 | 하는 일 | 돈 |
|---|---|---|
| Kotlin, Android Studio | 앱을 만드는 말과 도구 | 무료 |
| 마이크용 포그라운드 서비스 (`FOREGROUND_SERVICE_MICROPHONE`, `RECORD_AUDIO`) | 잠가도 무전이 살아 있게. **앱 화면이 보일 때 켜야 한다**: 근무 시작 때 켜고 끝날 때까지 둔다 | 무료 |
| MediaSession | 잠긴 화면에서 이어폰 단추 받기 | 무료 |
| Opus 음성 압축 | 0.02초 조각으로 보낼 수 있고, 지금보다 데이터가 적다 | 무료 |
| AudioRecord/AudioTrack (더 빠르게는 Oboe) | 마이크와 스피커를 바로 다룬다. 빠르기는 만들어서 재 봐야 한다 | 무료 |
| FCM 급한 알림 | 잠든 휴대폰 깨우기. 구글이 늦출 수도 있고, 이것만으로는 마이크를 못 켠다 | 무료 |
| UDP 음성 길 | 전파가 나빠도 밀리지 않게 | 아래 4번 |

아이폰은 애플의 PushToTalk 틀을 써야 하고, 앱을 나눠 주려면 애플 유료 회원이어야 한다. 무료만 쓰는 규칙에 맞지 않아 지금은 뺀다.

## 4. 목소리가 지나가는 길: 고를 것
| 방법 | 좋은 점 | 걸리는 점 |
|---|---|---|
| 가. 지금 저장소(Firebase 무료) + Opus | 새 가입 없음. 바로 이어서 만든다 | 동시에 100대까지, 내려받기 하루 360MB까지. UDP가 아니다 |
| 나. 휴대폰끼리 바로(WebRTC, UDP) + 안 되면 가 | 빠르고 저장소를 덜 쓴다 | 사람이 많으면 말하는 휴대폰이 힘들다. 통신망에 따라 바로 못 잇는다 |
| 다. 내 컴퓨터에 공개 무전 서버(Mumble) + 안 되면 가 | UDP와 Opus를 쓰는, 무전에 가장 가까운 공개 프로그램 | 컴퓨터를 늘 켜 두어야 하고 인터넷에 여는 보안 일이 생긴다. 안드로이드용 Mumla는 GPL-3.0이라 코드를 가져다 쓰면 우리 앱도 공개해야 한다 |

**권하는 차례**: 설치 앱 + 가 로 먼저 만들고, 나를 얹어 재 본다. 다는 보안 설명을 듣고 사용자가 고를 때만.

### 무료 한도 셈 (지금 방식)
목소리 1초에 약 8KB(글자로 바꾼 크기)를 한 사람이 받는다. 30명이 함께 들으면 1초에 240KB, 하루 360MB면 **모두 합쳐 25분쯤 말할 수 있다.** Opus 24kbps면 글자로 바꿔도 반쯤이라 50분쯤. 많은 사람이 오래 말하는 행사에서는 이 한도가 먼저 걸린다. 한도를 넘으면 무료 요금제는 돈을 받지 않고 멈춘다고 알려져 있으나 이번에 확인하지는 못했다.

## 5. 보고 온 곳
- Firebase 요금: https://firebase.google.com/pricing
- 안드로이드 포그라운드 서비스: https://developer.android.com/develop/background-work/services/fgs/restrictions-bg-start , https://developer.android.com/develop/background-work/services/fgs/service-types
- 이어폰 단추: https://developer.android.com/media/legacy/media-buttons
- FCM 급한 알림: https://firebase.google.com/docs/cloud-messaging/android-message-priority
- 애플 PushToTalk: https://developer.apple.com/documentation/pushtotalk , https://developer.apple.com/support/compare-memberships/
- Mumble: https://mumble-protocol.readthedocs.io , Mumla: https://github.com/quite/mumla
- Opus: https://en.wikipedia.org/wiki/Opus_(audio_format)
- 표준: https://www.3gpp.org/DynaReport/22179.htm
- 젤로의 안쪽 구조는 공개된 글을 찾지 못했다.
