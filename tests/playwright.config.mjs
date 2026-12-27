import { defineConfig } from '@playwright/test';
import { chromeArgs } from './server.mjs';
const ci = !!process.env.CI;
export default defineConfig({
  testDir: '.', timeout: 30000, expect: { timeout: 7000 }, fullyParallel: true, forbidOnly: ci,
  retries: ci ? 1 : 0,                                                       // a second try is written down as "flaky" (see report.mjs) and looked into every week
  reporter: [['list'], ['./report.mjs']], outputDir: '/tmp/in-k-results',
  use: { viewport: { width: 360, height: 760 }, locale: 'en-US', timezoneId: 'Asia/Seoul', colorScheme: 'light', trace: 'off',
    serviceWorkers: 'block',                                                 // the offline script would sometimes answer before our stand-ins do; only its own check turns it on
    launchOptions: { args: chromeArgs, ...(ci ? { channel: 'chrome' } : {}) } },
  projects: [{ name: 'screens', testMatch: 'screens.spec.mjs' }, { name: 'speed', testMatch: 'speed.spec.mjs', fullyParallel: false, workers: 1, timeout: 60000 }]
});
