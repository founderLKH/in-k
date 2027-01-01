// Builds guides/embassies-korea/index.html from data.json.
// data.json was read from the Ministry of Foreign Affairs (MOFA) 주한공관주소록 on 2 January 2027:
//   https://www.mofa.go.kr/www/pgm/m_4073/uss/cnsrshp/inKoEmblgbdAdres.do
// Run:  node guides/embassies-korea/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(fs.readFileSync(path.join(DIR, 'data.json'), 'utf8'));
const CHECKED = '2 January 2027';
const URL_ = 'https://in-k.guide/guides/embassies-korea/';
const MOFA_URL = data.source.url;

const emb = data.missions.filter(m => m.kind === 'embassy');
const con = data.missions.filter(m => m.kind === 'consulate');
const withSite = data.missions.filter(m => m.website);
const viaMofa = withSite.filter(m => m.site_via === 'mofa');
const viaChecked = withSite.filter(m => m.site_via === 'checked');
const noSite = data.missions.length - withSite.length;
const viaMofaCount = viaMofa.length, viaCheckedCount = viaChecked.length;

const TITLE = 'Foreign Embassies in Korea: Official List (2027) | IN-K';
const DESC = 'Official list of foreign embassies in Seoul and consulates outside Seoul: address, phone, website and map links for 127 missions from MOFA, checked 2 January 2027.';
const H1 = 'Foreign Embassies and Consulates in Korea (2027)';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const mofaDate = d => { const [y, m, dd] = d.split('.'); return `${Number(dd)} ${MONTHS[Number(m) - 1]} ${y}`; };
const hostOf = u => new URL(u).hostname.replace(/^www\./, '');
const telHref = p => 'tel:' + p.replaceAll('-', '');
const googleSearch = q => 'https://www.google.com/search?q=' + encodeURIComponent(q);
const mapGoogle = m => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${m.name_en} ${m.address}`);
const mapNaver = m => 'https://map.naver.com/p/search/' + encodeURIComponent(`${m.country_ko} ${m.address}`);

// what the search box matches: English name, Korean name, English aliases, the city
const searchKey = m => {
  const words = [m.name_en, m.country_en, m.name_ko, m.city, ...m.aliases];
  if (m.kind === 'consulate') words.push('consulate', 'consulate general');
  return words.join(' ').toLowerCase();
};

function row(m) {
  const phones = m.phones.length
    ? `<a href="${telHref(m.phones[0])}">${esc(m.phones[0])}</a>` + (m.phones.length > 1 ? `<span class="alt">${m.phones.slice(1).map(esc).join(' · ')}</span>` : '')
    : '<span class="alt">Not listed on MOFA</span>';
  const web = m.website
    ? `<a class="web" href="${esc(m.website)}" target="_blank" rel="noopener">${esc(hostOf(m.website))}</a>`
    : `<a class="web search" href="${esc(googleSearch(`${m.name_en} official website`))}" target="_blank" rel="noopener">Search</a>`;
  const title = m.kind === 'embassy'
    ? `<span class="en">${esc(m.name_en)}</span><span class="ko" lang="ko">${esc(m.name_ko)}</span>`
    : `<span class="en">${esc(m.name_en)}</span>`;
  return `<tr id="${m.id}" data-kind="${m.kind}" data-k="${esc(searchKey(m))}"><th scope="row">${title}<small class="upd"><a href="${esc(MOFA_URL)}" target="_blank" rel="noopener">MOFA</a> updated ${mofaDate(m.mofa_updated)} · checked 2 Jan 2027</small></th>` +
    `<td class="addr" data-label="Address"><span lang="ko">${esc(m.address)}</span><span class="zip">${esc(m.zip)}</span></td>` +
    `<td class="tel" data-label="Phone">${phones}</td>` +
    `<td class="webc" data-label="Website">${web}</td>` +
    `<td class="map" data-label="Map"><a href="${esc(mapGoogle(m))}" target="_blank" rel="noopener">Google</a> · <a href="${esc(mapNaver(m))}" target="_blank" rel="noopener">Naver</a></td></tr>`;
}

const table = (id, rows, label) => `<div class="tablewrap" role="region" aria-label="${esc(label)}" tabindex="0"><table class="dir" id="${id}">` +
  '' +
  '<thead><tr><th scope="col">Country</th><th scope="col">Address</th><th scope="col">Phone</th><th scope="col">Website</th><th scope="col">Map</th></tr></thead>' +
  `<tbody>\n${rows.map(row).join('\n')}\n</tbody></table></div>`;

const FAQ = [
  ['How many foreign embassies are in Korea?',
   'The Ministry of Foreign Affairs address list has 116 embassies in Seoul and 11 consulates in Busan, Gwangju and Jeju: 127 missions in all, checked on 2 January 2027. The same list also holds 31 other missions such as UN agencies and the European Union Delegation, which this page does not include.'],
  ['Where do I find the address and phone number of an embassy in Korea?',
   'In the tables on this page. Each row is copied from the Ministry of Foreign Affairs 주한공관주소록, the address list of diplomatic missions in Korea: the Korean address as published, the postal code, the main phone number and the date MOFA last changed the entry. The Map column opens the address in Google Maps or Naver Map.'],
  ['What number do I call in an emergency in Korea?',
   "Call 119 for an ambulance or fire and 112 for the police. The Ministry of Foreign Affairs consular call centre, 02-3210-0404, answers 24 hours a day, 1345 is the immigration contact centre for visa and stay questions, and 1330 is the travel hotline. For a lost passport or an arrest, also call your embassy's main number during office hours; after-hours emergency numbers are published on the embassy's own website, not in the MOFA list."],
  ['Which embassies are outside Seoul?',
   'The MOFA list names 11 consulates outside Seoul: China has consulates general in Busan, Gwangju and Jeju, Japan in Busan and Jeju, and Russia, Mongolia, the United States, Vietnam, Kazakhstan and the Philippines in Busan. Every other mission on the list is in Seoul.'],
  ["Does the list show each embassy's official website?",
   "Only where one is confirmed. The Website column links the page the MOFA list itself gives, or the mission's own site where IN-K opened and checked it on 2 January 2027. Where neither exists the column shows a search link instead, because IN-K does not publish a website address it has not confirmed."],
  ['What if my country does not have an embassy in Korea?',
   "Some countries cover Korea from an embassy in Tokyo, Beijing or elsewhere. The MOFA address list only shows missions with an office in Korea. Ask the Ministry of Foreign Affairs consular call centre, 02-3210-0404, or your own country's foreign ministry which embassy handles Korea."],
];
const faqHtml = FAQ.map(([q, a]) => `<details><summary><h2>${esc(q)}</h2></summary><p>${esc(a)}</p></details>`).join('\n');

const ld = [
  { '@context': 'https://schema.org', '@type': 'Article', headline: H1, description: DESC, datePublished: '2027-01-02', dateModified: '2027-01-02', inLanguage: 'en',
    author: { '@type': 'Organization', name: 'IN-K', url: 'https://in-k.guide/' }, publisher: { '@type': 'Organization', name: 'IN-K', url: 'https://in-k.guide/' },
    mainEntityOfPage: { '@type': 'WebPage', '@id': URL_ }, isPartOf: { '@type': 'WebSite', name: 'IN-K', url: 'https://in-k.guide/' } },
  { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })) },
];

const faqText = FAQ.map(f => f.join(' ')).join(' ');
const h2 = ['If you need help now', `Embassies in Seoul (${emb.length})`, `Consulates outside Seoul (${con.length})`, 'How to read this list', 'Questions', 'More IN-K guides', 'Sources and checked dates'];
const h3 = ['119 · 112', '02-3210-0404', '1345'];
const fontChars = [...new Set([H1, ...h2, ...h3, ...FAQ.map(f => f[0]), 'in-k.guide'].join(''))].sort().join('');
const fontUrl = `https://fonts.googleapis.com/css2?family=Song+Myung&text=${encodeURIComponent(fontChars)}&display=swap`;

