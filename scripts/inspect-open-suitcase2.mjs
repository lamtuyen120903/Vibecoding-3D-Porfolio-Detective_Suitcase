import { chromium } from 'playwright';
const url = process.env.URL ?? 'http://localhost:5173/';
const base = 'C:/Users/Sumimasen/Documents/my p/portfolio/tmp';

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto(url, { waitUntil: 'networkidle' });

// Wait through the intro title-text phase (~8s)
console.error('Waiting 10s for intro to finish...');
await page.waitForTimeout(10000);

// Screenshot 1: before any click (should show Mo vali prompt)
await page.screenshot({ path: `${base}/s1-intro-end.png`, fullPage: false });
console.error('s1 saved');

// Click the canvas center to advance (trigger zoom-in / reveal scene)
await page.click('canvas', { position: { x: 640, y: 360 } });
console.error('First click done');
await page.waitForTimeout(4000);

// Screenshot 2: after first click
await page.screenshot({ path: `${base}/s2-after-first-click.png`, fullPage: false });
console.error('s2 saved');

// Click again on the suitcase area (roughly center of screen ~50% x, ~45% y = 640,324)
await page.click('canvas', { position: { x: 640, y: 324 } });
console.error('Second click done (suitcase area)');
await page.waitForTimeout(4000);

// Screenshot 3: after second click
await page.screenshot({ path: `${base}/s3-after-second-click.png`, fullPage: false });
console.error('s3 saved');

// One more click in case there are multiple phases
await page.click('canvas', { position: { x: 640, y: 324 } });
console.error('Third click done');
await page.waitForTimeout(4000);

await page.screenshot({ path: `${base}/s4-after-third-click.png`, fullPage: false });
console.error('s4 saved');

await browser.close();
console.log(JSON.stringify({ errors }));
