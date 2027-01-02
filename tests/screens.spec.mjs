import fs from 'node:fs';
import { test, expect, LANGS, NOON, fits, quiet, settings, login } from './kit.mjs';

const VISITS = JSON.parse(fs.readFileSync(new URL('../app/visits.json', import.meta.url), 'utf8'));

const VIEWS = { today: '#today', words: '#words', join: '#cbody', group: '#club', prep: '#help', rail: '#hv-rail', bus: '#hv-bus', airport: '#hv-air', eat: '#hv-eat', trash: '#hv-trash', cards: '#hv-cards', numbers: '#hv-nums' };
const open = async (page, site, view, lang) => { if (lang) await page.addInitScript(l => { if (!localStorage.getItem('our-haru-v1')) localStorage.setItem('our-haru-v1', JSON.stringify({ lang: l })); }, lang); await page.goto(`${site}app/#${view}`); await expect(page.locator(VIEWS[view])).toBeVisible(); };

test.describe('homepage', () => {
  for (const l of LANGS) test(`${l}: opens, reads in its own language, fits the phone`, async ({ page, site }) => {
    await page.goto(site + (l === 'en' ? '' : l + '/')); await expect(page.locator('h1')).toHaveText(/\S{2}/); await expect(page.locator('#lang')).toHaveValue(l);
    await expect(page.locator('.go .btn').first()).toBeInViewport({ ratio: 1 }); await expect(page.locator('.kf')).toHaveText(/\S{2}/); await expect(page.locator('.creed')).toHaveText(/\S{2}/);   // the way in is on the first screen; Korean friends are called too
    await expect(page.locator('html')).toHaveAttribute('dir', ['ar', 'ur'].includes(l) ? 'rtl' : 'ltr'); for (const w of [320, 360, 1280]) { await page.setViewportSize({ width: w, height: 760 }); await fits(page, `${l} at ${w}`); }
  });
  test('choosing a language opens that page, and the app follows', async ({ page, site }) => {
    await page.goto(site); await page.selectOption('#lang', 'ja'); await expect(page).toHaveURL(site + 'ja/'); await page.locator('.go a').first().click(); await expect(page.locator('#today')).toBeVisible(); await expect(page.locator('#lang')).toHaveValue('ja');
  });
  test('the blue bar shows the notice and leads where settings.js says', async ({ page, site }) => {
    await settings(page, { notice: { en: 'Shops close for Seollal.', ko: '설날에 쉬어요.', link: 'https://example.com/n' } }); await page.goto(site); await expect(page.locator('#notice a')).toHaveText('Shops close for Seollal.'); await expect(page.locator('#notice a')).toHaveAttribute('href', 'https://example.com/n');
    await page.goto(site + 'ko/'); await expect(page.locator('#notice')).toHaveText('설날에 쉬어요.');
  });
  test('Korean friends are invited to the group only when there is one', async ({ page, site }) => {
    const line = page.locator('.kf'), soon = page.locator('.yet'), read = async () => ((await expect(line).toHaveText(/\S{2}/)), line.innerText());
    for (const p of ['', 'ko/', 'ar/']) { await settings(page, { group: '' }); await page.goto(site + p); await expect(soon).toBeVisible(); const closed = await read(); await settings(page, { group: 'https://example.com/g' }); await page.goto(site + p); await expect(soon).toBeHidden(); await expect(line).not.toHaveText(closed); }
  });
  test('the most likely next pages are fetched ahead', async ({ page, site, server }) => { server.seen.length = 0; await page.goto(site); await expect.poll(() => ['/app/', '/app/app.js', '/cheatsheet/'].filter(u => !server.seen.includes(u))).toEqual([]); });
});

test.describe('settings.js', () => {
  for (const [name, value] of [['is empty', {}], ['is missing or broken', null]]) test(`${name}: the homepage and the app still work`, async ({ page, site }) => {
    await settings(page, value); await page.goto(site); await expect(page.locator('h1')).toBeVisible(); await expect(page.locator('#notice')).toBeHidden(); await open(page, site, 'today'); await expect(page.locator('#notice')).toBeHidden(); await expect(page.locator('#quick')).toBeVisible();
  });
  test('an unsafe address is never turned into a link', async ({ page, site }) => {
    await settings(page, { notice: { en: 'x', link: 'javascript:alert(1)' }, group: 'javascript:alert(1)', sns: { YouTube: 'javascript:alert(1)' }, partners: { esim_data: ['javascript:alert(1)', 'x'] } });
    await page.goto(site); await expect(page.locator('h1')).toBeVisible(); await expect(page.locator('a[href^="javascript" i]')).toHaveCount(0); for (const v of ['today', 'group', 'prep']) { await open(page, site, v); await expect(page.locator('a[href^="javascript" i]')).toHaveCount(0); }
  });
  test('a partner link always says it is a partner link', async ({ page, site }) => {
    await settings(page, { partners: { esim_data: ['https://example.com/e', 'Data eSIMs'] } }); await open(page, site, 'prep'); await page.locator('#prep-esim .phead button').click(); const a = page.locator('a[href="https://example.com/e"]'); await expect(a.first()).toBeVisible(); await expect(page.locator('#help')).toContainText(/Partner/); await expect(page.locator('#help')).toContainText(/commission|small fee/i);
  });
});

