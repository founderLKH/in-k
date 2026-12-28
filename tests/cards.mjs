// 안내 카드 등록부. node tests/cards.mjs 로 보고, files 검사에서도 부른다.
// 원본은 app/app.js 하나다. 여기서는 읽어서 규칙만 본다: 출처, 확인한 날, 위험한 정보, 번역 상태
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = process.env.SITE_DIR || path.join(here, '..');
// 2026년 12월 28일에 이미 있던, 공식 주소가 없는 안내. 여기에는 더하지 않는다. 주소를 붙이면 지운다
const KNOWN = ['travel-maps', 'travel-card', 'travel-taxi', 'travel-train', 'travel-wait', 'travel-deliv', 'travel-solo', 'travel-wear', 'travel-shop', 'travel-talk', 'travel-cash', 'travel-sim', 'living-pass', 'living-money', 'living-pals', 'study-room'];
const DAYS = 90, PHONE = /^\d[\d-]{2,}$/;
export function cards(today = new Date()) {
  const s = fs.readFileSync(path.join(root, 'app/app.js'), 'utf8'), cut = (a, b) => { const i = s.indexOf(a); return s.slice(i + a.length, s.indexOf(b, i)); }, run = x => new Function(`return (${x})`)();
  const list = n => run('[' + cut(`const ${n} = [`, '\n];') + ']'), SRC = run('{' + cut('const SRC = {', '\n};') + '}'), HIGH = new Set(run('[' + cut('const HIGH = new Set([', ']);') + ']')), out = [];
  const call = (name) => { const i = s.indexOf(name) + name.length; let depth = 0, q = '', j = i; for (; j < s.length; j++) { const c = s[j]; if (q) { if (c === '\\') j++; else if (c === q) q = ''; } else if (c === "'" || c === '`' || c === '"') q = c; else if ('([{'.includes(c)) depth++; else if (')]}'.includes(c) && --depth < 0) break; } return s.slice(i, j); };   // 괄호가 닫히는 곳까지
  const sets = { travel: [...list('TRAVEL'), ...run('[' + call('TRAVEL.splice(2, 0,') + ']')], living: list('LIVING'), need: list('NEED'), study: list('STUDY') };
  for (const [category, rows] of Object.entries(sets)) for (const g of rows) {
    const id = `${category}-${g.id}`, [checked = '', ...hosts] = SRC[id] || [], text = JSON.stringify(g.b), tel = [...new Set([...g.b.filter(b => b[0] === 'tel').flatMap(b => b[1].map(x => x[0])), ...(text.match(/(?<!\d)(?:119|112|1330|1345|1350|132|1332|1394|120|129|1577-0071|033-811-2000)(?!\d)/g) || [])])].filter(x => PHONE.test(x));
    const until = checked ? new Date(Date.parse(checked) + DAYS * 864e5).toISOString().slice(0, 10) : '';
    out.push({ id, slug: `app/#${id}`, category, risk_level: HIGH.has(id) ? 'high' : 'normal', title: { en: g.n[0], ko: g.n[1] }, answer: { en: g.s?.[0] || '' }, steps: g.b.filter(b => b[0] === 'steps').reduce((n, b) => n + b[2].length, 0), show_to_korean: g.b.filter(b => b[0] === 'say').map(b => ({ ko: b[1], meaning_en: b[3] })), actions: tel, source: { url: hosts.map(h => 'https://' + h), checked_at: checked, checked_by: checked ? 'claude' : '', valid_until: until }, translation: { status: 'machine', reviewer: '' }, offline: true, status: !checked ? 'needs_check' : until < today.toISOString().slice(0, 10) ? 'expired' : 'ok' });
  }
  return out;
}
/** 올리면 안 되는 것. 새 안내에 출처가 없거나, 위험한 정보에 공식 주소나 전화가 없을 때 */
export const blocked = list => list.flatMap(c => [...(c.status === 'needs_check' && !KNOWN.includes(c.id) ? [`${c.id}: 공식 주소와 확인한 날이 없습니다 (app.js의 SRC)`] : []), ...(c.risk_level === 'high' && c.status !== 'needs_check' && !c.source.url.every(u => /\.go\.kr$|\.or\.kr$/.test(u)) ? [`${c.id}: 비자, 의료, 법, 돈 안내는 공식 기관 주소만 됩니다`] : []), ...(c.risk_level === 'high' && !c.actions.length ? [`${c.id}: 도움을 물을 전화가 없습니다`] : [])]);
export const stale = list => KNOWN.filter(id => { const c = list.find(x => x.id === id); return !c || c.status !== 'needs_check'; });
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const list = cards(), n = s => list.filter(c => c.status === s); console.log(`안내 ${list.length}개: 확인함 ${n('ok').length}, 출처 없음 ${n('needs_check').length}, 다시 볼 때가 됨 ${n('expired').length}, 위험한 정보 ${list.filter(c => c.risk_level === 'high').length}`);
  for (const c of n('needs_check')) console.log(`  needs_check  ${c.id}  ${c.title.ko}${c.risk_level === 'high' ? '  (위험한 정보)' : ''}`); for (const c of n('expired')) console.log(`  expired  ${c.id}  ${c.source.checked_at}`);
  if (process.argv.includes('--json')) console.log(JSON.stringify(list, null, 1)); const bad = blocked(list); bad.forEach(x => console.log('막음  ' + x)); process.exit(bad.length ? 1 : 0);
}
