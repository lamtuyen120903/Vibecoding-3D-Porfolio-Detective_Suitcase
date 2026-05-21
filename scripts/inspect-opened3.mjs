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

// Wait through intro title phase (~11s to be safe)
await page.waitForTimeout(11000);
await page.screenshot({ path: outDir + 'phase-idle.png', fullPage: false });

// Click the "Mo vali" button (center of button at ~640, 649)
await page.click('button', { timeout: 3000 });
await page.waitForTimeout(500);
await page.screenshot({ path: outDir + 'phase-opening.png', fullPage: false });
// Wait for open animation to complete (lid swings open)
await page.waitForTimeout(4000);
await page.screenshot({ path: outDir + 'phase-open-final.png', fullPage: false });

await browser.close();
console.log(JSON.stringify({ errors }));
