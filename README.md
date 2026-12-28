# IN-K 안드로이드 앱

한국에 처음 온 외국인을 위한 안내 앱입니다. 홈, 긴급, 질문은 앱이 직접 그리고, 가이드는 [IN-K 홈페이지](https://founderlkh.github.io/in-k/)를 앱 안에서 엽니다.

- Kotlin, 안드로이드 8.0(API 26)부터, 대상 안드로이드 16(API 36)
- 16개 언어, 어두운 화면, 오른쪽에서 왼쪽 글, 두 배 큰 글자
- 권한은 인터넷 관련만. 위치, 연락처, 카메라, 전화 걸기 권한 없음
- 결제, 광고, 추적 없음

## 열어 보기

1. [Android Studio](https://developer.android.com/studio)를 설치합니다.
2. Open을 눌러 이 폴더를 엽니다. 필요한 것을 스스로 내려받습니다(처음에는 몇 분).
3. 휴대폰을 USB로 연결하거나 가상 휴대폰을 고르고 ▶을 누릅니다.

명령으로: `./gradlew assembleDebug` (윈도우는 `gradlew.bat`). 파일은 `app/build/outputs/apk/debug/`에 나옵니다.

## 무엇이 어디에

| 화면이나 일 | 파일 |
| --- | --- |
| 홈, 긴급, 질문, 아래 탭 | `app/src/main/java/com/founderlkh/ink/MainActivity.kt`, `res/layout/` |
| 가이드(웹 화면), 전화·지도·내려받기, 인터넷이 없을 때 | `GuideWeb.kt`, `assets/offline.html` |
| 어떤 주소를 앱 안에서 열지 | `Links.kt` (검사는 `LinksTest.kt`) |
| 16개 언어의 글 | `res/values*/strings.xml` |
| 색과 모양 | `res/values/colors.xml`, `res/values-night/`, `themes.xml` |

## 홈페이지와 앱

| 홈페이지 | 앱에서 |
| --- | --- |
| 첫 화면, 약속, 만든 이유 | 홈 (앱의 화면) |
| 119, 112, 1330, 1345 | 긴급 (앱의 화면). 누르면 전화 화면만 열리고 걸지 않음 |
| 자주 묻는 질문 | 질문 (앱의 화면) |
| 여행, 유학, 생활 안내, 지도, 카드 | 가이드 (웹 화면). 홈페이지를 고치면 바로 바뀜 |
| 구글로 가입 | 브라우저로 안내 (구글이 앱 안 로그인을 막음) |
| 네이버지도, 카카오맵, 티맵 | 그 앱이 있으면 그 앱, 없으면 웹 |
| 저장(오프라인) | 한 번 연 가이드는 인터넷 없이도 열림 |

웹 화면 부품이 크롬 93보다 오래된 휴대폰에서는 가이드가 빈 화면이 됩니다. 그래서 그런 휴대폰에는 업데이트하는 길과 도움 전화를 보여 줍니다.

## 검사

`git push`를 하면 GitHub가 저절로 합니다: 코드 검사, 주소 규칙 검사, 앱 만들기, 가상 휴대폰 세 대(안드로이드 9, 13, 16)에서 눌러 보기. 찍은 화면은 `docs/screens/`에 남습니다.
내 휴대폰으로: `python3 scripts/device_check.py app/build/outputs/apk/debug/app-debug.apk shots`

## 다음 문서

- `docs/SIGNING.md` 업로드 키 (운영자가 직접)
- `docs/PLAY.md` Play 스토어에 올리기
- `docs/TWA.md` 왜 이 방식인가

## 자주 나는 문제

| 화면에 나오는 말 | 할 일 |
| --- | --- |
| SDK location not found | Android Studio로 한 번 열면 저절로 만들어집니다 |
| 서명 정보(keystore.properties)가 없습니다 | `docs/SIGNING.md`. 빌드만 볼 때는 `-PunsignedRelease=true` |
| Version code … has already been used | 새로 실행하거나 더 큰 번호를 넣기 |