test('help is on the first screen, and today shows the weather of the day and the word of the app', async ({ page, context, site }) => {
  const word = page.locator('#wotd .say1'), sky = page.locator('.sky li');
  for (const l of ['', 'ko/', 'ar/']) { await page.goto(site + l); for (const i of [0, 1, 2]) await expect(page.locator('.sos a').nth(i)).toBeInViewport({ ratio: 1 }); await expect(word).toHaveText(/[가-힣]/); await expect(sky).toHaveCount(3); await expect(sky.first()).toContainText(/\d°/); await fits(page, 'today ' + l); }
  for (const days of [0, 1, 9]) { await context.clock.setFixedTime(new Date(+NOON + days * 864e5)); await page.goto('about:blank'); await page.goto(site); await expect(word).toHaveText(/[가-힣]/); await expect(sky).toHaveCount(days < 3 ? 3 : 0); const said = await word.innerText(); await page.goto(site + 'app/#today'); await expect(page.locator('#wotd')).toContainText(said); }
});
test('IN-K and every guide can be sent to a friend, without the language of the sender', async ({ page, context, site }) => {
  await page.addInitScript(() => { window.sent = []; Object.defineProperty(navigator, 'share', { configurable: true, value: async x => { window.sent.push(x.url); } }); });
  await page.goto(site + 'ko/'); await page.locator('#share').click(); await expect.poll(() => page.evaluate(() => window.sent)).toEqual([site]);
  await page.goto(site + 'app/#living-arc'); await page.locator('.pane .share').click(); await expect.poll(() => page.evaluate(() => window.sent)).toEqual(['https://in-k.guide/app/#living-arc']);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']); await page.addInitScript(() => Object.defineProperty(navigator, 'share', { configurable: true, value: undefined })); await page.goto(site); await page.locator('#share').click(); await expect(page.locator('#share')).toHaveText('주소를 복사했어요'); expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(site); await expect(page.locator('#share')).toHaveText('친구에게 보내기');
});
test('the plain address opens in English, and their own language is one tap away', async ({ browser, site }) => {
  for (const [locale, l, own] of [['vi-VN', 'vi', 'Tiếng Việt'], ['ko-KR', 'ko', '한국어'], ['zh-TW', 'tw', '繁體中文']]) {
    const c = await browser.newContext({ locale, viewport: { width: 360, height: 760 } }), p = await c.newPage(), html = p.locator('html'), mine = p.locator('#mine');
    await p.goto(site); await expect(html).toHaveAttribute('lang', 'en'); await expect(p.locator('#lang')).toHaveValue('en'); await expect(mine).toHaveText(own); for (const w of [320, 360]) { await p.setViewportSize({ width: w, height: 760 }); await fits(p, locale + ' first visit at ' + w); expect(await p.evaluate(() => document.querySelector('#mine').getBoundingClientRect().top === document.querySelector('#lang').getBoundingClientRect().top)).toBe(true); }
    await p.locator('.go a').first().click(); await expect(p.locator('#today')).toBeVisible(); await expect(p.locator('#lang')).toHaveValue('en');   // the app opens in the same language
    await p.goto(site); await mine.click(); await expect(p).toHaveURL(site + l + '/'); await expect(mine).toBeHidden(); await p.goto(site); await expect(p.locator('#lang')).toHaveValue(l); await expect(mine).toBeHidden(); await c.close();   // a choice is kept
  }
});
test('someone preparing to study finds five guides from the homepage, and can come back to them', async ({ page, site }) => {
  test.setTimeout(60000);
  for (const l of LANGS) {
    await page.goto(site + (l === 'en' ? '' : l + '/')); const tiles = page.locator('#need a[href*="#study-"]'); await expect(tiles).toHaveCount(5);
    for (const to of await tiles.evaluateAll(a => a.map(e => e.getAttribute('href').split('#')[1]))) { await page.goto(`${site}app/#${to}`); await expect(page.locator(`#row-${to.slice(6)}`)).toHaveAttribute('aria-expanded', 'true'); await expect(page.locator('.pane')).toBeVisible(); await fits(page, `${l} ${to}`); }
  }
  await page.goto(site + 'app/#study'); await expect(page.locator('#gtabs [aria-current=page]')).toHaveText('إقامة'); await expect(page.locator('#hv-study')).toBeVisible(); await expect(page.locator('#hv-living')).toBeVisible(); await page.selectOption('#lang', 'en'); await expect(page.locator('#gtabs [aria-current=page]')).toHaveText('Live'); await expect(page.locator('#hv-study button[id^=row-]')).toHaveCount(5); await page.locator('#find').fill('goshiwon'); await expect(page.locator('#fout')).toContainText('A room for students');
});
test('the new living guides, restaurant cards and preparation steps open and fit in every language', async ({ page, site }) => {
  test.setTimeout(60000);
  for (const l of LANGS) {
    await page.goto(site + (l === 'en' ? '' : l + '/')); await fits(page, `${l} homepage`);
    for (const id of ['scam', 'utility', 'leave']) { await page.goto(`${site}app/#living-${id}`); await expect(page.locator(`#row-${id}`)).toHaveAttribute('aria-expanded', 'true'); await fits(page, `${l} ${id}`); }
    await page.goto(site + 'app/#cards'); await expect(page.locator('#show-c9')).toBeVisible(); await expect(page.locator('#hv-cards .show')).toHaveCount(9); await fits(page, `${l} cards`);
    await page.goto(site + 'app/#prep'); await expect(page.locator('#hv-prep ul.prep > li')).toHaveCount(10); await fits(page, `${l} prep`);
  }
  await page.selectOption('#lang', 'en'); await page.goto(site + 'app/#living-scam'); for (const n of ['1394', '112', '1332']) await expect(page.locator(`.pane a[href="tel:${n}"]`).first()).toBeVisible();
  await page.locator('.pane button', { hasText: 'Is this a scam?' }).click(); await expect(page.locator('#flag0')).toBeVisible();
  await page.goto(site + 'app/#help'); await page.locator('#find').fill('unpaid electricity bill'); await expect(page.locator('#fout')).toContainText('Bills: power, gas, water, internet');
});
test('disaster alerts and first things at home: open in every language, with official pages and call buttons', async ({ page, site }) => {
  test.setTimeout(60000);
  for (const l of LANGS) {
    await page.goto(site + (l === 'en' ? '' : l + '/'));
    for (const to of ['need-disaster', 'living-movein']) { const link = page.locator(`#need a[href$="#${to}"]`); await page.locator('#need details', { has: page.locator(`a[href$="#${to}"]`) }).locator('summary').click(); await expect(link).toBeVisible(); }
    await page.goto(`${site}app/#need-disaster`); await expect(page.locator('#row-disaster')).toHaveAttribute('aria-expanded', 'true'); await expect(page.locator('.pane .src a').first()).toHaveAttribute('href', /^https:/); await expect(page.locator('.pane a[href="tel:119"]').first()).toBeVisible(); await fits(page, `${l} need-disaster`);
    await page.goto(`${site}app/#living-movein`); await expect(page.locator('#row-movein')).toHaveAttribute('aria-expanded', 'true'); await expect(page.locator('.pane .src a').first()).toHaveAttribute('href', /^https:/); await expect(page.locator('.pane a[href="https://www.juso.go.kr"]').first()).toBeVisible(); await fits(page, `${l} living-movein`);
  }
});
test('the first 30 days: ticks stay on the phone, and the way there and back is short, in every language', async ({ page, site, server }) => {
  test.setTimeout(60000);
  for (const l of LANGS) {
    await page.goto(site + (l === 'en' ? '' : l + '/')); await page.locator('.go a').nth(1).click(); await expect(page.locator('#row-start')).toHaveAttribute('aria-expanded', 'true'); await expect(page.locator('.pane .prep li')).toHaveCount(13); await fits(page, `${l} first days`);
    for (const id of ['arc', 'home']) { await page.goto(`${site}app/#living-${id}`); await expect(page.locator(id === 'arc' ? '.pane .vs tr' : '.pane .prep li')).toHaveCount(7); await expect(page.locator('.pane .src a').first()).toHaveAttribute('href', /^https:/); await expect(page.locator('.pane .src + .note')).toHaveCount(/^(en|ko)$/.test(l) ? 0 : 1); await fits(page, `${l} ${id}`); }
  }
  await page.goto(site + 'app/#living-start'); await page.selectOption('#lang', 'en'); server.seen.length = 0; await page.locator('#t-a-sim').check(); await page.locator('label[for=t-b-bank]').click(); await expect(page.locator('.prepc.start small')).toHaveText('2 / 13'); expect(server.seen).toEqual([]);   // nothing is sent
  await page.reload(); await expect(page.locator('#t-a-sim')).toBeChecked(); await expect(page.locator('#t-b-bank')).toBeChecked(); await page.locator('#t-a-sim').uncheck(); await expect(page.locator('#hv-living .prepc.start small')).toHaveText('1 / 13');
  await page.locator('.tgo', { hasText: 'Bank and sending money' }).click(); await expect(page.locator('#row-money')).toHaveAttribute('aria-expanded', 'true'); await page.goto(site + 'app/#study'); await expect(page.locator('#hv-living .prepc.start')).toBeVisible(); await page.locator('#hv-living .prepc.start').click(); await expect(page.locator('#row-start')).toBeInViewport();
  await page.goto(site + 'app/#help'); await page.locator('#find').fill('checklist first week'); await expect(page.locator('#fout')).toContainText('First 7 days, first 30 days'); for (const n of ['119', '112', '1330', '1345']) await expect(page.locator(`#sos a[href="tel:${n}"]`)).toHaveCount(1);
});
test('everything to tap in the lists of the homepage is large enough for a thumb', async ({ page, site }) => {
  for (const l of ['', 'ko/', 'my/', 'ar/']) { await page.goto(site + l); await page.locator('#q3 summary').click(); await page.evaluate(() => document.querySelectorAll('.six details').forEach(d => { d.removeAttribute('name'); d.open = true; })); const small = await page.locator('[data-k=wrong], .sos a, .go a, .six summary, .six a, .first a, .joinrow a, .joinrow button').evaluateAll(a => a.map(e => [e.textContent.trim(), Math.round(e.getBoundingClientRect().height)]).filter(x => x[1] < 44)); expect(small, l).toEqual([]); }
});
test('the map of Korea: a region, a town and a map app lead to the right address, in every language', async ({ page, site, server }) => {
  test.setTimeout(60000); const first = page.locator('#hv-map .near a').first(), decoded = async l => decodeURIComponent(await l.getAttribute('href'));
  for (const l of LANGS) {
    await page.goto(site + (l === 'en' ? '' : l + '/')); await expect(page.locator('#kmap .kmap text')).toHaveCount(19); await fits(page, `${l} homepage map`); await page.locator('#kmap a[href$="#map-Busan"] path').click();
    await expect(page.locator('#mregion')).toBeInViewport(); await expect(page.locator('#mreg')).toHaveValue('Busan'); await expect(page.locator('#hv-map .eats li')).toHaveCount(5); expect(await decoded(first)).toBe('https://map.naver.com/p/search/부산 주민센터'); await fits(page, `${l} map`);
  }
  await page.selectOption('#lang', 'en'); server.seen.length = 0; await page.locator('#mtown').selectOption('해운대구'); expect(await decoded(first)).toBe('https://map.naver.com/p/search/부산 해운대구 주민센터');
  await page.locator('.mapapp button', { hasText: 'KakaoMap' }).click(); expect(await decoded(first)).toBe('https://map.kakao.com/link/search/부산 해운대구 주민센터'); await page.locator('.mapapp button', { hasText: 'TMAP' }).click(); expect(await decoded(first)).toBe('tmap://search?name=부산 해운대구 주민센터'); await expect(page.locator('#hv-map a', { hasText: 'Install TMAP' })).toHaveAttribute('href', /apps\.apple\.com|play\.google\.com/); expect(server.seen).toEqual([]);   // nothing about the reader is sent
  await page.locator('.mapapp button', { hasText: 'KakaoMap' }).click(); await page.reload(); await expect(page.locator('.mapapp [aria-pressed=true]')).toHaveText('KakaoMap'); await page.locator('.kmap a[href="#map-Jeju"] path').first().click(); await expect(page.locator('#mregion')).toContainText('Jeju'); await page.goBack(); await expect(page.locator('#mregion')).toContainText('Busan');
  await page.locator('#mreg').selectOption('Gwangju'); await expect(page.locator('#mtown option')).toHaveCount(6); await page.locator('#mreg').selectOption('Jeonnam'); await expect(page.locator('#mtown option')).toHaveCount(23); await page.locator('#mreg').selectOption(''); await expect(page).toHaveURL(/#map$/); expect(await decoded(first)).toBe('https://map.kakao.com/link/search/주민센터');
  await page.goto(site + 'app/#eat'); expect(await decoded(page.locator('#hv-eat .eats a').first())).toMatch(/^https:\/\/map\.kakao\.com\/link\/search\//); await page.goto(site + 'app/#help'); await page.locator('#find').fill('bulguksa'); await page.locator('#fout button').first().click(); await expect(page.locator('#mregion')).toContainText('Gyeongbuk');
});
test('the old cheat sheet address opens the page, and a wrong translation can be reported', async ({ page, site }) => {
  await page.goto(site + 'cheatsheet.html'); await expect(page).toHaveURL(/\/cheatsheet\/$/); await expect(page.locator('#go')).toBeVisible();
  await page.goto(site + '#q3'); await page.locator('#q3 a[href="#contact"]').click(); await expect(page.locator('#contact')).toBeInViewport(); await expect(page.locator('#contact .contact')).toHaveText(/@/); await expect(page.locator('#reply')).toHaveText('Write in any language. We reply in your language within 24 hours.');
});
test('the examples in the search box find a guide in every language', async ({ page, site }) => {
  test.setTimeout(60000);
  for (const l of LANGS) for (const n of [0, 1]) {
    await page.goto(site + (l === 'en' ? '' : l + '/')); const box = page.locator('#ask input'), q = (await box.getAttribute('placeholder')).replace('…', '').split(/km|th/.test(l) ? / / : /, |[、،]\s?|၊ /)[n]; if (!q) continue;
    await box.fill(q); await box.press('Enter'); await expect(page.locator('#find')).toHaveValue(q); await expect(page.locator('#fout li button').first(), `${l}: ${q}`).toBeVisible();
  }
});
test('a phone number in the text can be tapped to call, in every language', async ({ page, site }) => {
  test.setTimeout(60000);
  const left = root => page.locator(root).evaluate(r => { const out = [], w = document.createTreeWalker(r, 4); while (w.nextNode()) { const n = w.currentNode; if (n.parentElement.closest('a,button,summary,select,textarea,script,style,svg')) continue; for (const m of n.data.matchAll(/(?<![\w.,-])(?:11[24589]|1[23][0-9]|13[345]\d|1[568]\d\d-\d{4}|0\d{1,2}-\d{3,4}(?:-\d{4})?)(?![\w]|-\d|[.,]\d)/g)) out.push(n.data.slice(Math.max(0, m.index - 20), m.index + 20)); } return out; });
  const calls = async root => { const a = await page.locator(root + ' a.dial').evaluateAll(l => l.map(e => [e.textContent, e.getAttribute('href'), e.nextSibling?.textContent || ''])); for (const [n, to, next] of a) { expect(to).toBe('tel:' + n.replace(/-/g, '')); expect(next, `${n} is an amount, not a phone number`).not.toMatch(/^\s?(min|분|分|km|cm|원|won)/); } return a.map(x => x[0]).sort().join(' '); };
  for (const l of LANGS) { await page.goto(site + (l === 'en' ? '' : l + '/')); await expect(page.locator('#home a.dial').first()).toHaveAttribute('href', 'tel:1345'); expect(await left('body'), l).toEqual([]); await calls('body'); }
  const same = {}; for (const at of ['living-med', 'living-tax', 'living-pass', 'need-job', 'need-house', 'travel-taxi']) { await page.goto(`${site}app/#${at}`); for (const l of LANGS) { await page.selectOption('#lang', l); await expect(page.locator('html')).not.toHaveClass(/tl/); await expect(page.locator('.pane a.dial').first()).toBeVisible(); expect(await left('.pane'), `${at} ${l}`).toEqual([]); const c = await calls('.pane'); expect(same[at] ??= c, `${at} ${l}`).toBe(c); } }
  await page.goto(site + 'app/#living-med'); for (const b of await page.locator('.pane .say button').all()) expect((await b.boundingBox()).width).toBeGreaterThanOrEqual(44);
});
test('the homepage opens an answer by its address and by the link under the numbers', async ({ page, site }) => {
  await page.goto(site + '#q7'); await expect(page.locator('#q7 p')).toBeVisible(); await expect(page.locator('#q1 p')).toBeHidden(); await page.locator('#src').click(); await expect(page.locator('#q5 p')).toBeVisible();
  for (const l of ['ko', 'ar']) { await page.goto(site); await page.selectOption('#lang', l); await page.locator('#q1 summary').click(); await expect(page.locator('#q1 p')).toBeVisible(); await fits(page, 'home questions ' + l); }
});

test.describe('app', () => {
  for (const l of ['en', 'ko', 'ar']) for (const v of Object.keys(VIEWS)) test(`${l} ${v}: opens and fits the phone`, async ({ page, site }) => { await open(page, site, v, l); await expect(page.locator('#lang')).toHaveValue(l); await expect.poll(async () => (await page.locator(VIEWS[v]).innerText()).trim().length).toBeGreaterThan(20); if (v === 'join') await expect(page.locator('#j-google')).toBeVisible(); await fits(page, `${l} ${v}`); });
  for (const [at, links] of [['travel-entry', ['www.k-eta.go.kr', 'www.e-arrivalcard.go.kr']], ['living-study', ['www.topik.go.kr', 'www.studyinkorea.go.kr']], ['living-drive', ['www.safedriving.or.kr']], ['need-lost', ['minwon24.police.go.kr', 'www.hikorea.go.kr']], ['need-care', ['www.e-gen.or.kr']], ['need-job', ['labor.moel.go.kr', 'ai.moel.go.kr']], ['need-house', ['www.myhome.go.kr/hws/portal/cont/selectHouseMediationProcedures.do']]]) test(`${at}: opens by its address in every language and leads to the official pages`, async ({ page, site }) => {
    await page.goto(`${site}app/#${at}`); const row = page.locator('#row-' + at.split('-')[1]), pane = page.locator('.pane'), seen = new Set();
    for (const l of LANGS) { if (l !== 'en') await page.selectOption('#lang', l); await expect(page.locator('html')).toHaveAttribute('lang', { en: 'en', zh: 'zh-Hans', tw: 'zh-Hant' }[l] || l); await expect(page.locator('html')).not.toHaveClass(/tl/); await expect(row).toHaveAttribute('aria-expanded', 'true'); for (const h of links) await expect(pane.locator(`a.abtn[href="https://${h}"]`)).toBeVisible(); await fits(page, `${l} ${at}`); seen.add(await pane.innerText()); }
    expect(seen.size).toBe(LANGS.length);
  });
  test('words people use when something is wrong lead to the right guide', async ({ page, site }) => {
    for (const [l, list] of [['en', [['lost passport', 'lost'], ['lost wallet', 'lost'], ['pharmacy at night', 'care'], ['unpaid salary', 'job'], ['deposit not returned', 'house']]], ['ko', [['지갑 분실', 'lost'], ['임금체불', 'job'], ['심야약국', 'care'], ['보증금 집주인', 'house']]], ['vi', [['bị mất ví', 'lost'], ['nợ lương', 'job']]], ['ru', [['не платят', 'job']]]]) {
      await open(page, site, 'help'); await page.selectOption('#lang', l); await expect(page.locator('html')).toHaveAttribute('lang', l); await expect(page.locator('html')).not.toHaveClass(/tl/); for (const [q, id] of list) { await page.locator('#find').fill(q); const hit = page.locator('#fout li').first(); await expect(hit, `${l}: ${q}`).toBeVisible(); await quiet(page); await hit.locator('button').click(); await expect(page.locator('#row-' + id), `${l}: ${q}`).toHaveAttribute('aria-expanded', 'true'); await expect(page).toHaveURL(new RegExp(`#need-${id}$`)); }
    }
  });
  test('a Korean sentence can be shown in big letters, copied and closed, and the numbers can be called', async ({ page, site }) => {
    await page.goto(site + 'app/#need-lost'); await expect(page.locator('.pane a[href="tel:15771234"]')).toBeVisible(); const big = page.getByRole('button', { name: 'Show it big: 지갑을 잃어버렸어요.' }); await big.click();
    const card = page.getByRole('dialog'); await expect(card.locator('.msg')).toHaveText('지갑을 잃어버렸어요.'); await expect(card.getByRole('button', { name: 'Copy' })).toBeVisible(); await fits(page, 'big card'); await card.getByRole('button', { name: 'Close' }).click(); await expect(card).toHaveCount(0); await expect(big).toBeFocused();
    await page.locator('#gtabs button', { hasText: 'Live' }).click(); await expect(page.locator('#hv-need')).toBeHidden(); await expect(page.locator('#hv-living')).toBeVisible(); await expect(page.locator('#hv-study')).toBeVisible(); await expect(page.locator('#gtabs [aria-current=page]')).toHaveText('Live'); await page.locator('#gtabs button', { hasText: 'Help' }).click(); await expect(page.locator('#hv-need')).toBeVisible(); await expect(page.locator('#gtabs [aria-current=page]')).toHaveText('Help');
  });
  test('the notice about the closed arrival card site goes away by itself', async ({ page, context, site }) => {
    for (const [day, n] of [['2027-01-07T00:30:00+09:00', 1], ['2027-01-25T23:00:00+09:00', 1], ['2027-01-26T00:30:00+09:00', 0]]) { await context.clock.setFixedTime(new Date(day)); await page.goto('about:blank'); await page.goto(`${site}app/#travel-entry`); await expect(page.locator('#row-entry')).toHaveAttribute('aria-expanded', 'true'); await expect(page.locator('.pane').getByText('closed for maintenance')).toHaveCount(n); }
  });
  test('all languages load one after another', async ({ page, site }) => {
    await open(page, site, 'today'); const seen = new Set();
    for (const l of [...LANGS.slice(1), 'en']) { await page.selectOption('#lang', l); await expect(page.locator('html')).toHaveAttribute('lang', { en: 'en', zh: 'zh-Hans', tw: 'zh-Hant' }[l] || l); await expect(page.locator('html')).not.toHaveClass(/tl/); await quiet(page); seen.add(await page.locator('#nav').innerText()); await fits(page, l); }
    expect(seen.size).toBeGreaterThanOrEqual(13);
  });
  test('the weather is shown on its day, the day after, and never as today when it is old', async ({ page, context, site }) => {
    for (const days of [0, 1, 9]) { await context.clock.setFixedTime(new Date(+NOON + days * 864e5)); await page.goto('about:blank'); await open(page, site, 'today'); if (days < 3) await expect(page.locator('#wx')).toContainText(/−?\d+°/); else await expect(page.locator('#wx')).not.toContainText(/Today\s*−?\d+°/); }
  });
  test('the app opens even when what the phone saved is broken, and good notes stay', async ({ page, site }) => {
    const good = { id: 1, at: 1798000000000, q: 'Q', text: 'my good note' };
    for (const saved of ['{{{', 'null', '7', '[1]', ...['notes', 'stars', 'steps', 'town', 'air', 'rail', 'badge', 'cd'].flatMap(k => [5, 'x', [null], [1, 'a'], {}].map(v => JSON.stringify({ lang: 'en', [k]: v }))), JSON.stringify({ lang: 'en', notes: [null, 1, { text: 'no date' }, good] })]) {
      await page.goto(site + 'privacy.html'); await page.evaluate(v => localStorage.setItem('our-haru-v1', v), saved); await page.goto(site + 'app/'); await expect(page.locator('#quick'), saved).toBeVisible();
    }
    await expect(page.locator('#notes')).toContainText('my good note'); await expect(page.locator('#notes li')).toHaveCount(1);
  });
  test('the translator offers Khmer, Burmese and other languages of people in Korea, and sends the right one', async ({ page, context, site }) => {
    await open(page, site, 'words'); const more = page.locator('#trmore'), gone = []; await context.route('https://translate.google.com/**', r => { gone.push(new URL(r.request().url()).searchParams.get('tl')); return r.fulfill({ body: 'ok' }); });
    for (const l of ['km', 'my', 'si', 'bn', 'lo', 'ur', 'hi', 'kk', 'ky', 'fr', 'de', 'es', 'pt', 'ms']) await expect(more.locator(`option[value="${l}"]`)).toHaveCount(1);
    for (const l of ['km', 'ur', 'es']) { await more.selectOption(l); await expect(page.locator('#trto button[aria-pressed="true"]')).toHaveCount(1); await page.locator('#trin').fill('안녕하세요'); const [tab] = await Promise.all([page.waitForEvent('popup'), page.locator('#trgo').click()]); await tab.waitForLoadState(); await tab.close(); expect(gone.at(-1)).toBe(l); }
    await page.reload(); await expect(page.locator('#trto button[aria-pressed="true"]')).toHaveText('Español'); await fits(page, 'translator');
  });
  test('odd and very long words in the search do no harm', async ({ page, site }) => {
    await open(page, site, 'today'); await page.evaluate(() => { location.hash = 'trash'; }); await expect(page.locator('#hv-trash')).toBeVisible(); const boxes = page.locator('#hv-trash input:visible, #hv-trash select:visible'); expect(await boxes.count()).toBeGreaterThan(0);
    const box = page.locator('#tsearch'); for (const x of ['<img src=x onerror=alert(1)>', '가'.repeat(5000), '\\', '   ', '🙂🙂', "'; --"]) { await box.fill(x); await fits(page, 'search'); } await expect(page.locator('img[src="x"]')).toHaveCount(0); await box.fill(''); await expect(page.locator('#hv-trash')).toBeVisible();
  });
});

test('IN-K can be put on the home screen: the phone\'s own window when there is one, the two taps when not, and no offer once it is there', async ({ page, site }) => {
  const asked = () => page.evaluate(() => { const e = new Event('beforeinstallprompt'); window.__asked = 0; e.prompt = async () => { window.__asked++; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); dispatchEvent(e); });
  const row = page.locator('#sets li button').first(), how = page.locator('#howin');
  await page.goto(site + 'app/#haru'); await expect(row).toContainText('home screen'); await expect(how).toBeEmpty();
  await asked(); await row.click(); await expect.poll(() => page.evaluate(() => window.__asked)).toBe(1); await expect(how).toBeEmpty();   // Android: its own window, once
  await row.click(); await expect(how).toContainText('Add to Home screen');                                                                 // after that, the steps
  for (const [l, word] of [['ko', '홈 화면에 추가'], ['ar', 'الشاشة الرئيسية']]) { await page.selectOption('#lang', l); await expect(row).toContainText(l === 'ko' ? '홈 화면' : 'الرئيسية'); await row.click(); await expect(how).toContainText(word); await fits(page, `${l} home screen`); }
  await page.addInitScript(() => Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1' }));
  await page.evaluate(() => localStorage.clear()); await page.reload(); await row.click(); await expect(how).toContainText('Safari');  // iPhone: Share, then Add to Home Screen
  await page.addInitScript(() => { const m = matchMedia; window.matchMedia = q => q.includes('standalone') ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : m(q); });
  await page.reload(); await expect(page.locator('#sets li').first()).not.toContainText('home screen'); await expect(page.locator('#sets li').first()).toContainText('badge');   // opened from the home screen: no offer
});

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' });
  test('works without internet after the first visit', async ({ page, context, site }) => {
    await open(page, site, 'today'); await page.evaluate(() => navigator.serviceWorker.ready); await expect.poll(() => page.evaluate(async () => { const c = await caches.open((await caches.keys())[0] || 'none'), k = (await c.keys()).map(r => new URL(r.url).pathname.slice(1)); return ['app/', 'app/app.js', 'app/weather.json', 'config.js'].filter(x => !k.includes(x)); })).toEqual([]);
    await context.setOffline(true); await page.reload(); await expect(page.locator('#quick')).toBeVisible(); await expect(page.locator('#wx')).toContainText(/°/); await context.setOffline(false);
  });
});

test.describe('joining', () => {
  const begin = async (page, site, o) => { const sent = await login(page, o); await open(page, site, 'join'); await expect(page.locator('#j-google')).toBeVisible(); return sent; };
  test('no box is ticked beforehand, and the promises are needed', async ({ page, site }) => {
    await begin(page, site); for (const id of ['#j-age', '#j-rules', '#j-mail']) await expect(page.locator(id)).not.toBeChecked(); await page.click('#j-google'); await expect(page.locator('#toast')).toContainText('tick both promises'); await expect(page.locator('#j-google')).toBeVisible();
  });
  const member = async page => { await page.check('#j-age'); await page.check('#j-rules'); await page.click('#j-google'); await expect(page.locator('#cbody')).toContainText('mina@example.com'); await page.getByRole('button', { name: 'I am visiting, or planning to' }).click(); };
  const finish = async page => { await page.getByRole('button', { name: 'Finish' }).click(); await expect(page.locator('#cbody')).toContainText('Welcome to IN-K!'); };
  test('joining works without agreeing to e-mails, and none is asked for', async ({ page, site }) => {
    const sent = await begin(page, site); await member(page); await finish(page); await expect(page.locator('#mailbox')).toContainText('I agree. Turn on emails'); expect(sent.filter(a => a === 'on')).toEqual([]);
  });
  test('e-mails start only after the box is ticked, and stop with one tap', async ({ page, site }) => {
    const sent = await begin(page, site); await member(page); await page.check('#j-mail'); await finish(page); await expect(page.locator('#mailbox')).toContainText('IN-K emails are on.'); expect(sent.filter(a => a === 'on')).toHaveLength(1);
    await page.getByRole('button', { name: 'Turn off emails' }).click(); await expect(page.locator('#mailbox')).toContainText('I agree. Turn on emails'); expect(sent.at(-1)).toBe('off');
  });
  test('when the mail service is down, joining still works and nothing is claimed', async ({ page, site }) => {
    await begin(page, site, { mail: 'down' }); await member(page); await page.check('#j-mail'); await finish(page); await expect(page.locator('#toast')).toContainText('That did not work'); await expect(page.locator('#mailbox')).toContainText('I agree. Turn on emails');
  });
  test('closing the Google window halfway changes nothing, and trying twice works', async ({ page, site }) => {
    await begin(page, site); await page.check('#j-age'); await page.check('#j-rules'); await page.evaluate(() => { window.__refuse = 'auth/popup-closed-by-user'; }); await page.click('#j-google'); await expect(page.locator('#j-google')).toBeVisible(); await expect(page.locator('#j-age')).toBeChecked();
    await page.evaluate(() => { window.__refuse = ''; }); await page.click('#j-google'); await expect(page.locator('#cbody')).toContainText('mina@example.com');
  });
  test('leaving asks once more, then deletes the account', async ({ page, site }) => {
    await begin(page, site); await page.check('#j-age'); await page.check('#j-rules'); await page.click('#j-google'); await page.getByRole('button', { name: 'Leave IN-K' }).click(); expect(await page.evaluate(() => window.__deleted)).toBe(0); await page.getByRole('button', { name: 'Press again to delete your account' }).click(); await expect(page.locator('#j-google')).toBeVisible(); expect(await page.evaluate(() => window.__deleted)).toBe(1);
  });
  test('after joining, the PDF button is there in the app and on the homepage, and it downloads the PDF', async ({ page, site }) => {
    await begin(page, site); await member(page); await finish(page); const file = 'Korea_Travel_Survival_CheatSheet_2027.pdf';
    const inApp = page.locator('#cbody a.sheet[download]'); await expect(inApp).toBeVisible(); let got = page.waitForEvent('download'); await inApp.click(); expect((await got).suggestedFilename()).toBe(file);
    await page.goto(site); const home = page.locator('#getpdf'); await expect(home).toHaveText('Download the PDF'); got = page.waitForEvent('download'); await home.click(); const d = await got; expect(d.suggestedFilename()).toBe(file); expect(await d.failure()).toBeNull();
  });
  test('the cheat sheet page: both boxes needed, e-mails optional, then the PDF', async ({ page, site }) => {
    const sent = await login(page); await page.goto(site + 'cheatsheet/'); await expect(page.locator('#mailrow')).toBeVisible(); await expect(page.locator('#mail')).not.toBeChecked(); await page.click('#go'); await expect(page.locator('#err')).toContainText('tick both boxes'); await page.check('#age'); await page.check('#ok');
    const got = page.waitForEvent('download'); await page.click('#go'); expect((await got).suggestedFilename()).toBe('Korea_Travel_Survival_CheatSheet_2027.pdf'); await expect(page.locator('#box')).toContainText('You are in.'); expect(sent.filter(a => a === 'on')).toEqual([]);
  });
});

test('with the login switched off, the PDF page says so and the app stays open', async ({ page, site }) => {
  await page.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: "window.INK_CONFIG = { firebase: { apiKey: '' }, contact: '', operator: 'Munger' };" }));
  await page.goto(site + 'cheatsheet/'); await expect(page.locator('#go')).toBeDisabled(); await expect(page.locator('#box')).toContainText('Joining is closed for a moment'); await fits(page, 'cheat sheet'); await page.locator('#box').getByRole('link', { name: 'open the app' }).click(); await expect(page.locator('#quick')).toBeVisible();
});
test('the other pages open and fit the phone', async ({ page, site }) => {
  for (const p of ['cheatsheet/', 'privacy.html', '404.html']) { await page.goto(site + p); await expect(page.locator('body')).toHaveText(/\S{3}/); await fits(page, p); }
  await page.goto(site + 'prep/'); await expect(page).toHaveURL(/app\/#prep/); await expect(page.locator('#help')).toBeVisible();
  await page.goto(site + 'essentials/'); await expect(page).toHaveURL(/app\/#living-essentials/); await expect(page.locator('#row-essentials')).toHaveAttribute('aria-expanded', 'true');
});

const sameMonth = n => new Date(+NOON + 324e5).toISOString().slice(0, 7) === new Date(+NOON + 324e5 + n * 864e5).toISOString().slice(0, 7);
test.describe('counting visitors', () => {
  const HOST = 'https://script.google.com/macros/s/TEST/exec';
  // One second on the page takes no time here. `ticks` counts the seconds since visit.js was ready (it runs before DOMContentLoaded), not since the page began: on a busy computer the file is late.
  // `asked` is how many visits are still on their way. Only when both are settled may a check look at the result or open the next page.
  async function counter(page, { visits = HOST, quick = true, more = '' } = {}) {
    const sent = []; await settings(page, { visits }); await page.route('https://script.google.com/**', r => { sent.push(JSON.parse(r.request().postData())); return r.fulfill({ body: 'ok' }); });
    if (quick) await page.addInitScript(`window.__countMe = true; window.__ticks = window.__asked = 0; { const every = setInterval, send = fetch; window.setInterval = (f, ms, ...x) => every(f, ms === 1000 ? 5 : ms, ...x); addEventListener('DOMContentLoaded', () => setInterval(() => window.__ticks++, 1000));
      window.fetch = (u, o) => { if (!String(u).startsWith('https://script.google.com/')) return send(u, o); window.__asked++; return send(u, o).finally(() => window.__asked--); }; } ${more}`);
    return sent;
  }
  const on = async (page, where) => { await page.goto(where); await expect.poll(() => page.evaluate(() => window.__ticks > 12 && window.__asked === 0)).toBe(true); };
  test('one person is one person: once a day, and the homepage and the app are told apart', async ({ page, site, context }) => {
    const sent = await counter(page); await on(page, site + 'ko/'); await on(page, site); await on(page, site + 'app/'); await on(page, site + 'app/#trash');
    expect(sent).toEqual([{ w: 'home', l: 'ko', d: 1, n: 1, m: 1 }, { w: 'app', l: expect.any(String) }]);
    await context.clock.setFixedTime(new Date(+NOON + 864e5)); await on(page, site + 'app/'); expect(sent.slice(2)).toEqual([{ w: 'app', l: expect.any(String), d: 1, r: 1, ...(sameMonth(1) ? { b: 1 } : { m: 1 }) }]);
  });
  test('the affiliate page opens from Today, and is counted as its own part', async ({ page, site }) => {
    const sent = await counter(page);
    await on(page, site + 'app/'); expect(sent).toEqual([{ w: 'app', l: expect.any(String), d: 1, n: 1, m: 1 }]);
    const ess = page.locator('#quick #essg'); await expect(ess).toHaveText('First home essentials: what to buy'); await ess.click();
    await expect(page).toHaveURL(/app\/#living-essentials$/); await expect(page.locator('#row-essentials')).toHaveAttribute('aria-expanded', 'true'); await expect(page.locator('.pane')).toContainText('쿠팡 파트너스 활동의 일환');
    await expect.poll(() => sent.length).toBe(2); expect(sent[1]).toEqual({ w: 'ess', l: expect.any(String) });
    await on(page, site + 'app/#living-essentials'); expect(sent.length).toBe(2);   // once a day for the same part
  });
  test('nothing is counted without an address, for robots, or when the browser says no', async ({ browser, site }) => {
    for (const how of [{ visits: '' }, { visits: 'https://example.com/x' }, { quick: false }, { more: "Object.defineProperty(navigator, 'globalPrivacyControl', { value: true });" }, { more: "Object.defineProperty(navigator, 'doNotTrack', { value: '1' });" }, { more: "Storage.prototype.setItem = () => { throw new Error('private window'); };" }]) {
      const page = await (await browser.newContext()).newPage(), sent = await counter(page, how); if (how.quick === false) { await page.goto(site); await expect(page.locator('h1')).toBeVisible(); expect(await page.evaluate(() => navigator.webdriver)).toBe(true); } else await on(page, site); expect(sent, JSON.stringify(how)).toEqual([]); await page.context().close();
    }
  });
  test('without internet the visit is counted the next time', async ({ page, site }) => {
    const sent = await counter(page); await page.route('https://script.google.com/**', r => r.abort()); await on(page, site); await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('ink-visit')).day)).toBeUndefined();
    await page.unroute('https://script.google.com/**'); await page.route('https://script.google.com/**', r => { sent.push(JSON.parse(r.request().postData())); return r.fulfill({ body: 'ok' }); }); await on(page, site); expect(sent).toEqual([{ w: 'home', l: 'en', d: 1, n: 1, m: 1 }]);
  });
  test('the privacy page explains it, and one tap stops it', async ({ page, site }) => {
    const sent = await counter(page); await page.goto(site + 'privacy.html'); const no = page.getByRole('button', { name: 'Do not count this browser' }); await no.click(); await expect(page.getByRole('button', { name: /not counted/ })).toBeVisible(); await expect(page.getByRole('button', { name: /다시 세기/ })).toBeVisible(); await fits(page, 'privacy');
    await on(page, site); expect(sent).toEqual([]); await on(page, site + '?count'); expect(sent.length).toBe(1);
  });
});

