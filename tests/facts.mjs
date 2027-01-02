// Which rules and prices in the app are due for a look at the official pages today?  (the list: docs/facts.json)
//   node tests/facts.mjs                 what is due today in Korea, the most pressing first, 12 at most
//   node tests/facts.mjs all             the whole list
//   node tests/facts.mjs done ID ID …    looked at the official page today: writes today's date
import fs from 'node:fs';
const file = new URL('../docs/facts.json', import.meta.url), text = fs.readFileSync(file, 'utf8'), { facts } = JSON.parse(text), [what, ...ids] = process.argv.slice(2);
const today = process.env.TODAY || new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10), day = d => Date.parse(d) / 864e5, late = f => Math.max(day(today) - day(f.checked) - f.every, f.next && f.next <= today && f.checked < f.next ? 1000 : -999);
const ORDER = ['비자', '보험', '요금', '일', '집', '교통', '유학', '생활'];
if (what === 'done') {
  const all = JSON.parse(text); for (const id of ids) { const f = all.facts.find(x => x.id === id); if (!f) throw new Error(`no such id: ${id}`); f.checked = today; }
  const out = `{\n "about": ${JSON.stringify(all.about)},\n "skip": ${JSON.stringify(all.skip)},\n "facts": [\n${all.facts.map(f => '  ' + JSON.stringify(f)).join(',\n')}\n ]\n}\n`;   // one fact a line, however the file was written before
  fs.writeFileSync(file, out); console.log(`${ids.length} checked on ${today}`);
} else {
  const app = fs.readFileSync(new URL('../app/app.js', import.meta.url), 'utf8'), due = facts.filter(f => what === 'all' || late(f) >= 0).sort((a, b) => (late(b) > 900) - (late(a) > 900) || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || late(b) - late(a));
  console.log(`${today}: 확인할 것 ${due.length}개 (전체 ${facts.length}개)${what !== 'all' && due.length > 12 ? ', 오늘은 앞의 12개' : ''}`);
  for (const f of what === 'all' ? due : due.slice(0, 12)) {
    console.log(`\n[${f.kind}] ${f.name}  (${f.id}, 마지막 확인 ${f.checked}${f.next ? `, 바뀌는 날 ${f.next}` : ''})`);
    for (const s of f.says) { const at = app.indexOf(s), a = app.lastIndexOf("'", at), b = app.indexOf("'", at); console.log(`  앱: ${app.slice(a + 1, b)}`); }
    console.log(`  공식: ${f.official.join('  ')}`); if (f.note) console.log(`  메모: ${f.note}`);
  }
}
