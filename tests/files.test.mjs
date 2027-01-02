// Checks that need no browser: they read the files themselves and finish in about a second.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { ROOT, LIVE } from './server.mjs';

const SKIP = new Set(['.git', '.github', '.claude', 'node_modules', 'tests', 'docs']);
const all = (d = ROOT) => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => SKIP.has(e.name) ? [] : e.isDirectory() ? all(path.join(d, e.name)) : [path.relative(ROOT, path.join(d, e.name)).split(path.sep).join('/')]);
const files = all(), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), json = f => JSON.parse(read(f));
const pages = files.filter(f => f.endsWith('.html')), LANGS = ['ar', 'bn', 'es', 'fil', 'id', 'ja', 'km', 'ko', 'mn', 'my', 'ne', 'ru', 'si', 'th', 'tw', 'ur', 'uz', 'vi', 'zh'];
const inline = f => [...read(f).matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);

test('every script can be read by a browser', () => {
  for (const f of files.filter(f => f.endsWith('.js'))) assert.doesNotThrow(() => new vm.Script(read(f), { filename: f }), f);
  for (const f of pages) inline(f).forEach((s, i) => assert.doesNotThrow(() => new vm.Script(s, { filename: `${f} script ${i + 1}` })));
});

test('settings.js: the operator can edit it safely', () => {
  const w = {}; vm.runInNewContext(read('settings.js'), { window: w }); const s = w.INK_SET; assert.ok(s, 'INK_SET is missing');
  const web = (v, what) => assert.ok(v === '' || /^https:\/\/\S+$/.test(v), `${what} must start with https:// or be empty, but is "${v}"`);
  web(s.notice.link, 'notice link'); web(s.group, 'group'); web(s.mail, 'mail'); web(s.visits || '', 'visits'); for (const k in s.sns) web(s.sns[k], k); assert.deepEqual(Object.keys(s.maps), ['naver', 'kakao', 'tmap']); for (const k in s.maps) assert.ok(s.maps[k] === '' || /^[\w-]{6,80}$/.test(s.maps[k]), `the ${k} map key is only letters and numbers`);
  const pair = p => Array.isArray(p) && p.length === 2 && typeof p[0] === 'string' && typeof p[1] === 'string' && p[1].trim().length > 0 && /^https:\/\/\S+$/.test(p[0]);
  for (const k in s.partners) { const v = s.partners[k]; if (v === '') continue; const list = Array.isArray(v) && Array.isArray(v[0]) ? v : [v]; assert.ok(list.length && list.every(pair), `partner ${k} needs [address, words] or a list of those`); }
});

test('weather.json: complete and believable', () => {
  const w = json('app/weather.json'), cities = Object.entries(w.c); assert.match(w.at, /^20\d\d-\d\d-\d\dT\d\d:\d\d$/); assert.ok(cities.length >= 45, `only ${cities.length} places`);
  for (const [n, days] of cities) for (const [low, high, rainAm, skyAm, rainPm, skyPm] of days) {
    for (const t of [low, high]) assert.ok(t === null || (t >= -35 && t <= 42), `${n}: ${t} degrees`); if (low !== null && high !== null) assert.ok(low <= high, `${n}: low ${low}, high ${high}`);
    for (const r of [rainAm, rainPm]) assert.ok(r === null || (r >= 0 && r <= 100), `${n}: ${r}%`); for (const s of [skyAm, skyPm]) assert.match(s, /^([cpo][hmrs]?)?$/, n);
  }
  for (const l of ['ko', 'en', 'zh']) assert.equal(typeof w.head[l], 'string'); for (const t of Object.values(w.head)) assert.doesNotMatch(t, /[<>]|http/);
});

test('every data file opens', () => { for (const f of files.filter(f => /\.(json|webmanifest)$/.test(f))) assert.doesNotThrow(() => json(f), f); });

test('translations keep the Korean sentences and the phone numbers', () => {
  const korean = s => s.match(/[가-힣]+/g) || [], numbers = s => s.match(/(?<![\d.,])\d{3,4}(?![\d.,년]|-\d)/g) || [];
  for (const f of files.filter(f => /^app\/lang\/.*\.json$/.test(f))) for (const [k, v] of Object.entries(json(f).d || {})) {
    assert.ok(typeof v === 'string' && v.trim(), `${f}: nothing for "${k}"`); if (k.startsWith('@')) continue;
    const have = new Set(korean(v)); for (const w of korean(k)) assert.ok(have.has(w), `${f}: "${w}" is missing in "${v}"`);
    if (/call|phone|emergenc|119|1330|1345/i.test(k)) for (const n of numbers(k)) assert.ok(v.includes(n), `${f}: ${n} is missing in "${v}"`);
  }
});

