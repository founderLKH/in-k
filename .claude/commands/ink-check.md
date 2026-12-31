---
description: IN-K를 올리기 전에 한 번에 점검한다. 파일 검사(node --test) → 오늘 확인할 금액·규칙(node tests/facts.mjs) → 금지어·제휴 표시·주소 → 문서 맞춤(facts 문장·SRC 목차·언어 파일). 결과를 한국어로 짧게 보고한다.
argument-hint: "[없음 | screens (화면 검사까지)]"
---

# /ink-check — IN-K 올리기 전 점검

저장소 루트(`CLAUDE.md`가 있는 곳)에서 아래를 **순서대로** 실행하고, 마지막에 한 번에 보고합니다.
명령이 실패해도 멈추지 말고 끝까지 돌린 뒤 결과를 모아 보고합니다. 직접 고치지 않고, 고칠 곳을 알려 줍니다.

`$ARGUMENTS`에 `screens`가 있으면 마지막 ⑤ 화면 검사까지 합니다. 비어 있으면 ①~④만 합니다.

## ① 파일 검사

```bash
node --test tests/files.test.mjs
```

- 이 검사 하나가 20개 언어 키, 번체 변환, `No hidden ads` 약속, 공식 출처, `sitemap.xml`·`canonical`·`in-k.guide` 루트 경로,
  `docs/facts.json`·`SOURCES.md` 연결, 비밀값·개인정보, 제휴 표시를 함께 봅니다.
- 실패하면 **실패한 검사 이름과 메시지 첫 줄**을 그대로 기록합니다. 요약해서 이름을 바꾸지 않습니다.

## ② 오늘 다시 확인할 금액·규칙

```bash
node tests/facts.mjs
```

- 오늘 기준으로 다시 볼 항목이 나옵니다. **목록만 보고 날짜를 채우지 않습니다.**
  공식 페이지를 실제로 열어 확인했을 때만 `node tests/facts.mjs done <id>`로 날짜를 바꿉니다.
- 확인하지 못했으면 "확인 필요"로 보고에 남깁니다.

## ③ 금지어·제휴 표시·주소

```bash
# 비밀값·토큰이 새로 들어갔는지 (바뀐 줄만)
git diff origin/main...HEAD | grep -nE '^\+.*(ghp_[A-Za-z0-9]{20,}|github_pat_|sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{20,}|AKIA[0-9A-Z]{12,}|xox[bp]-|-----BEGIN [A-Z ]*PRIVATE KEY)' || echo '비밀값: 없음'

# 예전 하위 경로 주소가 남았는지 (지금 기본 주소는 https://in-k.guide/ 루트)
grep -rn 'founderlkh.github.io/in-k' --include=*.html --include=*.js --include=*.json --include=*.xml --include=*.txt . 2>/dev/null | grep -v node_modules || echo '예전 주소: 없음'

# 제휴 링크 표시와 공식 문구가 그대로인지 (각각 1 이상이어야 함)
grep -c 'sponsored noopener' app/app.js
grep -c 'Disclosure:' app/app.js
grep -c '쿠팡 파트너스 활동의 일환으로' app/app.js
grep -c '네이버 쇼핑 커넥트 활동의 일환으로' app/app.js

# 앱이 가리키는 바깥 주소 모아 보기 (공식 *.go.kr / *.or.kr 인지 눈으로 확인)
grep -oE 'https://[a-zA-Z0-9.-]+' app/app.js | sort | uniq -c | sort -rn
```

- `grep -c`가 0이면 **막힘**으로 보고합니다(제휴 표시·공식 한국어 문구가 사라졌다는 뜻).
- 주소 목록에 `go.kr`·`or.kr`이 아닌 새 주소가 보이면, 공식 자료인지 근거를 함께 적습니다.

## ④ 문서 맞춤 (facts 문장 · SRC 목차 · 언어 파일)

```bash
node --input-type=module <<'EOF'
import fs from 'node:fs';
const app = fs.readFileSync('app/app.js', 'utf8'), src = fs.readFileSync('docs/SOURCES.md', 'utf8');
const { facts } = JSON.parse(fs.readFileSync('docs/facts.json', 'utf8'));
let bad = 0;
// docs/facts.json의 says 문장이 앱에 글자 그대로 있는지
for (const f of facts) for (const s of f.says) if (!app.includes(s)) { console.log(`[막힘] docs/facts.json ${f.id}: 앱에 없는 문장 → ${s.slice(0, 70)}`); bad++; }
// app.js의 SRC 목차(hash)마다 docs/SOURCES.md에 자리가 있는지 (묶음 제목 '…' 허용)
const block = app.slice(app.indexOf('const SRC = {'), app.indexOf('};', app.indexOf('const SRC = {')));
for (const m of block.matchAll(/'([a-z]+-[a-z]+)'\s*:\s*\['([\d-]+)'/g)) {
  const hash = m[1];
  if (!src.includes('#' + hash) && !src.includes(hash.replace(/-[^-]+$/, '-…'))) { console.log(`[주의] docs/SOURCES.md: #${hash} 자리가 없음`); bad++; }
}
// 16개 언어 파일의 d·r·k, 번체 파일의 변환표 h
for (const l of ['ar','bn','es','fil','id','ja','km','mn','my','ne','ru','si','th','ur','uz','vi']) {
  const j = JSON.parse(fs.readFileSync(`app/lang/${l}.json`, 'utf8'));
  for (const p of ['d','r','k']) if (!j[p]) { console.log(`[막힘] app/lang/${l}.json: "${p}" 없음`); bad++; }
}
const tw = JSON.parse(fs.readFileSync('app/lang/tw.json', 'utf8'));
if (!tw.h?.c || !tw.h?.p) { console.log('[막힘] app/lang/tw.json: 번체 변환표 h.c·h.p 없음'); bad++; }
console.log(bad ? `맞춤: 손볼 것 ${bad}건` : '맞춤: 모두 맞음 (facts 문장·SRC 목차·언어 파일)');
EOF
```

- 바뀐 안내의 확인 날짜는 자동으로 대조하지 않습니다. `app/app.js`의 `SRC` 날짜, 안내 머리의 "확인한 날",
  `docs/SOURCES.md`의 같은 자리 날짜를 **사람이 눈으로** 비교해 보고에 적습니다.

## ⑤ 화면 검사 (`screens`를 물었을 때만)

```bash
cd tests && npx playwright test --project=screens
```

- 브라우저가 없다고 하면 `npx playwright install chromium`을 한 번 하고 다시 합니다.
- 로컬에서 못 돌리면 "CI에서 확인"이라고 적습니다.

## 보고 형식

```text
점검 결과: 통과 / 고친 뒤 올리기 / 막힘

① 파일 검사: 43/43 통과 (또는 실패한 검사 이름 + 메시지)
② 오늘 확인할 것: N개 — id, 이름 (마지막 확인 날짜)
③ 금지어·주소: 비밀값 없음 / 예전 주소 없음 / 제휴 표시 4개 모두 있음
④ 맞춤: 모두 맞음 (또는 손볼 것)
⑤ 화면 검사: 134/134 통과 (또는 CI에서 확인)
남은 일: …
```

- 숫자와 이름은 실제 출력에서 가져옵니다. 통과하지 않았는데 통과라고 쓰지 않습니다.
- `[막힘]`이 하나라도 있으면 맨 위 결론을 "막힘"으로 씁니다.