const CSS = `
:root{color-scheme:light dark;--paper:light-dark(#faf8f4,#15181b);--card:light-dark(#ffffff,#1e2326);--ink:light-dark(#231d19,#f2ead9);--soft:light-dark(#5d5247,#bdb19b);--line:light-dark(#ece5d8,#3d403f);--red:light-dark(#a3301e,#f2906d);--onred:light-dark(#ffffff,#2a0d06);--navy:#17304f;--gold:light-dark(#e8c56b,#7a3a20);--jade:light-dark(#eef3ee,#1d3932);--warm:light-dark(#fff7ef,#2e211a);--warmline:light-dark(#f0c9a8,#7a4a33);--head:"Song Myung","Nanum Myeongjo","Apple Myungjo",Georgia,serif;--body:system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",Arial,sans-serif}
*{box-sizing:border-box;min-width:0}
html{scroll-behavior:smooth;scroll-padding-top:16px}
body{margin:0;background:var(--paper);color:var(--ink);font:17px/1.65 var(--body);overflow-wrap:anywhere}
.wrap{width:min(860px,100%);margin-inline:auto;padding-inline:clamp(18px,4vw,32px)}
a{color:inherit;text-underline-offset:3px}
a:focus-visible{outline:3px solid var(--red);outline-offset:3px}
p{margin:0 0 12px}
h1,h2,h3{font-family:var(--head);font-weight:400;text-wrap:balance}
h1{font-size:clamp(30px,5.6vw,46px);line-height:1.14;margin:0}
h2{font-size:clamp(23px,3.4vw,30px);line-height:1.2;margin:0 0 14px}
h3{font-size:20px;line-height:1.28;margin:0 0 6px}
.top{border-bottom:1px solid var(--line);background:var(--paper)}
.top .bar{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:62px}
.brand{display:flex;align-items:center;gap:8px;text-decoration:none;font-weight:700;font-size:17px}
.brand img{width:44px;height:44px;object-fit:contain}
.crumb{font-size:14px;color:var(--soft)}
.crumb a{color:inherit}
.hero{padding-block:clamp(26px,5vw,52px) clamp(8px,2vw,16px)}
.eyebrow{font-size:14px;font-weight:700;color:var(--red);letter-spacing:.01em;margin:0 0 10px}
.lead{font-size:clamp(18px,2.4vw,21px);line-height:1.55;margin:14px 0 0;max-width:46em}
.cta{display:flex;flex-wrap:wrap;gap:10px;margin-top:22px}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:10px 20px;border-radius:6px;font-weight:600;font-size:16px;line-height:1.3;text-decoration:none;background:var(--card);border:1px solid var(--line);box-shadow:0 1px 2px light-dark(rgba(46,34,18,.06),rgba(0,0,0,.25))}
.btn.main{background:var(--red);border-color:var(--red);color:var(--onred);box-shadow:inset 0 0 0 2px var(--red),inset 0 0 0 3px var(--gold)}
.body{padding-bottom:clamp(24px,5vw,48px)}
section{margin-top:clamp(26px,4.4vw,44px)}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:18px 20px;box-shadow:0 8px 22px light-dark(rgba(46,34,18,.07),rgba(0,0,0,.28)),0 1px 3px light-dark(rgba(46,34,18,.05),rgba(0,0,0,.2))}
.card>*:last-child{margin-bottom:0}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.grid3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.grid .card,.grid3 .card{padding:16px 18px}
.chip{display:inline-block;font-size:13px;font-weight:700;line-height:1.35;padding:3px 9px;border-radius:999px;background:var(--jade);color:var(--ink);margin-bottom:8px}
.chip.red{background:light-dark(#fbe3da,#4a241b)}
.small{font-size:15px;color:var(--soft)}
.num{font-family:var(--head);font-size:27px;line-height:1.15;margin:0 0 6px}
.num a{text-decoration:none}
.callout{background:var(--jade);border-radius:10px;padding:16px 18px;margin-top:14px}
.callout p:last-child{margin-bottom:0}
.bullets{margin:0;padding-left:20px;display:grid;gap:8px}
.bullets li::marker{color:var(--red)}
.tablewrap{overflow-x:auto;background:var(--card);border:1px solid var(--line);border-radius:10px;box-shadow:0 8px 22px light-dark(rgba(46,34,18,.07),rgba(0,0,0,.28))}
.tablewrap:focus-visible{outline:3px solid var(--red);outline-offset:2px}
table{width:100%;border-collapse:collapse;font-size:15.5px;line-height:1.5}
th,td{text-align:left;vertical-align:top;padding:10px 11px;border-bottom:1px solid var(--line)}
tbody tr:last-child th,tbody tr:last-child td{border-bottom:0}
thead th{font-size:13.5px;letter-spacing:.02em;color:var(--soft);background:light-dark(#fbf7ee,#242a2e)}
[hidden]{display:none!important}
.finder{margin:12px 0 10px;display:grid;gap:6px}
.finder label{font-weight:700;font-size:15px}
#q{width:100%;min-height:50px;font:inherit;padding:11px 14px;border-radius:10px;border:1.5px solid var(--line);background:var(--card);color:var(--ink)}
#q:focus-visible{outline:3px solid var(--red);outline-offset:2px}
.count{margin:0;font-size:14.5px;color:var(--soft)}
.none{margin-top:12px;background:var(--warm);border:1px solid var(--warmline);border-radius:10px;padding:14px 16px}
table.dir{font-size:15px;line-height:1.45}
table.dir thead th{white-space:nowrap}
table.dir th:nth-child(1),table.dir td:nth-child(1){width:19%}
table.dir th:nth-child(2),table.dir td:nth-child(2){width:29%}
table.dir th:nth-child(3),table.dir td:nth-child(3){width:17%}
table.dir th:nth-child(4),table.dir td:nth-child(4){width:18%}
table.dir th:nth-child(5),table.dir td:nth-child(5){width:17%}
table.dir tbody th{width:22%;font-weight:700}
table.dir tbody th .en{display:block}
table.dir tbody th .ko{display:block;font-weight:400;font-size:14px;color:var(--soft)}
table.dir tbody th .upd{display:block;font-weight:400;font-size:12.5px;color:var(--soft)}
table.dir td{font-size:14.5px}
table.dir td.addr .zip{display:block;color:var(--soft);font-size:13px}
table.dir .tel a{font-weight:700;white-space:nowrap}
table.dir .alt{display:block;font-size:12.5px;color:var(--soft)}
table.dir a.web{font-weight:700}
table.dir .webc{font-size:13.5px}
table.dir .map a{white-space:nowrap}
details{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:0 18px;margin-top:10px;box-shadow:0 6px 18px light-dark(rgba(46,34,18,.06),rgba(0,0,0,.25))}
summary{cursor:pointer;font-weight:600;padding:14px 0;list-style:none;display:flex;gap:12px;justify-content:space-between;align-items:flex-start}
summary::-webkit-details-marker{display:none}
summary::after{content:"+";color:var(--red);font-size:22px;line-height:1;font-weight:700;flex:none}
details[open] summary::after{content:"\\2212"}
summary h2{font-size:19px;line-height:1.3;margin:0;font-weight:400}
details p{padding:0 0 14px;color:var(--ink)}
.sources{font-size:15px;color:var(--soft)}
.sources ul{margin:0 0 10px;padding-left:20px;display:grid;gap:6px}
.sources a{color:inherit}
.more ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.more a{display:block;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:13px 16px;text-decoration:none;font-weight:600}
.more a span{display:block;font-weight:400;font-size:15px;color:var(--soft);margin-top:2px}
.foot{background:var(--navy);color:#d9e2ea;font-size:15px;padding-block:24px 30px;margin-top:28px}
.foot p{margin:0 0 6px}
.foot a{color:inherit}
@media(max-width:720px){
.grid3{grid-template-columns:minmax(0,1fr)}
.tablewrap{overflow-x:visible;background:none;border:0;box-shadow:none;border-radius:0}
table.dir{display:block;font-size:15.5px}
table.dir colgroup,table.dir thead{display:none}
table.dir tbody{display:block}
table.dir tr{display:block;background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin-bottom:10px;box-shadow:0 6px 18px light-dark(rgba(46,34,18,.07),rgba(0,0,0,.25))}
table.dir tbody th{display:block;width:auto;font-size:20px;line-height:1.25;padding:0 0 4px;border:0}
table.dir tbody th .ko{display:inline;margin-left:8px;font-size:14px}
table.dir td{display:block;width:auto;border:0;padding:3px 0;font-size:15px}
table.dir td::before{content:attr(data-label) " ";font-size:13px;font-weight:700;color:var(--soft);margin-right:4px}
table.dir td.addr .zip{display:inline;margin-left:6px}
table.dir .alt{display:inline;margin-left:8px}
table.dir tbody tr:last-child th,table.dir tbody tr:last-child td{border-bottom:0}
}
@media(max-width:640px){.grid,.more ul{grid-template-columns:minmax(0,1fr)}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
`;

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(TITLE)}</title>
<meta name="description" content="${esc(DESC)}">
<link rel="canonical" href="${URL_}">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="../../favicon.png" type="image/png">
<link rel="apple-touch-icon" href="../../icon-180.png">
<meta property="og:type" content="article">
<meta property="og:site_name" content="IN-K">
<meta property="og:title" content="${esc(TITLE)}">
<meta property="og:description" content="${esc(DESC)}">
<meta property="og:url" content="${URL_}">
<meta property="og:image" content="https://in-k.guide/share.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="${fontUrl}">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<style>${CSS}</style>
</head>
<body>

