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

// Wait for the intro overlay to disappear (z-50 fixed div with pointer-events transitions away)
// The button text "Mở vali" only appears after introDone=true
// Timeout generous: video + 6.5s hold + 0.7s fade = ~20s max
console.error('Waiting for Mo vali button to appear...');
await page.waitForSelector('button:has-text("Mở vali")', { timeout: 30000, state: 'visible' });
console.error('Button found!');
await page.screenshot({ path: outDir + 'scene-idle.png', fullPage: false });

// Now click it
await page.click('button:has-text("Mở vali")');
console.error('Clicked Mo vali');

// Screenshot at multiple intervals
await page.waitForTimeout(800);
await page.screenshot({ path: outDir + 'suitcase-t0.8s.png', fullPage: false });
await page.waitForTimeout(1200);
await page.screenshot({ path: outDir + 'suitcase-t2s.png', fullPage: false });
await page.waitForTimeout(1500);
await page.screenshot({ path: outDir + 'suitcase-t3.5s.png', fullPage: false });
await page.waitForTimeout(2000);
await page.screenshot({ path: outDir + 'suitcase-t5.5s.png', fullPage: false });

await browser.close();
console.log(JSON.stringify({ errors }));
