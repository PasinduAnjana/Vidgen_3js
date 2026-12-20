import fs from 'node:fs';
import path from 'node:path';
import { launchSceneBrowser } from './browser.mjs';

const planPath = process.argv[2];
const outPath = process.argv[3] || 'output/stills_sheet.png';
if (!planPath) {
  console.error('Usage: node tools/stills.mjs <plan.json> [out.png]');
  process.exit(1);
}

const plan = JSON.parse(fs.readFileSync(planPath, 'utf8'));
const duration = plan.duration || Math.max(...(plan.shots || []).map((s) => s.to || 0), 3);

// Pick 6-8 evenly spaced key timestamps across the plan
const count = Math.min(8, Math.max(4, Math.ceil(duration / 0.75)));
const times = Array.from({ length: count }, (_, i) => Number(((i / Math.max(1, count - 1)) * (duration - 0.05)).toFixed(2)));

const projectDir = path.dirname(path.resolve(planPath));
fs.mkdirSync(path.dirname(outPath), { recursive: true });
const { page, close } = await launchSceneBrowser(plan, { projectDir });

try {
  // Warm-up frame
  await page.evaluate((t) => window.renderFrame(t), times[0]);

  const frames = [];
  const metrics = [];
  const overlapWarnings = [];
  for (const t of times) {
    const m = await page.evaluate((time) => window.measureComposition(time), t);
    const ov = await page.evaluate((time) => window.checkOverlaps(time), t);
    metrics.push({ ...m, overlaps: ov.issueCount });
    if (ov.issueCount > 0) overlapWarnings.push(ov);
    const dataUrl = await page.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = 360; c.height = 640;
      const ctx = c.getContext('2d');
      ctx.drawImage(document.getElementById('webgl'), 0, 0, 360, 640);
      ctx.drawImage(document.getElementById('overlay'), 0, 0, 360, 640);
      return c.toDataURL('image/png');
    });
    frames.push({ t, dataUrl });
  }

  // Stitch into one compact contact sheet (~1440 px wide) inside Chromium
  const sheetB64 = await page.evaluate(async (items) => {
    const cols = Math.min(4, items.length);
    const rows = Math.ceil(items.length / cols);
    const cw = 360, ch = 640, labelH = 44;
    const sheet = document.createElement('canvas');
    sheet.width = cols * cw;
    sheet.height = rows * (ch + labelH);
    const ctx = sheet.getContext('2d');
    ctx.fillStyle = '#111216';
    ctx.fillRect(0, 0, sheet.width, sheet.height);

    for (let i = 0; i < items.length; i++) {
      const img = new Image();
      img.src = items[i].dataUrl;
      await img.decode();
      const x = (i % cols) * cw;
      const y = Math.floor(i / cols) * (ch + labelH);
      ctx.drawImage(img, x, y, cw, ch);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`t = ${items[i].t.toFixed(2)}s`, x + cw / 2, y + ch + 30);
    }
    return sheet.toDataURL('image/png').split(',')[1];
  }, frames);

  fs.writeFileSync(outPath, Buffer.from(sheetB64, 'base64'));
  console.log(`Saved stills contact sheet -> ${outPath}`);
  console.log('Composition & overlap report:');
  console.table(metrics);
  if (overlapWarnings.length > 0) {
    console.warn('Overlap / clipping warnings detected (fix before rendering!):');
    for (const w of overlapWarnings) {
      console.warn(`  t=${w.t}s: ${w.issues.join(' | ')}`);
    }
  } else {
    console.log('Overlap check: 0 overlaps/clipping issues detected.');
  }
  const tightFrames = metrics.filter((m) => m.maxHeadSharePct > 28);
  if (tightFrames.length > 0) {
    console.warn('Camera distance warnings (maxHeadSharePct > 28% — too close or snapped into head):');
    for (const tf of tightFrames) {
      console.warn(`  t=${tf.t}s: maxHeadSharePct=${tf.maxHeadSharePct}% (fov=${tf.fov})`);
    }
  }
} finally {
  await close();
}
