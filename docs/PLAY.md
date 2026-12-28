# Google Play에 올리기

규칙은 2026년 12월 28일에 Google 도움말에서 확인했습니다. 올리는 날 링크를 다시 열어 보세요. 확인하지 못한 것은 [확인 필요]라고 적었습니다.
**가입, 결제, 약관 동의, 제출은 모두 운영자가 직접 합니다.**

## 1. 순서

- [ ] 개발자 계정 만들기와 본인 인증, 등록비 US$25 [확인 필요: 결제 화면의 금액]
  - 개인 계정은 이름이, 회사 계정은 주소와 전화가 공개될 수 있습니다. [확인 필요: 가입 화면의 안내]
- [ ] 앱 만들기: 이름 `IN-K: Your Korea Guide`, 기본 언어 영어(미국), 앱, 무료
- [ ] 패키지 이름 `com.founderlkh.ink`로 정하기. **처음 올린 뒤에는 바꿀 수 없습니다**
- [ ] 업로드 키 만들기 (`docs/SIGNING.md`)
- [ ] 서명한 AAB를 내부 테스트에 먼저 올려 내 휴대폰에서 열어 보기
- [ ] 아래 2~5번 채우기
- [ ] 비공개 테스트: **12명 이상이 14일 동안 계속** 참여 (2023년 11월 13일 뒤에 만든 개인 계정) · [도움말](https://support.google.com/googleplay/android-developer/answer/14151465)
- [ ] 프로덕션 신청. 심사는 보통 7일 안, 더 걸릴 수도 있음
- [ ] 처음에는 일부 사용자에게만(예: 20%) 열고, 이틀쯤 문제가 없으면 넓히기

새 앱은 안드로이드 16(API 36) 이상을 대상으로 해야 합니다. 이 앱은 36입니다. · [도움말](https://support.google.com/googleplay/android-developer/answer/11926878)

## 2. 스토어에 붙여 넣을 글

| 칸 | English | 한국어 |
| --- | --- | --- |
| 앱 이름 (30자) | IN-K: Your Korea Guide | IN-K: 외국인을 위한 한국 생활 가이드 |
| 짧은 설명 (80자) | New in Korea? Find your next step in 16 languages. Free, no sign-up. | 한국이 처음이라면, 다음 할 일을 내 언어로. 16개 언어, 무료, 가입 없음. |
| 새로운 기능 (500자) | Welcome to IN-K. First version: guides for visitors, students and new residents, a 30-day checklist, and help numbers one tap away. Tell us what is missing. | IN-K의 첫 버전입니다. 여행, 유학, 생활 안내와 첫 30일 체크리스트, 한 번에 누르는 도움 전화가 있어요. 부족한 것을 알려 주세요. |

카테고리: 여행 및 지역정보. 이메일: koica710047@gmail.com. 웹사이트: https://founderlkh.github.io/in-k/

<details><summary>자세한 설명 English (1765자 / 4,000)</summary>

```
IN-K helps you in Korea, one clear step at a time, in your own language. No sign-up.

NOT A GOVERNMENT APP
IN-K is an independent guide. It does not represent any government or public office. It gives general information, not legal advice. Rules and prices change, so check the official page before you act.

WHERE THE INFORMATION COMES FROM
Residence card and stay: https://www.hikorea.go.kr
Visas: https://www.visa.go.kr
K-ETA: https://www.k-eta.go.kr
Arrival card: https://www.e-arrivalcard.go.kr
Health insurance: https://www.nhis.or.kr
Tax: https://www.nts.go.kr
Work: https://www.moel.go.kr
Study: https://www.studyinkorea.go.kr
Everyday law: https://www.easylaw.go.kr
Weather: https://www.weather.go.kr

JUST ARRIVED?
• My first 30 days: 13 tasks to tick off
• Residence card, SIM, bank account and bills
• Trash days for 230 towns

VISITING?
• Entry papers and Incheon Airport, step by step
• Subway times and 372 intercity bus routes
• Restaurant cards in large Korean: allergy, halal, vegan and more
• A map of 17 regions that opens Naver Map, KakaoMap or TMAP

PREPARING TO STUDY?
• Choosing a school, D-2 and D-4 visas, costs and housing

NEED HELP NOW?
• 119, 112, 1330 and 1345 are one tap away. Your phone asks before it calls.
• What to do when you lose something, get sick at night, or have a problem at work or at home

GOOD TO KNOW
• 16 languages. Most were translated with AI and have not been checked by native readers yet. Tell us if something reads wrong.
• After the first time you open the app, the guides also work without internet.
• The things you tick stay on your phone.
• Every rule guide shows the date we checked it and the official page.
• Free to read.

Questions? Write in any language. We reply in your language within 24 hours.
```
</details>
<details><summary>자세한 설명 한국어 (1038자 / 4,000)</summary>

```
IN-K는 한국에서 다음에 할 일을 내 언어로 하나씩 알려 드려요. 가입하지 않아도 됩니다.

정부 앱이 아닙니다
IN-K는 개인이 만드는 안내입니다. 어떤 정부나 공공기관도 대표하지 않습니다. 일반 정보이며 법률 상담이 아닙니다. 규칙과 요금은 바뀌니, 하기 전에 공식 페이지를 확인하세요.

정보의 출처
체류와 외국인등록증: https://www.hikorea.go.kr
비자: https://www.visa.go.kr
K-ETA: https://www.k-eta.go.kr
입국신고서: https://www.e-arrivalcard.go.kr
건강보험: https://www.nhis.or.kr
세금: https://www.nts.go.kr
일: https://www.moel.go.kr
유학: https://www.studyinkorea.go.kr
생활법령: https://www.easylaw.go.kr
날씨: https://www.weather.go.kr

막 도착했다면
• 나의 첫 30일: 하나씩 체크하는 할 일 13가지
• 외국인등록증, 유심, 은행 계좌, 공과금
• 230개 시·군·구의 쓰레기 버리는 날

여행이라면
• 입국 서류와 인천공항을 순서대로
• 지하철 시간과 시외버스 노선 372개
• 큰 한국어로 보여 주는 식당 카드: 알레르기, 할랄, 비건 등
• 17개 지역 지도. 네이버지도, 카카오맵, 티맵으로 열려요

유학을 준비한다면
• 학교 고르기, D-2와 D-4 비자, 비용과 방

지금 도움이 필요하다면
• 119, 112, 1330, 1345. 누르면 전화 화면이 열리고, 통화는 직접 눌러요.
• 잃어버렸을 때, 밤에 아플 때, 직장이나 집에 문제가 있을 때 할 일

알아 두세요
• 16개 언어. 대부분 AI로 번역했고 아직 원어민이 확인하지 않았어요. 어색하면 알려 주세요.
• 한 번 연 뒤에는 인터넷이 없어도 가이드를 읽을 수 있어요.
• 체크한 것은 내 휴대폰에만 남아요.
• 규칙 안내마다 확인한 날과 공식 페이지가 있어요.
• 무료로 읽어요.

어느 언어로든 물어보세요. 24시간 안에 그 언어로 답해요.
```
</details>

그림: `docs/store-assets/`의 아이콘(512x512)과 그래픽(1024x500), `docs/store-assets/phone/`의 화면 사진. 사진은 2~8장, 긴 쪽이 짧은 쪽의 2.3배 이하, 투명 없는 PNG나 JPEG. · [도움말](https://support.google.com/googleplay/android-developer/answer/9866151)

## 3. 앱 콘텐츠 (정책 질문)

| 질문 | 답 | 까닭 |
| --- | --- | --- |
| 개인정보처리방침 | https://founderlkh.github.io/in-k/privacy.html | |
| 광고 | 없음 | 제휴 링크를 넣는 날 이 질문을 다시 읽기 |
| 앱 액세스 권한 | 모든 기능을 로그인 없이 쓸 수 있음 | 가입은 브라우저의 홈페이지에서만 |
| 대상 연령 | 만 18세 이상만 | 어린이용이 아님 |
| 정부 앱 | 아니요 | 앱 첫 화면과 설명에 '정부 서비스가 아님'과 출처가 있음 |
| 뉴스, 건강, 금융 기능 | 없음 | [확인 필요: '병원 찾기' 안내가 건강 항목에 드는지 화면의 설명 읽기] |
| 콘텐츠 등급 | 폭력, 성, 도박, 사용자끼리 대화 모두 없음 | 게시판을 열면 다시 하기 |

심사하는 사람에게 남길 말 (영어):

```
All features work without an account. Tap Guide to open our own website (founderlkh.github.io/in-k) inside the app. Home, Emergency and FAQ are native screens and work offline. Tapping 119, 112, 1330 or 1345 only opens the dialer. The app never places a call. Joining is optional and happens in the browser. IN-K is not a government app.
```

## 4. 데이터 보안

보내기 전에 칸마다 옆의 설명을 읽으세요. 아래는 지금 코드에 맞춘 초안입니다.

| 자료 | 언제 | 왜 | 누구인지 알 수 있나 | 고르는 답 |
| --- | --- | --- | --- | --- |
| 이름, 이메일, 프로필 사진 주소, 계정 번호 | 브라우저에서 가입할 때만 | 계정 관리 | 예 | 수집함, 선택 사항, 공유 안 함 [확인 필요: 앱 밖 브라우저에서 받는 것도 적는지] |
| 방문 한 번(어느 화면, 언어, 처음인지) | 하루 한 번 | 사람 수 세기 | 아니요 | 앱 활동, 분석 |
| 체크, 메모, 고른 언어와 지역 | 보내지 않음 | | | 적지 않음 |
| 위치, 연락처, 사진, 마이크 | 묻지 않음 | | | 적지 않음 |
| 다른 회사에 닿는 인터넷 주소(IP) | 웹 화면을 열 때(GitHub), 지도를 켤 때 | 화면을 보여 주려고 | | [확인 필요: 그날의 설명대로] |

- 전송 중 암호화: 예 (모두 https)
- 계정 삭제 주소: https://founderlkh.github.io/in-k/privacy.html#delete · 앱 안: 홈 맨 아래 '계정 지우기'
  - 가입을 앱 밖에서 하더라도 앱이 그리로 안내하면 삭제 규칙이 적용됩니다. · [도움말](https://support.google.com/googleplay/android-developer/answer/13327111)

## 5. 비공개 테스트

12명이 꼭 필요하니 **15명**을 모으세요. 중간에 나갔다 들어오면 14일을 처음부터 다시 셉니다. 돈을 주고 가짜 테스터를 사지 마세요.

모집 글 (한국어)
```
한국에 사는 외국인을 위한 무료 안내 앱 IN-K를 함께 시험해 주실 분을 찾아요. 안드로이드 휴대폰, 만 18세 이상이면 됩니다. 14일 동안 앱을 지우지 말고, 필요할 때 써 보고, 이상한 점을 알려 주세요. Play 스토어에 쓰는 구글 이메일만 받고, 시험이 끝나면 지웁니다.
```
Recruiting text (English)
```
I'm building IN-K, a free guide for people new to Korea (16 languages, no ads). I need 15 Android users, 18 or older, for a 14-day test. Keep the app installed, use it when you need it, and tell me what is wrong or hard to read. I only need the Google email you use for the Play Store, and I delete it after the test.
```
물어볼 것 5가지: 처음 연 뒤 무엇을 눌렀나요? 찾던 것을 찾았나요? 내 언어가 자연스러웠나요? 멈추거나 빈 화면이 있었나요? 다시 쓸 것 같나요, 왜요?
답은 날짜와 함께 적어 두세요. 프로덕션을 신청할 때 테스터를 어떻게 모았는지, 어떤 말을 들었는지, 무엇을 고쳤는지 묻습니다.

## 6. 돈에 관한 규칙

- 앱 안에서 **PDF 같은 디지털 상품을 팔면 Google Play 결제**를 써야 합니다. 앱 안 웹 화면의 버튼이나 링크로 다른 결제로 보내는 것도 안 됩니다. · [도움말](https://support.google.com/googleplay/android-developer/answer/9858738)
- 그래서 첫 버전에는 상품도 판매 링크도 넣지 않습니다. 홈페이지에서 PDF를 팔기 시작하면, **앱 안에서는 그 자리를 숨긴 뒤에** 앱을 올립니다. 홈페이지는 이름에 `INKAndroidApp`이 있는지 보고 앱인지 압니다.
- 물건과 바깥에서 받는 서비스(택배, 항공권 등)는 Play 결제를 쓰지 않습니다.

## 7. 거절되면

| 까닭 | 할 일 |
| --- | --- |
| 웹사이트만 보여 준다 | 앱의 화면(홈, 긴급, 질문), 인터넷이 없을 때의 안내, 공유로 찾기를 설명하고 내 홈페이지임을 알리기 |
| 정부 앱처럼 보인다 | 설명 맨 위의 '정부 앱이 아닙니다'와 출처 확인, 로고와 색 확인 |
| 데이터 보안이 다르다 | 4번 표와 개인정보 안내를 맞추기 |
| 테스트가 부족하다 | 12명이 이어서 참여했는지, 실제로 썼는지 보고 14일 더 |
| 망가졌다 | Play Console의 비정상 종료 화면을 보고 고친 뒤 새 번호로 올리기 |

## 8. 새 버전

1. `app/build.gradle.kts`의 `versionName`을 올립니다 (1.0.0 → 1.0.1). 번호(`versionCode`)는 GitHub에서 자동으로 커집니다.
2. 내부 테스트 → 비공개 테스트 → 프로덕션 순서로 옮깁니다. 같은 파일을 옮기면 됩니다.
3. 홈페이지의 글을 고친 것은 앱을 새로 올리지 않아도 바로 보입니다. 앱의 홈, 긴급, 질문의 글은 새 버전이 필요합니다.
