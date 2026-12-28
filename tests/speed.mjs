// From the tap to the moment the next page can be read, on a slow phone (processor 4 times slower) with a fast-4G line (165 ms delay, 8.1 Mbps).
import { LIVE } from './server.mjs';
export const LIMIT = 500;
export const TAPS = [
  { name: 'blue bar: the cheat sheet', from: '', tap: '#notice a', shows: 'h1' },
  { name: 'Open the app', from: '', tap: '.go a >> nth=0', shows: '#quick' },
  { name: 'My first 30 days', from: '', tap: '.go a >> nth=1', shows: '.pane .prep' },
  { name: 'Join', from: '', tap: '.joinrow a', shows: '#cbody' },
  { name: 'Map of Korea', from: '', tap: '#kmap .btn', shows: '#hv-map' },
  { name: 'Subway and train', from: '', open: '.six details >> nth=1', tap: 'a[href*="#rail"]', shows: '#hv-rail' },
  { name: 'Phone numbers', from: '', open: '.six details >> nth=5', tap: 'a[href*="#numbers"]', shows: '#nums' },
  { name: 'cheat sheet to the app', from: 'cheatsheet/', tap: 'a[href*="#travel"]', shows: '#help' }
];
export async function timeTap(browser, site, { from, open, tap, shows }, { script = true, pause = 500 } = {}) {
  const c = await browser.newContext({ viewport: { width: 360, height: 760 }, deviceScaleFactor: 2, serviceWorkers: script ? 'allow' : 'block', locale: 'en-US', timezoneId: 'Asia/Seoul' });
  try {
    c.setDefaultTimeout(15000); const p = await c.newPage(), s = await c.newCDPSession(p);
    await s.send('Network.enable'); await s.send('Network.emulateNetworkConditions', { offline: false, latency: 165, downloadThroughput: 9e6 * .9 / 8, uploadThroughput: 15e5 / 8 }); await s.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await p.addInitScript(sel => {                         // note the first drawn frame in which the main text is there
      const look = () => { const e = [...document.querySelectorAll(sel)].find(x => x.innerText && x.innerText.trim().length > 1 && x.getBoundingClientRect().height > 8); if (e && performance.getEntriesByName('first-contentful-paint').length) window.__shown = performance.timeOrigin + performance.now(); else requestAnimationFrame(look); };
      requestAnimationFrame(look);
    }, shows);
    await p.goto(site + from, { waitUntil: 'load' }); if (open) await p.locator(open).locator('summary').click(); const a = p.locator(tap).first(); await a.waitFor({ state: 'visible' });
    await p.waitForTimeout(pause);                         // someone looks at the page for a moment before tapping
    await a.evaluate((e, [live, here]) => { if (e.href.startsWith(live)) e.href = here + e.href.slice(live.length); e.removeAttribute('target'); e.addEventListener('click', () => sessionStorage.setItem('tap', String(performance.timeOrigin + performance.now())), { capture: true }); }, [LIVE, site]);
    const old = p.url(); await a.click({ noWaitAfter: true }); await p.waitForURL(u => String(u) !== old, { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__shown > +sessionStorage.getItem('tap'), null, { polling: 50, timeout: 8000 });
    return Math.round(await p.evaluate(() => window.__shown - +sessionStorage.getItem('tap')));
  } finally { await c.close(); }
}
export const middle = v => [...v].sort((a, b) => a - b)[v.length >> 1];
