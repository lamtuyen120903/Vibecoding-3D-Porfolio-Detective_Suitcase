import { chromium } from 'playwright';
const url = process.env.URL ?? 'http://localhost:5173/';
const out = process.env.OUT ?? 'C:/Users/Sumimasen/Documents/my p/portfolio/tmp/site-opened.png';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(url, { waitUntil: 'networkidle' });
// Wait through the intro title phase (~8s) and let the scene settle
await page.waitForTimeout(10000);
// Take a screenshot at idle (before click)
await page.screenshot({ path: out.replace('.png', '-idle.png'), fullPage: false });
// Click the canvas center to open the suitcase (or wherever the suitcase is)
await page.click('canvas', { position: { x: 640, y: 380 } });
// Wait for open animation to complete
await page.waitForTimeout(3000);
// Screenshot of opened suitcase
await page.screenshot({ path: out, fullPage: false });
await browser.close();
console.log(JSON.stringify({ out, errors }));
