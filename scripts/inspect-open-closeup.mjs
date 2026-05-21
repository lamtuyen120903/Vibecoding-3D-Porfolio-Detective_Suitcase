import { chromium } from 'playwright';
const url = process.env.URL ?? 'http://localhost:5173/';
const base = 'C:/Users/Sumimasen/Documents/my p/portfolio/tmp';

const browser = await chromium.launch();
// Use a wider viewport to get more detail
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto(url, { waitUntil: 'networkidle' });

// Wait for intro overlay to go away
console.error('Waiting for intro to finish...');
try {
  await page.waitForFunction(() => {
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes('Mở vali'));
    if (!btn) return false;
    const overlay = document.querySelector('.fixed.inset-0.z-50');
    if (overlay) {
      const style = window.getComputedStyle(overlay);
      if (style.pointerEvents !== 'none') return false;
    }
    return true;
  }, { timeout: 60000 });
  console.error('Intro done');
} catch(e) {
  console.error('Timeout:', e.message);
}

// Click "Mo vali"
const moValiBtn = page.locator('button', { hasText: 'Mở vali' });
await moValiBtn.click();
console.error('Clicked Mo vali');

// Wait for open
await page.waitForTimeout(3000);

// Full screenshot
await page.screenshot({ path: `${base}/s-open-1920.png`, fullPage: false });
console.error('Full screenshot saved');

// Also take a cropped screenshot of just the suitcase area
// Suitcase appears roughly in the left-center of the scene
// At 1920x1080, try to clip the suitcase interior area
const clip = { x: 200, y: 250, width: 800, height: 600 };
await page.screenshot({ path: `${base}/s-open-crop.png`, fullPage: false, clip });
console.error('Cropped screenshot saved');

await browser.close();
console.log(JSON.stringify({ errors }));
