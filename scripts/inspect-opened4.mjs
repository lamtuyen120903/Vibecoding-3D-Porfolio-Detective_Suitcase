import { chromium } from 'playwright';
const url = 'http://localhost:5173/';
const outDir = 'C:/Users/Sumimasen/Documents/my p/portfolio/tmp/';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(url, { waitUntil: 'networkidle' });

// Wait through intro title phase
await page.waitForTimeout(11000);

// Click the "Mo vali" button
await page.click('button', { timeout: 3000 });

// Capture at multiple intervals during the open animation
await page.waitForTimeout(1000);
await page.screenshot({ path: outDir + 'open-t1s.png', fullPage: false });
await page.waitForTimeout(1000);
await page.screenshot({ path: outDir + 'open-t2s.png', fullPage: false });
await page.waitForTimeout(1000);
await page.screenshot({ path: outDir + 'open-t3s.png', fullPage: false });
await page.waitForTimeout(2000);
await page.screenshot({ path: outDir + 'open-t5s.png', fullPage: false });

await browser.close();
console.log(JSON.stringify({ errors }));
