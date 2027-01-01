// Builds free/in-k-korea-spots.kml from the station coordinates already checked into app/rail/*.json.
// No coordinate is made up here: every placemark copies a latitude/longitude from those files.
// Run from anywhere: node free/build-kml.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'free', 'in-k-korea-spots.kml');
const CHECKED = '2026-12-26', BUILT = '2027-01-02';
const SITE = 'https://in-k.guide';

const REGIONS = [
  ['seoul', '수도권 전철', 'Seoul area metro & rail', 'ff2b2bd9', '수도권 전철'],
  ['busan', '부산 지역 전철', 'Busan metro & Donghae Line', 'ffd97a00', '부산 지역 전철'],
  ['daegu', '대구 지역 전철', 'Daegu metro & Daegyeong Line', 'ff2ea043', '대구 지역 전철'],
  ['daejeon', '대전 도시철도', 'Daejeon metro', 'ffb04fd6', '대전 도시철도'],
  ['gwangju', '광주 도시철도', 'Gwangju metro', 'ff00a5e6', '광주 도시철도'],
];
const TRAIN = ['train', '전국 기차역', 'KORAIL train stations', 'ff6f6f6f'];

const read = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const norm = s => s.replace(/\(.*?\)/g, '').replace(/역$/, '').trim();
const metres = (a, b) => Math.max(Math.abs(a[3] - b[3]), Math.abs(a[4] - b[4])) * 111000;

// --- metro / regional rail: lines that stop at each station index ---
const folders = REGIONS.map(([key, ko, en, color, label]) => {
  const d = read(`app/rail/${key}.json`), lines = d.st.map(() => []);
  for (const ln of d.ln) for (const b of ln.b || []) for (const i of b) if (lines[i] && !lines[i].includes(ln.n)) lines[i].push(ln.n);
  return {
    key, ko, en, color, label, places: d.st.map((s, i) => ({
      ko: s[0], en: s[1], zh: s[2], lat: s[3], lon: s[4],
      lines: lines[i], kinds: [], trains: false, label,
    })),
  };
});

// --- Korail trains: kinds that stop at each station index ---
const trainData = read('app/rail/train.json'), kindsAt = trainData.st.map(() => []);
for (const t of trainData.tr) for (const i of t[3]) if (kindsAt[i] && !kindsAt[i].includes(trainData.k[t[1]])) kindsAt[i].push(trainData.k[t[1]]);
const [tKey, tKo, tEn, tColor] = TRAIN;
const train = { key: tKey, ko: tKo, en: tEn, color: tColor, label: '코레일 열차', places: [] };
for (const [i, s] of trainData.st.entries()) {
  const ko = s[0], en = s[1], zh = s[2], lat = s[3], lon = s[4];
  // A station that also sits in a city rail file (same name within 1 km) becomes one pin there.
  let merged = null;
  for (const f of folders) for (const p of f.places) {
    if (norm(p.ko) !== norm(ko)) continue;
    const m = metres({ 3: p.lat, 4: p.lon }, { 3: lat, 4: lon });
    if (m < 1000 && (!merged || m < merged.m)) merged = { f, p, m };
  }
  if (merged) { merged.p.kinds = kindsAt[i]; merged.p.trains = true; continue; }
  train.places.push({ ko, en, zh, lat, lon, lines: [], kinds: kindsAt[i], trains: true, label: train.label });
}
folders.push(train);
const total = folders.reduce((n, f) => n + f.places.length, 0);

const html = p => {
  const names = [p.ko, p.en, p.zh].filter(Boolean).join(', ');
  const out = [`<b>${esc(names)}</b>`];
  if (p.lines.length) out.push(`${esc(p.label)} · ${esc(p.lines.join(', '))}`);
  if (p.kinds.length) out.push(`정차 열차: ${esc(p.kinds.join(', '))}`);
  out.push(`IN-K · <a href="${SITE}/app/#rail">in-k.guide</a> · 확인 ${CHECKED} · KML ${BUILT}`);
  if (p.lines.length) out.push('자료: kskyj/subway-timetable, © OpenStreetMap contributors');
  if (p.trains) out.push('자료: KORAIL 시간표 (2026-11-01 기준)');
  return out.join('<br/>');
};
const cdata = s => s.replaceAll(']]>', ']]&gt;');

let kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document>
  <name>IN-K Korea Subway &amp; Train Stations (${total.toLocaleString('en-US')})</name>
  <open>1</open>
  <description><![CDATA[${cdata(`<b>IN-K 무료 KML 지도</b> — Korea subway and train stations that IN-K has checked.<br/>${total.toLocaleString('en-US')} stations: ${folders.map(f => `${f.ko} ${f.places.length}`).join(', ')}.<br/>Coordinates come from IN-K's rail data (app/rail). No location is guessed.<br/>IN-K · <a href="${SITE}/free/">in-k.guide/free/</a> · checked ${CHECKED} · KML ${BUILT}`)}]]></description>
${folders.map(f => `  <Style id="s-${f.key}"><IconStyle><color>${f.color}</color><scale>0.8</scale></IconStyle><LabelStyle><scale>0.6</scale></LabelStyle></Style>`).join('\n')}
${folders.map(f => `  <Folder>
    <name>${esc(f.ko)} · ${esc(f.en)} (${f.places.length})</name>
    <description><![CDATA[${cdata(`${esc(f.ko)} ${f.places.length}곳. ${f.key === 'busan' ? '부산 자료는 2026-12-31 양산선 개통·2호선 변경 전 것입니다. ' : ''}IN-K · <a href="${SITE}/free/">in-k.guide/free/</a> · 확인 ${CHECKED}`)}]]></description>
${f.places.map(p => `    <Placemark>
      <name>${esc(p.ko)} (${esc(p.en)})</name>
      <description><![CDATA[${cdata(html(p))}]]></description>
      <styleUrl>#s-${f.key}</styleUrl>
      <Point><coordinates>${p.lon},${p.lat},0</coordinates></Point>
    </Placemark>`).join('\n')}
  </Folder>`).join('\n')}
</Document>
</kml>
`;
fs.writeFileSync(OUT, kml);
console.log(`wrote ${path.relative(ROOT, OUT)}: ${total} places — ${folders.map(f => `${f.key} ${f.places.length}`).join(', ')}`);
