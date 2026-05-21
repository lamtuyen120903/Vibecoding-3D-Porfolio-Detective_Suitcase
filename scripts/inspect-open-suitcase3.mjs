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

// The intro overlay is z-50 and covers everything until the video ends + 6.5s hold + 0.7s fade.
// Wait for the "Mo vali" button to appear and be clickable (not covered by overlay).
// Strategy: wait until VideoIntro overlay is gone (opacity 0 / pointerEvents none), then click.

console.error('Waiting for intro overlay to finish (up to 60s)...');

// Wait for the button "Mo vali" to be visible and enabled
// The VideoIntro has pointerEvents: none when fading out, then it stays in DOM at opacity 0.
// We wait for the button text to be interactable.
try {
  await page.waitForFunction(() => {
    // Find the "Mở vali" button
    const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes('Mở vali'));
    if (!btn) return false;
    // Check that no fixed z-50 overlay is covering it
    const overlay = document.querySelector('.fixed.inset-0.z-50');
    if (overlay) {
      const style = window.getComputedStyle(overlay);
      if (style.pointerEvents !== 'none') return false;
    }
    return true;
  }, { timeout: 60000 });
  console.error('Intro done — Mo vali button is accessible');
} catch(e) {
  console.error('Timeout waiting for intro to finish:', e.message);
}

// Screenshot right before clicking (scene should be visible)
await page.screenshot({ path: `${base}/s-before-open.png`, fullPage: false });
console.error('Before-open screenshot saved');

// Click the "Mo vali" button
const moValiBtn = page.locator('button', { hasText: 'Mở vali' });
await moValiBtn.click();
console.error('Clicked Mo vali button');

// Wait for suitcase open animation to complete (give it 4s)
await page.waitForTimeout(4000);

// Screenshot of open suitcase
await page.screenshot({ path: `${base}/s-open-suitcase.png`, fullPage: false });
console.error('Open suitcase screenshot saved');

// Also try rotating the view by moving mouse over canvas to get a better angle
// Take one more screenshot from a slightly elevated perspective if possible
// (The camera is fixed in 3D, so we can't do much — just take another screenshot after more time)
await page.waitForTimeout(2000);
await page.screenshot({ path: `${base}/s-open-suitcase-2.png`, fullPage: false });
console.error('Second open suitcase screenshot saved');

await browser.close();
console.log(JSON.stringify({ errors }));
