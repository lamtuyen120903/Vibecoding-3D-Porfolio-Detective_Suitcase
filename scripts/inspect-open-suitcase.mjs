import { chromium } from 'playwright';
const url = process.env.URL ?? 'http://localhost:5173/';
const out = process.env.OUT ?? 'C:/Users/Sumimasen/Documents/my p/portfolio/tmp/open-suitcase.png';

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto(url, { waitUntil: 'networkidle' });

// Wait through the intro title-text phase (~8s), plus a bit extra
console.error('Waiting 10s for intro to finish...');
await page.waitForTimeout(10000);

// Take a screenshot before click to confirm the "open" prompt is visible
await page.screenshot({ path: out.replace('.png', '-before-click.png'), fullPage: false });
console.error('Screenshot taken before click');

// Click the canvas center to trigger suitcase open
await page.click('canvas', { position: { x: 640, y: 360 } });
console.error('Clicked canvas at center');

// Wait for the open animation to complete
await page.waitForTimeout(3000);

await page.screenshot({ path: out, fullPage: false });
console.error('Screenshot taken after open');

await browser.close();
console.log(JSON.stringify({ out, errors }));
