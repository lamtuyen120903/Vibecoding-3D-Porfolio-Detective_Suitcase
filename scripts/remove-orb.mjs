import { Jimp } from 'jimp';

const inPath = 'public/bg-wide.png';
const outPath = 'public/bg-wide.png';
const backupPath = 'public/bg-wide.orig.png';

const img = await Jimp.read(inPath);
const W = img.bitmap.width;
const H = img.bitmap.height;
console.log(`Loaded ${W}x${H}`);

// Save backup if not already there
try {
  await Jimp.read(backupPath);
  console.log('Backup already exists, skipping.');
} catch {
  await img.clone().write(backupPath);
  console.log(`Backup saved → ${backupPath}`);
}

// 1) Find brightest pixel (likely orb center)
let maxScore = 0;
let cx = 0, cy = 0;
img.scan(0, 0, W, H, function (x, y, idx) {
  const r = this.bitmap.data[idx];
  const g = this.bitmap.data[idx + 1];
  const b = this.bitmap.data[idx + 2];
  // Bias toward bright + cyan-ish
  const score = r + g + b + (b > r ? 50 : 0) + (g > 200 ? 30 : 0);
  if (score > maxScore) { maxScore = score; cx = x; cy = y; }
});
console.log(`Brightest pixel ≈ (${cx}, ${cy})`);

// 2) Patch area: square around brightest spot
const patchR = 165; // half-size of the area to remove
const px0 = Math.max(0, cx - patchR);
const py0 = Math.max(0, cy - patchR);
const pw = Math.min(W, cx + patchR) - px0;
const ph = Math.min(H, cy + patchR) - py0;
console.log(`Patch region: (${px0}, ${py0}) ${pw}x${ph}`);

// 3) Source area to clone from: shift left of the orb by ~patch width.
// This area should be similar background (wall / cabinets) without the orb.
const srcX = Math.max(0, px0 - pw - 40);
const srcY = py0;
console.log(`Source region: (${srcX}, ${srcY}) ${pw}x${ph}`);

const patch = img.clone().crop({ x: srcX, y: srcY, w: pw, h: ph });

// 4) Apply soft circular mask to blend edges
const mask = new Jimp({ width: pw, height: ph, color: 0x000000ff });
mask.scan(0, 0, pw, ph, function (x, y, idx) {
  const dx = x - pw / 2;
  const dy = y - ph / 2;
  const d = Math.sqrt(dx * dx + dy * dy);
  const rMax = Math.min(pw, ph) / 2;
  // 1 inside ~75% radius, fading to 0 at edge
  const t = Math.max(0, Math.min(1, (rMax - d) / (rMax * 0.35)));
  const alpha = Math.round(t * 255);
  this.bitmap.data[idx + 0] = 255;
  this.bitmap.data[idx + 1] = 255;
  this.bitmap.data[idx + 2] = 255;
  this.bitmap.data[idx + 3] = alpha;
});

// 5) Apply mask to patch (so it has soft edges)
patch.mask(mask);

// 6) Composite onto original
img.composite(patch, px0, py0);

await img.write(outPath);
console.log(`Saved → ${outPath}`);
