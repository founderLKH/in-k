// What every screen check shares. Three rules keep the answers the same every time:
// 1) nothing from the internet, 2) the clock stands on the day of the weather file, 3) wait for what should appear, never for a number of seconds.
import { test as base, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { start, ROOT } from './server.mjs';

export { expect };
export const LANGS = ['en', 'ko', 'zh', 'tw', 'ja', 'vi', 'fil', 'th', 'id', 'ru', 'uz', 'ne', 'km', 'my', 'mn', 'bn', 'si', 'ur', 'es', 'ar'];
const issued = JSON.parse(fs.readFileSync(path.join(ROOT, 'app/weather.json'), 'utf8')).at;
export const NOON = new Date(`${issued.slice(0, 10)}T12:00:00+09:00`);

export const test = base.extend({
  server: [async ({}, use) => { const s = await start(); await use(s); await s.stop(); }, { scope: 'worker' }],
  site: async ({ server }, use) => use(server.site),
  faults: [async ({ page, context, site }, use) => {                       // any script error or missing file of ours fails the check
    const seen = []; await context.clock.setFixedTime(NOON);
    page.on('pageerror', e => seen.push('script error: ' + e.message)); page.on('response', r => { if (r.url().startsWith(site) && r.status() >= 400) seen.push(`${r.status()}: ${r.url().slice(site.length)}`); });
    await use(seen); expect(seen).toEqual([]);
  }, { auto: true }]
});

export const quiet = page => page.evaluate(async () => { await document.fonts.ready; await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))); });
export async function fits(page, what) {                                     // nothing sticks out to the side
  await quiet(page);
  await expect.poll(() => page.evaluate(() => {
    const w = document.documentElement.clientWidth, out = [];
    // Something may lie outside the screen only inside its own sideways strip, or as a wordless decoration that is clipped. #scroll is the app's whole screen and is no excuse.
    const words = e => [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()); const cut = e => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (p.id !== 'scroll') { const x = getComputedStyle(p).overflowX; if (/auto|scroll/.test(x) || (/hidden|clip/.test(x) && !words(e))) return true; } return false; };
    for (const e of document.body.querySelectorAll('*')) { if (e.closest('svg') && e.tagName !== 'svg') continue; const r = e.getBoundingClientRect(); if (r.width && r.height && (r.right > w + 1 || r.left < -1) && !cut(e)) out.push(`${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}.${String(e.className?.baseVal ?? e.className).split(' ')[0]} ${Math.round(r.left)}..${Math.round(r.right)} of ${w}`); }
    return out.slice(0, 5);
  }), { message: `${what}: wider than the screen` }).toEqual([]);
}
export const settings = (page, value) => page.route('**/settings.js', r => r.fulfill({ contentType: 'text/javascript', body: value === null ? '' : `window.INK_SET = ${JSON.stringify(value)};` }));

// A stand-in for Google's login and for the mail service, so that no real account or address is ever used here
export async function login(page, { mail = 'ok' } = {}) {
  const sent = [];
  await page.route('**/lib/firebase-app-compat.js', r => r.fulfill({ contentType: 'text/javascript', body: `(() => {
    let user = null; const told = []; const tell = () => told.forEach(f => f(user)); window.__deleted = 0;
    const make = () => ({ displayName: 'Mina', email: 'mina@example.com', getIdToken: async () => 'token', delete: async () => { window.__deleted++; user = null; tell(); }, reauthenticateWithPopup: async () => {} });
    const A = { get currentUser() { return user; }, onAuthStateChanged(f) { told.push(f); queueMicrotask(() => f(user)); }, async signInWithPopup() { if (window.__refuse) throw Object.assign(new Error('refused'), { code: window.__refuse }); user = make(); tell(); }, async signOut() { user = null; tell(); } };
    const auth = () => A; auth.GoogleAuthProvider = class { setCustomParameters() {} }; window.firebase = { apps: [], initializeApp() { this.apps.push(1); }, auth };
  })();` }));
  await page.route('https://script.google.com/**', async r => { const q = JSON.parse(r.request().postData()); sent.push(q.a); if (mail === 'down') return r.abort(); await r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, state: q.a === 'on' ? 'on' : 'off' }) }); });
  return sent;
}