// The map companies are not asked here: small stand-ins note where the map was put. What the real maps look like is seen on the live site, with the operator's own keys.
const SDK = {
  naver: [/oapi\.map\.naver\.com/, `window.naver = { maps: { LatLng: function (a, b) { this.at = [a, b]; }, Map: function (box, o) { window.made = ['naver', ...o.center.at, o.zoom]; } } };`],
  kakao: [/dapi\.kakao\.com/, `window.kakao = { maps: { load: f => f(), LatLng: function (a, b) { this.at = [a, b]; }, ZoomControl: function () {}, ControlPosition: { RIGHT: 1 }, Map: function (box, o) { window.made = ['kakao', ...o.center.at, o.level]; this.addControl = () => {}; } } };`],
  tmap: [/apis\.openapi\.sk\.com/, `document.write('<script>window.Tmapv3 = { LatLng: function (a, b) { this.at = [a, b]; }, Map: function (id, o) { window.made = ["tmap", ...o.center.at, o.zoom]; } };<\\/script>');`]
};
const mapStands = async page => { const asked = []; for (const k in SDK) await page.route(SDK[k][0], r => { asked.push(r.request().url()); return r.fulfill({ contentType: 'text/javascript', body: SDK[k][1] }); }); return asked; };
const MAPKEYS = { naver: 'testnaver1', kakao: 'testkakao1', tmap: 'testtmap1' };

// The open map: the drawing library and its map data are stand-ins too. They keep what our page asked for: which names, which places, where the map starts
const OPENMAP = { version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', sources: { openmaptiles: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } }, layers: [{ id: 'water', type: 'fill', source: 'openmaptiles', 'source-layer': 'water' },
  ...[['water_name_point_label', 'water_name'], ['water_name_line_label', 'water_name'], ['poi_r1', 'poi'], ['label_town', 'place'], ['label_state', 'place'], ['label_city', 'place'], ['label_country_1', 'place']].map(([id, from]) => ({ id, type: 'symbol', source: 'openmaptiles', 'source-layer': from, filter: ['==', ['get', 'class'], 'x'], layout: { 'text-field': ['coalesce', ['get', 'name_en'], ['get', 'name']] } }))] };
const openStand = async page => { const asked = []; await page.route('https://tiles.openfreemap.org/**', r => { asked.push(r.request().url()); return r.fulfill({ json: OPENMAP, headers: { 'access-control-allow-origin': '*' } }); });
  await page.route('**/map/lib/maplibre-gl.mjs', r => r.fulfill({ contentType: 'text/javascript', body: `export class NavigationControl {} export class Map { constructor(o) { window.made = { ...o, container: 0 }; this.touchZoomRotate = { disableRotation() {} }; } addControl() {} on() {} }` })); return asked; };
const openFrame = page => page.frame({ url: u => u.search.includes('m=open') })?.evaluate(() => window.made).catch(() => null);