<header class="top"><div class="wrap bar"><a class="brand" href="../../"><img src="../../logo-560.webp" alt="IN-K" width="560" height="560"><span>IN-K</span></a><nav class="crumb" aria-label="Breadcrumb"><a href="../../">Home</a> / <a href="../">Guides</a></nav></div></header>
<main id="main"><article>
<header class="hero"><div class="wrap">
<p class="eyebrow">Living in Korea · Checked ${CHECKED}</p>
<h1>${esc(H1)}</h1>
<p class="lead">Every foreign embassy in Seoul and every consulate outside Seoul that the Ministry of Foreign Affairs (MOFA) lists, with the address, the main phone number and map links: ${emb.length + con.length} missions, checked on ${CHECKED}. Type a country name in English or Korean to find the mission.</p>
<p class="cta"><a class="btn main" href="#list">Search the list</a><a class="btn" href="../../app/#numbers">Phone numbers in the app</a></p>
</div></header>
<div class="wrap body">

<section id="help"><h2>If you need help now</h2>
<div class="grid3">
<div class="card"><span class="chip red">Emergency</span><h3>119 · 112</h3><p class="small">Ambulance or fire: <a href="tel:119">119</a>. Police: <a href="tel:112">112</a>.</p></div>
<div class="card"><span class="chip">MOFA, 24 hours</span><h3 class="num"><a href="tel:0232100404">02-3210-0404</a></h3><p class="small">Ministry of Foreign Affairs consular call centre (영사안전콜센터), around the clock.</p></div>
<div class="card"><span class="chip">Visa and stay</span><h3 class="num"><a href="tel:1345">1345</a></h3><p class="small">Immigration Contact Center (HiKorea): visa, residence card and stay questions.</p></div>
</div>
<p class="small" style="margin-top:12px">1330 is the travel hotline. For a lost passport or an arrest, call your embassy's main number in the table below; after-hours emergency numbers are on the embassy's own website, not in the MOFA list.</p>
</section>