test('no language falls behind: what three languages have, every language has', () => {   // names of places may stay in English letters
  const all = files.filter(f => /^app\/lang\/.*\.json$/.test(f)).map(f => [f, json(f)]).filter(([, j]) => j.d), seen = {};
  assert.ok(all.length >= 10);
  for (const part of ['d', 'r', 'k']) {
    for (const [, j] of all) for (const k of Object.keys(j[part] || {})) seen[part + k] = (seen[part + k] || 0) + 1;
    for (const [f, j] of all) { const gone = Object.keys(seen).filter(k => k[0] === part && seen[k] >= 3 && (part !== 'd' || /(^|[\s(])[a-z]{2,}/.test(k.slice(1))) && !(k.slice(1) in (j[part] || {}))); assert.deepEqual(gone.slice(0, 5), [], `${f}: ${gone.length} texts would be shown in English`); }
  }
});

test('translated patterns have a place for every number and name, and nothing odd is left on the screen', () => {
  for (const f of files.filter(f => /^app\/lang\/.*\.json$/.test(f))) for (const [k, v] of Object.entries(json(f).r || {})) {
    const holes = k[0] === '^' ? (k.match(/\((?!\?)/g) || []).length : (k.match(/\{#?\}/g) || []).length, used = v.match(/\{\d*\}/g) || [];
    assert.doesNotMatch(v.replace(/\{\d*\}/g, ''), /[{}]/, `${f}: "${v}"`); assert.equal(new Set(used[0] === '{}' ? used.map((x, i) => i) : used).size, holes, `${f}: "${k}" became "${v}"`);
  }
});

test('no link on our pages leads to a missing file', () => {
  const lost = [];
  for (const f of pages) for (const [, u] of read(f).replace(/<script(?![^>]*\ssrc=)[\s\S]*?<\/script>/g, '').matchAll(/(?:src|href)="([^"]+)"/g)) {
    let p = u.startsWith(LIVE) ? u.slice(LIVE.length) : /^\/(?!\/)/.test(u) ? u.slice(1) : /^([a-z]+:|#|\/\/)/i.test(u) ? null : path.posix.join(path.posix.dirname(f), u); if (p === null) continue;
    p = decodeURIComponent(p.replace(/[#?].*$/, '')); if (p === '' || p === '.' || p === './' || p.endsWith('/')) p = path.posix.join(p, 'index.html'); if (!fs.existsSync(path.join(ROOT, p))) lost.push(`${f} -> ${u}`);
  }
  assert.deepEqual(lost, []);
});

test('all homepages run the same code', () => {
  const main = inline('index.html').at(-1); for (const l of LANGS) assert.equal(inline(`${l}/index.html`).at(-1), main, `${l}/index.html is different`);
});

test('the first words count what is really in the app, in every language', () => {
  const routes = new Set(Object.entries(json('app/bus.json').r).flatMap(([from, to]) => Object.keys(to).map(x => [from, x].sort().join('>')))).size, towns = (read('app/app.js').match(/\{"s":"[^"]+","n":"[^"]+","e":"/g) || []).length;
  for (const f of ['index.html', ...LANGS.map(l => `${l}/index.html`)]) { const lead = read(f).match(/<p data-k="lead"[^>]*>([^<]+)</)[1]; for (const n of [towns, routes, LANGS.length + 1]) assert.match(lead, new RegExp(`(?<!\\d)${n}(?!\\d)`), `${f} should say ${n}: "${lead}"`); }
});

test('the description for search engines is one short text, not three', () => {
  for (const f of ['index.html', ...LANGS.map(l => `${l}/index.html`)]) { const d = (read(f).match(/<meta name="description" content="([^"]+)"/) || [])[1] || ''; assert.ok(d.length > 20 && d.length <= 200, `${f}: ${d.length} letters`); }
});

test('the guides on entry papers, studying and driving are in every language', () => {
  const app = read('app/app.js'), said = [];
  for (const id of ['entry', 'study', 'drive', 'apply', 'visa', 'room', 'cost', 'first', 'scam', 'utility', 'leave', 'c7', 'c8', 'c9', 'insure', 'help']) { const parts = app.split(`\n {id:'${id}'`).slice(1).map(x => x.split(/\n \{id:|\n\];/)[0]); assert.ok(parts.length, id); if (/^c\d$/.test(id)) said.push(parts[0].match(/ e:'((?:[^'\\]|\\.)+)'/)[1]); for (const x of parts) for (const m of x.matchAll(/\['((?:[^'\\]|\\.)+)','((?:[^'\\]|\\.)+)','((?:[^'\\]|\\.)+)'\]/g)) said.push(m[1].replaceAll('\\u2019', '\u2019')); }
  assert.ok(said.length > 60, `only ${said.length} sentences found`);
  for (const l of LANGS.filter(l => !['ko', 'zh', 'tw'].includes(l))) { const d = json(`app/lang/${l}.json`).d, none = said.filter(x => !d[x]); assert.deepEqual(none, [], `${l}: no translation`); for (const x of said) for (const n of x.match(/\d[\d,]*\d|\d/g) || []) assert.ok(d[x].includes(n), `${l}: ${n} is missing in "${d[x]}"`); }
});

test('every homepage shows the way to the guides, keeps its four promises and says where notes stay', () => {
  const app = read('app/app.js'), speak = new Set([...app.slice(app.indexOf('const TRTO'), app.indexOf('const TRSAY')).matchAll(/\['(\w+)'/g)].map(m => m[1])); for (const m of app.slice(app.indexOf('const MORE'), app.indexOf('const TRTO')).matchAll(/\['(\w+)','[^']+','[^']+'/g)) speak.add(m[1]);
  for (const f of ['index.html', ...LANGS.map(l => `${l}/index.html`)]) {
    const h = read(f); for (const to of ['travel-entry', 'airport', 'rail', 'trash', 'living-arc', 'living-study', 'living-home', 'study-apply', 'study-visa', 'study-room', 'study-cost', 'study-first', 'living-work', 'living-tax', 'living-drive', 'numbers', 'need-lost', 'need-care', 'need-job', 'need-house', 'words']) assert.match(h, new RegExp(`href="[^"]*app/#${to}"`), `${f}: no way to #${to}`);
    const vows = h.match(/<ul class="vows">(.*?)<\/ul>/s)[1]; for (const p of ['p1', 'p2', 'p3', 'p4']) assert.ok(vows.includes(`data-k="${p}"`), `${f}: ${p} is not shown`);
    assert.match(h, /data-k="keep"[^>]*>[^<]{30,}</, `${f}: nothing about where notes stay`); const many = h.match(/data-k="u_tr28">([^<]+)</)[1]; assert.ok(many.includes(String(speak.size)), `${f}: "${many}" but the translator has ${speak.size}`);
  }
});

test('every homepage answers the common questions and marks its own language', () => {
  for (const [l, f] of [['en', 'index.html'], ...LANGS.map(l => [l, `${l}/index.html`])]) {
    const h = read(f); for (let i = 1; i <= 8; i++) { const d = h.match(new RegExp(`<details id="q${i}">(.*?)</details>`, 's')); assert.ok(d, `${f}: question ${i}`); assert.match(d[1], /data-k="q\d"[^>]*>[^<]{4,}</); assert.match(d[1], /data-k="a\d"[^>]*>[^<]{15,}</, `${f}: answer ${i}`); }
    assert.match(h, /href="#q5"/, `${f}: the numbers do not say where they come from`); assert.equal((h.match(/ aria-current="?page/g) || []).length, 1, f); assert.equal((h.match(/<div class="tongues">.*?<\/div>/s)[0].match(/<a /g) || []).length, 20, f);
  }
});

test('every homepage has help at the top, says why it was made, and knows today in its own language', () => {
  const app = read('app/app.js'), why = new Set();
  for (const [l, f] of [['en', 'index.html'], ...LANGS.map(l => [l, `${l}/index.html`])]) {
    const h = read(f), top = h.slice(0, h.indexOf('<main id="home">')); for (const to of ['tel:119', 'tel:112', 'tel:1330', 'tel:1345']) assert.ok(top.includes(`href="${to}"`), `${f}: ${to} is not at the top`); assert.match(top, /href="[^"]*app\/#need"/, f); assert.match(h.slice(h.indexOf('<footer')), /href="tel:1330"/, f);
    const s = h.match(/data-k="story">([^<]{40,})</); assert.ok(s, `${f}: no story`); assert.ok(s[1].includes('IN-K')); why.add(s[1]);
    const d = json(`today/${l}.json`); assert.deepEqual(Object.keys(d.w).sort(), ['c', 'h', 'm', 'o', 'p', 'r', 's']); assert.deepEqual(d.c.map(x => x[0]), ['서울', '부산', '제주']); assert.ok(d.k.length > 15, l); for (const k of d.k) { assert.equal(k.length, 3); assert.match(k[0], /[가-힣]/); assert.ok(app.includes(`'${k[0]}'`), `${l}: ${k[0]} is not in the app`); }
  }
  assert.equal(why.size, 20);
});

test('the Traditional Chinese pages have no Simplified characters left', () => {
  for (const f of ['tw/index.html', 'today/tw.json']) { const t = read(f).replace(/<script.*?<\/script>/gs, '').replace(/<option[^]*?<\/option>|lang="zh-Hans"[^>]*>[^<]*|<[^>]+>/g, ''); assert.equal((t.match(/[丢补挂权雇债劳辞却赁讼硕课厂毕顿遗浏览弃审这个们说语么经国时间东车门让还钱银证请问给从两发现实业务动员应该对关开电话]/g) || []).join(''), '', f); }
});

test('every guide for a problem has an official page, a number to call, Korean to show, and its source written down', () => {
  const app = read('app/app.js'), src = fs.readFileSync(new URL('../docs/SOURCES.md', import.meta.url), 'utf8'), part = app.slice(app.indexOf('const NEED'), app.indexOf('const STUDY')), guides = part.split(/\n \{id:'/).slice(1); assert.equal(guides.length, 6);
  for (const g of guides) {
    const id = g.slice(0, g.indexOf("'")), urls = [...g.matchAll(/'(https:\/\/[^']+)'\]/g)].map(m => m[1]), tels = [...g.match(/\['tel',\[(.*?)\]\]\]/s)[1].matchAll(/\['([\d-]{3,9})',\[/g)].map(m => m[1]);
    assert.ok(urls.length > 0 && urls.every(u => /^https:\/\/[\w.-]+\.(go|or)\.kr(\/|$)/.test(u)), `${id}: ${urls}`); assert.ok(tels.length > 1, `${id}: ${tels}`); assert.ok((g.match(/\['say',/g) || []).length > 2, id);
    for (const x of [...urls, ...tels]) assert.ok(src.includes(x), `${id}: ${x} is not in docs/SOURCES.md`);
  }
});

// tests/simplified.txt: characters that only Simplified Chinese uses (made from OpenCC's table, without the ones that both use)
test('the app shows no Simplified character to a reader of Traditional Chinese', () => {
  const app = read('app/app.js'), { c, p } = json('app/lang/tw.json').h, only = new Set(fs.readFileSync(new URL('./simplified.txt', import.meta.url), 'utf8').trim()), left = {}; assert.ok(only.size > 2000);
  const hz = s => { p.forEach(([a], i) => { s = s.split(a).join(`\u0001${i}\u0002`); }); return [...s].map(x => c[x] || x).join('').replace(/\u0001(\d+)\u0002/g, (_, i) => p[i][1]); };
  let n = 0; for (const m of app.matchAll(/'((?:[^'\\\n]|\\.)*[\u4e00-\u9fff](?:[^'\\\n]|\\.)*)'/g)) { n++; const t = hz(m[1]); for (const x of t) if (only.has(x)) left[x] ??= t.slice(0, 40); }
  assert.ok(n > 1000, `only ${n} sentences found`); assert.deepEqual(left, {});
});

test('the guides for future students: official pages with their source, and what we do not know is said', () => {
  const app = read('app/app.js'), src = fs.readFileSync(new URL('../docs/SOURCES.md', import.meta.url), 'utf8'), part = app.slice(app.indexOf('const STUDY'), app.indexOf('const LIVING')), guides = part.split(/\n \{id:'/).slice(1); assert.deepEqual(guides.map(g => g.slice(0, g.indexOf("'"))), ['apply', 'visa', 'room', 'cost', 'first']);
  const urls = [...part.matchAll(/'(https:\/\/[^']+)'\]/g)].map(m => m[1]); assert.ok(urls.length > 2); for (const u of urls) assert.ok(/^https:\/\/[\w.-]+\.go\.kr(\/|$)/.test(u) && src.includes(new URL(u).host), u);
  for (const n of ['79,320', '83,500', '20,000,000', '16,000,000', '10,000,000', '8,000,000', '7,270,000', '750,000', '1,000,000', '35,000']) assert.ok(part.includes(n), n);
});

// docs/facts.json is what the daily look at the official pages works from, so nothing that can change may be missing from it
test('every price, percentage and year in the app is on the daily list, and the list says what the app says', () => {
  const app = read('app/app.js'), { facts, skip } = JSON.parse(fs.readFileSync(new URL('../docs/facts.json', import.meta.url), 'utf8')), says = facts.flatMap(f => f.says), said = new Set(), day = /^20\d\d-[01]\d-[0-3]\d$/;
  for (const [, en, ko] of app.matchAll(/'((?:[^'\\\n]|\\.)*)',\s*'((?:[^'\\\n]|\\.)*)',\s*'(?:[^'\\\n]|\\.)*'/g)) if (/[가-힣]/.test(ko)) said.add(en); assert.ok(said.size > 900, `only ${said.size} sentences`);
  const watched = [...said].filter(t => /\d[\d,]* won|\d%|\b202[6-9]\b|US dollars/.test(t)); assert.ok(watched.length > 40, `only ${watched.length} with a number`);
  assert.deepEqual(watched.filter(t => !says.some(s => t.includes(s)) && !skip.some(s => t.includes(s))), [], 'put these in docs/facts.json');
  assert.deepEqual(says.filter(s => !app.includes(s)), [], 'the app no longer says this');
  assert.equal(new Set(facts.map(f => f.id)).size, facts.length);
  for (const f of facts) { assert.ok(['비자', '보험', '요금', '일', '집', '교통', '유학', '생활'].includes(f.kind) && f.name && f.says.length, f.id); assert.ok(day.test(f.checked) && (f.next === '' || day.test(f.next)) && f.every > 0 && f.every <= 90, f.id); assert.ok(f.official.length && f.official.every(u => /^https:\/\//.test(u)), f.id); if (/^(비자|보험|일|집)$/.test(f.kind)) for (const u of f.official) assert.match(new URL(u).host, /\.(go|or)\.kr$/, f.id); }
});

test('scams, bills and leaving Korea: in the living guides and on every homepage, with a number to call and the source written down', () => {
  const app = read('app/app.js'), src = fs.readFileSync(new URL('../docs/SOURCES.md', import.meta.url), 'utf8'), part = app.slice(app.indexOf('const LIVING'), app.indexOf('const CARDS'));
  for (const id of ['scam', 'utility', 'leave']) { const g = part.split(`\n {id:'${id}'`)[1]?.split('\n {id:')[0]; assert.ok(g, id); const urls = [...g.matchAll(/'(https:\/\/[^']+)'\]/g)].map(m => m[1]), tels = [...g.match(/\['tel',\[(.*?)\]\]\]/s)[1].matchAll(/\['([\d-]{3,9})',\[/g)].map(m => m[1]); assert.ok(tels.length > 1, id); for (const x of [...urls.map(u => new URL(u).host), ...tels]) assert.ok(src.includes(x), `${id}: ${x} is not in docs/SOURCES.md`); }
  const ids = [...app.slice(app.indexOf('const TRAVEL'), app.indexOf('const NEED')).matchAll(/\n \{id:'(\w+)', n:/g)].map(m => m[1]).concat([...part.matchAll(/\n \{id:'(\w+)', n:/g)].map(m => m[1])).filter(id => !/^c\d$/.test(id)); assert.ok(ids.length > 22, `${ids.length} guides`);
  for (const f of ['index.html', ...LANGS.map(l => `${l}/index.html`)]) { const h = read(f); for (const id of ids) assert.match(h, new RegExp(`href="[^"]*app/#(travel|living)-${id}"`), `${f}: no way to ${id}`); }
});

test('the lists to tick, the table before and after the card, and the official pages under each guide', () => {
  const app = read('app/app.js'), src = fs.readFileSync(new URL('../docs/SOURCES.md', import.meta.url), 'utf8'), has = h => new RegExp(`\\n \\{id:'${h.split('-')[1]}', n:`).test(app);
  const map = app.slice(app.indexOf('const SRC = {'), app.indexOf('const byAI')), rows = [...map.matchAll(/'([a-z]+-[a-z]+)':\['([\d-]+)'((?:,'[\w.-]+')+)\]/g)]; assert.ok(rows.length > 18, `${rows.length} guides`);
  for (const [, id, day, hosts] of rows) { assert.ok(has(id), `${id} is not a guide`); assert.match(day, /^20\d\d-\d\d-\d\d$/); for (const u of hosts.match(/[\w.-]+/g)) { assert.match(u, /\.(go|or|co)\.kr$/, u); assert.ok(src.includes(u), `${id}: ${u} is not in docs/SOURCES.md`); } }
  for (const id of ['living-start', 'living-arc', 'living-home', 'living-med', 'living-tax', 'living-work', 'study-visa']) assert.ok(rows.some(r => r[1] === id), `${id}: a guide on visas, health, tax or contracts without its official pages`);
  const lists = [...app.matchAll(/\['check','(\w)',.*?\n\s+(\['[\s\S]*?\])\]\]/g)]; assert.deepEqual(lists.map(l => l[1]), ['a', 'b', 'h']); for (const l of lists) { const ids = [...l[2].matchAll(/^\s*\['(\w+)',\['/gm)].map(m => m[1]); assert.ok(ids.length > 5, l[1]); assert.equal(new Set(ids).size, ids.length); }
  for (const f of ['index.html', ...LANGS.map(l => `${l}/index.html`)]) { const h = read(f); for (const k of ['go30', 'wait', 'adult', 'official', 'ainote', 'sos4']) assert.match(h, new RegExp(`data-k="${k}"[^>]*>[^<]{4,}<`), `${f}: ${k}`); assert.match(h, /data-k="adult"[^>]*>[^<]*19[^<]*(?:Google|구글)[^<]*</, f); assert.match(h.slice(h.indexOf('<footer')), /href="https:\/\/www\.hikorea\.go\.kr"/, f); }
});

test('the map of Korea: 17 regions, places in three languages, and only official ways to open a map app', () => {
  const app = read('app/app.js'), from = app.indexOf('const KMAP = {'), part = app.slice(from, app.indexOf('function koreaMap()')), city = [...app.slice(app.indexOf('const CITY = [')).split('];')[0].matchAll(/\['(\w+)','/g)].map(m => m[1]).sort(); assert.equal(city.length, 17);
  const shapes = [...part.matchAll(/^ {2}(\w+):\[(\d),(\d+),(\d+),'(M[^']+Z)'/gm)]; assert.deepEqual(shapes.map(m => m[1]).sort(), city); for (const [, k, c, x, y] of shapes) assert.ok(c > 0 && c < 5 && x < 328 && y < 440, k);
  const sights = [...part.slice(part.indexOf('const SIGHTS')).matchAll(/^ {2}(\w+):'([^']+)'/gm)]; assert.deepEqual(sights.map(m => m[1]).sort(), city); const kinds = part.match(/const KIND = \{(.*?)\};/s)[1], all = [];
  for (const [, k, l] of sights) for (const x of l.split(';')) { const p = x.split('|'); assert.equal(p.length, 4, `${k}: ${x}`); assert.match(p[0], /[가-힣]/); assert.match(p[1], /^[A-Z]/); assert.match(p[2], /[\u4e00-\u9fff]/); assert.ok(kinds.includes(`${p[3]}:[`), `${k}: ${x}`); all.push(p[0]); }
  assert.ok(all.length > 60 && new Set(all).size === all.length, `${all.length} places`); for (const w of ['독도', '울릉도']) assert.ok(all.includes(w), w);
  const src = fs.readFileSync(new URL('../docs/SOURCES.md', import.meta.url), 'utf8'); for (const u of ['https://map.naver.com/p/search/', 'https://map.kakao.com/link/search/', 'com.skt.tmap.ku', 'id431589174']) { assert.ok(part.includes(u), u); assert.ok(src.includes(u), `${u} is not in docs/SOURCES.md`); }
  assert.ok(!app.includes('geolocation'), 'the app must not ask where people are'); assert.doesNotMatch(app, /dapi\.kakao|oapi\.map\.naver|appkey=|ncpKeyId/i);
  for (const f of ['index.html', ...LANGS.map(l => `${l}/index.html`)]) { const h = read(f), m = h.match(/<svg class="kmap"[\s\S]*?<\/svg>/)[0]; for (const k of city) assert.match(m, new RegExp(`href="[^"]*app/#map-${k}"[^>]*><path d="M`), `${f}: ${k}`); assert.match(m, /data-k="m_do">\S+</, f); }
});

test('the old address of the cheat sheet leads to the page, and every link to the PDF is a real file', () => {
  assert.match(read('cheatsheet.html'), /location\.replace\("cheatsheet\/"/); assert.match(read('cheatsheet.html'), /<a href="cheatsheet\/">/);
  const pdf = 'cheatsheet/Korea_Travel_Survival_CheatSheet_2027.pdf', size = fs.statSync(path.join(ROOT, pdf)).size; assert.ok(size > 1e5);
  for (const f of ['app/app.js', 'cheatsheet/index.html', 'index.html', ...LANGS.map(l => `${l}/index.html`)]) for (const m of read(f).matchAll(/[\w./]*\w\.pdf/g)) assert.ok(m[0].endsWith('Korea_Travel_Survival_CheatSheet_2027.pdf'), `${f}: ${m[0]}`);
});

test('beside the contact address: how and when we reply, and where to send a wrong translation', () => {
  for (const f of ['index.html', ...LANGS.map(l => `${l}/index.html`)]) { const h = read(f); assert.match(h, /id="reply">[^<\[]*24[^<\[]*</, f); assert.match(h, /<details id="q3">.*?<a (?=[^>]*#contact)(?=[^>]*data-k="wrong")[^>]*>[^<]{4,}<\/a>.*?<\/details>/s, f); assert.match(h, /<div id="contact">.*?class="contact">.*?data-k="wrongc"/s, f); }
});

test('the footer says who made IN-K and asks readers to check the official links, in every language', () => {
  const getT = h => { const i = h.indexOf('const T=') + 8; let d = 0, s = false, e = false; for (let k = i; k < h.length; k++) { const c = h[k]; if (s) { if (e) e = false; else if (c === '\\') e = true; else if (c === '"') s = false; } else if (c === '"') s = true; else if (c === '{') d++; else if (c === '}' && --d === 0) return JSON.parse(h.slice(i, k + 1)); } throw new Error('no T'); };
  const said = new Set();
  for (const [l, f] of [['en', 'index.html'], ...LANGS.map(l => [l, `${l}/index.html`])]) {
    const h = read(f), T = getT(h), m = h.match(/<p data-k="trust" class="small trust">([^<]+)<\/p>/);
    assert.ok(m, `${f}: the trust line is missing`); assert.ok(m[1].length >= 15, `${f}: the trust line is too short`); assert.equal(m[1], T[l].trust, `${f}: the trust line and T differ`);
    for (const k of Object.keys(T)) assert.ok(typeof T[k].trust === 'string' && T[k].trust.trim().length >= 15, `${f}: no trust line in ${k}`);
    assert.match(h.slice(h.indexOf('<footer')), /data-k="notgov"[^>]*>[^<]+<\/p><p data-k="trust"/, `${f}: the trust line should sit right after the not-a-government line`); said.add(m[1]);
  }
  assert.equal(said.size, 20, 'every language says it in its own words');
});

test('the privacy text says the same in Korean, English, Khmer and Burmese', () => {
  const parts = html => Object.fromEntries([...html.matchAll(/<article lang="(\w+)"[^>]*>(.*?)<\/article>/gs)].map(m => [m[1], [...m[2].matchAll(/<dt>(.*?)<\/dt><dd>(.*?)<\/dd>/gs)].map(x => x[2].replace(/<[^>]+>/g, ' ').replace(/\S+@\S+/g, '').trim())]));   // the address is written in by script on privacy.html
  const all = parts(read('privacy.html')); assert.deepEqual(Object.keys(all), ['ko', 'en', 'km', 'my']);
  const facts = t => [...new Set(t.match(/\d+|Munger|Google|GitHub|Firebase|Gmail|LLC|\bIP\b/g) || [])].sort();
  for (const l of ['km', 'my']) {
    assert.equal(all[l].length, all.en.length, `${l}: a part is missing`); all.en.forEach((t, i) => { const has = facts(all[l][i]); for (const f of facts(t)) assert.ok(has.includes(f), `${l}: part ${i + 1} should say ${f}`); });
    const own = parts(read(`${l}/index.html`)); assert.equal(Object.keys(own)[0], l, `${l}/index.html should show its own language first`); assert.deepEqual(own[l], all[l], `${l}: the homepage and privacy.html differ`);
  }
});

test('the site map lists pages that exist, with the date each page last changed, and robots.txt points to it', () => {
  const at = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]); assert.ok(at.length >= 15);
  for (const u of at) { assert.ok(u.startsWith(LIVE), u); const p = u.slice(LIVE.length); assert.ok(fs.existsSync(path.join(ROOT, p === '' || p.endsWith('/') ? p + 'index.html' : p)), u); }
  const dates = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g)]; assert.equal(dates.length, at.length, 'every page in the site map says when it last changed');
  for (const [, u, d] of dates) assert.match(d, /^202\d-\d\d-\d\d$/, `${u}: ${d}`);
  assert.match(read('robots.txt'), /^Sitemap: https:\/\/in-k\.guide\/sitemap\.xml$/m);
  assert.doesNotMatch(read('robots.txt'), /^Disallow:\s*\/\s*$/m, 'robots.txt must not close the site');
});

test('search engines get one title, one description, the language links and a WebSite name on every homepage', () => {
  const alts = [...read('index.html').matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map(m => m.join(' ')).join('|');
  assert.equal(alts.split('|').length, 21); assert.ok(alts.includes('x-default ' + LIVE));
  for (const [l, f] of [['en', 'index.html'], ...LANGS.map(l => [l, `${l}/index.html`])]) {
    const h = read(f), lang = h.match(/<html[^>]*\slang="([^"]+)"/)[1], one = re => (h.match(re) || []).length;
    assert.equal(one(/<title>[^<]+<\/title>/g), 1, `${f}: one title`); assert.equal(one(/<meta name="description" content="[^"]+">/g), 1, `${f}: one description`); assert.equal(one(/<link rel="canonical" /g), 1, `${f}: one canonical`);
    const canon = h.match(/<link rel="canonical" href="([^"]+)">/)[1]; assert.ok(canon.startsWith(LIVE), `${f}: canonical ${canon}`);
    assert.equal([...h.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map(m => m.join(' ')).join('|'), alts, `${f}: the language links differ from the other homepages`);
    for (const p of ['og:title', 'og:description', 'og:url', 'og:image']) assert.ok(h.includes(`<meta property="${p}" content="`), `${f}: ${p}`);
    const ld = h.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/); assert.ok(ld, `${f}: no structured data`); const site = JSON.parse(ld[1])[0];
    assert.equal(site['@type'], 'WebSite', f); assert.equal(site.name, 'IN-K', f); assert.equal(site.url, canon, f); assert.equal(site.inLanguage, lang, f);
  }
  for (const f of ['app/index.html', 'cheatsheet/index.html', 'privacy.html']) { const h = read(f); assert.match(h, /<title>[^<]{7,}<\/title>/, f); assert.match(h, /<meta name="description" content="[^"]{20,}">/, f); assert.match(h, /<link rel="canonical" href="https:\/\/in-k\.guide\//, f); }
});

test('counting visitors: every page people open can count, and the privacy page says so', () => {
  for (const f of ['index.html', 'app/index.html', 'cheatsheet/index.html', ...LANGS.map(l => l + '/index.html')]) assert.match(read(f), /<script defer src="(\.\.\/)?visit\.js">/, f);
  const p = read('privacy.html'); assert.ok(p.includes('방문자 수') && p.includes('Counting visitors') && p.includes('ការរាប់ចំនួនអ្នកចូលមើល') && p.includes('ဝင်ကြည့်သူဦးရေ ရေတွက်ခြင်း') && (p.match(/class="nocount"/g) || []).length === 4); assert.doesNotMatch(read('visit.js'), /cookie\s*=|userAgent|email|getIdToken|randomUUID|Math\.random/);
});

test('nothing private is in the files', () => {
  const words = [[/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key'], [/\bgh[pousr]_[A-Za-z0-9]{30,}/, 'a GitHub token'], [/\bAKIA[0-9A-Z]{16}\b/, 'an Amazon key'], [/"private_key"\s*:/, 'a service account'], [/(?<![\d-])(?:\+?82[- ]?)?0?10[-. ]\d{4}[-. ]\d{4}(?!\d)/, 'a mobile number']];
  for (const f of files.filter(f => /\.(html|js|json|md|xml|webmanifest)$/.test(f) && !f.startsWith('lib/'))) for (const [re, what] of words) { const hit = read(f).match(re); assert.ok(!hit, `${f} holds ${what}`); }
  for (const f of files) assert.doesNotMatch(f, /(^|\/)(\.env|.*\.(pem|key|p12)|credentials.*\.json|service-account.*\.json)$/, f);
  const keys = files.filter(f => f.endsWith('.js') && !f.startsWith('lib/')).flatMap(f => (read(f).match(/AIza[\w-]{30,}/g) || []).map(k => [f, k])); assert.ok(keys.every(([f]) => f === 'config.js') && keys.length <= 1, 'a Google key outside config.js');
});

test('agreeing to e-mails is never decided for the reader', () => { for (const f of pages.concat('app/app.js').filter(f => files.includes(f))) assert.doesNotMatch(read(f), /<input[^>]*id="(mail|j-mail|ok|age)"[^>]*\schecked/, f); });

test('the open map has all its names in 20 languages, and its drawing library comes with its licence', () => {
  const w = {}; vm.runInNewContext(read('map/names.js'), { window: w }); const n = w.INK_NAMES; assert.deepEqual(Object.keys(n).sort(), ['en', ...LANGS].sort()); const keys = Object.keys(n.en); assert.equal(keys.length, 19); assert.deepEqual({ ...n.en }, Object.fromEntries(keys.map(k => [k, k])));
  const letters = { ko: /[가-힣]/, ja: /[ぁ-んァ-ヶ一-龥]/, zh: /[一-龥]/, tw: /[一-龥]/, th: /[ก-๙]/, ru: /[а-яё]/i, mn: /[а-яёөү]/i, ne: /[\u0900-\u097f]/, km: /[\u1780-\u17ff]/, my: /[\u1000-\u109f]/, ar: /[\u0600-\u06ff]/, bn: /[\u0980-\u09ff]/, si: /[\u0d80-\u0dff]/, ur: /[\u0600-\u06ff]/, es: /[a-zA-ZáéíóúüñÁÉÍÓÚÜÑ]/ };
  for (const l in n) { assert.deepEqual(Object.keys(n[l]), keys, l); for (const k of keys) assert.match(n[l][k], letters[l] || /^[A-Z][a-z]+$/, `${l}: ${k}`); }
  assert.match(read('map/lib/LICENSE.txt'), /MapLibre/); for (const f of ['maplibre-gl.mjs', 'maplibre-gl-worker.mjs', 'maplibre-gl.css']) assert.ok(files.includes('map/lib/' + f), f); assert.match(read('privacy.html'), /OpenFreeMap/);
});

test('no two pictures in the app share a name', () => {
  const app = read('app/app.js'), part = app.slice(app.indexOf('const ICON = {')).split('\n};')[0], names = [...part.matchAll(/^ {2}(\w+):'</gm)].map(m => m[1]); assert.ok(names.length > 12); assert.deepEqual(names, [...new Set(names)]); for (const [, k] of app.matchAll(/svg\('(\w+)'\)/g)) assert.ok(names.includes(k), k);
});

test('a phone can install the app: name, colours, start page and icons that exist', () => {
  const m = json('site.webmanifest'); assert.equal(m.name, 'IN-K: Korea Life & Travel Guide'); assert.equal(m.short_name, 'IN-K'); assert.equal(m.display, 'standalone'); assert.equal(m.scope, './'); assert.equal(m.start_url, 'app/'); assert.equal(m.theme_color, '#102b45');
  for (const i of m.icons) { assert.ok(files.includes(i.src), i.src); const b = fs.readFileSync(path.join(ROOT, i.src)); assert.equal(`${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`, i.sizes, i.src); } for (const s of ['192x192', '512x512']) assert.ok(m.icons.some(i => i.sizes === s)); assert.ok(m.icons.some(i => i.purpose === 'maskable'));
  const app = read('app/app.js'); for (const s of m.shortcuts) { const id = s.url.match(/^app\/#(?:\w+-)?(\w+)$/)[1]; assert.ok(app.includes(`'${id}'`), s.url); }
});

test('the real map inside the page: keys only from settings.js, and no question about where the visitor is', () => {
  const m = read('map/index.html'), regions = [...m.match(/const AT = \{(.*?)\};/s)[1].matchAll(/(\w+):\[([\d.]+),([\d.]+),(\d+)\]/g)], app = read('app/app.js'), city = [...app.slice(app.indexOf('const CITY = [')).split('];')[0].matchAll(/\['(\w+)','/g)].map(x => x[1]).sort();
  assert.deepEqual(regions.map(r => r[1]).sort(), city); for (const [, k, lat, lng] of regions) assert.ok(lat > 33 && lat < 39 && lng > 126 && lng < 130, k);
  assert.doesNotMatch(m, /geolocation|getCurrentPosition/); assert.match(m, /name="robots" content="noindex"/); assert.doesNotMatch(m, /(?:ncpKeyId|appkey|appKey)=\w/);
  const w = {}; vm.runInNewContext(read('settings.js'), { window: w }); assert.doesNotMatch(read('settings.js'), /secret["']?\s*:/i); assert.ok(w.INK_SET.maps);
});

test('every guide is in the register: a new one needs an official source and a date, a risky one an official address and a phone number', async () => {
  const { cards, blocked, stale } = await import('./cards.mjs'), list = cards(); assert.ok(list.length >= 38, `${list.length} guides`); assert.equal(new Set(list.map(c => c.id)).size, list.length); assert.deepEqual(blocked(list), []); assert.deepEqual(stale(list), [], 'these have a source now: take them off the KNOWN list in cards.mjs');
  for (const c of list) { assert.ok(c.title.en && c.title.ko, c.id); if (c.source.checked_at) assert.match(c.source.checked_at, /^\d{4}-\d\d-\d\d$/, c.id); }
  const late = cards(new Date('2027-12-31')); assert.ok(late.filter(c => c.status === 'expired').length >= 20, 'an old check is not noticed');
});

// 2026-12-28: a new function got a name the app already used. The later one silently won, and an address like app/#living-arc opened an empty page
// 2026-12-28: the search words had two entries called 'rules'. The later one silently won, and the words of the guide 'Things not to do' were gone
test('no entry of the search words is written twice, and every one belongs to something', () => {
  const app = read('app/app.js'), part = app.slice(app.indexOf('const KEYS = {'), app.indexOf('\n};', app.indexOf('const KEYS = {'))), names = [...part.matchAll(/(?:^|[\s,{])(\w+):'(?:[^'\\]|\\.)*'/g)].map(m => m[1]);
  assert.ok(names.length > 45, `${names.length} entries`); assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), []);
});

test('no two functions of the app share a name', () => {
  const names = [...read('app/app.js').matchAll(/^(?:async )?function (\w+)\(/gm)].map(m => m[1]); assert.ok(names.length > 60, `${names.length} functions`); assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), []);
});

test('Olive Young stores and the weekly K-Beauty picks: sources written down, 20 languages, no prices in the data', () => {
  const app = read('app/app.js'), src = fs.readFileSync(new URL('../docs/SOURCES.md', import.meta.url), 'utf8'), kb = json('app/kbeauty.json');
  const part = app.slice(app.indexOf("{id:'oliveyoung'"), app.indexOf("{id:'talk'"));
  assert.ok(part.length > 500, 'the guide is missing');
  const said = [...part.matchAll(/\['((?:[^'\\]|\\.)*)','((?:[^'\\]|\\.)*)','((?:[^'\\]|\\.)*)'\]/g)].map(m => m[1].replaceAll('\\u2019', '’')).concat(kb.picks.map(p => p.why.en));
  assert.ok(said.length >= 18, `only ${said.length} sentences found`);
  for (const l of LANGS.filter(l => !['ko', 'zh', 'tw'].includes(l))) { const d = json(`app/lang/${l}.json`).d, none = said.filter(x => !d[x]); assert.deepEqual(none, [], `${l}: no translation`); }
  assert.match(kb.checked_at, /^20\d\d-\d\d-\d\d$/); assert.equal(kb.picks.length, 6);
  for (const p of kb.picks) { assert.ok(p.brand.en && p.brand.ko && p.name.en && p.name.ko && p.why.en && p.why.ko && p.why.zh && p.why.en !== p.why.ko, p.id); assert.match(p.url, /^https:\/\/www\.oliveyoung\.co\.kr\/store\/goods\/getGoodsDetail\.do\?goodsNo=A\d+$/); assert.ok(p.rank > 0 && ['serum', 'cream', 'mask', 'sun', 'makeup', 'cleanse'].includes(p.cat), p.id); }
  assert.ok(!JSON.stringify(kb.picks).match(/\d[\d,]*\s*won|₩|\d+\s*%|US\$/i), 'no prices or discount rates in the weekly picks');
  for (const u of ['https://www.oliveyoung.co.kr/store/store/getStoreInfoMain.do', 'https://m.oliveyoung.co.kr/m/mtn/store/information/D176', 'https://m.oliveyoung.co.kr/m/mtn/store/information/DB3B', 'https://m.oliveyoung.co.kr/m/mtn/store/information/DE7B', 'https://m.oliveyoung.co.kr/m/mtn/store/information/DE21', 'https://m.oliveyoung.co.kr/m/mtn/store/information/DF7B', 'https://www.oliveyoung.co.kr/store/main/getBestList.do']) assert.ok(src.includes(u), `not in SOURCES.md: ${u}`);
  for (const u of [...part.matchAll(/off:'(https:\/\/[^']+)'/g)].map(m => m[1])) assert.ok(src.includes(u), `not in SOURCES.md: ${u}`);
  for (const [id, addr] of [['명동 타운', '서울특별시 중구 명동길 53 1~2층'], ['홍대 타운', '서울특별시 마포구 홍익로6길 57'], ['올리브영N 성수', '서울특별시 성동구 연무장7길 13 팩토리얼 성수'], ['강남 타운', '서울특별시 서초구 강남대로 429'], ['구월 타운', '인천광역시 남동구 예술로 126 LINK126 2층 215호, 216호'], ['서면 타운', '부산광역시 부산진구 중앙대로 704-1'], ['대구 타운', '대구광역시 중구 동성로5길 33'], ['대전 타운', '대전광역시 서구 둔산로 29'], ['광주 타운', '전남광주통합특별시 동구 충장로 87-2'], ['제주시청점', '제주특별자치도 제주시 중앙로 246 1~4층']]) { assert.ok(app.includes(id), id); assert.ok(app.includes(addr), `${id}: ${addr}`); }
  const stores = app.slice(app.indexOf('const OYSTORES'), app.indexOf('const OYCATS'));
  assert.match(stores, /id:'daejeon'[^\n]*svc:\['refund'\][^\n]*information\/DE7B/);
  assert.match(stores, /id:'jeju'[^\n]*svc:\[\][^\n]*information\/DF7B/);
  assert.ok(!stores.includes('제주 타운') && !stores.includes('광양11길 2'), 'the closed Jeju Town listing must not remain in the app stores');
});

test('the visitor count and the First week step tell the same story on the homepage and in the app, in every language', () => {
  const v = json('app/visits.json'); assert.match(v.date, /^20\d\d-\d\d-\d\d$/); assert.ok(Number.isInteger(v.people) && v.people >= 0, 'people'); assert.equal(typeof v.screens.home, 'number'); assert.equal(typeof v.languages.en, 'number');
  assert.match(read('app/app.js'), /visits\.json/); assert.match(read('app/index.html'), /id="visits"/);
  const getT = h => { const i = h.indexOf('const T=') + 8; let d = 0, s = false, e = false; for (let k = i; k < h.length; k++) { const c = h[k]; if (s) { if (e) e = false; else if (c === '\\') e = true; else if (c === '"') s = false; } else if (c === '"') s = true; else if (c === '{') d++; else if (c === '}' && --d === 0) return JSON.parse(h.slice(i, k + 1)); } throw new Error('no T'); };
  for (const [l, f] of [['en', 'index.html'], ...LANGS.map(l => [l, `${l}/index.html`])]) {
    const html = read(f), T = getT(html), f2 = html.match(/data-k="f2">([^<]*)</)[1];
    assert.equal(f2, T[l].f2, `${f}: the First week step and T differ`); assert.match(f2, /HiKorea|하이코리아/, `${f}: First week says nothing about HiKorea`);
    assert.ok(T[l].visits.includes('{n}') && T[l].visits.includes('{date}'), `${f}: visits template`); assert.match(html, /id="visits" hidden><div class="wrap"><p data-k="visits"><\/p>/, f); assert.ok(html.includes('visits.json'), f);
  }
});

test('first home essentials: all twelve slots are filled (Coupang Partners 10, Naver Shopping Connect 6), both official Korean disclosures sit at the top in every language, and the twelve Korean search words are there', () => {
  const EN = 'Disclosure: This page contains Coupang Partners and Naver Shopping Connect affiliate links. If you buy through these links, we may earn a small commission at no extra cost to you.';
  const KO = '이 게시물은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.';
  const KO2 = '이 포스팅은 네이버 쇼핑 커넥트 활동의 일환으로, 판매 발생 시 수수료를 제공받습니다.';
  const app = read('app/app.js'), i = app.indexOf("{id:'essentials'"), part = app.slice(i, app.indexOf('\n];', i));
  assert.ok(part.length > 4000, 'the guide is missing');
  assert.ok(part.includes('* ' + KO), 'the official Coupang Korean sentence with the star the operator asked for');
  assert.ok(part.includes('* ' + KO2), 'the official Naver Shopping Connect Korean sentence with the star the operator asked for');
  assert.ok(part.includes(EN), 'the English disclosure');
  assert.match(part, /b:\[\n\s*\['disc',\['Disclosure: This page contains Coupang Partners and Naver Shopping Connect affiliate links/, 'both disclosures are the first block, right under the title');
  assert.doesNotMatch(part, /no Coupang Partners links are connected/i, 'the old placeholder must be gone');
  for (const w of ['변환 플러그', '멀티탭', '공유기', '침구세트', '정수기 필터', '종량제봉투', '세탁세제', '식기세트', '제습제', '캐리어 저울', '이사가방', '온풍기', '벽 콘센트에 직접 꽂고', '외출하거나 잘 때는 반드시 끄세요']) assert.ok(part.includes(w), w);
  assert.ok(part.includes('plug it straight into a wall outlet, not a power strip, and turn it off when you go out or sleep'), 'the heater safety line on English screens');
  assert.doesNotMatch(part, /₩|US\$|\d[\d,]*\s*(?:원|won)\b/i, 'no price is written in the guide');
  assert.doesNotMatch(part, /https?:\/\//, 'no link is put in the text: the real links live in settings.js');
  const w = {}; vm.runInNewContext(read('settings.js'), { window: w }); const P = w.INK_SET.partners, slots = [...part.matchAll(/\['partner','(\w+)'\]/g)].map(m => m[1]);
  assert.equal(slots.length, 12);
  for (const s of slots) assert.ok(Object.hasOwn(P, s), s);
  const pairs = k => { const v = P[k]; return v === '' ? [] : Array.isArray(v[0]) ? v : [v]; };
  // each link is in the slot whose product it is (product names checked 2026-12-29); invented links are nowhere
  const expect = {
    ess_plug: [['https://link.coupang.com/a/jSlvmSnsaG', 'Plug adapter on Coupang']],
    ess_strip: [['https://link.coupang.com/a/jSlNj8GZ7k', 'Power strip on Coupang']],
    ess_router: [['https://link.coupang.com/a/jSlPnIqzym', 'Wi-Fi router on Coupang']],
    ess_bedding: [['https://brandconnect.naver.com/affiliates/1033191838153408?channelProductNo=5503089642&ac=crtshp&cid=1033190270664416&t=AWsznogAA6uuWxF-4AAAAAFIAnvqCGuG6MRbppY', 'Comforter set on Naver'], ['https://brandconnect.naver.com/affiliates/1033191949830880?channelProductNo=12554272168&ac=crtshp&cid=1033190270664416&t=AWsznogAA6uuWxF-4AAAAALsSv2ocO0_o4r62S0', 'Heated mat on Naver']],
    ess_water: [['https://link.coupang.com/a/jSlZ8QwgH6', 'Bottled water on Coupang'], ['https://link.coupang.com/a/jSl1drUOIK', 'Faucet filter on Coupang']],
    ess_trash: [['https://brandconnect.naver.com/affiliates/1033191994718496?channelProductNo=13156117638&ac=crtshp&cid=1033190270664416&t=AWsznogAA6uuWxF-4AAAAAMQKmyG5CmdUTPTCHk', 'Recycling bin on Naver']],
    ess_laundry: [['https://link.coupang.com/a/jSl2VGwTdI', 'Laundry capsules on Coupang'], ['https://link.coupang.com/a/jSl3Ld8Zz2', 'Liquid detergent on Coupang'], ['https://link.coupang.com/a/jSl56tJXWe', 'Fabric softener on Coupang']],
    ess_kitchen: [['https://brandconnect.naver.com/affiliates/1033192041798464?channelProductNo=12275648171&ac=crtshp&cid=1033190270664416&t=AWsznogAA6uuWxF-4AAAAALbr4arI11Ep_YaDiM', 'Electric kettle on Naver']],
    ess_air: [['https://brandconnect.naver.com/affiliates/1033192083409888?channelProductNo=10843229255&ac=crtshp&cid=1033190270664416&t=AWsznogAA6uuWxF-4AAAAAKGToxHfxm1qtlQIk4', 'Humidifier on Naver']],
    ess_scale: [['https://brandconnect.naver.com/affiliates/1033192116210656?channelProductNo=8789327743&ac=crtshp&cid=1033190270664416&t=AWsznogAA6uuWxF-4AAAAAIL4n9_GroXyHV_9uQ', 'Luggage scale on Naver']],
    ess_moving: [['https://link.coupang.com/a/jSmelyH6yW', 'Moving bag on Coupang']],
    ess_heater: [['https://link.coupang.com/a/jSlWSlm11g', 'Heater on Coupang']],
  };
  const sent = []; let naver = 0;
  for (const k of Object.keys(P).filter(k => k.startsWith('ess_'))) {
    const list = pairs(k); assert.ok(list.length > 0, `${k}: all twelve slots are filled`);
    for (const [u, label] of list) {
      if (/^https:\/\/link\.coupang\.com\/a\/[A-Za-z0-9]+$/.test(u)) assert.ok(label.includes('Coupang') && label.length <= 32, `${k}: ${label}`);
      else { assert.match(u, /^https:\/\/brandconnect\.naver\.com\/affiliates\/\d+\?channelProductNo=\d+&ac=crtshp&cid=1033190270664416&t=[A-Za-z0-9_-]+$/, k); assert.ok(label.includes('Naver') && label.length <= 32, `${k}: ${label}`); naver++; }
      sent.push(u);
    }
    assert.deepEqual(JSON.parse(JSON.stringify(list)), expect[k], k);
  }
  assert.equal(Object.keys(P).filter(k => k.startsWith('ess_')).length, 12);
  assert.equal(new Set(sent).size, sent.length, 'no link is used twice'); assert.equal(sent.length, 16); assert.equal(naver, 6, 'six Naver Shopping Connect links, ten Coupang Partners links');
  assert.ok(!read('settings.js').includes('jSl7EttXDE'), 'the ramen set was left out: it does not fit the first home essentials guide');
  for (const w of ['ess_moving', 'ess_heater']) assert.ok(read('settings.js').includes(w), w);
  assert.match(app, /a\.rel = 'sponsored noopener'/, 'every partner button is marked as sponsored');
  assert.match(app, /\[a\[1\], a\[3\]\]\.forEach/, 'other language screens show both official Korean sentences too');
  assert.match(app, /Array\.isArray\(p\[0\]\) \? p : \[p\]/, 'a slot may hold several links');
  for (const f of files.filter(f => /^app\/lang\/.*\.json$/.test(f) && f !== 'app/lang/tw.json')) {
    const d = json(f).d, k = Object.keys(d).find(k => k === EN); assert.ok(k, `${f}: no disclosure translation`); assert.match(d[k], /Coupang Partners/, f); assert.match(d[k], /Naver Shopping Connect/, f); assert.notEqual(d[k], EN, `${f}: must be translated`);
    assert.ok(!Object.keys(d).some(k => k.startsWith('Disclosure: This page contains Coupang Partners affiliate')), `${f}: the old Coupang-only translation stays`);
  }
  const KO_PV = '2026년 12월 29일부터 일부 항목에 쿠팡 파트너스와 네이버 쇼핑 커넥트(Naver Shopping Connect) 제휴 링크가 연결되어 있어요';
  const EN_PV = 'Since 29 December 2026, some items have Coupang Partners and Naver Shopping Connect affiliate links connected';
  const KM_PV = 'ចាប់ពីថ្ងៃទី 29 ខែធ្នូ ឆ្នាំ 2026 មក ធាតុមួយចំនួនមានតំណភ្ជាប់ដៃគូ Coupang Partners និង Naver Shopping Connect ភ្ជាប់រួចហើយ។';
  const MY_PV = '2026 ခုနှစ် ဒီဇင်ဘာ 29 ရက်မှစ၍ အချို့အချက်များတွင် Coupang Partners နှင့် Naver Shopping Connect မိတ်ဖက်လင့်ခ်များ ချိတ်ဆက်ထားပါသည်။';
  const pv = read('privacy.html'); assert.ok(pv.includes(KO_PV) && pv.includes(EN_PV)); assert.doesNotMatch(pv, /no partner link is connected yet|지금은 연결된 제휴 링크가 없어요|មិនទាន់មានតំណភ្ជាប់ដៃគូណាមួយត្រូវបានភ្ជាប់នៅឡើយទេ|မိတ်ဖက်လင့်ခ်တစ်ခုမျှ မချိတ်ဆက်ရသေးပါ/);
  for (const f of ['privacy.html', 'km/index.html', 'my/index.html']) { const h = read(f); assert.ok(h.includes(KO_PV) && h.includes(EN_PV), f); }
  assert.ok(read('privacy.html').includes(KM_PV) && read('km/index.html').includes(KM_PV), 'km disclosure');
  assert.ok(read('privacy.html').includes(MY_PV) && read('my/index.html').includes(MY_PV), 'my disclosure');
  assert.match(read('essentials/index.html'), /location\.replace\('\.\.\/app\/#living-essentials'\)/);
});

test('first home essentials has its own way in from the first screen, and the affiliate page has its own visitor count', () => {
  const app = read('app/app.js'), html = read('app/index.html');
  assert.ok(html.includes('<button id="essg"></button>'), 'the Today tab needs the essentials button');
  assert.match(app, /\$\('essg'\)\.onclick = \(\) => \{[^}]*visit\('living-essentials'\)/);
  for (const f of ['index.html', ...LANGS.map(l => `${l}/index.html`)]) {
    const h = read(f), m = h.match(/<details name="six" class="k4">[\s\S]*?<\/details>/); assert.ok(m, f);
    assert.match(m[0], /<ul><li><a href="(?:\.\.\/)?app\/#living-essentials"/, `${f}: essentials should come first under Live at home`);
  }
  const v = read('visit.js'); assert.match(v, /location\.hash === '#living-essentials' \? 'ess' : 'app'/); assert.match(v, /const q = \{w, l:/);
  assert.equal(typeof json('app/visits.json').screens.ess, 'number');
  const p = read('privacy.html'); for (const w of ['제휴 페이지', 'affiliate page', 'ទំព័រដៃគូ', 'မိတ်ဖက်စာမျက်နှာ']) assert.ok(p.includes(w), w);
});

test('the app does not wait for the font service: its font stylesheet never holds the first screen', () => {
  const links = read('app/index.html').match(/<link rel="stylesheet"[^>]*>/g) ?? []; assert.ok(links.length, 'the app has a stylesheet link');
  for (const l of links) assert.match(l, / media="print" onload="this\.media='all'">$/, `app/index.html: this stylesheet holds the first screen until it arrives: ${l.slice(0, 90)}`);
});

test('the Korean fonts load only on the Korean page: other languages load a small Song Myung subset that covers every word of the day, and numbers use the page\'s own heading font', () => {
  const full = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;500;600&family=Song+Myung&display=swap">';
  assert.ok(read('ko/index.html').includes(full), 'the Korean page keeps the full Korean fonts');
  const chars = new Set([...LANGS, 'en'].flatMap(l => json(`today/${l}.json`).k.map(k => k[0])).join('') + '약');   // every word of the day, and the 약 seal of the four promises
  for (const f of ['index.html', ...LANGS.filter(l => l !== 'ko').map(l => `${l}/index.html`)]) {
    const h = read(f);
    assert.ok(!h.includes('IBM+Plex+Sans+KR'), `${f}: still loads the Korean body font`);
    const links = [...h.matchAll(/<link rel="stylesheet" href="(https:\/\/fonts\.googleapis\.com[^"]+)">/g)].map(m => m[1]);
    assert.equal(links.length, 1, `${f}: one font stylesheet in the head`);
    const m = links[0].match(/^https:\/\/fonts\.googleapis\.com\/css2\?family=Song\+Myung&text=([^&]+)&display=swap$/);
    assert.ok(m, `${f}: the head loads only a Song Myung text subset, not the whole Korean family`);
    const text = decodeURIComponent(m[1]);
    for (const c of chars) assert.ok(text.includes(c), `${f}: "${c}" of the word of the day has no Song Myung glyph in the subset`);
    assert.match(h, /en:'Noto\+Serif',fil:'Noto\+Serif',id:'Noto\+Serif'/, `${f}: English, Filipino and Indonesian headings use Noto Serif`);
  }
  for (const f of ['index.html', ...LANGS.map(l => `${l}/index.html`)]) {
    const h = read(f);
    assert.match(h, /\.sos b\{font:600 22px\/1\.1 var\(--head\);font-variant-numeric:tabular-nums;color:var\(--red\)\}/, `${f}: emergency numbers use the heading font with tabular figures`);
    assert.match(h, /\.sky b\{display:block;font:600 27px\/1\.2 var\(--head\);font-variant-numeric:tabular-nums;color:var\(--red\)\}/, `${f}: weather figures use the heading font with tabular figures`);
    assert.match(h, /:root\[lang=ko\] \.sos b\{font:400 22px\/1\.1 "Song Myung","Nanum Myeongjo",serif\}/, `${f}: Korean emergency numbers stay in Song Myung`);
    assert.match(h, /:root\[lang=ko\] \.sky b\{font:400 27px\/1\.2 "Song Myung","Nanum Myeongjo",serif\}/, `${f}: Korean weather figures stay in Song Myung`);
    assert.doesNotMatch(h, /"Song Myung","Nanum Myeongjo",serif;color:var\(--red\)/, `${f}: no number keeps a hard-coded Song Myung`);
  }
});

// 2027-01-01: five static guide pages for search (one topic per URL), plus the /guides/ hub. Each page keeps its own facts in step with the app guides.
test('the five guide pages for search: own title, description, canonical, structured data that matches the page, and a way into the app', () => {
  const guides = { 'arrival-card': 'travel-entry', 'bank-account-without-arc': 'living-money', 'trash-recycling-korea': 'trash', 'regional-visa-2027': 'study-visa', 'transit-cards-korea': 'travel-card' };
  const sm = read('sitemap.xml'), titles = new Set(), descs = new Set(), changed = { 'arrival-card': '2027-01-02', 'bank-account-without-arc': '2027-01-02', 'trash-recycling-korea': '2027-01-02', 'regional-visa-2027': '2027-01-02', 'transit-cards-korea': '2027-01-02' };
  for (const [slug, to] of Object.entries(guides)) {
    const f = `guides/${slug}/index.html`, h = read(f), url = `https://in-k.guide/guides/${slug}/`, day = changed[slug] || '2027-01-01';
    const title = h.match(/<title>([^<]+)<\/title>/)[1], desc = h.match(/<meta name="description" content="([^"]+)">/)[1];
    assert.ok(title.length >= 15 && title.length <= 75, `${slug}: title is ${title.length} letters`); assert.ok(desc.length >= 60 && desc.length <= 170, `${slug}: description is ${desc.length} letters`);
    titles.add(title); descs.add(desc);
    assert.equal((h.match(/<link rel="canonical" /g) || []).length, 1, `${slug}: one canonical`); assert.ok(h.includes(`<link rel="canonical" href="${url}">`), `${slug}: canonical`);
    for (const p of ['og:title', 'og:description', 'og:url', 'og:image']) assert.ok(h.includes(`<meta property="${p}" content="`), `${slug}: ${p}`);
    assert.ok(h.includes(`<meta property="og:url" content="${url}">`), `${slug}: og:url`);
    assert.ok(h.includes('href="../../"'), `${slug}: a way home`); assert.ok(h.includes(`href="../../app/#${to}"`), `${slug}: a way into the app guide #${to}`);
    assert.match(h, /<script defer src="\.\.\/\.\.\/visit\.js"><\/script>/, `${slug}: visit.js`);
    assert.ok(h.includes('<a href="../">All IN-K guides'), `${slug}: the list of guides`);
    assert.ok(sm.includes(`<loc>${url}</loc><lastmod>${day}</lastmod>`), `${slug}: in the site map for ${day}`);
    const ld = JSON.parse(h.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]); assert.ok(Array.isArray(ld), `${slug}: structured data is a list`);
    const art = ld.find(x => x['@type'] === 'Article'); assert.ok(art && art.headline && art.description && art.inLanguage === 'en' && art.dateModified === day && art.mainEntityOfPage['@id'] === url, `${slug}: Article`);
    assert.ok(h.includes(`<h1>${art.headline}</h1>`), `${slug}: the Article headline is the heading on the page`);
    const faq = ld.find(x => x['@type'] === 'FAQPage'); assert.ok(faq && faq.mainEntity.length >= 4, `${slug}: FAQPage`);
    for (const q of faq.mainEntity) { assert.ok(h.includes(`<summary>${q.name}</summary><p>${q.acceptedAnswer.text}</p>`), `${slug}: the question "${q.name}" is not written the same on the page`); }
  }
  assert.equal(titles.size, 5, 'every guide has its own title'); assert.equal(descs.size, 5, 'every guide has its own description');
  const hub = read('guides/index.html'); for (const slug of Object.keys(guides)) assert.ok(hub.includes(`href="${slug}/"`), `guides/ does not link to ${slug}`);
  assert.ok(sm.includes('<loc>https://in-k.guide/guides/</loc><lastmod>2027-01-02</lastmod>'), 'the hub is in the site map');
  assert.ok([...sm.matchAll(/<loc>/g)].length >= 28, 'the site map has 23 pages plus the new guides');
});

// 2027-01-02: the transit card guide's iPhone section — the MobileTmoney brand table (Visa not supported), the Apple Wallet trap, the way out for Visa-only travellers, and a fee left to the payment screen.
test('the transit card guide: iPhone top-up brands, Visa not supported, the Apple Wallet trap and what to do with only Visa', () => {
  const h = read('guides/transit-cards-korea/index.html');
  assert.ok(h.includes('<section id="iphone">') && h.includes('<section id="know">'), 'the iPhone section sits above Good to know');
  const iphone = h.slice(h.indexOf('<section id="iphone">'), h.indexOf('<section id="know">'));
  const table = iphone.match(/<table>([\s\S]*?)<\/table>/); assert.ok(table, 'the brand table is missing');
  const rows = [...table[1].matchAll(/<tr><th>([^<]+)<\/th><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><\/tr>/g)].map(m => [m[1], m[2].replace(/<[^>]+>/g, '').trim(), m[3].replace(/<[^>]+>/g, '').trim()]);
  const by = Object.fromEntries(rows.map(r => [r[0], r]));
  for (const b of ['Mastercard', 'AMEX', 'UnionPay', 'JCB']) { assert.ok(by[b], `${b} row`); assert.equal(by[b][1], 'Works', `${b}: the app tops up`); assert.match(by[b][2], /Korean card only/i, `${b}: Apple Wallet does not take a foreign card`); }
  assert.ok(by.Visa, 'Visa row'); assert.equal(by.Visa[1], 'Not supported', 'Visa is not supported in the app'); assert.match(by.Visa[2], /Korean card only/i, 'Visa in Wallet needs a Korean card');
  assert.ok(rows.some(r => /issued in Korea/i.test(r[0]) && r[1] === 'Works' && r[2] === 'Works'), 'a card issued in Korea works in both places');
  assert.ok(iphone.includes('MobileTmoney') && iphone.includes('Foreigner'), 'the app and its Foreigner button are named');
  assert.match(iphone, /no Korean phone number/i, 'says a Korean phone number is not needed');
  for (const w of ['iPhone XS', 'iOS 17.2', 'Apple Watch Series 6', 'watchOS 10.2']) assert.ok(iphone.includes(w), `device requirement: ${w}`);
  for (const w of ['Plastic T-money', 'WOWPASS', 'Station machine']) assert.ok(iphone.includes(w), `Visa alternative: ${w}`);
  assert.ok(iphone.includes('EMV') && iphone.includes('Seoul city buses') && /No start date has been announced/i.test(iphone), 'the 2027 open-loop plan says no start date is announced');
  assert.ok(!iphone.replace(/<[^>]+>/g, '').includes('%'), 'no unverified fee percentage in the iPhone section');
  assert.ok(!/4\.5\s*%/.test(h), 'the unverified 4.5% fee is not stated');
  assert.ok(iphone.includes('Apple Pay payment screen'), 'tells the reader to check the amount on the payment screen');
  // the FAQ on the page and the FAQPage structured data say the same words, including the Visa and Wallet questions
  const ld = JSON.parse(h.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const faq = ld.find(x => x['@type'] === 'FAQPage'), qs = faq.mainEntity;
  assert.ok(qs.length >= 7, `${qs.length} questions`);
  assert.ok(qs.some(q => /Visa/i.test(q.name) && /not supported/i.test(q.acceptedAnswer.text)), 'a Visa question');
  assert.ok(qs.some(q => /Apple Wallet/i.test(q.name) && /Korean card/i.test(q.acceptedAnswer.text)), 'an Apple Wallet question');
  for (const q of qs) assert.ok(h.includes(`<summary>${q.name}</summary><p>${q.acceptedAnswer.text}</p>`), `FAQ text differs: ${q.name}`);
  // the old "from January 2027" bus line is corrected to the official plan with no start date
  assert.ok(!/from January 2027/.test(h), 'the old "from January 2027" bus claim is gone');
  assert.ok(h.includes('No start date has been announced yet'), 'the bus plan says no start date yet');
  // sources: the App Store replies, JoongAng Daily, Tmoney news and blog
  const src = h.slice(h.indexOf('id="sources"'));
  for (const u of ['https://apps.apple.com/us/app/mobiletmoney/id1470361790', 'koreajoongangdaily.com', 'tmoney.co.kr/aeb/cmnctn/news/readNewsView.dev?bdSeqNo=4292', 'blog.tmoney.co.kr']) assert.ok(src.includes(u), `source link: ${u}`);
  const art = ld.find(x => x['@type'] === 'Article'); assert.equal(art.dateModified, '2027-01-02'); assert.ok(art.description.includes('Checked 2 January 2027'), 'the structured description carries the new checked date');
  assert.ok(h.includes('Checked 2 January 2027'), 'the page shows the new checked date');
  // the app's transit card guide says the same in 20 languages (English, Korean, Chinese inline; 16 more in app/lang)
  const app = read('app/app.js'), card = app.slice(app.indexOf("{id:'card', n:['Transit cards'"), app.indexOf("\n {id:'taxi'"));
  assert.ok(card.length > 1000, 'the transit card guide is in the app');
  assert.ok(card.includes('Tap Foreigner under the sign-in button') && card.includes('Visa is not supported'), 'the app top-up card names the Foreigner route and the Visa limit');
  assert.ok(card.includes('takes only a card issued in Korea') && card.includes('plastic T-money card topped up with cash'), 'the app says Wallet needs a Korean card and what to do with only Visa');
  assert.ok(card.includes('No start date has been announced yet'), 'the app bus note follows the official plan');
  assert.ok(app.includes('on iPhone, the free MobileTmoney app, tap Foreigner, then pay with Apple Pay'), 'the copyable guide post carries the same iPhone note');
  assert.ok(!/from January 2027/.test(app), 'no old January 2027 bus line is left in app.js');
  assert.ok(!/from January 2027/.test(card), 'the app no longer says buses take foreign cards from January 2027');
  assert.match(app, /'travel-card':\['2027-01-02','www\.tmoney\.co\.kr','www\.arex\.or\.kr'\]/, 'the app guide shows its checked date and official pages');
  for (const k of ['iPhone: the free MobileTmoney app. Tap Foreigner under the sign-in button, then top up in the app with Apple Pay. Mastercard, AMEX, UnionPay and JCB work; Visa is not supported.', 'The top-up inside Apple Wallet itself takes only a card issued in Korea. If Visa is all you have, use a plastic T-money card topped up with cash.', 'Foreign bank cards cannot open subway gates yet. Tmoney plans to accept them directly on Seoul city buses first, in 2027, then on Incheon and airport buses. No start date has been announced yet. Tap again when you get off.'])
    for (const l of ['ar', 'bn', 'es', 'fil', 'id', 'ja', 'km', 'mn', 'my', 'ne', 'ru', 'si', 'th', 'ur', 'uz', 'vi']) assert.ok(json(`app/lang/${l}.json`).d[k], `${l}: no translation for the transit card text`);
});

// 2027-01-01: the Korean AI tutor guide — seven copy-paste prompts, blanks marked in brackets, and facts that match the page.
test('the Korean AI tutor guide: 7 copyable prompts with brackets, a FAQ that matches the page, and a way into the Korean screens of the app', () => {
  const slug = 'learn-korean-with-ai', f = `guides/${slug}/index.html`, h = read(f), url = `https://in-k.guide/guides/${slug}/`;
  const title = h.match(/<title>([^<]+)<\/title>/)[1], desc = h.match(/<meta name="description" content="([^"]+)">/)[1];
  assert.equal(title, 'Learn Korean with AI (Free): 7 Copy-Paste Tutor Prompts | IN-K', 'title');
  assert.ok(desc.length >= 60 && desc.length <= 170, `description is ${desc.length} letters`);
  assert.equal((h.match(/<link rel="canonical" /g) || []).length, 1, 'one canonical'); assert.ok(h.includes(`<link rel="canonical" href="${url}">`), 'canonical');
  for (const p of ['og:title', 'og:description', 'og:url', 'og:image']) assert.ok(h.includes(`<meta property="${p}" content="`), p);
  assert.ok(h.includes(`<meta property="og:url" content="${url}">`), 'og:url');
  assert.ok(h.includes('href="../../"'), 'a way home'); assert.ok(h.includes('href="../../app/#words"'), 'a way to the Everyday Korean screen (the real #words hash)');
  assert.ok(h.includes('href="../../app/#travel-card"'), 'a way into the app transit card guide'); assert.ok(!h.includes('#study-korean'), 'no hash that does not exist in the app');
  assert.match(h, /<script defer src="\.\.\/\.\.\/visit\.js"><\/script>/, 'visit.js'); assert.ok(h.includes('<a href="../">All IN-K guides'), 'the list of guides');
  assert.ok(read('sitemap.xml').includes(`<loc>${url}</loc><lastmod>2027-01-02</lastmod>`), 'in the site map for 2027-01-02');
  const ld = JSON.parse(h.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]); assert.ok(Array.isArray(ld), 'structured data is a list');
  const art = ld.find(x => x['@type'] === 'Article'); assert.ok(art && art.description === desc && art.inLanguage === 'en' && art.dateModified === '2027-01-02' && art.mainEntityOfPage['@id'] === url, 'Article');
  const h1 = h.match(/<h1>([^<]+)<\/h1>/)[1]; assert.equal(art.headline, h1, 'the Article headline is the heading on the page');
  const faq = ld.find(x => x['@type'] === 'FAQPage'); assert.ok(faq && faq.mainEntity.length >= 4, 'FAQPage');
  for (const q of faq.mainEntity) assert.ok(h.includes(`<summary>${q.name}</summary><p>${q.acceptedAnswer.text}</p>`), `the question "${q.name}" is not written the same on the page`);
  const boxes = [...h.matchAll(/<article class="prompt" id="prompt-(\d+)">([\s\S]*?)<\/article>/g)];
  assert.deepEqual(boxes.map(b => b[1]), ['1', '2', '3', '4', '5', '6', '7'], 'seven prompt cards, numbered 1 to 7');
  const words = boxes.map(b => (b[2].match(/<pre class="ptext" id="p(\d)">([\s\S]*?)<\/pre>/) || []));
  boxes.forEach((b, i) => { const n = i + 1, m = words[i]; assert.ok(m && m[1] === String(n) && m[2].trim().length > 120, `prompt ${n}: a prompt box with real text`);
    assert.ok(b[2].includes(`<button type="button" class="copy" data-copy="p${n}"`), `prompt ${n}: a Copy button`); assert.match(b[2], /<p class="small">[^<]{20,}<\/p>/, `prompt ${n}: one line about it`);
    const pairs = (m[2].match(/\[[^\]]*\]/g) || []); assert.ok(pairs.every(x => /^\[[a-z /]+\]$/.test(x)), `prompt ${n}: blanks are written like [level]`); });
  assert.ok(words.filter(m => /\[[a-z /]+\]/.test(m[2])).length >= 6, 'six of the seven prompts have a blank to fill in');
  const all = words.map(m => m[2]).join('\n');
  for (const blank of ['[level]', '[goal]', '[minutes]', '[number]', '[topic]', '[country]', '[goal / situation]']) { assert.ok(all.includes(blank), `a prompt uses ${blank}`); assert.ok(h.includes(`<code>${blank}</code>`), `the table explains ${blank}`); }
  assert.ok(h.includes('navigator.clipboard') && h.includes('document.execCommand') && h.includes('Press Ctrl+C'), 'Copy works, and says what to do when the browser will not copy');
  const hub = read('guides/index.html'); assert.ok(hub.includes(`href="${slug}/"`), 'guides/ links to it'); assert.ok(hub.includes('Nine guides:'), 'the hub FAQ counts nine guides');
  for (const g of ['arrival-card', 'bank-account-without-arc', 'trash-recycling-korea', 'regional-visa-2027', 'transit-cards-korea', 'learn-korean-with-ai']) assert.ok(read(`guides/${g}/index.html`).includes('Seven guides for life in Korea'), `${g}: says seven guides`);
});

// 2027-01-02: the apps-without-ARC matrix — 22 apps by Korean phone, ARC and foreign card, only facts already in app/app.js and docs/SOURCES.md.
test('the Korea apps without ARC guide: 22 app rows, four steps, unchecked cells said honestly, and a FAQ that matches the page', () => {
  const slug = 'apps-without-arc', f = `guides/${slug}/index.html`, h = read(f), url = `https://in-k.guide/guides/${slug}/`, app = read('app/app.js');
  const title = h.match(/<title>([^<]+)<\/title>/)[1], desc = h.match(/<meta name="description" content="([^"]+)">/)[1];
  assert.equal(title, 'Korea Apps Without ARC (2027): Phone, ID &amp; Card Matrix | IN-K', 'title'); assert.ok(title.length <= 75, `title is ${title.length} letters`);
  assert.ok(desc.length >= 60 && desc.length <= 170, `description is ${desc.length} letters`);
  assert.equal((h.match(/<link rel="canonical" /g) || []).length, 1, 'one canonical'); assert.ok(h.includes(`<link rel="canonical" href="${url}">`), 'canonical');
  for (const p of ['og:title', 'og:description', 'og:url', 'og:image']) assert.ok(h.includes(`<meta property="${p}" content="`), p);
  assert.ok(h.includes(`<meta property="og:url" content="${url}">`), 'og:url');
  assert.ok(h.includes('href="../../"'), 'a way home'); assert.ok(h.includes('href="../"'), 'a way to the guides hub');
  assert.ok(h.includes('href="../bank-account-without-arc/"') && h.includes('href="../transit-cards-korea/"'), 'links to the related guides');
  assert.match(h, /<script defer src="\.\.\/\.\.\/visit\.js"><\/script>/, 'visit.js'); assert.ok(h.includes('<a href="../">All IN-K guides'), 'the list of guides');
  assert.ok(read('sitemap.xml').includes(`<loc>${url}</loc><lastmod>2027-01-02</lastmod>`), 'in the site map for 2027-01-02');
  assert.equal([...read('sitemap.xml').matchAll(/<loc>/g)].length, 41, 'the site map has 41 pages (38 + the es, ja and zh copies of the apps guide)');
  assert.ok(h.includes('Rules vary by branch, carrier, and card issuer. Check the official app before signing up.'), 'the honest line at the top');
  assert.ok(h.includes('First week vs after the ARC') && h.includes('Works in your first week') && h.includes('Opens after the ARC'), 'the first-week / after-ARC summary');
  // the matrix: five columns, 22 app rows, every cell filled, unchecked conditions said as such
  const head = h.match(/<table class="matrix"[^>]*><thead><tr>(.*?)<\/tr><\/thead><tbody>([\s\S]*?)<\/tbody><\/table>/); assert.ok(head, 'the matrix table');
  assert.deepEqual([...head[1].matchAll(/<th scope="col">([^<]+)<\/th>/g)].map(m => m[1]), ['App', 'Korean Phone (010)', 'ARC', 'Foreign Card', 'What works / Blocker'], 'the five columns');
  const rows = [...head[2].matchAll(/<tr><th scope="row">([^<]+)<\/th><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><\/tr>/g)];
  assert.equal(rows.length, 22, `${rows.length} app rows`);
  for (const [, name, ...cells] of rows) { assert.ok(name.length >= 3, name); for (const c of cells) assert.ok(c.replace(/<[^>]+>/g, '').trim().length >= 3, `${name}: an empty cell`); }
  const names = rows.map(r => r[1]).join(' | '); for (const want of ['Naver Map', 'KakaoMap', 'Google Maps', 'Papago', 'KakaoTalk', 'Kakao T', 'Uber', 'T-money', 'WOWPASS', 'Climate Card', 'KORAIL+', 'AREX', 'CatchTable Global', 'Baemin', 'Coupang Eats', 'Yogiyo', 'Shuttle Delivery', 'Coupang', 'Toss Bank', 'KakaoBank', 'PASS', 'Kakao Pay', 'Naver Pay', 'Gov24', 'HiKorea']) assert.ok(names.includes(want), `the matrix mentions ${want}`);
  assert.ok(h.includes('Check before sign-up') && h.includes('Varies by carrier/issuer'), 'unchecked conditions are named honestly');
  const scrolls = h.includes('class="tablewrap" role="region"') && h.includes('overflow-x:auto') && /matrix\{min-width:7\d\dpx/.test(h); assert.ok(scrolls, 'the matrix scrolls sideways inside its own strip on a phone');
  // four steps in order
  const steps = [...h.matchAll(/<ol class="steps">([\s\S]*?)<\/ol>/g)]; assert.equal(steps.length, 1, 'one numbered list');
  const items = [...steps[0][1].matchAll(/<li><h3>([^<]+)<\/h3>/g)].map(m => m[1]); assert.equal(items.length, 4, `${items.length} steps`);
  assert.match(items[0], /before you fly/i); assert.match(items[1], /ARC/); assert.match(items[2], /bank, phone, PASS/i); assert.match(items[3], /delivery/i);
  // every app hash linked exists in app/app.js (guide ids under TRAVEL/LIVING/STUDY or a tab/place name)
  const hashes = [...new Set([...h.matchAll(/href="\.\.\/\.\.\/app\/#(\w[\w-]*)"/g)].map(m => m[1]))]; assert.ok(hashes.length >= 8, `${hashes.length} app links`);
  const known = new Set(['today', 'words', 'help', 'club', 'haru', 'map', 'prep', 'nums', 'rail', 'bus', 'air', 'trash', 'eat', 'cards', 'airport', 'numbers', 'travel', 'living', 'study', 'need']);
  for (const id of hashes) { if (known.has(id)) continue; const g = /^(travel|living|study|need|prep)-(.+)$/.exec(id); assert.ok(g, `odd hash #${id}`); assert.ok(app.includes(`{id:'${g[2]}'`), `#${id} is not in app/app.js`); }
  assert.ok(h.includes('href="../../app/#living-money"') && h.includes('href="../../app/#living-arc"') && h.includes('href="../../app/#travel-card"') && h.includes('href="../../app/#words"'), 'links to the real app screens named in the brief');
  // structured data and the FAQ on the page say the same words
  const ld = JSON.parse(h.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]); assert.ok(Array.isArray(ld), 'structured data is a list');
  const art = ld.find(x => x['@type'] === 'Article'); assert.ok(art && art.description === desc && art.inLanguage === 'en' && art.datePublished === '2027-01-02' && art.dateModified === '2027-01-02' && art.mainEntityOfPage['@id'] === url, 'Article');
  const h1 = h.match(/<h1>([^<]+)<\/h1>/)[1].replace(/&amp;/g, '&'); assert.equal(art.headline, h1, 'the Article headline is the heading on the page'); assert.equal(h1, 'Korea Apps Without ARC (2027): Phone, ID & Card Matrix', 'h1');
  const faq = ld.find(x => x['@type'] === 'FAQPage'); assert.ok(faq && faq.mainEntity.length >= 4, 'FAQPage');
  for (const q of faq.mainEntity) { assert.ok(h.includes(`<summary>${q.name}</summary><p>${q.acceptedAnswer.text}</p>`), `the question "${q.name}" is not written the same on the page`); assert.ok(!/[<>]/.test(q.acceptedAnswer.text), `"${q.name}": no markup inside the answer`); }
  const hub = read('guides/index.html'); assert.ok(hub.includes(`href="${slug}/"`), 'guides/ links to it'); assert.ok(hub.includes('Nine guides:'), 'the hub FAQ counts nine guides');
});

// 2027-01-02: three 10-second mini tools that run in the browser (ARC deadline, tax refund, 2027 holidays) and the /tools/ hub.
test('the mini tools and their hub: own title, description, canonical, structured data that matches the page, and links to each other', () => {
  const slugs = ['tools/', 'tools/arc-deadline/', 'tools/tax-refund/', 'tools/korea-holidays/'], sm = read('sitemap.xml'), titles = new Set(), descs = new Set();
  for (const slug of slugs) {
    const f = `${slug}index.html`, h = read(f), url = `https://in-k.guide/${slug}`, prefix = slug === 'tools/' ? '../' : '../../';
    const title = h.match(/<title>([^<]+)<\/title>/)[1], desc = h.match(/<meta name="description" content="([^"]+)">/)[1];
    assert.ok(title.length >= 15 && title.length <= 75, `${slug}: title is ${title.length} letters`); assert.ok(desc.length >= 60 && desc.length <= 170, `${slug}: description is ${desc.length} letters`);
    titles.add(title); descs.add(desc);
    assert.equal((h.match(/<link rel="canonical" /g) || []).length, 1, `${slug}: one canonical`); assert.ok(h.includes(`<link rel="canonical" href="${url}">`), `${slug}: canonical`);
    for (const p of ['og:title', 'og:description', 'og:url', 'og:image']) assert.ok(h.includes(`<meta property="${p}" content="`), `${slug}: ${p}`);
    assert.ok(h.includes(`<meta property="og:url" content="${url}">`), `${slug}: og:url`); assert.ok(h.includes('<meta name="twitter:card" content="summary_large_image">'), `${slug}: twitter card`);
    assert.ok(h.includes(`href="${prefix}"`), `${slug}: a way home`); assert.ok(h.includes(`<script defer src="${prefix}visit.js"></script>`), `${slug}: visit.js`);
    assert.ok(sm.includes(`<loc>${url}</loc><lastmod>2027-01-02</lastmod>`), `${slug}: in the site map for 2027-01-02`);
    assert.ok(h.includes('<h1>') && h.includes('</h1>'), `${slug}: a heading`);
    const ld = JSON.parse(h.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]); assert.ok(Array.isArray(ld), `${slug}: structured data is a list`);
    const main = ld[0], h1 = h.match(/<h1>([^<]+)<\/h1>/)[1];
    assert.equal(main.inLanguage, 'en', `${slug}: in English`);
    if (slug === 'tools/') {
      assert.equal(main['@type'], 'CollectionPage', 'the hub is a CollectionPage'); assert.equal(main.url, url, 'hub url');
    } else {
      assert.equal(main['@type'], 'WebApplication', `${slug}: WebApplication`); assert.equal(main.name, h1, `${slug}: the WebApplication name is the heading on the page`);
      assert.equal(main.description, desc, `${slug}: description matches`); assert.equal(main.url, url, `${slug}: url matches`); assert.equal(main.isAccessibleForFree, true, `${slug}: free`); assert.equal(main.offers.price, '0', `${slug}: no charge`);
    }
    const fq = ld.find(x => x['@type'] === 'FAQPage'); assert.ok(fq && fq.mainEntity.length >= 2, `${slug}: FAQPage`);
    for (const q of fq.mainEntity) assert.ok(h.includes(`<summary>${q.name}</summary><p>${q.acceptedAnswer.text}</p>`), `${slug}: the question "${q.name}" is not written the same on the page`);
    const src = h.match(/<section class="sources" id="sources">([\s\S]*?)<\/section>/); assert.ok(src && /checked 2 January 2027/.test(src[1]), `${slug}: sources checked on 2 January 2027`);
  }
  assert.equal(titles.size, 4, 'every tool page has its own title'); assert.equal(descs.size, 4, 'every tool page has its own description');
  const hub = read('tools/index.html'); for (const s of ['arc-deadline/', 'tax-refund/', 'korea-holidays/']) assert.ok(hub.includes(`href="${s}"`), `tools hub does not link to ${s}`);
  assert.ok(hub.includes('href="../guides/"') && hub.includes('href="../app/"'), 'hub links to the guides and the app');
  for (const s of ['arc-deadline/', 'tax-refund/', 'korea-holidays/']) { const h = read(`tools/${s}index.html`); assert.ok(h.includes('href="../"'), `${s}: a way back to the hub`); assert.ok(h.includes('href="../../"'), `${s}: a way to the site`); }
  assert.equal([...sm.matchAll(/<loc>/g)].length, 41, 'site map has 41 addresses (38 + the es, ja and zh copies of the apps guide)');
  const src = read('docs/SOURCES.md'); assert.ok(src.includes('## 10초 미니 도구'), 'docs/SOURCES.md lists the tools'); for (const host of ['hikorea.go.kr', 'law.go.kr', 'visitkorea.or.kr', 'gtfetrs.com', 'kasa.go.kr', 'astro.kasi.re.kr']) assert.ok(src.includes(host), `SOURCES.md: ${host}`);
});

test('the ARC deadline tool: the 90-day rule and its official sources are on the page, and the date maths is 90 days from arrival with a 60-day-before booking date', () => {
  const h = read('tools/arc-deadline/index.html');
  for (const t of ['90 days', 'Article 31', 'Civil Act', '35,000 won', '1345', 'hikorea.go.kr', 'exempt', '90 days or less']) assert.ok(h.includes(t), `ARC page: ${t}`);
  for (const id of ['id="arrival"', 'id="out"', 'id="arrival" name="arrival"']) assert.ok(h.includes(id), `ARC page: ${id}`);
  assert.match(h, /a \+ 90 \* DAY/, 'deadline is arrival + 90 days'); assert.match(h, /deadline - 60 \* DAY/, 'recommended booking date is 60 days before the deadline');
  assert.match(h, /weekend/, 'weekend deadline warning'); assert.match(h, /Deadline passed/, 'past-deadline warning');
  const src = h.match(/<section class="sources" id="sources">([\s\S]*?)<\/section>/)[1]; for (const host of ['law.go.kr', 'gov.kr', 'hikorea.go.kr', 'tel:1345']) assert.ok(src.includes(host), `ARC sources: ${host}`);
});

test('the tax refund calculator: 15,000 won minimum, the official limits and all 80 bands of the Global Tax Free table', () => {
  const h = read('tools/tax-refund/index.html'), m = h.match(/var BANDS = (\[\[[\s\S]*?\]\]);/); assert.ok(m, 'the refund table is in the page script');
  const bands = JSON.parse(m[1]); assert.equal(bands.length, 80, '80 bands'); assert.deepEqual(bands[0], [15000, 29999, 1000]); assert.deepEqual(bands[4], [100000, 124999, 7000]); assert.deepEqual(bands[79], [5900000, 5999999, 480000]);
  assert.equal(bands[0][0], 15000, 'the table starts at 15,000 won'); assert.equal(bands[79][1], 5999999, 'the table ends at 5,999,999 won, then 6,000,000 won and over is 90% of VAT');
  for (let i = 1; i < bands.length; i++) { assert.equal(bands[i][0], bands[i - 1][1] + 1, `band ${i} starts right after the last`); assert.ok(bands[i][2] >= bands[i - 1][2], `refund never falls at band ${i}`); }
  assert.equal([...h.matchAll(/<tr data-min="/g)].length, 80, '80 rows in the table on the page');
  for (const t of ['15,000 won', '1,000,000 won', '5,000,000 won', '6,000,000 won', 'Global Tax Free', 'Enforcement Decree Article 6(2)', 'Article 10-2', '3 months', 'different amount']) assert.ok(h.includes(t), `tax page: ${t}`);
  for (const id of ['id="amount"', 'id="out"']) assert.ok(h.includes(id), `tax page: ${id}`);
  assert.match(h, /n < 15000/, 'under 15,000 won is not eligible'); assert.match(h, /n < 1000000/, 'immediate refund under 1,000,000 won'); assert.match(h, /n <= 6000000/, 'downtown refund up to 6,000,000 won'); assert.match(h, /vat \* 0\.9 \/ 100/, '6,000,000 won and over is 90% of VAT, rounded down to 100 won');
  const src = h.match(/<section class="sources" id="sources">([\s\S]*?)<\/section>/)[1]; for (const host of ['law.go.kr', 'visitkorea.or.kr', 'gtfetrs.com', 'customs.go.kr']) assert.ok(src.includes(host), `tax sources: ${host}`);
});

test('the 2027 holiday check: the official 24 holiday dates including 7 substitute holidays, Seollal and Chuseok, and the notes about exceptions', () => {
  const h = read('tools/korea-holidays/index.html'), m = h.match(/var HOL = (\{[\s\S]*?\});/); assert.ok(m, 'the holiday list is in the page script');
  const hol = JSON.parse(m[1]), dates = Object.keys(hol).sort();
  const expected = ['2027-01-01', '2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09', '2027-03-01', '2027-05-01', '2027-05-03', '2027-05-05', '2027-05-13', '2027-06-06', '2027-07-17', '2027-07-19', '2027-08-15', '2027-08-16', '2027-09-14', '2027-09-15', '2027-09-16', '2027-10-03', '2027-10-04', '2027-10-09', '2027-10-11', '2027-12-25', '2027-12-27'];
  assert.deepEqual(dates, expected, 'the 24 dates of the official 2027 calendar (KASA 월력요항, 29 June 2026)');
  const subs = dates.filter(d => hol[d][1] === 'substitute'); assert.deepEqual(subs, ['2027-02-09', '2027-05-03', '2027-07-19', '2027-08-16', '2027-10-04', '2027-10-11', '2027-12-27'], 'the 7 substitute holidays');
  assert.equal(dates.filter(d => hol[d][1] === 'holiday').length, 17, '17 regular holiday dates');
  assert.equal([...h.matchAll(/<tr data-date="/g)].length, 24, '24 rows in the table on the page');
  for (const d of expected) assert.ok(h.includes(`data-date="${d}"`), `table row ${d}`);
  for (const t of ['Seollal', 'Chuseok', '주민센터', 'Substitute', 'open on holidays', 'temporary public holiday', 'Local holidays', 'Saturday is not a public holiday', '24 public holiday dates']) assert.ok(h.includes(t), `holiday page: ${t}`);
  for (const id of ['id="date"', 'id="out"', 'id="seollal-count" data-start="2027-02-06"', 'id="chuseok-count" data-start="2027-09-14"']) assert.ok(h.includes(id), `holiday page: ${id}`);
  const src = h.match(/<section class="sources" id="sources">([\s\S]*?)<\/section>/)[1]; for (const host of ['kasa.go.kr', 'astro.kasi.re.kr', 'law.go.kr']) assert.ok(src.includes(host), `holiday sources: ${host}`);
});

// 2027-01-02: a free KML file of the stations already in app/rail, and the /free/ page explaining the 3-step Google My Maps import.
test('the free KML station map: well-formed KML built only from app/rail stations, and a /free/ page with the 3-step Google My Maps guide', () => {
  const REG = ['seoul', 'busan', 'daegu', 'daejeon', 'gwangju'], norm = s => s.replace(/\(.*?\)/g, '').replace(/역$/, '').trim();
  const metroSrc = REG.flatMap(k => json(`app/rail/${k}.json`).st.map(s => ({ ko: s[0], lat: s[3], lon: s[4] })));
  const trainSrc = json('app/rail/train.json').st.map(s => ({ ko: s[0], lat: s[3], lon: s[4] }));
  const near = (a, b) => Math.max(Math.abs(a.lat - b.lat), Math.abs(a.lon - b.lon)) * 111000 < 1000;
  const mergeCount = trainSrc.filter(t => metroSrc.some(m => norm(m.ko) === norm(t.ko) && near(t, m))).length;
  assert.equal(mergeCount, 58, '58 Korail stations also sit in a city rail file within 1 km');
  const total = metroSrc.length + trainSrc.length - mergeCount; assert.equal(total, 1152, '1,152 unique stations');

  const kml = read('free/in-k-korea-spots.kml');
  assert.match(kml, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<kml xmlns="http:\/\/www\.opengis\.net\/kml\/2\.2">\n<Document>/, 'KML 2.2 document');
  assert.equal((kml.match(/<!\[CDATA\[/g) || []).length, (kml.match(/\]\]>/g) || []).length, 'CDATA opens and closes');
  // well-formed: every tag closes in order, and no raw < or & is left in text outside CDATA
  const body = kml.replace(/<\?xml[^?]*\?>/, '').replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, ''), stack = [];
  for (const m of body.matchAll(/<(\/?)([A-Za-z_][\w:.-]*)([^>]*)>/g)) {
    if (m[1]) assert.equal(stack.pop(), m[2], `</${m[2]}> closes its tag`); else if (!m[3].trim().endsWith('/')) stack.push(m[2]);
  }
  assert.deepEqual(stack, [], 'every KML tag is closed');
  const text = body.replace(/<[^>]+>/g, ''); assert.ok(!text.includes('<'), 'no raw < in KML text'); assert.doesNotMatch(text, /&(?!(amp|lt|gt|quot|apos);)/, 'every & in KML text is an entity');
  assert.ok(kml.includes(`<name>IN-K Korea Subway &amp; Train Stations (${total.toLocaleString('en-US')})</name>`), 'the document names the station count');
  assert.ok(kml.includes('출처') || kml.includes('자료:'), 'the document names its sources');

  const folders = kml.split('<Folder>').slice(1); assert.equal(folders.length, 6, 'six folders (five city rail files + Korail trains)');
  assert.deepEqual(folders.map(x => [...x.matchAll(/<Placemark>/g)].length), [...REG.map(k => json(`app/rail/${k}.json`).st.length), trainSrc.length - mergeCount], 'folder counts match app/rail');
  const places = [...kml.matchAll(/<Placemark>([\s\S]*?)<\/Placemark>/g)].map(m => {
    const b = m[1], name = b.match(/<name>([^<]+)<\/name>/)[1], desc = b.match(/<description><!\[CDATA\[([\s\S]*?)\]\]><\/description>/)[1], c = b.match(/<Point><coordinates>([\d.]+),([\d.]+),0<\/coordinates><\/Point>/), style = b.match(/<styleUrl>#s-([a-z]+)<\/styleUrl>/)[1];
    assert.ok(c, `${name}: has one Point`); return { name, ko: name.replace(/ \([^()]*\)$/, ''), desc, lon: c[1], lat: c[2], coord: `${c[1]},${c[2]}`, style };
  });
  assert.equal(places.length, total, 'one placemark per station');
  const srcCoords = new Set([...metroSrc, ...trainSrc].map(s => `${s.lon},${s.lat}`));
  for (const p of places) {
    assert.match(p.name, /[\uac00-\ud7a3]/, `${p.name}: Korean name in the pin name`); assert.ok(+p.lat >= 33 && +p.lat <= 39 && +p.lon >= 124 && +p.lon <= 132, `${p.name}: inside Korea`);
    assert.ok(srcCoords.has(p.coord), `${p.name}: coordinate ${p.coord} is in app/rail, not made up`);
    for (const t of ['IN-K', '확인 2026-12-26', 'KML 2027-01-02']) assert.ok(p.desc.includes(t), `${p.name}: description names ${t}`);
    assert.ok(p.desc.includes('OpenStreetMap') || p.desc.includes('KORAIL'), `${p.name}: description names its source`);
  }
  for (const [i, k] of REG.entries()) {
    const own = new Set(json(`app/rail/${k}.json`).st.map(s => `${s[4]},${s[3]}`)), pins = new Set(places.filter(p => p.style === k).map(p => p.coord));
    assert.equal(pins.size, own.size, `${k}: every station has a pin`); for (const c of own) assert.ok(pins.has(c), `${k}: ${c} is pinned`);
  }
  const trainPinCoords = new Set(places.filter(p => p.style === 'train').map(p => p.coord)); assert.equal(trainPinCoords.size, trainSrc.length - mergeCount, 'Korail-only pins');
  let combined = 0;
  for (const t of trainSrc) {
    if (trainPinCoords.has(`${t.lon},${t.lat}`)) continue;
    const hit = places.some(p => p.style !== 'train' && norm(p.ko) === norm(t.ko) && near(t, { lat: +p.lat, lon: +p.lon }) && p.desc.includes('정차 열차:')); assert.ok(hit, `Korail station ${t.ko} is in the file or combined with its city rail pin`); combined++;
  }
  assert.equal(combined, mergeCount, 'the combined stations are the only Korail stations without their own pin');

  // the /free/ page
  const h = read('free/index.html'), url = 'https://in-k.guide/free/', kmlUrl = url + 'in-k-korea-spots.kml', sm = read('sitemap.xml');
  const title = h.match(/<title>([^<]+)<\/title>/)[1], desc = h.match(/<meta name="description" content="([^"]+)">/)[1];
  assert.ok(title.length >= 15 && title.length <= 75, `title is ${title.length} letters`); assert.ok(desc.length >= 60 && desc.length <= 170, `description is ${desc.length} letters`);
  assert.equal((h.match(/<link rel="canonical" /g) || []).length, 1, 'one canonical'); assert.ok(h.includes(`<link rel="canonical" href="${url}">`), 'canonical');
  for (const p of ['og:title', 'og:description', 'og:url', 'og:image']) assert.ok(h.includes(`<meta property="${p}" content="`), p);
  assert.ok(h.includes(`<meta property="og:url" content="${url}">`), 'og:url'); assert.ok(h.includes('<meta name="twitter:card" content="summary_large_image">'), 'twitter card');
  assert.ok(h.includes('href="../"') && h.includes('href="../guides/"') && h.includes('href="../tools/"'), 'ways home, to the guides and to the tools');
  assert.ok(h.includes('<script defer src="../visit.js"></script>'), 'visit.js');
  assert.ok(h.includes('href="in-k-korea-spots.kml" download'), 'a direct download button'); assert.ok(h.includes(kmlUrl), 'the full KML address is written on the page'); assert.ok(fs.existsSync(path.join(ROOT, 'free/in-k-korea-spots.kml')), 'the KML file exists');
  const steps = h.match(/<ol class="steps">([\s\S]*?)<\/ol>/); assert.ok(steps, 'a numbered list'); assert.equal([...steps[1].matchAll(/<li><h3>/g)].length, 3, 'three steps');
  for (const t of ['google.com/mymaps', 'Create a new map', 'Import', 'Download']) assert.ok(h.includes(t), `the steps mention ${t}`);
  assert.ok(h.includes('1,152'), 'the page says 1,152 stations'); assert.ok(sm.includes(`<loc>${url}</loc><lastmod>2027-01-02</lastmod>`), 'in the site map for 2027-01-02'); assert.equal([...sm.matchAll(/<loc>/g)].length, 41, 'the site map has 41 pages');
  const ld = JSON.parse(h.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]); assert.ok(Array.isArray(ld), 'structured data is a list');
  const ds = ld.find(x => x['@type'] === 'Dataset'); assert.ok(ds && ds.description === desc && ds.url === url && ds.isAccessibleForFree === true && ds.dateModified === '2027-01-02', 'Dataset');
  assert.equal(ds.distribution[0].contentUrl, kmlUrl, 'Dataset points at the KML file'); assert.match(ds.distribution[0].encodingFormat, /kml/, 'Dataset encoding is KML');
  const faq = ld.find(x => x['@type'] === 'FAQPage'); assert.ok(faq && faq.mainEntity.length >= 4, 'FAQPage');
  for (const q of faq.mainEntity) { assert.ok(h.includes(`<summary>${q.name}</summary><p>${q.acceptedAnswer.text}</p>`), `the question "${q.name}" is not written the same on the page`); assert.ok(!/[<>]/.test(q.acceptedAnswer.text), `"${q.name}": no markup inside the answer`); }
  const src = h.match(/<section class="sources" id="sources">([\s\S]*?)<\/section>/); assert.ok(src, 'a sources section'); for (const t of ['checked 2 January 2027', 'OpenStreetMap', 'KORAIL', 'kskyj/subway-timetable']) assert.ok(src[1].includes(t), `sources: ${t}`);
  const doc = read('docs/SOURCES.md'); assert.ok(doc.includes('## 무료 KML 지도') && doc.includes('/free/'), 'docs/SOURCES.md lists the free KML map');
  assert.ok(read('tools/index.html').includes('href="../free/"'), 'the tools hub links to the free KML map');
});

// 2027-01-02: the foreign embassies and consulates directory — 127 missions copied from the MOFA 주한공관주소록, checked 2 January 2027.
test('the foreign embassies directory: every one of the 127 MOFA missions has its row, phone, website status and map link, and the FAQ matches the page', () => {
  const slug = 'embassies-korea', f = `guides/${slug}/index.html`, h = read(f), url = `https://in-k.guide/guides/${slug}/`, sm = read('sitemap.xml');
  const d = json(`guides/${slug}/data.json`), M = d.missions, byId = Object.fromEntries(M.map(m => [m.id, m]));
  const emb = M.filter(m => m.kind === 'embassy'), con = M.filter(m => m.kind === 'consulate'), MOFA = 'https://www.mofa.go.kr/www/pgm/m_4073/uss/cnsrshp/inKoEmblgbdAdres.do';
  // the source and its counts
  assert.equal(d.source.url, MOFA); assert.equal(d.source.checked, '2027-01-02'); assert.equal(d.source.entries_on_mofa_page, 158);
  assert.equal(M.length, 127); assert.equal(emb.length, 116); assert.equal(con.length, 11); assert.equal(emb.length + con.length + d.source.other_missions_not_listed, 158);
  assert.equal(new Set(M.map(m => m.id)).size, 127); assert.equal(new Set(M.map(m => m.name_en)).size, 127);
  assert.deepEqual(M.map(m => m.id).slice(0, 3), ['e001', 'e002', 'e003']);
  // each mission: a Korean address, a 5-digit postal code, a phone built from MOFA's own digits, a MOFA update date
  const AREA = { Seoul: '02', Busan: '051', Gwangju: '062', Jeju: '064' }, missingPhones = [];
  for (const m of M) {
    assert.ok(m.name_en.length >= 4 && m.name_ko.length >= 2 && m.country_ko.length >= 2, m.id); assert.ok(AREA[m.city], `${m.id}: city ${m.city}`);
    assert.ok(m.address.length >= 8 && /[가-힣]/.test(m.address), `${m.id}: address ${m.address}`); assert.match(m.zip, /^\d{5}$/, `${m.id}: zip ${m.zip}`);
    assert.match(m.mofa_updated, /^20\d\d\.\d\d\.\d\d$/, `${m.id}: updated ${m.mofa_updated}`);
    if (!m.phones.length) { missingPhones.push(m.id); assert.equal(m.phone_raw, '.', `${m.id}: the only entry without a phone is the one MOFA prints as a dot`); continue; }
    for (const p of m.phones) { assert.match(p, /^0\d{1,2}-\d{3,4}-\d{4}$/, `${m.id}: phone ${p}`); assert.ok(p.startsWith(AREA[m.city] + '-'), `${m.id}: ${p} is not a ${m.city} number`); }
    const raw = m.phone_raw.replace(/\D/g, ''); assert.ok(raw.includes(m.phones[0].replace(/\D/g, '').slice(AREA[m.city].length)), `${m.id}: ${m.phones[0]} is not in MOFA's "${m.phone_raw}"`);
    if (m.website) { assert.match(m.website, /^https?:\/\/[A-Za-z0-9.-]+/, `${m.id}: ${m.website}`); assert.ok(['mofa', 'checked'].includes(m.site_via), `${m.id}: site_via ${m.site_via}`); } else assert.equal(m.site_via, '', m.id);
  }
  assert.deepEqual(missingPhones, ['c05'], 'only the Philippine consulate general in Busan has no phone number on MOFA');
  assert.equal(byId.c05.name_en, 'Consulate General of the Philippines in Busan'); assert.equal(byId.c05.city, 'Busan');
  assert.equal(new Set(M.filter(m => m.website).map(m => m.website)).size, M.filter(m => m.website).length, 'no website is listed twice');
  assert.ok(M.filter(m => m.website).length >= 50, `${M.filter(m => m.website).length} websites confirmed`);
  // the search words carry the English name, the Korean name, and aliases people type
  const key = m => m.aliases.concat([m.name_en, m.name_ko, m.city]);
  for (const m of M) { const k = h.match(new RegExp(`<tr id="${m.id}" data-kind="${m.kind}" data-k="([^"]*)"`)); assert.ok(k, `${m.id}: no row`); for (const w of key(m)) assert.ok(k[1].toLowerCase().includes(w.toLowerCase()), `${m.id}: search misses ${w}`); }
  for (const [id, alias] of [['e111', 'usa'], ['e110', 'uk'], ['e109', 'uae'], ['e106', 'turkey'], ['e025', 'czech republic'], ['e115', 'viet nam'], ['e022', 'ivory coast'], ['e042', 'vatican']]) assert.ok(byId[id].aliases.some(a => a.toLowerCase() === alias), `${id}: alias ${alias}`);

  // the page head, the ways in, the site map
  const title = h.match(/<title>([^<]+)<\/title>/)[1], desc = h.match(/<meta name="description" content="([^"]+)">/)[1];
  assert.ok(title.length >= 15 && title.length <= 75, `title is ${title.length} letters`); assert.ok(desc.length >= 60 && desc.length <= 170, `description is ${desc.length} letters`);
  assert.equal((h.match(/<link rel="canonical" /g) || []).length, 1, 'one canonical'); assert.ok(h.includes(`<link rel="canonical" href="${url}">`), 'canonical');
  for (const p of ['og:title', 'og:description', 'og:url', 'og:image']) assert.ok(h.includes(`<meta property="${p}" content="`), p);
  assert.ok(h.includes(`<meta property="og:url" content="${url}">`), 'og:url'); assert.ok(h.includes('<meta name="twitter:card" content="summary_large_image">'), 'twitter card');
  for (const to of ['href="../../"', 'href="../"', 'href="../../tools/"', 'href="../../free/"', 'href="../../app/#numbers"']) assert.ok(h.includes(to), `no link to ${to}`);
  assert.match(h, /<script defer src="\.\.\/\.\.\/visit\.js"><\/script>/, 'visit.js'); assert.ok(h.includes('<a href="../">All IN-K guides'), 'the list of guides');
  assert.ok(sm.includes(`<loc>${url}</loc><lastmod>2027-01-02</lastmod>`), 'in the site map for 2027-01-02'); assert.equal([...sm.matchAll(/<loc>/g)].length, 41, 'the site map has 41 pages');
  // structured data says the same words as the page
  const ld = JSON.parse(h.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]); assert.ok(Array.isArray(ld), 'structured data is a list');
  const art = ld.find(x => x['@type'] === 'Article'); assert.ok(art && art.description === desc && art.inLanguage === 'en' && art.datePublished === '2027-01-02' && art.dateModified === '2027-01-02' && art.mainEntityOfPage['@id'] === url, 'Article');
  const h1 = h.match(/<h1>([^<]+)<\/h1>/)[1]; assert.equal(art.headline, h1, 'the Article headline is the heading on the page'); assert.ok(h1.includes('Embassies') && h1.includes('2027'), h1);
  const faq = ld.find(x => x['@type'] === 'FAQPage'); assert.ok(faq && faq.mainEntity.length >= 4, 'FAQPage');
  for (const q of faq.mainEntity) { assert.ok(h.includes(`<details><summary><h2>${q.name}</h2></summary><p>${q.acceptedAnswer.text}</p></details>`), `the question "${q.name}" is not written the same on the page as a question heading with its answer`); assert.ok(!/[<>]/.test(q.acceptedAnswer.text), `"${q.name}": no markup inside the answer`); assert.match(q.name, /\?$/, 'every FAQ heading is a question'); }
  assert.equal((h.match(/<details><summary><h2>/g) || []).length, faq.mainEntity.length, 'each FAQ answer is a details block under an h2 question');

  // the two tables: 116 embassies in Seoul and 11 consulates outside it, one row per mission, in data.json order
  const tableSrc = id => { const m = h.match(new RegExp(`<table class="dir" id="${id}">([\\s\\S]*?)</table>`)); assert.ok(m, `table ${id}`); return m[1]; };
  const embT = tableSrc('emb'), conT = tableSrc('con'), rows = t => [...t.matchAll(/<tr id="([^"]+)" data-kind="([^"]+)"/g)].map(x => x[1]);
  assert.deepEqual(rows(embT), emb.map(m => m.id)); assert.deepEqual(rows(conT), con.map(m => m.id));
  assert.equal([...h.matchAll(/<tr id="/g)].length, 127, '127 rows in all');
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const host = u => new URL(u).hostname.replace(/^www\./, '');
  for (const m of M) {
    assert.ok(h.includes(`<tr id="${m.id}" data-kind="${m.kind}"`), m.id);
    assert.ok(h.includes(`<span lang="ko">${m.address}</span><span class="zip">${m.zip}</span>`), `${m.id}: address or postal code`);
    const [y, mo, dd] = m.mofa_updated.split('.'); assert.ok(h.includes(`<a href="${MOFA}" target="_blank" rel="noopener">MOFA</a> updated ${Number(dd)} ${MONTHS[Number(mo) - 1]} ${y} · checked 2 Jan 2027</small>`), `${m.id}: MOFA source link, update date and check date`);
    if (m.phones.length) { assert.ok(h.includes(`<a href="tel:${m.phones[0].replaceAll('-', '')}">${m.phones[0]}</a>`), `${m.id}: main phone link`); for (const p of m.phones.slice(1)) assert.ok(h.includes(p), `${m.id}: also ${p}`); } else assert.ok(h.includes('Not listed on MOFA'), `${m.id}: missing phone said honestly`);
    if (m.website) { assert.ok(h.includes(`href="${m.website}" target="_blank" rel="noopener">${host(m.website)}</a>`), `${m.id}: website ${m.website}`); assert.ok(!h.includes(`google.com/search?q=${encodeURIComponent(m.name_en + ' official website')}`), `${m.id}: has a site, so no search link`); }
    else assert.ok(h.includes(`href="https://www.google.com/search?q=${encodeURIComponent(m.name_en + ' official website')}"`), `${m.id}: a search link instead of an unconfirmed site`);
    assert.ok(h.includes(`https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(m.name_en + ' ' + m.address)}`), `${m.id}: Google Maps link from the address`);
    assert.ok(h.includes(`https://map.naver.com/p/search/${encodeURIComponent(m.country_ko + ' ' + m.address)}`), `${m.id}: Naver Map link from the address`);
  }
  const httpSites = [...h.matchAll(/href="(http:\/\/[^"]+)"/g)].map(x => x[1]); for (const u of httpSites) assert.ok(M.some(m => m.website === u && m.site_via === 'mofa'), `plain http website that MOFA does not give: ${u}`);
  assert.equal((h.match(/ · checked 2 Jan 2027<\/small>/g) || []).length, 127, 'every row states the day it was checked');
  assert.ok(embT.includes('United States') && embT.includes('베트남') && conT.includes('Consulate General of Japan in Jeju'), 'names in the two tables');
  assert.ok(h.includes('id="q"') && h.includes("addEventListener('input'") && h.includes('Showing '), 'the country search is on the page');

  // sources, the emergency numbers, the hub and docs/SOURCES.md
  const src = h.match(/<section class="sources" id="sources">([\s\S]*?)<\/section>/); assert.ok(src, 'a sources section');
  for (const t of ['2 January 2027', 'mofa.go.kr', '주한공관주소록', '02-3210-0404', '127', '119']) assert.ok(src[1].includes(t), `sources: ${t}`);
  assert.ok(src[1].includes(MOFA), 'sources link the MOFA page');
  const help = h.match(/<section id="help">([\s\S]*?)<\/section>/)[1]; for (const t of ['tel:119', 'tel:112', 'tel:0232100404', 'tel:1345', '02-3210-0404', '1345']) assert.ok(help.includes(t), `help: ${t}`);
  const hub = read('guides/index.html'); assert.ok(hub.includes(`href="${slug}/"`), 'guides/ links to it'); assert.ok(hub.includes('Nine guides:'), 'the hub FAQ counts nine guides');
  assert.ok(hub.includes('embassies-korea/'), 'the hub card'); assert.ok(hub.includes('foreign embassies in Korea'), 'the hub description names the embassies guide');
  const doc = read('docs/SOURCES.md'); assert.ok(doc.includes('## 외교부 주한 외국 공관 디렉토리') && doc.includes('/guides/embassies-korea/'), 'docs/SOURCES.md lists the directory'); assert.ok(doc.includes(MOFA) && doc.includes('02-3210-0404'), 'SOURCES.md names the MOFA page and the call centre');
});

// 2027-01-02: how to read Korean utility bills — electricity, city gas, water and maintenance fee, with illustrative bill layouts, a 1·2·3 payment checklist and a matching FAQ.
test('the Korean utility bills guide: four tabbed example bills, illustrative amounts labelled, a 1·2·3 checklist, official sources and a FAQ that matches the page', () => {
  const slug = 'how-to-read-korean-bills', f = `guides/${slug}/index.html`, h = read(f), url = `https://in-k.guide/guides/${slug}/`, sm = read('sitemap.xml'), app = read('app/app.js');
  const title = h.match(/<title>([^<]+)<\/title>/)[1], desc = h.match(/<meta name="description" content="([^"]+)">/)[1];
  assert.ok(title.length >= 15 && title.length <= 75, `title is ${title.length} letters`); assert.ok(desc.length >= 60 && desc.length <= 170, `description is ${desc.length} letters`);
  assert.equal((h.match(/<link rel="canonical" /g) || []).length, 1, 'one canonical'); assert.ok(h.includes(`<link rel="canonical" href="${url}">`), 'canonical');
  for (const p of ['og:title', 'og:description', 'og:url', 'og:image']) assert.ok(h.includes(`<meta property="${p}" content="`), p);
  assert.ok(h.includes(`<meta property="og:url" content="${url}">`), 'og:url'); assert.ok(h.includes('<meta name="twitter:card" content="summary_large_image">'), 'twitter card');
  for (const to of ['href="../../"', 'href="../"', 'href="../../tools/"', 'href="../../free/"', 'href="../../app/#living-utility"']) assert.ok(h.includes(to), `no link to ${to}`);
  assert.match(h, /<script defer src="\.\.\/\.\.\/visit\.js"><\/script>/, 'visit.js'); assert.ok(h.includes('<a href="../">All IN-K guides'), 'the list of guides');
  assert.ok(h.includes('Nine guides for life in Korea'), 'the more-guides card counts nine guides');
  assert.ok(app.includes("{id:'utility'"), 'the #living-utility hash is a real guide id in app/app.js');
  assert.equal((h.match(/<img /g) || []).length, 1, 'only the logo image: the bill pictures are HTML and CSS');
  assert.ok(sm.includes(`<loc>${url}</loc><lastmod>2027-01-02</lastmod>`), 'in the site map for 2027-01-02'); assert.equal([...sm.matchAll(/<loc>/g)].length, 41, 'the site map has 41 pages');

  // structured data and the FAQ on the page say the same words
  const ld = JSON.parse(h.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]); assert.ok(Array.isArray(ld), 'structured data is a list');
  const art = ld.find(x => x['@type'] === 'Article'); assert.ok(art && art.description === desc && art.inLanguage === 'en' && art.datePublished === '2027-01-02' && art.dateModified === '2027-01-02' && art.mainEntityOfPage['@id'] === url, 'Article');
  const h1 = h.match(/<h1>([^<]+)<\/h1>/)[1]; assert.equal(art.headline, h1, 'the Article headline is the heading on the page'); assert.ok(h1.includes('Utility Bills') && h1.includes('Maintenance'), h1);
  const faq = ld.find(x => x['@type'] === 'FAQPage'); assert.ok(faq && faq.mainEntity.length >= 6, 'FAQPage');
  for (const q of faq.mainEntity) { assert.ok(h.includes(`<details><summary><h2>${q.name}</h2></summary><p>${q.acceptedAnswer.text}</p></details>`), `the question "${q.name}" is not written the same on the page`); assert.ok(!/[<>]/.test(q.acceptedAnswer.text), `"${q.name}": no markup inside the answer`); assert.match(q.name, /\?$/, 'every FAQ heading is a question'); }
  assert.equal((h.match(/<details><summary><h2>/g) || []).length, faq.mainEntity.length, 'each FAQ answer is a details block under an h2 question');

  // the interactive bill anatomy: four tabs, four panels, each panel opening with the illustrative-numbers label
  const tabs = [...h.matchAll(/<button type="button" role="tab" id="tab-(\w+)" aria-controls="panel-\1" aria-selected="(true|false)" data-bill="\1">([^<]+)<\/button>/g)];
  assert.deepEqual(tabs.map(t => t[1]), ['elec', 'gas', 'water', 'maint'], 'the four tabs in order');
  assert.deepEqual(tabs.map(t => t[3]), ['Electricity', 'City gas', 'Water', 'Maintenance fee']);
  assert.equal(tabs.filter(t => t[2] === 'true').length, 1, 'exactly one tab starts selected');
  for (const id of ['elec', 'gas', 'water', 'maint']) {
    const p = h.match(new RegExp(`<div class="billpanel" id="panel-${id}"[^>]*data-panel="${id}"${id === 'elec' ? '' : ' hidden'}>([\\s\\S]*?)<p class="billnote">`)); assert.ok(p, `panel ${id}`);
    assert.ok(p[1].includes('Example layout · illustrative numbers'), `panel ${id}: labelled as an example`);
    assert.ok(p[1].includes('class="chip red"'), `panel ${id}: the illustrative chip`);
    assert.ok((p[1].match(/<details class="brow"/g) || []).length >= 8, `panel ${id}: tappable lines`);
    assert.ok((p[1].match(/<details class="brow"/g) || []).length === (p[1].match(/<\/details>/g) || []).length, `panel ${id}: every row closes`);
  }
  assert.ok(h.includes("document.querySelectorAll('.tabs [role=\"tab\"]')") && h.includes('ArrowRight') && h.includes('panel-'), 'the local tab script');
  assert.doesNotMatch(h, /<script[^>]+src="https?:/, 'no external script: only config.js, settings.js and visit.js');

  // the terms the brief asks for, all on the page
  for (const term of ['청구금액', '납부기한', '고객번호', '전월지침', '당월지침', '사용량', '기본요금', '전력량요금', '기후환경요금', '연료비조정액', '부가가치세', '전력산업기반기금', '가상계좌', '자동이체',
    'MJ', 'm³', '검침', '납부마감일', '입금전용계좌', '상수도요금', '하수도사용료', '물이용부담금', '납기내', '납기후', '일반관리비', '청소비', '경비비', '승강기유지비', '장기수선충당금']) assert.ok(h.includes(term), `missing term: ${term}`);
  assert.ok(h.includes('0.5%') && h.includes('2.7%') && h.includes('10%') && h.includes('7,300') && h.includes('120.0') && h.includes('214.6'), 'electricity rates');
  assert.ok(h.includes('123') && h.includes('1588-5788') && h.includes('120'), 'the provider phone numbers');
  assert.ok(h.includes('Example layout · illustrative numbers') && h.includes('illustrative numbers for the layout only'), 'the illustrative disclaimer');

  // the 1 · 2 · 3 action checklist
  const steps = h.match(/<ol class="steps">([\s\S]*?)<\/ol>/); assert.ok(steps, 'the numbered checklist');
  assert.equal((steps[1].match(/<li><h3>/g) || []).length, 3, 'exactly three steps');
  for (const t of ['due date', 'virtual account', 'Convenience store', 'giro', 'Auto-transfer', 'Moving out']) assert.ok(steps[1].includes(t), `checklist: ${t}`);

  // sources, checked date, docs/SOURCES.md, hub
  const src = h.match(/<section class="sources" id="sources">([\s\S]*?)<\/section>/); assert.ok(src, 'a sources section');
  for (const t of ['2 January 2027', 'online.kepco.co.kr', 'seoulgas.co.kr', 'i121.seoul.go.kr', 'law.go.kr', '123', '120', 'Article 31']) assert.ok(src[1].includes(t), `sources: ${t}`);
  const hub = read('guides/index.html'); assert.ok(hub.includes(`href="${slug}/"`), 'guides/ links to it'); assert.ok(hub.includes('Nine guides:'), 'the hub FAQ counts nine guides'); assert.ok(hub.includes('How to Read Korean Utility Bills'), 'the hub card');
  const doc = read('docs/SOURCES.md'); assert.ok(doc.includes('## 한국 고지서 읽는 법') && doc.includes('/guides/how-to-read-korean-bills/'), 'docs/SOURCES.md lists the guide');
  for (const u of ['online.kepco.co.kr', 'seoulgas.co.kr', 'i121.seoul.go.kr', 'law.go.kr']) assert.ok(doc.includes(u), `docs/SOURCES.md: ${u}`);
});

// 2027-01-02: quick search for the guides, the tools and the app's guides (find.js), on the homepage and on the /guides/ and /tools/ hubs.
test('the quick search index: every row leads to a real page or a way the app opens, and the words the brief names are there', () => {
  const js = read('find.js'), from = js.indexOf('const RAW = ['), part = js.slice(from, js.indexOf('\n  ];', from));
  const rows = [...part.matchAll(/\['([gta])', '([^']+)', '([^']+)', '([^']+)', '([^']+)'(?:, '([^']+)')?\]/g)].map(m => ({ kind: m[1], url: m[2], title: m[3], sub: m[4], words: m[5], word: m[6] || '' }));
  assert.ok(rows.length >= 45, `only ${rows.length} rows`);
  assert.deepEqual(rows.filter((r, i) => rows.findIndex(x => x.url === r.url) !== i).map(r => r.url), [], 'the same address twice');
  for (const r of rows) {
    assert.ok(r.title.length > 8 && r.sub.length > 5 && r.words.length > 15, `${r.url}: too little to find it by`);
    if (r.kind === 'a') assert.match(r.url, /^app\/#[a-z0-9-]+$/, r.url);
    else assert.ok(fs.existsSync(path.join(ROOT, r.url, 'index.html')), `${r.url} has no page`);
  }
  for (const u of ['guides/arrival-card/', 'guides/bank-account-without-arc/', 'guides/apps-without-arc/', 'guides/trash-recycling-korea/', 'guides/regional-visa-2027/', 'guides/transit-cards-korea/', 'guides/learn-korean-with-ai/', 'guides/embassies-korea/', 'guides/how-to-read-korean-bills/', 'tools/arc-deadline/', 'tools/tax-refund/', 'tools/korea-holidays/']) assert.ok(rows.some(r => r.url === u), `${u} is not in the index`);
  for (const w of ['t-money', 'visa', 'e-arrival', 'k-eta', 'trash', 'boiler', 'hospital', 'sim', 'bank', 'arc']) assert.ok(rows.some(r => r.words.split(' ').includes(w)), `no row has the word ${w}`);
  const app = read('app/app.js');
  for (const r of rows.filter(r => r.kind === 'a')) {
    const id = r.url.slice(5), plain = ['today', 'words', 'haru', 'help', 'prep', 'bus', 'eat', 'airport', 'numbers', 'trash', 'rail', 'cards', 'map'].includes(id) || /^map-/.test(id);
    const g = /^(travel|study|living|need)-(.+)$/.exec(id);
    assert.ok(plain || (g && app.includes(`{id:'${g[2]}'`)), `${r.url} is not a way the app opens`);
  }
  // the homepage shows the app's guides with the words it already has for them, in every language
  const home = read('index.html'), at = home.indexOf('const T=') + 8, t = JSON.parse(home.slice(at, home.indexOf(', LG=[["en"', at)));
  assert.ok(rows.filter(r => r.word).length >= 30, 'the app rows with a homepage word');
  for (const r of rows.filter(r => r.word)) for (const l of Object.keys(t)) assert.ok(typeof t[l][r.word] === 'string' && t[l][r.word].length > 1, `T.${l}.${r.word} for ${r.url}`);
});

test('the quick search on the homepage and the hubs: the box, its clear button, its list, and its words in all 20 languages', () => {
  for (const [l, f] of [['en', 'index.html'], ...LANGS.map(l => [l, `${l}/index.html`])]) {
    const h = read(f), up = l === 'en' ? '' : '../';
    const at = h.indexOf('const T=') + 8, t = JSON.parse(h.slice(at, h.indexOf(', LG=[["en"', at)));
    for (const k of ['fclr', 'fcnt', 'fapp', 'fnone', 'fgd', 'ftl']) assert.ok(typeof t[l][k] === 'string' && t[l][k].length > 1, `${f}: T.${l}.${k}`);
    assert.ok(t[l].fcnt.includes('{n}') && t[l].fapp.includes('{q}'), `${f}: the count and the app line need their place for the word`);
    assert.equal(new Set(Object.keys(t).map(x => t[x].fcnt)).size > 1, true, 'the words are really translated');
    assert.match(h, /<form id="ask" role="search"><input [^>]*><button type="button" id="fclr" class="clr" hidden aria-label="[^"]+">×<\/button><button aria-label="[^"]+">/, `${f}: clear button inside the form`);
    assert.ok(h.includes('</button></form><div id="hres" class="inkfind inkfind-panel" hidden></div>'), `${f}: the list under the box`);
    assert.ok(h.includes(`<script src="${up}find.js"></script>`), `${f}: find.js`);
    assert.ok(h.includes(`$('fclr').setAttribute('aria-label',t.fclr)`), `${f}: the clear button speaks the language`);
    assert.ok(h.includes(`t.fcnt.split('{n}').join(rows.length)`) && h.includes(`APP+'#find/'+encodeURIComponent(v)`), `${f}: the instant list`);
  }
  for (const [hub, up] of [['guides/index.html', '../'], ['tools/index.html', '../']]) {
    const h = read(hub);
    assert.ok(h.includes('<div class="inkfind" data-find data-hide="#list" id="findbox"'), `${hub}: the search box`);
    assert.ok(h.includes(`<script src="${up}find.js"></script>`), `${hub}: find.js`);
    assert.ok(h.includes('id="list"'), `${hub}: the list it hides while searching`);
  }
  for (const f of files.filter(f => /^app\/lang\/.*\.json$/.test(f))) {
    const d = json(f).d; if (!d) continue;
    assert.ok(typeof d['@res'] === 'string' && d['@res'].includes('{n}'), `${f}: @res`);
    assert.ok(typeof d['@clr'] === 'string' && d['@clr'].length > 3, `${f}: @clr`);
  }
  const app = read('app/app.js');
  for (const k of ["res:'Results: {n}', clr:'Clear the search'", "res:'결과 {n}개', clr:'검색어 지우기'", "res:'结果：{n}', clr:'清除搜索内容'"]) assert.ok(app.includes(k), `app UI words: ${k}`);
  assert.ok(app.includes("$('fclear').hidden = !$('find').value") && app.includes("t('res').replace('{n}', rows.length)") && app.includes("e.key === 'Escape'") && app.includes("$('fclear').onclick"), 'the app search: count, ×, Escape');
});

// 2027-01-02: the apps-without-ARC guide in Spanish, Japanese and Simplified Chinese — the same 22-app matrix and the same facts, linked to the English original with hreflang.
test('the apps without ARC guide in Spanish, Japanese and Chinese: hreflang on all four pages, the same matrix and FAQ, and a way back to English', () => {
  const slug = 'apps-without-arc', base = `https://in-k.guide/guides/${slug}/`, sm = read('sitemap.xml'), app = read('app/app.js'), esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const langs = [['en', 'index.html', 'en', ''], ['es', 'es/index.html', 'es', 'es'], ['ja', 'ja/index.html', 'ja', 'ja'], ['zh', 'zh/index.html', 'zh-Hans', 'zh']];
  const alternates = [`<link rel="alternate" hreflang="en" href="${base}">`, `<link rel="alternate" hreflang="es" href="${base}es/">`, `<link rel="alternate" hreflang="ja" href="${base}ja/">`, `<link rel="alternate" hreflang="zh-Hans" href="${base}zh/">`, `<link rel="alternate" hreflang="x-default" href="${base}">`].join('\n');
  const titles = new Set();
  for (const [code, rel, htmlLang, dir] of langs) {
    const f = `guides/${slug}/${rel}`, h = read(f), url = dir ? `${base}${dir}/` : base;
    assert.match(h, new RegExp(`^<!DOCTYPE html>\\n<html lang="${htmlLang}">`), `${code}: html lang`);
    const title = h.match(/<title>([^<]+)<\/title>/)[1], desc = h.match(/<meta name="description" content="([^"]+)">/)[1];
    assert.ok(title.length >= 15 && title.length <= 75, `${code}: title is ${title.length} letters`); assert.ok(desc.length >= 60 && desc.length <= 170, `${code}: description is ${desc.length} letters`);
    titles.add(title);
    assert.equal((h.match(/<link rel="canonical" /g) || []).length, 1, `${code}: one canonical`); assert.ok(h.includes(`<link rel="canonical" href="${url}">`), `${code}: canonical`);
    assert.ok(h.includes(alternates), `${code}: the five hreflang links, the same on every copy`); assert.equal((h.match(/<link rel="alternate" /g) || []).length, 5, `${code}: no other alternates`);
    for (const p of ['og:title', 'og:description', 'og:url', 'og:image']) assert.ok(h.includes(`<meta property="${p}" content="`), `${code}: ${p}`);
    assert.ok(h.includes(`<meta property="og:url" content="${url}">`), `${code}: og:url`); assert.ok(h.includes('<meta name="twitter:card" content="summary_large_image">'), `${code}: twitter card`);
    // the language switcher reaches the other copies and marks this page
    const nav = h.match(/<nav class="langs"[^>]*>([\s\S]*?)<\/nav>/); assert.ok(nav, `${code}: language switcher`);
    assert.equal((nav[1].match(/<a /g) || []).length, 4, `${code}: four language links`); assert.equal((nav[1].match(/ aria-current="page"/g) || []).length, 1, `${code}: one current language`);
    for (const other of ['en', 'es', 'ja', 'zh-Hans']) assert.ok(nav[1].includes(`hreflang="${other}"`), `${code}: a language link to ${other}`);
    assert.ok(h.includes(`hreflang="${htmlLang}" lang="${htmlLang}" aria-current="page"`), `${code}: the current language is marked on its own link`);
    // the site map carries every copy, with the alternates and the date
    assert.ok(sm.includes(`<url><loc>${url}</loc><lastmod>2027-01-02</lastmod>`), `${code}: in the site map`);
    const blk = sm.slice(sm.indexOf(`<url><loc>${url}</loc>`), sm.indexOf('</url>', sm.indexOf(`<url><loc>${url}</loc>`)));
    for (const l of ['en', 'es', 'ja', 'zh-Hans', 'x-default']) assert.ok(blk.includes(`hreflang="${l}"`), `${code}: sitemap alternate ${l}`);
    assert.match(h, /<script defer src="(\.\.\/)*visit\.js"><\/script>/, `${code}: visit.js`);
    // the matrix keeps 22 rows and the same app names people search for
    const head = h.match(/<table class="matrix"[^>]*><thead><tr>(.*?)<\/tr><\/thead><tbody>([\s\S]*?)<\/tbody><\/table>/); assert.ok(head, `${code}: the matrix table`);
    assert.equal([...head[1].matchAll(/<th scope="col">/g)].length, 5, `${code}: five columns`);
    const rows = [...head[2].matchAll(/<tr><th scope="row">([^<]+)<\/th><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><\/tr>/g)];
    assert.equal(rows.length, 22, `${code}: ${rows.length} app rows`);
    for (const [, name, ...cells] of rows) for (const c of cells) assert.ok(c.replace(/<[^>]+>/g, '').trim().length >= 2, `${code}: ${name} has an empty cell`);
    const names = rows.map(r => r[1]).join(' | '); for (const want of ['Naver Map', 'KakaoMap', 'Google Maps', 'Papago', 'KakaoTalk', 'Kakao T', 'Uber', 'T-money', 'WOWPASS', 'KORAIL+', 'CatchTable Global', 'Baemin', 'Shuttle Delivery', 'Coupang Eats', 'Yogiyo', 'Coupang', 'PASS', 'Toss Bank', 'KakaoBank', 'Kakao Pay', 'Naver Pay', 'Gov24', 'HiKorea']) assert.ok(names.includes(want), `${code}: the matrix mentions ${want}`);
    const stepList = h.match(/<ol class="steps">([\s\S]*?)<\/ol>/); assert.ok(stepList, `${code}: the numbered steps`); assert.equal([...stepList[1].matchAll(/<li><h3>/g)].length, 4, `${code}: four steps`);
    // every app hash linked exists in app/app.js
    const hashes = [...new Set([...h.matchAll(/href="(?:\.\.\/)*app\/#(\w[\w-]*)"/g)].map(m => m[1]))]; assert.ok(hashes.length >= 8, `${code}: ${hashes.length} app links`);
    for (const id of hashes) { const g = /^(travel|living|study|need)-(.+)$/.exec(id); if (g) assert.ok(app.includes(`{id:'${g[2]}'`), `${code}: #${id} is not in app/app.js`); else assert.ok(['words', 'airport'].includes(id) || !/^[a-z]+$/.test(id), `${code}: odd hash #${id}`); }
    // structured data says the same words as the page
    const ld = JSON.parse(h.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]); assert.ok(Array.isArray(ld), `${code}: structured data is a list`);
    const art = ld.find(x => x['@type'] === 'Article'); assert.ok(art && art.description === desc && art.inLanguage === htmlLang && art.datePublished === '2027-01-02' && art.dateModified === '2027-01-02' && art.mainEntityOfPage['@id'] === url, `${code}: Article`);
    const h1 = h.match(/<h1>([^<]+)<\/h1>/)[1].replace(/&amp;/g, '&'); assert.equal(art.headline, h1, `${code}: the Article headline is the heading on the page`);
    const faq = ld.find(x => x['@type'] === 'FAQPage'); assert.ok(faq && faq.mainEntity.length === 6, `${code}: FAQPage`);
    for (const q of faq.mainEntity) { assert.ok(h.includes(`<details><summary>${esc(q.name)}</summary><p>${esc(q.acceptedAnswer.text)}</p></details>`), `${code}: the question "${q.name}" is not written the same on the page`); assert.ok(!/[<>]/.test(q.name + q.acceptedAnswer.text), `${code}: no markup inside an answer`); }
    // official pages, checked dates and the numbers stay the same in every language
    const src = h.match(/<section class="sources" id="sources">([\s\S]*?)<\/section>/); assert.ok(src, `${code}: a sources section`);
    for (const host of ['https://www.hikorea.go.kr', 'https://www.studyinkorea.go.kr', 'https://www.airportrailroad.com/']) assert.ok(src[1].includes(host), `${code}: source ${host}`);
    for (const n of ['15,000', '10,000', '35,000', '5,000', '3,000', '8,000', '20,000', '13,000', '4,750', '5,350', '90', '114', '010']) assert.ok(h.includes(n), `${code}: the number ${n} is missing`);
    for (const w of ['4.95', '파메스테틱', 'ESNAV', 'SJ 트레이딩', 'AI로 만든']) assert.ok(!h.includes(w), `${code}: forbidden words ${w}`);
  }
  assert.equal(titles.size, 4, 'every language has its own title');
  // each copy is really written in its language, and the checked date is in its own words
  for (const [code, re, day] of [['es', /[¿¡áéíóúñ]/, '2 de enero de 2027'], ['ja', /[ぁ-んァ-ヶ]/, '2027年1月2日'], ['zh', /[这为个们说韩国登录证不需要]/, '2027年1月2日']]) {
    const h = read(`guides/${slug}/${code}/index.html`); assert.match(h, re, `${code}: the page does not look like ${code}`); assert.ok(h.includes(day), `${code}: the checked date "${day}" is missing`);
    const hub = h.match(/<a href="\.\.\/\.\.\/">([^<]+)<\/a>/); assert.ok(hub, `${code}: a way back to the guides hub`);
  }
  // the English original keeps its words and points to the three copies
  const en = read(`guides/${slug}/index.html`); for (const s of ['Korea Apps Without ARC (2027): Phone, ID & Card Matrix', 'First week vs after the ARC', 'The matrix: 22 apps', 'Four steps that work in order', 'What is not checked yet']) assert.ok(en.includes(s), `English original: ${s}`);
  assert.ok(en.includes('<a href="es/" hreflang="es" lang="es">ES</a>') && en.includes('<a href="ja/" hreflang="ja" lang="ja">JA</a>') && en.includes('<a href="zh/" hreflang="zh-Hans" lang="zh-Hans">ZH</a>'), 'English original: the language links');
});
