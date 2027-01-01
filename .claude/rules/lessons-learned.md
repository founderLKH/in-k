# 겪은 실수와 다시 안 하기 (IN-K, 짧게)

실제로 겪은 버그와 실수를 적어 둔 것입니다. 짐작이나 일반론은 넣지 않고, 같은 일이 다시 나오지 않게 확인할 것만 짧게 둡니다.
프로젝트 규칙은 `CLAUDE.md`에 그대로 두고, 겹치면 `CLAUDE.md`를 따릅니다.

1. **언어를 늘릴 때는 한 세트로 확인한다 (방문 집계 포함)** — 2026-12-30 언어를 16개에서 20개(`bn·si·ur·es`)로 늘렸을 때 Google Sheet Apps Script 집계에서 그 4개 언어가 빠졌고, 2027-01-01 v2 배포로 고쳤습니다. 언어를 추가하면 `app/lang/`, 홈페이지 언어 폴더, `sitemap.xml`, `tests/`, 그리고 **Apps Script의 언어 목록**을 한 세트로 점검합니다. `visit.js`의 `where()`는 `/app/`·`/cheatsheet/` 밖의 경로를 모두 `home`으로 셉니다. 새 분류를 넣으면 `privacy.html`의 4개 언어(en·ko·km·my)를 함께 고칩니다.

2. **앱 딥링크는 `app/app.js`에 실제로 있는 해시만 쓴다** — 정적 가이드에서 `#living-bank`를 쓰려다 앱에 그 해시가 없어 `#living-money`로 고쳤습니다(PR #38). `/app/#...` 딥링크는 고치기 전에 `app/app.js`의 실제 키·해시를 확인합니다.

3. **번역에서 숫자·체류자격·법·전압은 원문과 대조한다** — `es`: 220V 전원을 `alimentación`으로 오역(`corriente`로 수정, PR #31), `tú/usted` 혼용. `bn·ur·si`: 체류자격 목록(`C-4, E-7, E-8, F-2, F-4, F-5, F-6, H-1`)이 깨짐(PR #30). `tw`: 간체→번체 자동 변환에서 바뀌지 않은 글자(`暂·础`). 이런 핵심 항목은 언어별 원문과 직접 대조하고 `node --test tests/files.test.mjs`로 확인합니다.

4. **`speed` 500ms 한도 흔들림은 러너 사정일 수 있다** — GitHub Actions 러너 지연으로 개인 창 계열(`without it, as in a private window`) 테스트가 500ms를 살짝 넘어 간헐적으로 실패했습니다(PR #35). 무리하게 통과시키지 말고, 로컬 측정(다섯 번 중 가운데 값 < 500ms)과 변경 범위(JS·폰트를 더했는지)를 확인한 뒤 판단합니다. 폰트는 계속 서브셋(`text=` 파라미터 등)으로 가볍게 둡니다.

5. **`docs/facts.json`은 `"id":"..."` 공백 없는 형식을 지킨다** — `node tests/facts.mjs done <id>`는 `{"id":"..."` 형태만 찾아서 `"id": "..."`처럼 띄어 쓰면 실패합니다(PR #36). 고친 뒤에는 `node tests/facts.mjs`를 다시 돌려 확인합니다.

6. **GitHub Pages 커스텀 도메인은 `CNAME` 파일만으로 바뀌지 않는다** — `CNAME`만 커밋해서는 `in-k.guide`로 도메인이 바뀌지 않았고, Actions/App 토큰 권한(403)으로는 Settings를 바꿀 수 없습니다. 웹의 Settings → Pages에서 설정해야 합니다(PR #28).

7. **실수는 그 자리에서 2~3줄로 남긴다** — 같은 실수가 나오면 운영자가 "방금 뭐가 잘못됐는지랑 다음에 어떻게 할지 CLAUDE.md(또는 `.claude/rules/lessons-learned.md`)에 적어 줘"라고 합니다. 그때 원인과 재발 방지 규칙을 짧게 적습니다.

8. **내 컴퓨터에서 통과해도 GitHub에서는 글이 더 길다** — GitHub 러너는 글꼴이 달라 `my·km·th·ne·mn` 글이 길어집니다. 그래서 첫 화면 버튼과 목록이 밀려 2026-12-28~29에 공개가 네 번 멈췄습니다(`11fefc9`, `ed3121a`, `c87cfb7`, `97ff7ab`). 홈페이지에만 여유 검사를 넣고 앱에는 빠뜨려 같은 실수를 되풀이했습니다. '첫 화면에 보여야 하는 것'을 새로 만들면 `tests/screens.spec.mjs`의 `letter-spacing:.2em` 검사를 그 화면에도 넣습니다. 걸리면 검사를 느슨하게 하지 말고 빈 자리를 줄입니다.

9. **안내를 열 때 앞 화면의 주소를 덮어쓰지 않는다** — `history.replaceState`로 안내를 열어서 휴대폰의 '뒤로'를 눌러도 화면이 그대로였습니다(`89c6f7c`에서 고침). 새 화면이나 펼침을 만들면 `pushState`로 한 걸음을 남기고, `the phone's back button` 검사를 돌립니다.

10. **모양을 고치면 보통 크기와 큰 글자(160%)를 둘 다 눈으로 본다** — 큰 글자에서 겹치는 것을 막으려고 넣은 `overflow-wrap:anywhere`가 보통 크기에서 'Community'를 두 줄로 끊었습니다. 숫자 검사는 통과했고 화면 그림을 보고서야 알았습니다. 360px 그림을 먼저 보고, `letters made bigger` 검사를 돌립니다.
