// The promise: after a tap, the next page can be read within half a second.
import { test, expect } from '@playwright/test';
import { start } from './server.mjs';
import { TAPS, LIMIT, timeTap, middle } from './speed.mjs';
for (const script of [true, false]) test.describe(script ? 'with the offline script' : 'without it, as in a private window', () => {
  let s; test.beforeAll(async () => { s = await start(); }); test.afterAll(() => s.stop());
  for (const t of TAPS) test(`${t.name}: under ${LIMIT} ms`, async ({ browser }, info) => {
    const v = []; for (let i = 0; i < 5; i++) v.push(await timeTap(browser, s.site, t, { script }));
    info.annotations.push({ type: 'ms', description: String(middle(v)) }); expect(middle(v), `five taps: ${v.join(', ')} ms`).toBeLessThan(LIMIT);   // the middle of five, so one hiccup of the computer decides nothing
  });
});