test('the map inside the page speaks the reader\'s language, needs no key, and loads only after a tap', async ({ page, site }) => {
  const asked = await openStand(page), others = await mapStands(page); await page.goto(site); const box = page.locator('#live'), b = box.getByRole('button'); await expect(b).toHaveText(['In my language']); await expect(box.locator('iframe')).toHaveCount(0); expect(asked).toEqual([]);
  await b.click(); await expect(b).toHaveAttribute('aria-pressed', 'true'); await expect.poll(() => openFrame(page)).toBeTruthy(); let m = await openFrame(page); expect(m.bounds).toBeTruthy(); await expect(box.locator('iframe')).toHaveAttribute('title', 'Map of Korea'); await fits(page, 'the homepage with the open map');
  for (const [l, tile, seoul, dokdo] of [['ko', 'name:ko', '서울', '독도'], ['ja', 'name:ja', 'ソウル', '独島'], ['tw', 'name:zh-Hant', '首爾', '獨島'], ['th', 'name:th', 'โซล', 'ทกโด'], ['my', 'name:en', 'ဆိုးလ်', 'ဒုတ်ဒို'], ['ar', 'name:ar', 'سيول', 'دوكدو'], ['vi', 'name:vi', 'Seoul', 'Dokdo']]) {
    await page.goto(`${site}map/?m=open&at=Busan&l=${l}`); await page.waitForFunction(() => window.made); m = await page.evaluate(() => window.made); expect(m.center).toEqual([129.0756, 35.1796]); expect(m.zoom).toBe(10); const s = m.style;
    const names = s.sources.ink.data.features.map(f => f.properties.n); expect(names, l).toContain(seoul); expect(names, l).toContain(dokdo); expect(names).toHaveLength(20); expect(s.glyphs).toBeUndefined();
    expect(s.layers.map(x => x.id)).toEqual(['water', 'water_name_line_label', 'poi_r1', 'label_town', 'label_city', 'ink', 'ink-sea']);   // no country names, no names of seas, and our own regions instead of the map's
    for (const x of s.layers.filter(x => /^(poi|label)/.test(x.id))) expect(x.layout['text-field'][1], l).toEqual(['get', tile]); expect(JSON.stringify(s.layers.find(x => x.id === 'label_town').filter)).toContain('독도');
  }
  expect(others).toEqual([]); await expect(page.locator('#no')).toBeHidden();
  await page.route('https://tiles.openfreemap.org/**', r => r.abort()); await page.goto(site + 'map/?m=open&l=en'); await expect(page.getByRole('link', { name: 'OpenStreetMap' })).toHaveAttribute('href', /^https:\/\/www\.openstreetmap\.org\/#map=/);   // no internet, or the map service is down
});

test('places to see have a name in the reader\'s language, with the English and Korean names of the signs', async ({ page, site }) => {
  for (const [l, name, en] of [['th', 'พระราชวังคยองบกกุง', 1], ['ru', 'Дворец Кёнбоккун', 1], ['vi', 'Cung Gyeongbokgung', 1], ['en', 'Gyeongbokgung Palace', 0], ['ko', '경복궁', 0]]) {
    await page.goto(site + 'app/#map-Seoul'); await page.selectOption('#lang', l); const li = page.locator('#hv-map .eats li').first(); await expect(li.locator('b')).toHaveText(name); await expect(li.locator('.enname')).toHaveCount(en); await expect(li.locator('.ko')).toHaveCount(l === 'ko' ? 0 : 1); await fits(page, l + ' places to see');
  }
});

test('with the keys, the maps of NAVER, Kakao and TMAP open inside the homepage, and only after a tap', async ({ page, site }) => {
  await settings(page, { notice: {}, sns: {}, partners: {}, maps: MAPKEYS }); const asked = await mapStands(page); await page.goto(site + 'ko/'); const box = page.locator('#live'); await expect(box).toBeVisible(); await expect(box.getByRole('button')).toHaveText(['내 언어로', 'NAVER', 'Kakao', 'TMAP']); await expect(box.locator('iframe')).toHaveCount(0); expect(asked).toEqual([]);
  for (const [name, made, language] of [['NAVER', ['naver', 36.2, 127.9, 7], 'language=ko'], ['Kakao', ['kakao', 36.2, 127.9, 13], ''], ['TMAP', ['tmap', 36.2, 127.9, 7], '']]) {
    const b = box.getByRole('button', { name }); await b.click(); await expect(b).toHaveAttribute('aria-pressed', 'true'); const kind = made[0];
    await expect.poll(() => page.frame({ url: u => u.search.includes('m=' + kind) })?.evaluate(() => window.made).catch(() => null)).toEqual(made); expect(asked.at(-1)).toContain(MAPKEYS[kind]); expect(asked.at(-1)).toContain(language);
  }
  await fits(page, 'the homepage with a map');
});

test('the real map in the app opens at the chosen region, and a map that does not come leaves a way out', async ({ page, site }) => {
  await settings(page, { notice: {}, sns: {}, partners: {}, maps: { ...MAPKEYS, tmap: '' } }); const asked = await mapStands(page); await page.goto(site + 'app/#map-Busan'); const live = page.locator('.livemap'); await expect(live.getByRole('button')).toHaveText(['In my language', 'Naver Map', 'KakaoMap']); await live.getByRole('button', { name: 'Naver Map' }).click();
  const at = kind => page.frame({ url: u => u.search.includes('m=' + kind) }); await expect.poll(() => at('naver')?.evaluate(() => window.made).catch(() => null)).toEqual(['naver', 35.1796, 129.0756, 11]); expect(asked[0]).toContain('language=en'); await fits(page, 'the app with a map');
  await page.unroute(SDK.kakao[0]); await page.route(SDK.kakao[0], r => r.abort()); await live.getByRole('button', { name: 'KakaoMap' }).click(); const out = page.frameLocator('iframe.live').getByRole('link', { name: 'KakaoMap' }); await expect(out).toBeVisible(); await expect(out).toHaveAttribute('href', 'https://map.kakao.com/');
});

test('the app opens without waiting for its letters: a font service that never answers does not hold the screen, and the fonts are used when they come', async ({ page, site }) => {
  const held = []; let hold = true; await page.route('**/_fonts/**', r => hold ? void held.push(r) : r.fulfill({ contentType: 'text/css', body: '' }));
  await page.goto(`${site}app/`, { waitUntil: 'commit' }); await expect(page.locator('#quick')).toBeVisible(); await expect.poll(() => held.length, { message: 'the app did ask for its fonts' }).toBeGreaterThan(0);
  hold = false; for (const r of held) await r.fulfill({ contentType: 'text/css', body: '' }); await expect(page.locator('head link[href*="Song+Myung"]')).toHaveJSProperty('media', 'all');
});
test('without internet the app says what still works, and says nothing when it is back', async ({ page, site, context }) => {
  await page.goto(site + 'app/'); const p = page.locator('#off'); await expect(p).toBeHidden(); await context.setOffline(true); await expect(p).toBeVisible(); await expect(p).toContainText('offline'); await fits(page, 'the offline line'); await page.selectOption('#lang', 'ko'); await expect(p).toContainText('인터넷'); await context.setOffline(false); await expect(p).toBeHidden();
});

test('the questions under the guidelines open the introduction with that question in it', async ({ page, site }) => {
  await settings(page, { group: 'https://www.facebook.com/groups/example', notice: {}, sns: {}, partners: {}, maps: {} }); await page.goto(site + 'app/#group'); const q = page.locator('.starts button').first(), words = await q.textContent(); await q.click(); await expect(page.locator('#cbody textarea').first()).toHaveValue(words);
});

test('search: everyday words lead to the guide that answers them, in three languages', async ({ page, site }) => {
  for (const [lang, word, want] of [['en', 'visa extension', '#living-arc'], ['en', 'dentist', '#living-med'], ['en', 'earthquake', '#need-disaster'], ['en', 'boiler', '#living-buttons'], ['en', 'water leak', '#cards-home'], ['ko', '비자 연장', '#living-arc'], ['vi', 'nha sĩ', '#living-med'], ['en', 'cannabis', '#travel-rules'], ['en', 'drone', '#travel-rules'], ['en', 'stalking', '#need-safe'], ['en', 'vaccine', '#living-kids'], ['ko', '벌금', '#travel-rules'], ['ko', '가정폭력', '#need-safe'], ['ko', '예방접종', '#living-kids'], ['ru', 'школа', '#living-kids'], ['my', 'ကာကွယ်ဆေး', '#living-kids'], ['en', 'forbidden', '#travel-rules'], ['en', 'typhoon', '#need-disaster'], ['ko', '태풍', '#need-disaster'], ['vi', 'bão', '#need-disaster'], ['en', 'overstay', '#living-arc'], ['en', 'mental health', '#need-safe'], ['ko', '불법체류', '#living-arc']]) {
    await page.goto(`${site}app/#today`); await page.evaluate(l => { const s = document.querySelector('#lang, header select'); s.value = l; s.dispatchEvent(new Event('change', { bubbles: true })); }, lang);
    await expect(page.locator('html')).toHaveAttribute('lang', new RegExp(`^${lang}`)); await page.goto(`${site}app/#find/${encodeURIComponent(word)}`);
    await page.locator('#fout .hits button').first().click(); await expect.poll(() => page.evaluate(() => location.hash), { message: `${lang}: ${word}` }).toContain(want.split('-')[1]);
  }
});

test('inside the Android app the page does not offer to install itself again', async ({ browser, site }) => {
  for (const [agent, count] of [['Mozilla/5.0 (Linux; Android 16; wv) Chrome/143.0.0.0 Mobile Safari/537.36 INKAndroidApp/1.0.0', 0], ['Mozilla/5.0 (Linux; Android 16) Chrome/143.0.0.0 Mobile Safari/537.36', 1]]) {
    const c = await browser.newContext({ userAgent: agent, viewport: { width: 360, height: 740 } }), p = await c.newPage(); await p.goto(`${site}app/#haru`);
    await expect(p.locator('#sets')).toContainText('My badge'); await expect(p.locator('#sets li', { hasText: 'home screen' })).toHaveCount(count); await c.close();
  }
});

test('the first screen: language, help numbers and six situations, before any scrolling, and every guide of the app once', async ({ page, site }) => {
  test.setTimeout(90000); await page.setViewportSize({ width: 360, height: 740 }); await page.goto(site + 'app/#today');
  const guides = (await import('./cards.mjs')).cards().map(c => c.id); expect(guides.length).toBeGreaterThan(40);
  for (const l of LANGS) {
    await page.goto(site + (l === 'en' ? '' : l + '/')); const six = page.locator('#need details'); await expect(six).toHaveCount(6); await expect(page.locator('#lang')).toBeInViewport(); await expect(page.locator('.sos a').first()).toBeInViewport({ ratio: 1 }); await expect(six.first().locator('summary'), l).toBeInViewport({ ratio: 1 });
    expect(await page.locator('.go .btn').evaluateAll(a => Math.max(...a.map(x => x.getBoundingClientRect().bottom))), `${l}: the way in needs room to spare, because letters are taller on some phones`).toBeLessThan(760 * 0.6);
    const wide = await page.addStyleTag({ content: '.say *{letter-spacing:.2em}' }); await quiet(page); expect(await six.first().locator('summary').evaluate(e => e.getBoundingClientRect().bottom), `${l}: with letters a fifth wider, as in other fonts, the first situation must still be on the first screen`).toBeLessThan(760); await wide.evaluate(e => e.remove());
    if (l === 'en' || l === 'ko') await expect(six.last().locator('summary')).toBeInViewport({ ratio: 1 });   // all six, in the two languages we were asked about first
    const to = await page.locator('#need .six a').evaluateAll(a => a.map(e => e.getAttribute('href').split('#')[1])); expect(new Set(to).size, `${l}: the same link twice`).toBe(to.length); expect(guides.filter(g => g !== 'living-start' && !to.includes(g)), `${l}: guides without a way in`).toEqual([]);
    await six.nth(3).locator('summary').click(); await expect(six.nth(3).locator('a').first()).toBeVisible(); await fits(page, `${l} six open`); await six.nth(0).locator('summary').click(); await expect(six.nth(3)).not.toHaveAttribute('open', '');
  }
  await expect(page.locator('dialog[open], [role=dialog]:visible')).toHaveCount(0);   // no window that asks people to join
});
test('the emergency screen: four big calls by situation, and Korean sentences to show', async ({ page, site }) => {
  test.setTimeout(60000);
  for (const l of LANGS) {
    await page.goto(site + 'app/#numbers'); await page.selectOption('#lang', l); await expect(page.locator('html')).toHaveAttribute('lang', { zh: 'zh-Hans', tw: 'zh-Hant' }[l] || l); await expect(page.locator('html')).not.toHaveClass(/tl/); const big = page.locator('#urgent .big a');   // measure only after the new language is drawn: buttons that are being replaced have no height
    await expect(big).toHaveCount(4); expect(await big.evaluateAll(a => a.map(x => x.getAttribute('href')))).toEqual(['tel:119', 'tel:112', 'tel:1330', 'tel:1345']);
    for (const h of await big.evaluateAll(a => a.map(x => x.getBoundingClientRect().height))) expect(h).toBeGreaterThanOrEqual(72); await expect(page.locator('#urgent .say')).toHaveCount(5); await expect(page.locator('#nums a[href="tel:119"]')).toHaveCount(0); await fits(page, `${l} emergency`);
  }
  await page.selectOption('#lang', 'en'); await expect(page.locator('#gtabs')).toBeHidden(); await page.getByRole('button', { name: 'Show it big: 119에 전화해 주세요. 구급차가 필요해요.' }).click(); await expect(page.getByRole('dialog').locator('.msg')).toContainText('구급차가 필요해요');
});
test('from any tab, a call to 119 is at most two taps away', async ({ page, site }) => {
  for (const from of ['#today', '#words', '#club', '#haru', '#living-arc']) {
    await page.goto(site + 'app/' + from); const call = page.locator('a[href="tel:119"]:visible'); if (await call.count()) continue;   // one tap
    await page.locator('nav button').last().click(); await expect(page.locator('a[href="tel:119"]:visible').first(), from).toBeInViewport();   // Guide, then the number
  }
});
test('under a guide: when it was checked, a warning for visa, health, law and money, and a way to report a problem', async ({ page, site }) => {
  const end = id => page.goto(`${site}app/#${id}`);
  await end('living-arc'); await expect(page.locator('.pane')).toContainText('Check the official source before you decide.'); await expect(page.locator('.pane .src')).toContainText('2026-12-30'); await expect(page.locator('.pane .badge')).toHaveCount(0); await expect(page.getByRole('link', { name: 'Report a problem' })).toHaveAttribute('href', /\/#contact$/); await expect(page.locator('.pane a[href^="mailto:"]')).toHaveCount(0);   // our mail address is written in one place only, the homepage
  await end('travel-taxi'); await page.reload(); await expect(page.locator('.pane .badge')).toHaveText('Official source not checked yet'); await expect(page.locator('.pane')).not.toContainText('Check the official source');
  await page.clock.setFixedTime(new Date('2027-06-01T00:00:00Z')); await end('living-arc'); await page.reload(); await expect(page.locator('.pane .badge')).toHaveText('Needs a new check');
});
test('things not to do, someone hurts you, children: open from a plain address in every language, with calls and official pages', async ({ page, site }) => {
  test.setTimeout(120000); const want = { 'travel-rules': ['tel:112', 'tel:1345', 'tel:1330'], 'need-safe': ['tel:112', 'tel:1366', 'tel:15771366', 'tel:109'], 'living-kids': ['tel:15771366', 'tel:1339', 'tel:1345'] };
  for (const l of LANGS) for (const [id, tels] of Object.entries(want)) {
    await page.goto(site + (l === 'en' ? '' : l + '/')); await page.goto(`${site}app/#${id}`); const pane = page.locator('.view .pane:has(.share), #help .pane:has(.share)').first(); await expect(pane).toBeVisible(); await expect(page.locator('html')).toHaveAttribute('lang', { zh: 'zh-Hans', tw: 'zh-Hant' }[l] || l);
    const calls = await pane.locator('a.abtn[href^="tel:"]').evaluateAll(a => a.map(x => x.getAttribute('href'))); expect(calls, `${l} ${id}`).toEqual(tels); await expect(pane.locator('.src a').first()).toHaveAttribute('href', /^https:\/\/[\w.-]+\.(go|or)\.kr/); expect(await pane.locator('.say').count()).toBeGreaterThan(2); await fits(page, `${l} ${id}`);
  }
  await page.goto(site); await page.goto(site + 'app/#travel-rules'); await expect(page.locator('.gtable li')).toHaveCount(12);
  await page.goto(site + 'app/#numbers'); await page.selectOption('#lang', 'en'); await page.locator('#urgent').getByRole('button', { name: 'Someone hurts or threatens you' }).click(); await expect(page.locator('#row-safe')).toHaveAttribute('aria-expanded', 'true');   // two taps from the emergency screen
});

test('the guide has four tabs at its top (Help, Travel, Live, Map), and the old addresses still open the right group', async ({ page, site }) => {
  await page.goto(site + 'app/#help'); const tabs = page.locator('#gtabs button'); await expect(tabs).toHaveText(['Help', 'Travel', 'Live', 'Map']); await expect(page.locator('#gtabs')).toBeVisible();
  for (const box of await tabs.evaluateAll(a => a.map(e => Math.round(e.getBoundingClientRect().height)))) expect(box).toBeGreaterThanOrEqual(44);
  await tabs.nth(1).click(); await expect(page).toHaveURL(/#travel$/); await expect(page.locator('#hv-travel')).toBeVisible(); await expect(page.locator('#hv-living')).toBeHidden(); await expect(page.locator('#gtabs [aria-current=page]')).toHaveText('Travel');
  await tabs.nth(2).click(); await expect(page).toHaveURL(/#living$/); await expect(page.locator('#hv-living')).toBeVisible(); await expect(page.locator('#hv-study')).toBeVisible(); await expect(page.locator('#hv-travel')).toBeHidden(); await expect(page.locator('#gtabs [aria-current=page]')).toHaveText('Live');
  await tabs.nth(0).click(); await expect(page).toHaveURL(/#need$/); await expect(page.locator('#hv-need')).toBeVisible(); await expect(page.locator('#hv-living')).toBeHidden(); await expect(page.locator('#gtabs [aria-current=page]')).toHaveText('Help'); await fits(page, 'need tab');
  await tabs.nth(3).click(); await expect(page).toHaveURL(/#map$/); await expect(page.locator('#hv-map')).toBeVisible(); await expect(page.locator('#gtabs [aria-current=page]')).toHaveText('Map'); await fits(page, 'map tab');
  for (const [h, label, sel] of [['need-disaster', 'Help', '#hv-need'], ['travel-entry', 'Travel', '#hv-travel'], ['living-arc', 'Live', '#hv-living'], ['study-apply', 'Live', '#hv-study'], ['map-Busan', 'Map', '#hv-map']]) { await page.goto(`${site}app/#${h}`); await expect(page.locator('#gtabs [aria-current=page]'), h).toHaveText(label); await expect(page.locator(sel), h).toBeVisible(); }
  await page.goto(site + 'app/#today'); await expect(page.locator('#gtabs')).toBeHidden();
  await page.goto(site + 'app/#travel'); await page.selectOption('#lang', 'ar'); await expect(page.locator('html')).toHaveAttribute('lang', 'ar'); await expect(page.locator('#gtabs [aria-current=page]')).toHaveText('سفر'); await fits(page, 'ar guide tabs');
  const xs = await page.locator('#gtabs button').evaluateAll(a => a.map(e => Math.round(e.getBoundingClientRect().left))); expect(xs[0], 'Arabic runs right to left').toBeGreaterThan(xs[3]);
});
test('cards to show people: pharmacy, taxi, convenience store and home, in big Korean letters', async ({ page, site }) => {
  await page.goto(site + 'app/#cards'); await expect(page.locator('#hv-cards .chips.cats button')).toHaveText(['Restaurant cards', 'Pharmacy', 'Taxi', 'Convenience store', 'Home']); await expect(page.locator('#hv-cards .show')).toHaveCount(9); await expect(page.locator('#show-c9')).toBeVisible();
  await page.locator('#hv-cards .chips.cats button', { hasText: 'Pharmacy' }).click(); await expect(page).toHaveURL(/#cards-pharm$/); await expect(page.locator('#hv-cards .show')).toHaveCount(4);
  await expect(page.locator('#show-p1 .big')).toHaveText('열이 나요.'); await expect(page.locator('#show-p1 p')).toHaveText('I have a fever.'); await expect(page.locator('#show-p1 h4')).toHaveText('Fever');
  await expect(page.locator('#hv-cards .show .big')).toContainText(['열이 나요.', '감기약 주세요.', '알레르기가 있어요.', '처방전 있어요.']);
  await page.locator('#show-p1 button.main').click(); await expect(page.getByRole('dialog').locator('.msg')).toHaveText('열이 나요.'); await expect(page.getByRole('dialog').locator('.bar span')).toHaveText('약사님께 보여 드려요'); await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await page.locator('#hv-cards .chips.cats button', { hasText: 'Taxi' }).click(); await expect(page.locator('#hv-cards .show .big')).toContainText(['여기로 가 주세요.', '여기서 세워 주세요.', '트렁크 열어 주세요.', '카드로 계산할게요.']); await fits(page, 'taxi cards');
  await page.locator('#hv-cards .chips.cats button', { hasText: 'Convenience store' }).click(); await expect(page.locator('#hv-cards .show .big')).toContainText(['봉투 주세요.', '데워 주세요.', '영수증 주세요.', '교통카드 충전해 주세요.']); await expect(page.locator('#show-s1 p')).toHaveText('A bag, please');
  await page.locator('#hv-cards .chips.cats button', { hasText: 'Home' }).click(); await expect(page.locator('#hv-cards .show .big')).toContainText(['보일러가 안 돼요.', '물이 새요. 고쳐 주세요.', '확인 부탁드립니다.']); await fits(page, 'home cards');
  await page.goto(site + 'app/#cards-home'); await expect(page.locator('#hv-cards .show')).toHaveCount(3); await expect(page.locator('#show-h1 .big')).toHaveText('보일러가 안 돼요.');
  await page.goto(site + 'app/#cards-pharm'); await page.selectOption('#lang', 'ja'); await expect(page.locator('html')).toHaveAttribute('lang', 'ja'); await expect(page.locator('#show-p1 p')).toHaveText('熱があります。'); await expect(page.locator('#hv-cards .show')).toHaveCount(4); await fits(page, 'ja show cards');
  for (const l of ['ko', 'ar', 'my']) { await page.selectOption('#lang', l); await expect(page.locator('html')).toHaveAttribute('lang', l); await expect(page.locator('#hv-cards .show')).toHaveCount(4); await fits(page, `${l} show cards`); }
});
test('key deadlines timeline: the dates, the official pages and 1345, in every language', async ({ page, site }) => {
  test.setTimeout(90000);
  await page.goto(site + 'app/#living'); const card = page.locator('#hv-living > .deadline'); await expect(card).toBeVisible(); await card.locator('summary').click(); await expect(card.locator('.dl li')).toHaveCount(4); await expect(card.locator('.dl li').first()).toBeVisible();   // closed until tapped, so that the list of guides is on the first screen
  for (const t of ['Key deadlines: do not miss these', '90 days', '15 days', '6 months', '4 months']) await expect(card).toContainText(t);
  await expect(card.locator('.dsrc')).toContainText('Checked: 2026-12-29'); for (const h of ['www.hikorea.go.kr', 'www.law.go.kr', 'www.nhis.or.kr']) await expect(card.locator(`.dsrc a[href="https://${h}"]`)).toHaveCount(1);
  await expect(card.locator('.dnote')).toContainText('1345'); await expect(card.locator('a[href="tel:1345"]')).toHaveCount(1);
  await card.getByRole('button', { name: 'First 3 months: residence card' }).click(); await expect(page.locator('#row-arc')).toHaveAttribute('aria-expanded', 'true'); await expect(page.locator('#gtabs [aria-current=page]')).toHaveText('Live');
  await page.goto(site + 'app/#living-start'); await expect(page.locator('.pane .deadline .dl li')).toHaveCount(4); await expect(page.locator('#hv-living > .deadline')).toHaveCount(0); await expect(page.locator('.pane .deadline .dsrc')).toContainText('2026-12-29');
  for (const l of LANGS) { await page.goto(`${site}app/#living`); await page.selectOption('#lang', l); await expect(page.locator('html')).toHaveAttribute('lang', { en: 'en', zh: 'zh-Hans', tw: 'zh-Hant' }[l] || l); await expect(page.locator('#hv-living .deadline .dl li')).toHaveCount(4); await expect(page.locator('#hv-living .deadline .dl li').first()).toBeVisible(); await expect(page.locator('#hv-living .deadline .dsrc')).toContainText('2026-12-29'); await fits(page, `${l} deadlines`); }
});
test('Korean button cards: boiler, trash bags and kiosk, and the home guide uses the boiler panel', async ({ page, site }) => {
  test.setTimeout(90000);
  await page.goto(site + 'app/#living-buttons'); await expect(page.locator('#row-buttons')).toHaveAttribute('aria-expanded', 'true');
  const panels = page.locator('.pane .btns'); await expect(panels).toHaveCount(3);
  await expect(panels.nth(0).locator('.kb')).toHaveText(['전원', '난방', '온돌', '실내', '온수', '외출']); await expect(panels.nth(0).locator('.k small').first()).toHaveText('Turns the controller on or off.'); await expect(panels.nth(0)).toContainText('different on each model');
  await expect(panels.nth(1).locator('.kb')).toHaveText(['일반쓰레기', '음식물쓰레기']); await expect(panels.nth(1).locator('.k small')).toHaveText(['General waste', 'Food waste']); await expect(panels.nth(1)).toContainText('different in each town');
  await expect(panels.nth(2).locator('.kb')).toHaveText(['카드결제', '현금', '포장', '매장', '취소']); await expect(panels.nth(2).locator('.k small')).toHaveText(['Pay by card', 'Cash', 'Takeout', 'Eat here', 'Cancel']);
  await expect(page.locator('.pane .src a').first()).toHaveAttribute('href', /^https:/);
  await page.goto(site + 'app/#living-movein'); await expect(page.locator('.pane .btns')).toHaveCount(1); await expect(page.locator('.pane .btns .kb')).toHaveText(['전원', '난방', '온돌', '실내', '온수', '외출']);
  await page.locator('.pane button', { hasText: 'All Korean buttons: boiler, trash bags, kiosk' }).click(); await expect(page.locator('#row-buttons')).toHaveAttribute('aria-expanded', 'true'); await expect(page.locator('.pane .btns')).toHaveCount(3);
  await page.goto(site + 'app/#living-buttons'); for (const l of LANGS) { await page.selectOption('#lang', l); await expect(page.locator('html')).toHaveAttribute('lang', { en: 'en', zh: 'zh-Hans', tw: 'zh-Hant' }[l] || l); await expect(page.locator('.pane .btns')).toHaveCount(3); await expect(page.locator('.pane .btns .kb')).toHaveCount(13); await fits(page, `${l} buttons`); }
  await page.selectOption('#lang', 'ja'); await expect(page.locator('.pane .btns').nth(2).locator('.k small').first()).toHaveText('カードで払う');
  await page.selectOption('#lang', 'ar'); await expect(page.locator('.pane .btns').nth(2).locator('.k small').first()).toHaveText('الدفع بالبطاقة');
});
test('the homepage starts with two ways in: visiting Korea, or living and studying here', async ({ page, site }) => {
  test.setTimeout(60000);
  for (const l of LANGS) { await page.goto(site + (l === 'en' ? '' : l + '/')); const a = page.locator('#branch a'); await expect(a).toHaveCount(2); await expect(a.nth(0)).toHaveAttribute('href', /app\/#travel$/); await expect(a.nth(1)).toHaveAttribute('href', /app\/#living$/); await expect(page.locator('#branch h2')).not.toBeEmpty(); await fits(page, `${l} start here`); }
  for (const [p, n, hash, sel] of [['', 0, 'travel', '#hv-travel'], ['ko/', 1, 'living', '#hv-living'], ['ar/', 0, 'travel', '#hv-travel']]) {
    await page.goto(site + p); await page.locator('#branch a').nth(n).click(); await expect(page).toHaveURL(new RegExp('app/#' + hash + '$')); await expect(page.locator(sel)).toBeVisible(); await expect(page.locator('#gtabs [aria-current=page]')).toBeVisible(); await fits(page, `branch to ${hash} ${p}`);
  }
});

test('Olive Young stores and this week’s K-Beauty picks: official pages, map searches and six picks in every language', async ({ page, site }) => {
  test.setTimeout(120000);
  await page.goto(site + 'app/#travel-oliveyoung'); await expect(page.locator('#row-oliveyoung')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.pane .oy-store')).toHaveCount(10); await expect(page.locator('.pane .oy-region')).toHaveCount(8); await expect(page.locator('.pane .oy-pick')).toHaveCount(6);
  await expect(page.locator('.pane .oy-region').first().locator('a')).toHaveCount(3);
  await expect(page.locator('.pane .oy-region').first().locator('a').first()).toHaveAttribute('href', /^https:\/\/map\.naver\.com\/p\/search\//);
  await expect(page.locator('#oy-myeongdong a[href="https://m.oliveyoung.co.kr/m/mtn/store/information/D176"]')).toHaveCount(1);
  await expect(page.locator('#oy-daejeon a[href="https://m.oliveyoung.co.kr/m/mtn/store/information/DE7B"]')).toHaveCount(1);
  await expect(page.locator('#oy-daejeon .oytag')).toHaveText(['10:00–23:00', 'Tax refund']);
  await expect(page.locator('#oy-jeju a[href="https://m.oliveyoung.co.kr/m/mtn/store/information/DF7B"]')).toHaveCount(1);
  await expect(page.locator('#oy-jeju')).toContainText('Jeju City Hall');
  await expect(page.locator('#oy-jeju .oytag')).toHaveText(['10:30–23:00']);
  await expect(page.locator('.pane .src')).toContainText('2026-12-28'); await expect(page.locator('.pane .src a[href="https://www.oliveyoung.co.kr"]')).toHaveCount(1);
  await expect(page.locator('.pane .oystat')).toContainText('Not sponsored');
  await expect(page.locator('.oypicks .oychk')).toContainText('2026-12-28'); await expect(page.locator('.oypicks .oychk a')).toHaveAttribute('href', /getBestList/);
  await expect(page.locator('#oyp-anua-pdrn-serum .oywhy')).toHaveText('A light, watery serum. After toner, pat a few drops onto your face and neck, morning and night.');
  await expect(page.locator('#oyp-anua-pdrn-serum a[href^="https://www.oliveyoung.co.kr/store/goods/getGoodsDetail.do?goodsNo="]')).toHaveCount(1);
  await page.selectOption('#lang', 'ko'); await expect(page.locator('#oyp-anua-pdrn-serum .oywhy')).toContainText('가볍고 묽은 세럼');
  await page.selectOption('#lang', 'tw'); await expect(page.locator('#oyp-anua-pdrn-serum .oywhy')).toContainText('清爽的水狀精華');
  for (const l of LANGS) { await page.goto(site + 'app/#travel-oliveyoung'); await page.selectOption('#lang', l); await expect(page.locator('.pane .oy-pick')).toHaveCount(6); await expect(page.locator('.pane .oy-store')).toHaveCount(10); await expect(page.locator('.pane .src')).toContainText('2026-12-28'); await fits(page, `${l} oliveyoung`); }
});
test('Olive Young: the whole store card opens the map, the whole product card opens the product, and there is a Korean card for the driver and the staff', async ({ page, site }) => {
  await page.goto(site + 'app/#travel-oliveyoung'); await page.selectOption('#lang', 'en'); const shop = page.locator('#oy-myeongdong'), item = page.locator('#oyp-anua-pdrn-serum');
  const folds = page.locator('.pane .fold'); await expect(folds).toHaveCount(3); await expect(shop).toBeHidden(); expect((await page.locator('.pane').first().boundingBox()).height, 'the guide opens short').toBeLessThan(1500); await folds.nth(1).locator('summary').click(); await expect(shop).toBeVisible(); await folds.nth(2).locator('summary').click(); await expect(item).toBeVisible();
  await expect(shop.locator('a.oygo')).toHaveAttribute('href', /map/); await expect(shop.locator('a.oygo')).toContainText('명동길 53'); await expect(item.locator('a.oygo')).toHaveAttribute('href', /goodsNo=A\d+$/); await expect(item.locator('a.oygo')).toContainText('Official product page');
  for (const a of [shop, item]) expect((await a.locator('a.oygo').boundingBox()).height).toBeGreaterThan(90);
  await shop.getByRole('button', { name: 'Show the address to the driver' }).click(); await expect(page.getByRole('dialog').locator('.msg')).toContainText('여기로 가 주세요. 올리브영 명동 타운, 서울특별시 중구 명동길 53'); await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await item.getByRole('button', { name: 'Ask the staff where it is' }).click(); await expect(page.getByRole('dialog').locator('.msg')).toContainText('이 상품은 어디에 있어요? 아누아'); await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('.oypicks .badge')).toHaveCount(0); await page.clock.setFixedTime(new Date('2027-01-20T00:00:00Z')); await page.reload(); await expect(page.locator('.oypicks .badge')).toHaveText('Needs a new check');   // an old ranking says so by itself
  await page.goto(site + 'app/#travel-shop'); await page.locator('.pane button', { hasText: 'Olive Young: stores and popular products' }).click(); await expect(page.locator('#row-oliveyoung')).toHaveAttribute('aria-expanded', 'true');
});
test('the bottom of the app is one row of buttons, and a chosen guide starts right under the four tabs', async ({ page, site }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  for (const l of ['en', 'ko', 'my', 'ar']) for (const h of ['travel', 'living', 'need', 'map']) {
    await page.goto(`${site}app/#today`); await page.selectOption('#lang', l); await page.goto(`${site}app/#${h}`); await expect(page.locator('#gtabs button').first()).toBeInViewport({ ratio: 1 });
    const free = await page.evaluate(() => innerHeight - document.querySelector('#nav').getBoundingClientRect().height - document.querySelector('#scroll').getBoundingClientRect().height); expect(Math.abs(free), `${l} ${h}: something else takes room at the bottom`).toBeLessThan(2);
    expect(new Set(await page.locator('#nav button').evaluateAll(a => a.map(b => Math.round(b.getBoundingClientRect().top)))).size, `${l} ${h}: rows`).toBe(1); await fits(page, `${l} ${h} tabs`);
  }
  await page.goto(`${site}app/#today`); await page.selectOption('#lang', 'en'); await page.locator('#nav button').last().click(); await expect(page.locator('#sos a').first()).toBeInViewport(); await expect(page.locator('#tools')).toBeVisible();
  await page.locator('#gtabs button', { hasText: 'Travel' }).click(); await expect(page.locator('#tools')).toBeHidden(); await expect(page.locator('#hv-travel button').first()).toBeInViewport();
  await page.locator('#gtabs button', { hasText: 'Help' }).click(); await expect(page.locator('#sos a').first()).toBeInViewport(); await expect(page.locator('#hv-need button[id^=row-]').first()).toBeInViewport();
});
test('easy to scan: the app has the homepage\'s six names, the Live list is on its first screen, and a long guide says what is inside', async ({ page, site }) => {
  test.setTimeout(90000);
  for (const l of LANGS) {
    await page.goto(site + (l === 'en' ? '' : l + '/')); const home = await page.locator('#need details').evaluateAll(a => a.map(d => [d.querySelector('summary').innerText.trim(), [...d.querySelectorAll('a')].map(x => x.getAttribute('href').split('#')[1])]));
    await expect(page.locator('[data-k=langl]')).toHaveText(/\S{2}/); await expect(page.locator('[data-k=ainote]')).toHaveText(/Claude/);   // who translated the page is said on the page
    for (const kind of ['travel', 'living']) {
      await page.goto(`${site}app/#${kind}`); await page.selectOption('#lang', l); await expect(page.locator('html')).toHaveAttribute('lang', { zh: 'zh-Hans', tw: 'zh-Hant' }[l] || l); await expect(page.locator('html')).not.toHaveClass(/tl/);
      const app = await page.locator(`#hv-${kind} .gsit`).evaluateAll(a => a.map(h => [h.innerText.trim(), [...h.nextElementSibling.querySelectorAll('button[id^=row-]')].map(b => b.id.slice(4))]));
      const by = a => a.sort((x, y) => x[1][0] < y[1][0] ? -1 : 1); expect(by(app), `${l} ${kind}`).toEqual(by(home.map(([n, to]) => [n, to.filter(x => x.startsWith(kind + '-')).map(x => x.slice(kind.length + 1))]).filter(x => x[1].length))); await fits(page, `${l} ${kind} groups`);
    }
    await expect(page.locator('#hv-living .deadline .dl')).toBeHidden(); const row = page.locator('#hv-living button[id^=row-]').first(); await expect(row, `${l}: the first guide of Live`).toBeInViewport({ ratio: 1 });
    const wide = await page.addStyleTag({ content: '#hbase *,#hv-living *{letter-spacing:.2em}' }); await expect(row, `${l}: the first guide of Live, with letters a fifth wider as in other fonts`).toBeInViewport({ ratio: 1 }); await wide.evaluate(e => e.remove());
    const cut = await page.locator('#find').evaluate(i => { const c = document.createElement('canvas').getContext('2d'); c.font = getComputedStyle(i).font; const p = getComputedStyle(i); return c.measureText(i.placeholder).width - (i.clientWidth - parseFloat(p.paddingLeft) - parseFloat(p.paddingRight)); }); expect(cut, `${l}: the example in the search box is cut off`).toBeLessThanOrEqual(0);
  }
  await page.goto(site + 'app/#living'); await page.selectOption('#lang', 'en'); await page.locator('#hv-living .deadline summary').click(); await expect(page.locator('#hv-living .deadline .dl li').first()).toBeVisible();
  for (const [at, n] of [['need-disaster', 5], ['travel-rules', 14], ['living-start', 3], ['living-movein', 5], ['living-leave', 4], ['living-utility', 3]]) {
    await page.goto(`${site}app/#${at}`); const links = page.locator('.pane .toc button'); await expect(links.first()).toBeVisible(); expect(await links.count(), at).toBeGreaterThanOrEqual(n); const last = links.last(), name = (await last.innerText()).trim(); await last.click(); await expect(page.locator('.pane :is(h3,h4,.gtable b)', { hasText: name }).last()).toBeInViewport(); await fits(page, at);
  }
  await page.goto(site + 'app/#today'); await page.getByRole('button', { name: 'All guides' }).click(); await expect(page).toHaveURL(/#help$/); await expect(page.locator('#find')).toBeVisible();
});
test('the phone\'s back button: every press changes the screen, and an open guide goes back to its list at the same place', async ({ page, site }) => {
  await page.goto(site); await page.locator('#need summary').first().click(); await page.locator('#need details[open] a').first().click(); await expect(page.locator('.pane')).toBeVisible(); await page.goBack(); await expect(page.locator('#need details').first()).toHaveAttribute('open', '');   // the same tile is open again
  await page.locator('.go .btn').first().click(); await expect(page.locator('#today')).toBeVisible(); await page.locator('#allg').click(); await expect(page.locator('#sos')).toBeVisible(); await page.locator('#gtabs [data-g=live]').click(); await expect(page.locator('#hv-living')).toBeVisible();
  const row = page.locator('#row-med'); await row.click(); await expect(row).toHaveAttribute('aria-expanded', 'true');
  await page.goBack(); await expect(row).toHaveAttribute('aria-expanded', 'false'); await expect(row).toBeInViewport();
  await page.goBack(); await expect(page.locator('#sos')).toBeVisible();
  await page.goBack(); await expect(page.locator('#today')).toBeVisible(); await expect(page.locator('#help')).toBeHidden();
  await page.goBack(); await expect(page.locator('#need')).toBeVisible();
  await page.goto(site + 'app/#living'); await row.click(); await expect(page).toHaveURL(/#living-med$/); await row.click(); await expect(row).toHaveAttribute('aria-expanded', 'false'); await expect(page).toHaveURL(/#living$/);   // closed by hand: no extra step is left behind
  await page.goto(site + 'app/#find/wallet'); await page.locator('#fout .hits button').first().click(); await expect(page.locator('.pane')).toBeVisible(); await page.goBack(); await expect(page.locator('#find')).toHaveValue('wallet'); await expect(page.locator('#fout .hits')).toBeVisible();
});
test('search: a cry for help shows the number first, a place opens the map, and no answer is not the end', async ({ page, site }) => {
  test.setTimeout(90000); await page.goto(site + 'app/#help');
  const ask = async (l, q) => { if (await page.locator('#lang').inputValue() !== l) { await page.selectOption('#lang', l); await expect(page.locator('html')).toHaveAttribute('lang', { zh: 'zh-Hans', tw: 'zh-Hant' }[l] || l); await expect(page.locator('html')).not.toHaveClass(/tl/); } await page.fill('#find', q); return page.locator('#fout li > *').first(); };
  for (const [l, q, tel] of [['en', 'suicide', '109'], ['en', 'i want to die', '109'], ['en', 'police', '112'], ['en', 'fire', '119'], ['en', 'ambulance', '119'], ['en', 'emergency', '119'], ['en', 'domestic violence', '1366'], ['en', 'divorce', '15771366'], ['en', 'refugee', '1345'], ['ko', '죽고 싶어요', '109'], ['zh', '想死', '109'], ['tw', '想死', '109'], ['ja', '死にたい', '109'], ['vi', 'tự tử', '109'], ['th', 'ฆ่าตัวตาย', '109'], ['id', 'bunuh diri', '109'], ['ru', 'самоубийство', '109'], ['ne', 'आत्महत्या', '109'], ['my', 'သတ်သေ', '109'], ['km', 'សម្លាប់ខ្លួន', '109'], ['mn', 'амиа хорлох', '109'], ['ar', 'انتحار', '109'], ['fil', 'pagpapakamatay', '109'], ['uz', 'oʻz joniga qasd', '109']]) await expect(await ask(l, q), `${l}: ${q}`).toHaveAttribute('href', 'tel:' + tel);
  for (const [l, q, ko] of [['en', 'haircut', '미용실'], ['en', 'gym', '헬스장'], ['en', 'mosque', '이슬람 사원'], ['en', 'bicycle', '자전거 대여'], ['ru', 'парикмахерская', '미용실'], ['vi', 'cắt tóc', '미용실']]) await expect(await ask(l, q), `${l}: ${q}`).toHaveAttribute('href', new RegExp(encodeURIComponent(ko) + '$'));
  for (const [l, q, want] of [['en', 'toothache', 'med'], ['en', 'fired', 'job'], ['en', 'overtime', 'job'], ['en', 'tipping', 'cash'], ['en', 'voltage', 'entry'], ['tw', '肚子痛', 'med'], ['fil', 'nawalang wallet', 'lost'], ['vi', 'chủ không trả lương', 'job']]) { await (await ask(l, q)).click(); await expect(page.locator('#row-' + want), `${l}: ${q}`).toHaveAttribute('aria-expanded', 'true'); await page.goBack(); await expect(page.locator('#find')).toHaveValue(q); }
  for (const l of LANGS) { await ask(l, 'zzqx'); const out = page.locator('#fout .nohit'); await expect(out.locator('a').first()).toHaveAttribute('href', /zzqx$/); for (const t of ['1330', '1345']) await expect(out.locator(`a[href="tel:${t}"]`)).toBeVisible(); await expect(out.locator('button')).toBeVisible(); await fits(page, l + ' no answer'); }
  await page.locator('#fout .nohit button').click(); await expect(page.locator('#sos')).toBeVisible();
  await page.goto(site + 'app/#numbers'); for (const t of ['119', '112', '109', '1366', '1577-1366', '1330', '1345']) await expect(page.locator(`#hv-nums a[href="tel:${t.replace('-', '')}"]`).first()).toBeVisible();
});
test('letters made bigger in the phone\'s settings: no name lies on its neighbour', async ({ browser, site }) => {
  const c = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }), page = await c.newPage();
  for (const l of ['en', 'ru', 'uz', 'my', 'vi']) for (const at of ['', 'app/#today', 'app/#help', 'app/#living']) {
    await page.goto(site + (at || (l === 'en' ? '' : l + '/'))); if (at) { await page.reload(); await page.selectOption('#lang', l); await expect(page.locator('html')).toHaveAttribute('lang', l); await expect(page.locator('html')).not.toHaveClass(/tl/); }
    await page.addStyleTag({ content: 'body{-webkit-text-size-adjust:160%;text-size-adjust:160%}' }); await quiet(page); await fits(page, `${l} ${at} 160%`);
    expect(await page.evaluate(() => { const out = []; for (const box of document.querySelectorAll('#nav button, #quick button, #sos > *, #gtabs button, .sos a, .six summary, .go .btn')) { const b = box.getBoundingClientRect(); if (!b.width) continue; const r = document.createRange(); r.selectNodeContents(box); for (const q of r.getClientRects()) if (q.width && (q.left < b.left - 3 || q.right > b.right + 3)) { out.push(box.innerText.replace(/\s+/g, ' ').slice(0, 30) + ' ' + Math.round(Math.max(b.left - q.left, q.right - b.right))); break; } } return out; }), `${l} ${at}: names that leave their button`).toEqual([]);
  }
  await c.close();
});

test('the community sits inside My page, is not a tab in the bottom bar, and its old addresses still open it', async ({ page, site }) => {
  await page.goto(site + 'app/#today'); await page.selectOption('#lang', 'en');
  await expect(page.locator('#nav button')).toHaveCount(4); await expect(page.locator('#nav')).not.toContainText('Community');
  await page.locator('#nav button', { hasText: 'My page' }).click(); await expect(page.locator('#haru')).toBeVisible();
  const row = page.locator('#sets li button').last(); await expect(row).toContainText('Community'); await expect(row).toContainText('Coming soon');
  await row.click(); await expect(page.locator('#club')).toBeVisible(); await expect(page).toHaveURL(/#club$/); await expect(page.locator('#cchips button').first()).toBeVisible();
  await expect(page.locator('#nav button[aria-current=page]')).toHaveText('My page');
  await page.goBack(); await expect(page.locator('#haru')).toBeVisible();
  await page.goto(site + 'app/#club'); await expect(page.locator('#club')).toBeVisible(); await expect(page.locator('#cbody')).not.toBeEmpty();
  await page.goto(site + 'app/#badge'); await expect(page.locator('#club')).toBeVisible();
  await page.goto(site + 'app/#join'); await expect(page.locator('#club')).toBeVisible(); await expect(page.locator('#cbody')).toContainText('Join IN-K');
  for (const l of LANGS) { await page.goto(site + 'app/#haru'); await page.selectOption('#lang', l); await expect(page.locator('#sets li button')).toHaveCount(7); await expect(page.locator('#sets li button').last()).not.toBeEmpty(); await fits(page, `${l} my page`); }
});
test('the three things the visitor was asked to try: back three times from a guide, and haircut opens the map', async ({ page, site }) => {
  await page.goto(site + 'app/#today'); await page.selectOption('#lang', 'en');
  await page.getByRole('button', { name: 'All guides' }).click(); await expect(page.locator('#help')).toBeVisible(); await expect(page).toHaveURL(/#help$/);
  await page.locator('#gtabs [data-g=live]').click(); await expect(page.locator('#hv-living')).toBeVisible(); await expect(page).toHaveURL(/#living$/);
  const row = page.locator('#hv-living button[id^=row-]').first(); await row.click(); await expect(page.locator('.pane')).toBeVisible(); await expect(page).toHaveURL(/#living-\w+$/);
  await page.goBack(); await expect(page.locator('.pane')).toBeHidden(); await expect(row).toHaveAttribute('aria-expanded', 'false'); await expect(page.locator('#hv-living')).toBeVisible();   // 1: the guide closes, the list stays where it was
  await page.goBack(); await expect(page).toHaveURL(/#help$/); await expect(page.locator('#sos')).toBeVisible(); await expect(page.locator('#tools')).toBeVisible();   // 2: back to all guides, with its shortcuts
  await page.goBack(); await expect(page).toHaveURL(/#today$/); await expect(page.locator('#today')).toBeVisible(); await expect(page.locator('#help')).toBeHidden();   // 3: back to Today
  await page.locator('#seek').click(); await page.fill('#find', 'haircut'); const first = page.locator('#fout li > *').first();
  await expect(page.locator('#help')).toBeVisible(); await expect(first).toContainText('Hair salon'); await expect(first).toContainText('Naver Map');
  await expect(first).toHaveAttribute('href', 'https://map.naver.com/p/search/' + encodeURIComponent('미용실')); await expect(first).toHaveAttribute('target', '_blank');
});
test('the hero words stay above the mountains, and the real visitor count is shown on the homepage and in My page', async ({ page, site }) => {
  await page.setViewportSize({ width: 1280, height: 945 });
  for (const w of [360, 768, 1280, 1920]) {
    await page.setViewportSize({ width: w, height: 945 }); await page.goto(site);
    const gap = await page.evaluate(() => document.querySelector('.hero>svg').getBoundingClientRect().top - document.querySelector('.noinst').getBoundingClientRect().bottom);
    expect(gap, `${w}: the line under the link lies on the mountains`).toBeGreaterThanOrEqual(0);
  }
  await page.setViewportSize({ width: 360, height: 760 });
  for (const p of ['', 'ko/', 'my/', 'ar/']) { await page.goto(site + p); const said = await page.locator('#visits p').innerText(); expect(said, p).toContain(VISITS.date); expect(said, p).toContain(String(VISITS.people)); await expect(page.locator('#visits')).toBeVisible(); await fits(page, `${p} visitors`); }
  for (const l of LANGS) { await page.goto(site + (l === 'en' ? '' : l + '/')); await expect(page.locator('#visits p')).toContainText(String(VISITS.people)); await fits(page, `${l} visitors`); }
  await page.goto(site + 'app/#haru'); await page.selectOption('#lang', 'en'); const said = page.locator('#visits');
  await expect(said).toBeVisible(); await expect(said).toContainText(VISITS.date); await expect(said).toContainText(String(VISITS.people)); await fits(page, 'my page visitors');
  for (const l of LANGS) { await page.selectOption('#lang', l); await expect(said).toBeVisible(); await expect(said).toContainText(String(VISITS.people)); await fits(page, `${l} my page visitors`); }
});
test('the app banner on a wide screen leaves room for the weather card, and the sun and moon stay in view', async ({ page, site }) => {
  await page.setViewportSize({ width: 1920, height: 945 }); await page.goto(site + 'app/#today'); await page.selectOption('#lang', 'en');
  const box = await page.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); const m = document.querySelector('.moon').getBoundingClientRect(); return { scene: r('.scene').height, quick: r('#quick').top, wx: r('#wx').top, moonTop: m.top, moonBottom: m.bottom }; });
  expect(box.scene, 'banner height at 1920').toBeLessThanOrEqual(320); expect(box.wx, 'the weather card starts on the first screen').toBeLessThan(700);
  expect(box.moonTop).toBeGreaterThanOrEqual(0); expect(box.moonBottom).toBeLessThanOrEqual(box.scene);
  await page.setViewportSize({ width: 360, height: 760 }); await page.goto(site + 'app/#today'); const small = await page.evaluate(() => document.querySelector('.scene').getBoundingClientRect().height); expect(small, 'phone banner keeps its height').toBeGreaterThanOrEqual(200); expect(small).toBeLessThanOrEqual(280); await fits(page, 'phone banner');
});

test('first home essentials: both official affiliate disclosures sit right under the title in every language, and all sixteen partner buttons (Coupang Partners 10, Naver Shopping Connect 6) are marked partner buttons', async ({ page, site }) => {
  test.setTimeout(240000);
  const KO1 = '* 이 게시물은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.';
  const KO2 = '* 이 포스팅은 네이버 쇼핑 커넥트 활동의 일환으로, 판매 발생 시 수수료를 제공받습니다.';
  const EN = 'Disclosure: This page contains Coupang Partners and Naver Shopping Connect affiliate links. If you buy through these links, we may earn a small commission at no extra cost to you.';
  const LINKS = {
    'https://link.coupang.com/a/jSlvmSnsaG': 'Plug adapter on Coupang', 'https://link.coupang.com/a/jSlNj8GZ7k': 'Power strip on Coupang', 'https://link.coupang.com/a/jSlPnIqzym': 'Wi-Fi router on Coupang', 'https://link.coupang.com/a/jSlZ8QwgH6': 'Bottled water on Coupang', 'https://link.coupang.com/a/jSl1drUOIK': 'Faucet filter on Coupang', 'https://link.coupang.com/a/jSl2VGwTdI': 'Laundry capsules on Coupang', 'https://link.coupang.com/a/jSl3Ld8Zz2': 'Liquid detergent on Coupang', 'https://link.coupang.com/a/jSl56tJXWe': 'Fabric softener on Coupang', 'https://link.coupang.com/a/jSmelyH6yW': 'Moving bag on Coupang', 'https://link.coupang.com/a/jSlWSlm11g': 'Heater on Coupang',
    'https://brandconnect.naver.com/affiliates/1033191838153408?channelProductNo=5503089642&ac=crtshp&cid=1033190270664416&t=AWsznogAA6uuWxF-4AAAAAFIAnvqCGuG6MRbppY': 'Comforter set on Naver', 'https://brandconnect.naver.com/affiliates/1033191949830880?channelProductNo=12554272168&ac=crtshp&cid=1033190270664416&t=AWsznogAA6uuWxF-4AAAAALsSv2ocO0_o4r62S0': 'Heated mat on Naver', 'https://brandconnect.naver.com/affiliates/1033191994718496?channelProductNo=13156117638&ac=crtshp&cid=1033190270664416&t=AWsznogAA6uuWxF-4AAAAAMQKmyG5CmdUTPTCHk': 'Recycling bin on Naver', 'https://brandconnect.naver.com/affiliates/1033192041798464?channelProductNo=12275648171&ac=crtshp&cid=1033190270664416&t=AWsznogAA6uuWxF-4AAAAALbr4arI11Ep_YaDiM': 'Electric kettle on Naver', 'https://brandconnect.naver.com/affiliates/1033192083409888?channelProductNo=10843229255&ac=crtshp&cid=1033190270664416&t=AWsznogAA6uuWxF-4AAAAAKGToxHfxm1qtlQIk4': 'Humidifier on Naver', 'https://brandconnect.naver.com/affiliates/1033192116210656?channelProductNo=8789327743&ac=crtshp&cid=1033190270664416&t=AWsznogAA6uuWxF-4AAAAAIL4n9_GroXyHV_9uQ': 'Luggage scale on Naver',
  };
  for (const l of ['ko', 'en', 'zh', 'ja', 'ar', 'my']) {
    await page.goto(site + 'app/#living-essentials'); await page.selectOption('#lang', l);
    await expect(page.locator('#row-essentials')).toHaveAttribute('aria-expanded', 'true');
    const first = page.locator('.pane > p').first(); await expect(first).toHaveClass(/\bdisc\b/);
    await expect(first).toBeInViewport(); await expect(first).toContainText(KO1); await expect(first).toContainText(KO2);
    if (l === 'ko') { await expect(first).not.toContainText('Disclosure'); await expect(first.locator('.disc-ko')).toHaveCount(0); }
    else { await expect(first.locator('.disc-ko')).toHaveCount(2); await expect(first.locator('.disc-ko').nth(0)).toHaveText(KO1); await expect(first.locator('.disc-ko').nth(1)).toHaveText(KO2); }
    if (l === 'en') await expect(first).toContainText(EN);
    if (l !== 'ko' && l !== 'en' && l !== 'zh') await expect(first).not.toContainText('Disclosure: This page contains');
    await expect(page.locator('.pane h4')).toHaveCount(12);
    await expect(page.locator('.pane .pbtn')).toHaveCount(16);
    await expect(page.locator('.pane > .row:has(.pbtn)')).toHaveCount(12);
    await expect(page.locator('.pane')).toContainText(l === 'ko' ? '벽 콘센트에 직접 꽂고' : l === 'zh' ? '请直接插在墙上插座' : l === 'ja' ? '壁のコンセントに直接差し込み' : l === 'ar' ? 'مقبس الحائط' : l === 'my' ? 'နံရံပလပ်ပေါက်' : 'wall outlet, not a power strip');
    for (const [href, label] of Object.entries(LINKS)) {
      const a = page.locator(`.pane .pbtn[href="${href}"]`); await expect(a).toHaveCount(1); await expect(a).toContainText(label);
      await expect(a).toHaveAttribute('rel', 'sponsored noopener'); await expect(a).toHaveAttribute('target', '_blank');
      await expect(a.locator('small')).toHaveText(l === 'ko' ? '제휴' : l === 'zh' ? '合作' : l === 'en' ? 'Partner' : /\S{2,}/);
      await expect(a).toBeVisible();
    }
    await fits(page, `${l} living-essentials`);
  }
  // a partner button appears only for a slot settings.js fills; the disclosure text still tells the truth about the page
  await settings(page, { notice: {}, sns: {}, partners: {}, maps: {} });
  await page.goto(site + 'ko/'); await page.goto(site + 'app/#living-essentials'); await page.selectOption('#lang', 'en');
  await expect(page.locator('.pane .pbtn')).toHaveCount(0); await expect(page.locator('.pane > p').first()).toContainText('Disclosure: This page contains Coupang Partners and Naver Shopping Connect affiliate links.');
  await settings(page, { notice: {}, sns: {}, partners: { ess_strip: [['https://example.com/s1', 'Strip A'], ['https://example.com/s2', 'Strip B']] }, maps: {} });
  await page.goto(site + 'ko/'); await page.goto(site + 'app/#living-essentials'); await page.selectOption('#lang', 'en');
  const b2 = page.locator('.pane .pbtn'); await expect(b2).toHaveCount(2); await expect(b2.nth(0)).toContainText('Partner'); await expect(b2.nth(0)).toContainText('Strip A'); await expect(b2.nth(1)).toContainText('Strip B');
  await expect(b2.nth(0)).toHaveAttribute('rel', 'sponsored noopener'); await expect(b2.nth(0)).toHaveAttribute('href', 'https://example.com/s1');
  await expect(page.locator('.pane h4').nth(1)).toHaveText('2. Power strip'); await expect(b2.nth(0)).toBeVisible();
});

test('the guide pages for search read on a phone, fit 320, 360 and 1280, and lead into the app', async ({ page, site }) => {
  for (const g of ['arrival-card', 'bank-account-without-arc', 'trash-recycling-korea', 'regional-visa-2027', 'transit-cards-korea', 'learn-korean-with-ai', 'apps-without-arc', 'embassies-korea', 'how-to-read-korean-bills']) {
    await page.goto(`${site}guides/${g}/`); await expect(page.locator('h1')).toHaveText(/\S{4}/); await expect(page.locator('#faq details').first()).toBeVisible(); await expect(page.locator('a[href*="app/#"]').first()).toBeVisible();
    await expect(page.locator('#sources')).toContainText(/checked \d+ \w+ 202\d/i); for (const w of [320, 360, 1280]) { await page.setViewportSize({ width: w, height: 760 }); await fits(page, `${g} at ${w}`); }
  }
  await page.goto(site + 'guides/'); await expect(page.locator('h1')).toHaveText(/\S{4}/); await page.locator('a[href="arrival-card/"]').click(); await expect(page).toHaveURL(/guides\/arrival-card\/$/); await expect(page.locator('h1')).toContainText('e-Arrival Card'); await fits(page, 'guides hub');
});

test('the Korean AI tutor guide: 7 prompt cards, and the copy button answers a tap', async ({ page, site }) => {
  await page.goto(site + 'guides/learn-korean-with-ai/'); await expect(page.locator('article.prompt')).toHaveCount(7);
  const btn = page.locator('article.prompt').first().locator('button.copy'); await btn.scrollIntoViewIfNeeded(); await expect(btn).toHaveText('Copy');
  await btn.click(); await expect(btn).toHaveText(/Copied|Press Ctrl\+C/); await expect(page.locator('#p1')).toContainText('[level]');
  await expect.poll(() => btn.textContent()).toBe('Copy');
});

// 2027-01-02: the three 10-second mini tools and the /tools/ hub.
const KST_DAY = 86400000, kstIso = t => new Date(t.getTime() + 9 * 3600000).toISOString().slice(0, 10);
const isoOf = ms => new Date(ms).toISOString().slice(0, 10);
const noonBase = (() => { const [y, m, d] = kstIso(NOON).split('-').map(Number); return Date.UTC(y, m - 1, d); })();

test('the tools hub and the three tool pages read on a phone, fit 320, 360 and 1280, and lead to each other', async ({ page, site }) => {
  for (const p of ['tools/', 'tools/arc-deadline/', 'tools/tax-refund/', 'tools/korea-holidays/']) {
    await page.goto(site + p); await expect(page.locator('h1')).toHaveText(/\S{4}/); await expect(page.locator('#faq details').first()).toBeVisible();
    await expect(page.locator('#sources')).toContainText(/checked 2 January 2027/i);
    for (const w of [320, 360, 1280]) { await page.setViewportSize({ width: w, height: 760 }); await fits(page, `${p} at ${w}`); }
    await page.setViewportSize({ width: 360, height: 760 });
  }
  await page.goto(site + 'tools/'); await expect(page.locator('.toolcards a.card')).toHaveCount(3);
  await page.locator('a[href="arc-deadline/"]').first().click(); await expect(page).toHaveURL(/tools\/arc-deadline\/$/); await expect(page.locator('h1')).toContainText('ARC');
  await page.goto(site + 'tools/'); await page.locator('a[href="tax-refund/"]').first().click(); await expect(page).toHaveURL(/tools\/tax-refund\/$/);
  await page.goto(site + 'tools/'); await page.locator('a[href="korea-holidays/"]').first().click(); await expect(page).toHaveURL(/tools\/korea-holidays\/$/);
});

test('ARC deadline tool: 90 days from arrival, the days left, a booking date 60 days before it, a weekend warning and a past-deadline warning', async ({ page, site }) => {
  await page.goto(site + 'tools/arc-deadline/'); await expect(page.locator('#out')).toContainText('Choose your arrival date');
  await page.fill('#arrival', isoOf(noonBase - 30 * KST_DAY));
  await expect(page.locator('#dday')).toContainText('D-60'); await expect(page.locator('#dday')).toContainText('60 days left');
  await expect(page.locator('#out')).toContainText(isoOf(noonBase + 60 * KST_DAY)); await expect(page.locator('#deadline-date')).toHaveText(/\w+day, \d+ \w+ 20\d\d/);
  await expect(page.locator('#booking-date')).toContainText(isoOf(noonBase));   // 60 days before the deadline
  await expect(page.locator('#arrival-echo')).toContainText(isoOf(noonBase - 30 * KST_DAY));
  let sat = noonBase + 61 * KST_DAY; while (new Date(sat).getUTCDay() !== 6) sat += KST_DAY;
  await page.fill('#arrival', isoOf(sat - 90 * KST_DAY)); await expect(page.locator('#dday')).toContainText('D-'); await expect(page.locator('#out')).toContainText(/The deadline falls on a weekend/);
  await page.fill('#arrival', isoOf(noonBase + 10 * KST_DAY)); await expect(page.locator('#out')).toContainText(/in the future/);
  await page.fill('#arrival', '2020-01-01'); await expect(page.locator('#dday')).toContainText(/Deadline passed/); await expect(page.locator('#out')).toContainText(/This deadline has passed/);
});

test('tax refund calculator: under 15,000 won is not eligible, the table bands pay the stated amount, and 1,000,000 won leaves the store limit', async ({ page, site }) => {
  await page.goto(site + 'tools/tax-refund/'); await expect(page.locator('#out')).toContainText('Enter a receipt total');
  await page.fill('#amount', '14999'); await expect(page.locator('#refund-amount')).toHaveText('Not eligible'); await expect(page.locator('#eligibility')).toContainText('Under 15,000 won');
  await page.fill('#amount', '15000'); await expect(page.locator('#refund-amount')).toHaveText('1,000 won'); await expect(page.locator('#band')).toHaveText('15,000–29,999 won'); await expect(page.locator('#immediate')).toContainText('yes');
  await page.fill('#amount', '100,000'); await expect(page.locator('#refund-amount')).toHaveText('7,000 won'); await expect(page.locator('#rate')).toContainText('7.0%'); await expect(page.locator('#vat')).toHaveText('9,091 won');
  await page.fill('#amount', '1000000'); await expect(page.locator('#refund-amount')).toHaveText('75,000 won'); await expect(page.locator('#immediate')).toContainText('no'); await expect(page.locator('#immediate-detail')).toContainText('under 1,000,000 won'); await expect(page.locator('#downtown')).toContainText('Possible');
  await page.fill('#amount', '5999999'); await expect(page.locator('#refund-amount')).toHaveText('480,000 won'); await expect(page.locator('#downtown')).toContainText('Possible');
  await page.fill('#amount', '6000000'); await expect(page.locator('#refund-amount')).toHaveText('490,900 won'); await expect(page.locator('#band')).toContainText('90% of VAT'); await expect(page.locator('#downtown')).toContainText('Possible');
  await page.fill('#amount', '7000000'); await expect(page.locator('#refund-amount')).toHaveText('572,700 won'); await expect(page.locator('#downtown')).toContainText('Not for this receipt');
  await page.fill('#amount', 'abc'); await expect(page.locator('#out')).toContainText('as a number');
  await page.locator('#full-table summary').click(); await expect(page.locator('#full-table tbody tr')).toHaveCount(80); await expect(page.locator('#full-table')).toContainText('5,900,000–5,999,999');
});

test('2027 holiday check: a holiday, a substitute holiday, a business day, the next business day and the next holiday; the default is today in Korea time', async ({ page, site }) => {
  await page.goto(site + 'tools/korea-holidays/'); await expect(page.locator('#date')).toHaveValue(kstIso(NOON));
  await page.fill('#date', '2027-01-01'); await expect(page.locator('#day-status')).toHaveText('Public holiday'); await expect(page.locator('#day-name')).toHaveText("New Year's Day");
  await expect(page.locator('#banks')).toContainText('Usually closed'); await expect(page.locator('#offices')).toContainText('Closed'); await expect(page.locator('#next-business')).toContainText('2027-01-04'); await expect(page.locator('#next-holiday')).toContainText('Seollal'); await expect(page.locator('#next-holiday')).toContainText('2027-02-06');
  await page.fill('#date', '2027-01-02'); await expect(page.locator('#day-status')).toHaveText('Saturday (weekend)'); await expect(page.locator('#banks')).toContainText('Most branches closed'); await expect(page.locator('#next-business')).toContainText('2027-01-04');
  await page.fill('#date', '2027-01-04'); await expect(page.locator('#day-status')).toHaveText('Business day'); await expect(page.locator('#banks')).toContainText('Usually open'); await expect(page.locator('#next-business')).toContainText('2027-01-05'); await expect(page.locator('#next-holiday')).toContainText('in 33 days');
  await page.fill('#date', '2027-02-09'); await expect(page.locator('#day-status')).toHaveText('Substitute public holiday'); await expect(page.locator('#next-business')).toContainText('2027-02-10');
  await page.fill('#date', '2027-05-13'); await expect(page.locator('#day-name')).toContainText("Buddha's Birthday"); await expect(page.locator('#next-business')).toContainText('2027-05-14');
  await page.fill('#date', '2027-06-06'); await expect(page.locator('#day-status')).toHaveText('Public holiday'); await expect(page.locator('#day-name')).toContainText('Memorial Day'); await expect(page.locator('#next-business')).toContainText('2027-06-07');
  await page.fill('#date', '2027-09-15'); await expect(page.locator('#day-name')).toContainText('Chuseok'); await expect(page.locator('#next-business')).toContainText('2027-09-17');
  await page.fill('#date', '2027-12-31'); await expect(page.locator('#day-status')).toHaveText('Business day'); await expect(page.locator('#next-business')).toContainText('2028-01-03'); await expect(page.locator('#next-holiday')).toContainText('No more public holidays');
  await expect(page.locator('#list tbody tr')).toHaveCount(24);
  const seol = Math.round((Date.UTC(2027, 1, 6) - noonBase) / KST_DAY); await expect(page.locator('#seollal-count')).toHaveText(seol > 1 ? `In ${seol} days` : seol === 1 ? 'Tomorrow' : seol === 0 ? 'Today' : `Ended ${-seol} days ago`);
});

test('the apps without ARC matrix: 22 rows, the table scrolls inside its own strip on a 320 phone, and the page itself never sticks out', async ({ page, site }) => {
  await page.setViewportSize({ width: 320, height: 760 }); await page.goto(site + 'guides/apps-without-arc/');
  await expect(page.locator('table.matrix tbody tr')).toHaveCount(22);
  const wrap = page.locator('#matrix .tablewrap'); await wrap.scrollIntoViewIfNeeded();
  const m = await wrap.evaluate(el => ({ sw: el.scrollWidth, cw: el.clientWidth, ox: getComputedStyle(el).overflowX })); expect(m.ox).toBe('auto'); expect(m.sw, 'the table is wider than the screen but inside the strip').toBeGreaterThan(m.cw);
  await wrap.evaluate(el => { el.scrollLeft = el.scrollWidth; }); expect(await wrap.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);   // it really scrolls sideways
  await expect(page.locator('#matrix .swipe')).toBeVisible(); await fits(page, 'apps matrix at 320');
  await page.setViewportSize({ width: 360, height: 760 }); await fits(page, 'apps matrix at 360');
  await expect(page.locator('h1')).toContainText('Korea Apps Without ARC'); await expect(page.locator('#summary .card')).toHaveCount(2);
});

// 2027-01-02: the same apps-without-ARC guide in Spanish, Japanese and Simplified Chinese — fits 320, 360 and 1280, and the language switch moves between the four copies.
test('the apps without ARC guide in Spanish, Japanese and Chinese fits the phone and switches language', async ({ page, site }) => {
  for (const [code, h1re, day] of [['es', /Apps de Corea sin ARC/, '2 de enero de 2027'], ['ja', /ARCなしで使える韓国のアプリ/, '2027年1月2日'], ['zh', /韩国没有ARC能用的App/, '2027年1月2日']]) {
    await page.goto(`${site}guides/apps-without-arc/${code}/`);
    await expect(page.locator('html')).toHaveAttribute('lang', code === 'zh' ? 'zh-Hans' : code);
    await expect(page.locator('h1')).toHaveText(h1re);
    await expect(page.locator('table.matrix tbody tr')).toHaveCount(22);
    await expect(page.locator('#faq details').first()).toBeVisible();
    await expect(page.locator('#sources')).toContainText(day);
    await expect(page.locator('a[href*="app/#"]').first()).toBeVisible();
    await expect(page.locator('nav.langs a')).toHaveCount(4); await expect(page.locator('nav.langs a[aria-current="page"]')).toHaveCount(1);
    for (const w of [320, 360, 1280]) { await page.setViewportSize({ width: w, height: 760 }); await fits(page, `${code} apps guide at ${w}`); }
    await page.setViewportSize({ width: 360, height: 760 });
  }
  await page.goto(site + 'guides/apps-without-arc/');
  await page.locator('nav.langs a', { hasText: 'JA' }).click(); await expect(page).toHaveURL(/guides\/apps-without-arc\/ja\/$/); await expect(page.locator('h1')).toContainText('ARCなしで使える韓国のアプリ');
  await page.locator('nav.langs a', { hasText: 'ZH' }).click(); await expect(page).toHaveURL(/guides\/apps-without-arc\/zh\/$/); await expect(page.locator('h1')).toContainText('韩国没有ARC能用的App');
  await page.locator('nav.langs a', { hasText: 'ES' }).click(); await expect(page).toHaveURL(/guides\/apps-without-arc\/es\/$/); await expect(page.locator('h1')).toContainText('Apps de Corea sin ARC');
  await page.locator('nav.langs a', { hasText: 'EN' }).click(); await expect(page).toHaveURL(/guides\/apps-without-arc\/$/); await expect(page.locator('h1')).toContainText('Korea Apps Without ARC');
});

// 2027-01-02: the free KML station map page — reads on a phone, fits 320, 360 and 1280, and its download button serves the KML file.
test('the free KML station map page: three import steps, a working download link to the KML file, and no sideways scroll at 320, 360 and 1280', async ({ page, site }) => {
  await page.goto(site + 'free/'); await expect(page.locator('h1')).toHaveText(/KML/i);
  await expect(page.locator('ol.steps li')).toHaveCount(3); await expect(page.locator('#faq details')).toHaveCount(5);
  await expect(page.locator('#sources')).toContainText(/checked 2 January 2027/i); await expect(page.locator('#inside')).toContainText('1,152');
  for (const w of [320, 360, 1280]) { await page.setViewportSize({ width: w, height: 760 }); await fits(page, `free at ${w}`); }
  await page.setViewportSize({ width: 360, height: 760 });
  const a = page.locator('a[download]'); await expect(a).toHaveAttribute('href', 'in-k-korea-spots.kml'); await expect(a).toBeVisible();
  const r = await page.request.get(site + 'free/in-k-korea-spots.kml'); expect(r.status()).toBe(200);
  const kml = await r.text(); expect(kml).toContain('<kml xmlns="http://www.opengis.net/kml/2.2">'); expect((kml.match(/<Placemark>/g) || []).length).toBe(1152);
  await expect(page.locator('.more a[href="../tools/"]')).toBeVisible(); await page.locator('.more a[href="../tools/"]').click(); await expect(page).toHaveURL(/tools\/$/);
});

// 2027-01-02: the foreign embassies and consulates directory — 127 rows, one search box for English and Korean names, and no sideways scroll at 320, 360 and 1280.
test('the foreign embassies directory: 127 missions, a live search by English or Korean name, and tables that fit 320, 360 and 1280', async ({ page, site }) => {
  await page.goto(site + 'guides/embassies-korea/'); await expect(page.locator('h1')).toContainText('Embassies');
  await expect(page.locator('table.dir tbody tr')).toHaveCount(127); await expect(page.locator('#emb tbody tr')).toHaveCount(116); await expect(page.locator('#con tbody tr')).toHaveCount(11);
  await expect(page.locator('#count')).toHaveText('Showing 127 of 127 missions');
  for (const w of [320, 360, 1280]) { await page.setViewportSize({ width: w, height: 760 }); await fits(page, `embassies at ${w}`); }
  await page.setViewportSize({ width: 360, height: 760 });
  for (const t of ['119', '112', '02-3210-0404', '1345']) await expect(page.locator(`#help a[href^="tel:${t.replaceAll('-', '')}"]`).first()).toBeVisible();
  await expect(page.locator('#faq details')).toHaveCount(6); await expect(page.locator('#faq details h2')).toHaveCount(6); await expect(page.locator('#faq details h2').first()).toHaveText('How many foreign embassies are in Korea?');
  await page.fill('#q', 'viet'); await expect(page.locator('#count')).toHaveText('Showing 2 of 127 missions'); await expect(page.locator('#emb tbody tr:visible')).toHaveCount(1); await expect(page.locator('#emb tbody tr:visible')).toContainText('Vietnam'); await expect(page.locator('#con tbody tr:visible')).toHaveCount(1); await expect(page.locator('#con tbody tr:visible')).toContainText('Vietnam'); await expect(page.locator('#none')).toBeHidden();
  await page.fill('#q', '베트남'); await expect(page.locator('#count')).toHaveText('Showing 2 of 127 missions'); await expect(page.locator('#emb tbody tr:visible')).toContainText('Vietnam');
  await page.fill('#q', 'usa'); await expect(page.locator('#count')).toHaveText('Showing 2 of 127 missions'); await expect(page.locator('#emb tbody tr:visible')).toContainText('United States'); await expect(page.locator('#con tbody tr:visible')).toContainText('United States');
  await page.fill('#q', 'turkiye'); await expect(page.locator('#count')).toHaveText('Showing 1 of 127 missions'); await expect(page.locator('#emb tbody tr:visible')).toContainText('Türkiye'); await expect(page.locator('#consulates')).toBeHidden();
  await page.fill('#q', 'cote'); await expect(page.locator('#count')).toHaveText('Showing 1 of 127 missions'); await expect(page.locator('#emb tbody tr:visible')).toContainText("Côte d'Ivoire");
  await page.fill('#q', 'embassy of'); await expect(page.locator('#count')).toHaveText('Showing 0 of 127 missions'); await expect(page.locator('#none')).toBeVisible(); await expect(page.locator('#emb')).toBeHidden(); await expect(page.locator('#consulates')).toBeHidden();
  await page.fill('#q', 'busan'); await expect(page.locator('#count')).toHaveText('Showing 8 of 127 missions'); await expect(page.locator('#emb')).toBeHidden(); await expect(page.locator('#q')).toBeVisible(); await expect(page.locator('#consulates')).toBeVisible(); await expect(page.locator('#con tbody tr:visible')).toHaveCount(8);
  await page.fill('#q', '제주'); await expect(page.locator('#count')).toHaveText('Showing 2 of 127 missions'); await expect(page.locator('#con tbody tr:visible')).toHaveCount(2); await expect(page.locator('#con tbody tr:visible').first()).toContainText('Jeju');
  await page.fill('#q', ''); await expect(page.locator('#count')).toHaveText('Showing 127 of 127 missions'); await expect(page.locator('#consulates')).toBeVisible(); await expect(page.locator('#list')).toBeVisible(); await expect(page.locator('#emb tbody tr:visible')).toHaveCount(116);
  await fits(page, 'embassies after searching');
  await page.locator('.more a[href="../"]').click(); await expect(page).toHaveURL(/guides\/$/); await expect(page.locator('a[href="embassies-korea/"]')).toBeVisible();
});

// 2027-01-02: the Korean utility bills guide — four bill tabs, tappable lines, a 1·2·3 checklist, and no sideways scroll at 320, 360 and 1280.
test('the Korean utility bills guide: the four bill tabs switch panels, the lines open, and it fits 320, 360 and 1280', async ({ page, site }) => {
  await page.goto(site + 'guides/how-to-read-korean-bills/'); await expect(page.locator('h1')).toContainText('Korean Utility Bills');
  await expect(page.locator('.tabs [role="tab"]')).toHaveCount(4); await expect(page.locator('.billpanel')).toHaveCount(4);
  await expect(page.locator('#panel-elec')).toBeVisible(); await expect(page.locator('#panel-gas')).toBeHidden();
  for (const [id, show, hide] of [['gas', 'City gas', 'elec'], ['water', 'Water', 'gas'], ['maint', 'Maintenance fee', 'water'], ['elec', 'Electricity', 'maint']]) {
    await page.locator(`.tabs [data-bill="${id}"]`).click(); await expect(page.locator(`.tabs [data-bill="${id}"]`)).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator(`#panel-${id}`)).toBeVisible(); await expect(page.locator(`#panel-${hide}`)).toBeHidden(); await expect(page.locator(`#panel-${id} .billhead`)).toContainText('Example layout · illustrative numbers');
  }
  const first = page.locator('#panel-elec details.brow').first(); await expect(first).not.toHaveAttribute('open', ''); await first.locator('summary').click(); await expect(first).toHaveAttribute('open', ''); await expect(first).toContainText('10-digit KEPCO account number');
  await expect(page.locator('#pay ol.steps > li')).toHaveCount(3); await expect(page.locator('#faq details')).toHaveCount(8); await expect(page.locator('#sources')).toContainText(/checked 2 January 2027/i);
  for (const w of [320, 360, 1280]) { await page.setViewportSize({ width: w, height: 760 }); await fits(page, `utility bills at ${w}`); }
  await page.setViewportSize({ width: 320, height: 760 }); await page.locator('.tabs [data-bill="maint"]').click(); await fits(page, 'utility bills maint at 320');
  await page.locator('.more a[href="../"]').click(); await expect(page).toHaveURL(/guides\/$/); await expect(page.locator('a[href="how-to-read-korean-bills/"]')).toBeVisible();
});

// 2027-01-02: the search people asked for — faster, with a count, a × to clear it, Escape, and words in their own language.
test('app search: a count of what it found, a × that clears it, Escape clears it, and the words for both in four languages', async ({ page, site }) => {
  test.setTimeout(90000); await page.goto(site + 'app/#help');
  for (const [l, word, clear, cnt] of [['en', 'visa', 'Clear the search', 'Results'], ['ko', '비자', '검색어 지우기', '결과'], ['ar', 'تأشيرة', 'مسح البحث', 'النتائج'], ['ur', 'ویزا', 'تلاش صاف کریں', 'نتائج']]) {
    await page.selectOption('#lang', l); await expect(page.locator('html')).toHaveAttribute('lang', l); await expect(page.locator('html')).not.toHaveClass(/tl/);
    await expect(page.locator('#fclear')).toBeHidden(); await expect(page.locator('#fout')).toBeHidden();
    await page.fill('#find', word); const rows = page.locator('#fout .hits li'); await expect(rows.first(), l).toBeVisible();
    const n = await rows.count(); expect(n, l).toBeGreaterThan(0);
    const count = page.locator('#fout .fcount'); await expect(count, l).toBeVisible(); expect(await count.innerText(), l).toContain(cnt); expect(await count.innerText(), l).toContain(String(n));
    await expect(page.locator('#fclear')).toBeVisible(); await expect(page.locator('#fclear')).toHaveAttribute('aria-label', clear);
    await fits(page, `${l} search results`);
    await page.locator('#fclear').click(); await expect(page.locator('#find')).toHaveValue(''); await expect(page.locator('#fout')).toBeHidden(); await expect(page.locator('#hbase')).toBeVisible(); await expect(page.locator('#fclear')).toBeHidden();
    expect(await page.evaluate(() => document.activeElement && document.activeElement.id), `${l}: back in the box`).toBe('find');
    await page.fill('#find', word); await expect(page.locator('#fout .hits li').first()).toBeVisible(); await page.locator('#find').press('Escape');
    await expect(page.locator('#find')).toHaveValue(''); await expect(page.locator('#fout')).toBeHidden(); await expect(page.locator('#hbase')).toBeVisible(); await expect(page.locator('#fclear')).toBeHidden();
    await page.fill('#find', 'zzqx'); await expect(page.locator('#fout .nohit')).toBeVisible(); await expect(page.locator('#fout .fcount')).toHaveCount(0); await expect(page.locator('#fclear')).toBeVisible(); await fits(page, `${l} no answer`);
    await page.locator('#fclear').click(); await expect(page.locator('#hbase')).toBeVisible();
  }
  await page.goto(site + 'app/#find/visa'); await expect(page.locator('#fout .hits li').first()).toBeVisible(); await expect(page.locator('#find')).toHaveValue('visa');
  await page.locator('#fclear').click(); await expect(page).toHaveURL(/#help$/); await expect(page.locator('#hbase')).toBeVisible();
  await page.fill('#find', 'boiler'); await page.locator('#fout .hits button').first().click(); await expect(page.locator('.pane')).toBeVisible(); await expect(page).not.toHaveURL(/#find\//);
});

test('the guides and tools hubs: a quick search finds a guide, a tool or a word in the app, with a count, a × and Escape', async ({ page, site }) => {
  test.setTimeout(120000);
  for (const hub of ['guides/', 'tools/']) {
    await page.goto(site + hub); const box = page.locator('#findbox input'); await expect(box).toBeVisible();
    await expect(box).toHaveAttribute('aria-label', 'Search the IN-K guides and tools'); await expect(page.locator('#findbox .inkfind-clr')).toBeHidden();
    const rows = page.locator('#findbox .inkfind-res li a'), stat = page.locator('#findbox .inkfind-stat');
    for (const [w, want, kind] of [['T-money', /^http:.*\/guides\/transit-cards-korea\/$/, 'Guide'], ['visa', /\/guides\/regional-visa-2027\/$/, 'Guide'], ['e-arrival', /\/guides\/arrival-card\/$/, 'Guide'], ['K-ETA', /\/guides\/arrival-card\/$/, 'Guide'], ['trash', /\/guides\/trash-recycling-korea\/$/, 'Guide'], ['bank', /\/guides\/bank-account-without-arc\/$/, 'Guide'], ['ARC', /\/guides\/bank-account-without-arc\/$/, 'Guide'], ['boiler', /\/guides\/how-to-read-korean-bills\/$/, 'Guide'], ['hospital', /\/app\/#living-med$/, 'App guide'], ['SIM', /\/app\/#travel-sim$/, 'App guide'], ['holiday', /\/tools\/korea-holidays\/$/, 'Tool'], ['tax refund', /\/tools\/tax-refund\/$/, 'Tool'], ['deadline', /\/tools\/arc-deadline\/$/, 'Tool'], ['비자', /\/guides\/regional-visa-2027\/$/, 'Guide'], ['쓰레기', /\/guides\/trash-recycling-korea\/$/, 'Guide']]) {
      await box.fill(w); await expect(page.locator('#findbox .inkfind-out'), `${hub} ${w}`).toBeVisible();
      await expect(rows.first(), `${hub} ${w}`).toBeVisible(); await expect(rows.first(), `${hub} ${w}`).toHaveAttribute('href', want); await expect(rows.first().locator('small'), `${hub} ${w}`).toHaveText(kind);
      const shown = await page.locator('#findbox .inkfind-res li:not(.inkfind-app)').count(); expect(shown, `${hub} ${w}`).toBeGreaterThan(0);
      await expect(stat, `${hub} ${w}`).toHaveText(`${shown === 1 ? '1 result' : shown + ' results'} for “${w}”`);
      await expect(page.locator('#list'), `${hub}: the list steps aside`).toBeHidden();
      await expect(page.locator('#findbox .inkfind-res .inkfind-app a'), `${hub} ${w}`).toHaveAttribute('href', new RegExp('/app/#find/' + encodeURIComponent(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'));
    }
    await box.fill('T-money'); await fits(page, hub + ' search results');
    await page.setViewportSize({ width: 320, height: 760 }); await fits(page, hub + ' search results at 320'); await page.setViewportSize({ width: 360, height: 760 });
    // nothing matches: said plainly, and the app's own search is the way out
    await box.fill('zzqx'); await expect(page.locator('#findbox .inkfind-none')).toBeVisible(); await expect(page.locator('#findbox .inkfind-none')).toContainText('No guide or tool here matches'); await expect(page.locator('#findbox .inkfind-stat')).toHaveCount(0); await fits(page, hub + ' no answer');
    // Escape clears the box and brings the list back
    await page.locator('#findbox input').press('Escape'); await expect(box).toHaveValue(''); await expect(page.locator('#findbox .inkfind-out')).toBeHidden(); await expect(page.locator('#list')).toBeVisible(); await expect(page.locator('#findbox .inkfind-clr')).toBeHidden();
    // the × does the same
    await box.fill('trash'); await expect(page.locator('#findbox .inkfind-clr')).toBeVisible(); await expect(page.locator('#findbox .inkfind-clr')).toHaveAttribute('aria-label', 'Clear the search');
    await page.locator('#findbox .inkfind-clr').click(); await expect(box).toHaveValue(''); await expect(page.locator('#list')).toBeVisible(); await expect(page.locator('#findbox .inkfind-clr')).toBeHidden();
    expect(await page.evaluate(() => document.activeElement && document.activeElement.className)).toContain('inkfind-in');
  }
  // a guide opens from the hub's own search
  await page.goto(site + 'guides/'); await page.fill('#findbox input', 'T-money'); await page.locator('#findbox .inkfind-res li a').first().click(); await expect(page).toHaveURL(/guides\/transit-cards-korea\/$/); await expect(page.locator('h1')).toContainText('T-money');
  // a tool opens from the guides hub, and a guide from the tools hub
  await page.goto(site + 'guides/'); await page.fill('#findbox input', 'holiday'); await page.locator('#findbox .inkfind-res li a').first().click(); await expect(page).toHaveURL(/tools\/korea-holidays\/$/); await expect(page.locator('h1')).toContainText('Holiday');
  await page.goto(site + 'tools/'); await page.fill('#findbox input', 'embassy'); await page.locator('#findbox .inkfind-res li a').first().click(); await expect(page).toHaveURL(/guides\/embassies-korea\/$/); await expect(page.locator('h1')).toContainText('Embassies');
  // a word in the app opens the app's guide
  await page.goto(site + 'guides/'); await page.fill('#findbox input', 'hospital'); await page.locator('#findbox .inkfind-res li a').first().click(); await expect(page).toHaveURL(/app\/#living-med$/); await expect(page.locator('.pane')).toBeVisible();
  // no answer: the app link carries the word; Enter on the box does the same
  await page.goto(site + 'guides/'); await page.fill('#findbox input', 'zzqx'); await page.locator('#findbox .inkfind-app a').click(); await expect(page.locator('#find')).toHaveValue('zzqx'); await expect(page.locator('#fout .nohit')).toBeVisible();
  await page.goto(site + 'tools/'); await page.fill('#findbox input', 'trash'); await page.locator('#findbox input').press('Enter'); await expect(page).toHaveURL(/app\/#find\/trash$/); await expect(page.locator('#find')).toHaveValue('trash'); await expect(page.locator('#fout .hits li').first()).toBeVisible();
});

test('homepage quick search: typing shows guides and tools at once, × and Escape clear it, and Enter still opens the app search', async ({ page, site }) => {
  test.setTimeout(120000);
  for (const [l, path, word, want, clear] of [['en', '', 'trash', 'Korea Trash and Recycling Guide', 'Clear the search'], ['ko', 'ko/', 'visa', 'Korea Regional Visa', '검색어 지우기'], ['ar', 'ar/', 'trash', 'Korea Trash and Recycling Guide', 'مسح البحث'], ['ur', 'ur/', 'bank', 'Opening a Bank Account', 'تلاش صاف کریں']]) {
    await page.goto(site + path); const box = page.locator('#ask input'), panel = page.locator('#hres');
    await expect(panel, l).toBeHidden(); await expect(page.locator('#fclr'), l).toBeHidden(); await expect(page.locator('#ask input'), l).toHaveAttribute('placeholder', /\S/);
    await box.fill(word); await expect(panel, l).toBeVisible(); await expect(panel.locator('.inkfind-stat'), l).toContainText(/esult|결과|النتائج|نتائج/);
    await expect(panel.locator('.inkfind-res li a').first(), l).toContainText(want);
    await expect(page.locator('#fclr'), l).toBeVisible(); await expect(page.locator('#fclr'), l).toHaveAttribute('aria-label', clear);
    await expect(panel.locator('.inkfind-res .inkfind-app a'), l).toHaveAttribute('href', new RegExp('#find/' + word + '$'));
    await fits(page, `${l} homepage quick search`);
    await page.setViewportSize({ width: 320, height: 760 }); await fits(page, `${l} homepage quick search at 320`); await page.setViewportSize({ width: 360, height: 760 });
    // the × clears the box and closes the list
    await page.locator('#fclr').click(); await expect(box, l).toHaveValue(''); await expect(panel, l).toBeHidden(); await expect(page.locator('#fclr'), l).toBeHidden();
    // Escape does the same
    await box.fill(word); await expect(panel, l).toBeVisible(); await box.press('Escape'); await expect(box, l).toHaveValue(''); await expect(panel, l).toBeHidden();
    // a word nobody has: said plainly, with the way into the app
    await box.fill('zzqx'); await expect(panel.locator('.inkfind-none'), l).toBeVisible(); await expect(panel.locator('.inkfind-res .inkfind-app a'), l).toHaveAttribute('href', /#find\/zzqx$/); await expect(panel.locator('.inkfind-res li')).toHaveCount(1); await fits(page, `${l} homepage no answer`);
    await box.fill(''); await expect(panel, l).toBeHidden();
  }
  // a guide opens from the list under the box
  await page.goto(site); await page.fill('#ask input', 'T-money'); await page.locator('#hres .inkfind-res li a').first().click(); await expect(page).toHaveURL(/guides\/transit-cards-korea\/$/); await expect(page.locator('h1')).toContainText('T-money');
  // a word in the app opens the app guide
  await page.goto(site); await page.fill('#ask input', 'hospital'); await page.locator('#hres .inkfind-res li a').first().click(); await expect(page).toHaveURL(/app\/#living-med$/); await expect(page.locator('.pane')).toBeVisible();
  // Enter still takes the word to the app's own search
  await page.goto(site); await page.fill('#ask input', 'visa'); await page.locator('#ask input').press('Enter'); await expect(page.locator('#find')).toHaveValue('visa'); await expect(page.locator('#fout .hits li').first()).toBeVisible();
  // the app line in the list does the same
  await page.goto(site + 'ko/'); await page.fill('#ask input', 'visa'); await page.locator('#hres .inkfind-app a').click(); await expect(page).toHaveURL(/\/app\/#find\/visa$/); await expect(page.locator('#find')).toHaveValue('visa');
});
