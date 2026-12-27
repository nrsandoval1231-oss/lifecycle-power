// Run after building with Playwright and its Chromium browser available.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { preview } from 'vite';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const server = await preview({ preview: { port: 0, open: false }, logLevel: 'error' });
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.LCP_CHROMIUM,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
    try {
      await page.goto(server.resolvedUrls.local[0] + '?film=1');
      await page.waitForFunction(() => window.film?.ready);
      assert.equal(await page.locator('#loading').count(), 0, 'Loading overlay must be absent when film is ready');
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => window.film.renderAt(32));
      const first = await page.screenshot();
      await page.evaluate(() => window.film.renderAt(32));
      const repeated = await page.screenshot();
      assert.deepEqual(first, repeated, 'Repeated film frames must match');
    } finally {
      await page.close();
    }
  }
} finally {
  await browser?.close();
  await server.close();
}
