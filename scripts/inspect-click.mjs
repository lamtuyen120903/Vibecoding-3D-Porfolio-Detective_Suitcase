import { chromium } from 'playwright';
const url = process.env.URL ?? 'http://localhost:5173/';
const out = process.env.OUT ?? 'tmp/site-open.png';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(url, { waitUntil: 'networkidle' });
// Wait for intro to finish
await page.waitForTimeout(8000);
// Click the center of the canvas to open the suitcase
await page.click('canvas', { position: { x: 640, y: 380 } });
await page.waitForTimeout(3000);
await page.screenshot({ path: out, fullPage: false });
await browser.close();
console.log(JSON.stringify({ out, errors }));
