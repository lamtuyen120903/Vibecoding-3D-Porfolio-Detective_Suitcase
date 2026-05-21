import { chromium } from 'playwright';
const url = process.env.URL ?? 'http://localhost:5173/';
const outDir = 'C:/Users/Sumimasen/Documents/my p/portfolio/tmp/';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
const errors = [];
const logs = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { logs.push(`[${m.type()}] ${m.text()}`); if (m.type() === 'error') errors.push(m.text()); });
await page.goto(url, { waitUntil: 'networkidle' });
// Wait through intro title phase
await page.waitForTimeout(11000);
await page.screenshot({ path: outDir + 'after-intro.png', fullPage: false });

// Check for any visible buttons/text with "vali" or "mở"
const buttons = await page.$$eval('*', els =>
  els.filter(el => {
    const txt = el.innerText || '';
    return txt.toLowerCase().includes('vali') || txt.toLowerCase().includes('mở') || txt.toLowerCase().includes('mo ');
  }).map(el => ({
    tag: el.tagName,
    text: el.innerText?.substring(0, 80),
    rect: el.getBoundingClientRect ? JSON.parse(JSON.stringify(el.getBoundingClientRect())) : null
  })).slice(0, 10)
);
console.error('BUTTONS:', JSON.stringify(buttons, null, 2));

// Try clicking near the suitcase (it appears left/center in the scene)
// From idle screenshot: suitcase appears roughly 40% x, 55% y
await page.click('canvas', { position: { x: 500, y: 400 } });
await page.waitForTimeout(500);
await page.screenshot({ path: outDir + 'after-click1.png', fullPage: false });
await page.waitForTimeout(2500);
await page.screenshot({ path: outDir + 'after-click1-settle.png', fullPage: false });

await browser.close();
console.log(JSON.stringify({ errors, logCount: logs.length }));