<section id="list"><h2>Embassies in Seoul (${emb.length})</h2>
<p>All ${emb.length} embassies in Seoul on the MOFA list, sorted by country name. Each entry is what MOFA publishes, with the date MOFA last changed it.</p>
<div class="finder"><label for="q">Search by country</label><input id="q" type="search" inputmode="search" autocomplete="off" spellcheck="false" placeholder="Try Vietnam, 베트남, UAE or Türkiye" aria-describedby="count"><p class="count" id="count" aria-live="polite">Showing ${data.missions.length} of ${data.missions.length} missions</p></div>
<p class="none" id="none" hidden>No mission on the MOFA list matches that name. Try another spelling, the country's English or Korean name, or <a href="${esc(MOFA_URL)}" target="_blank" rel="noopener">read the full MOFA list</a>.</p>
${table('emb', emb, 'Embassies in Seoul')}
</section>

<section id="consulates"><h2>Consulates outside Seoul (${con.length})</h2>
<p>China, Japan, Russia, Mongolia, the United States, Vietnam, Kazakhstan and the Philippines keep ${con.length} consulates in Busan, Gwangju and Jeju. They sit in the same search box as the embassies above.</p>
${table('con', con, 'Consulates outside Seoul')}
</section>

<section id="how"><h2>How to read this list</h2>
<div class="card"><ul class="bullets">
<li><b>Where it comes from:</b> the Ministry of Foreign Affairs 주한공관주소록 (<a href="${esc(MOFA_URL)}" target="_blank" rel="noopener">mofa.go.kr</a>), read on ${CHECKED}. MOFA's page had ${data.source.entries_on_mofa_page} entries that day: ${emb.length} embassies, ${con.length} consulates, and ${data.source.other_missions_not_listed} other missions such as UN agencies and the European Union Delegation that are not in the tables here.</li>
<li><b>Addresses</b> are copied exactly as MOFA writes them, in Korean, with the postal code. Show the Korean address to a taxi driver or a delivery app. The Map column searches that address in Google Maps or Naver Map.</li>
<li><b>Phone numbers:</b> MOFA prints them without the area code (for example 793-3535). We add 02 for Seoul, 051 for Busan, 062 for Gwangju and 064 for Jeju, and write out short ranges such as 793-6249~3 in full. The digits do not change. Where MOFA lists more than one number, the first is the main line and the rest follow it.</li>
<li><b>Website:</b> the link the MOFA list gives (${viaMofaCount} missions), or the mission's own site that IN-K opened and checked on ${CHECKED} (${viaCheckedCount} missions). For the other ${noSite} missions neither MOFA nor IN-K could confirm an official site, so the column shows a web search link instead.</li>
<li><b>Not on the list:</b> a country without an office in Korea covers Korea from an embassy in Tokyo, Beijing or elsewhere. Ask the MOFA consular call centre, 02-3210-0404.</li>
</ul></div>
</section>

<section id="faq"><h2>Questions</h2>
${faqHtml}
</section>

<section class="more" id="more"><h2>More IN-K guides</h2><ul>
<li><a href="../">All IN-K guides<span>Eight guides for life in Korea</span></a></li>
<li><a href="../bank-account-without-arc/">Bank Account Without an ARC<span>Before and after the residence card, what to bring, sending money.</span></a></li>
<li><a href="../apps-without-arc/">Korea Apps Without ARC<span>Which apps work with only a passport, and which need an ARC.</span></a></li>
<li><a href="../arrival-card/">Korea e-Arrival Card Guide (2027)<span>Site status, the paper card, K-ETA and visa basics.</span></a></li>
<li><a href="../../app/#need-lost">Lost passport or wallet: what to do<span>The help guide in the IN-K app.</span></a></li>
<li><a href="../../tools/">10-second tools<span>ARC deadline, tax refund and 2027 holidays.</span></a></li>
<li><a href="../../free/">Free Korea map for Google Earth<span>1,152 subway and train stations as a KML file.</span></a></li>
<li><a href="../../app/#numbers">Phone numbers in the app<span>Emergency numbers and official help lines.</span></a></li>
</ul></section>

<section class="sources" id="sources"><h2>Sources and checked dates</h2><ul>
<li>Ministry of Foreign Affairs (외교부), 주한공관주소록: <a href="${esc(MOFA_URL)}" target="_blank" rel="noopener">mofa.go.kr — 주한공관주소록</a>. All ${data.missions.length} addresses, postal codes, phone numbers and MOFA update dates were copied from this page on ${CHECKED}.</li>
<li>Websites: ${viaMofaCount} links are the ones the MOFA page itself links; ${viaCheckedCount} were opened by IN-K on ${CHECKED} and their pages name the mission (for example kr.usembassy.gov and seoul.diplo.de). Website links were checked on ${CHECKED}; a few official sites refuse automated visits, and where a site did not answer we did not list it.</li>
<li>Emergency numbers: 119 and 112 (emergency services), 02-3210-0404 (MOFA consular call centre, 24 hours, printed on the MOFA page), 1345 (immigration contact centre, hikorea.go.kr) and 1330 (travel hotline). Checked ${CHECKED}.</li>
<li>Map links: Google Maps search links (<a href="https://developers.google.com/maps/documentation/urls/get-started" target="_blank" rel="noopener">developers.google.com</a>) and Naver Map search links (<a href="https://map.naver.com" target="_blank" rel="noopener">map.naver.com</a>). They open a search for the name and address; they are not the mission's map pin.</li>
<li>English country names are IN-K's rendering of MOFA's Korean names, with common short names (for example Czechia, Türkiye). The MOFA page is the authority for every fact on this page.</li>
<li>This page was put together on ${CHECKED}. Addresses and phone numbers change; check the MOFA page or call ahead before you go.</li>
</ul><p>IN-K is a private community, not a government service. This page is general information, not legal or consular advice. Read from the Ministry of Foreign Affairs 주한공관주소록 on ${CHECKED}; check the official page before you act.</p></section>
</div>
</article></main>
<footer class="foot"><div class="wrap"><p>Run by Munger. IN-K is a private community, not a government service.</p><p><a href="../../">in-k.guide</a> · <a href="../../privacy.html">Privacy</a> · <a href="mailto:koica710047@gmail.com">koica710047@gmail.com</a></p></div></footer>
<script>
(function () {
  var q = document.getElementById('q'), count = document.getElementById('count'), none = document.getElementById('none');
  if (!q || !count) return;
  var rows = [].slice.call(document.querySelectorAll('table.dir tbody tr'));
  var conSec = document.getElementById('consulates');
  var embTable = document.getElementById('emb'), embWrap = embTable ? embTable.closest('.tablewrap') : null;
  function fold(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, ''); }
  var index = rows.map(function (tr) { return fold(tr.getAttribute('data-k') || '').split(/\\s+/); });
  function apply() {
    var terms = fold(q.value).split(/\\s+/).filter(Boolean), shown = 0, inEmb = 0, inCon = 0;
    rows.forEach(function (tr, i) {
      var ok = terms.every(function (t) { var ascii = !/[^\\x00-\\x7f]/.test(t); return index[i].some(function (w) { return ascii ? w.indexOf(t) === 0 : w.indexOf(t) !== -1; }); });
      tr.hidden = !ok;
      if (ok) { shown++; if (tr.getAttribute('data-kind') === 'embassy') inEmb++; else inCon++; }
    });
    if (embWrap) embWrap.hidden = inEmb === 0;
    if (conSec) conSec.hidden = inCon === 0;
    count.textContent = 'Showing ' + shown + ' of ' + rows.length + ' missions';
    if (none) none.hidden = shown !== 0;
  }
  q.addEventListener('input', apply);
  q.addEventListener('search', apply);
  apply();
})();
</script>
<script src="../../config.js"></script>
<script src="../../settings.js"></script>
<script defer src="../../visit.js"></script>
</body>
</html>
`;

fs.writeFileSync(path.join(DIR, 'index.html'), html);
console.log(`index.html: ${data.missions.length} missions (${emb.length} embassies, ${con.length} consulates), ${withSite.length} websites, ${html.length} bytes`);
