import fs from 'node:fs';
import path from 'node:path';
import { launchSceneBrowser } from './browser.mjs';

const outPath = process.argv[2] || 'output/skybox_moods_sheet.png';
fs.mkdirSync(path.dirname(outPath), { recursive: true });

const demoPlan = JSON.parse(fs.readFileSync('demo/demo_plan.json', 'utf8'));
const moods = [
  { mood: 'day', label: 'day (sky_09)' },
  { mood: 'golden_hour', label: 'golden_hour (sky_clouds_06)' },
  { mood: 'blue_hour', label: 'blue_hour (sky_clouds_12)' },
  { mood: 'night', label: 'night (sky_87)' },
];

// Wide street angle showcasing Ghibli tree, glowing-blossom planter, grass tufts, lamp, characters, and skybox
const skyShot = {
  from: 0,
  to: 3,
  why: 'Foliage + cinematic mood preview',
  stations: [{ pos: [-5.5, 4.2, 10.2], lookAt: [-5.2, 5.6, -8.5], fov: 64 }],
};

const { page, close } = await launchSceneBrowser({ ...demoPlan, shots: [skyShot], captions: [], stickers: [] });
try {
  const frames = [];
  for (const m of moods) {
    await page.evaluate((p) => {
      window.loadPlan(p);
      window.renderFrame(0.5);
    }, { ...demoPlan, mood: m.mood, shots: [skyShot], captions: [], stickers: [] });

    const dataUrl = await page.evaluate(() => {
      const c = document.createElement('canvas');
      c.width = 360; c.height = 640;
      const ctx = c.getContext('2d');
      ctx.drawImage(document.getElementById('webgl'), 0, 0, 360, 640);
      return c.toDataURL('image/png');
    });
    frames.push({ label: m.label, dataUrl });
  }

  const sheetB64 = await page.evaluate(async (items) => {
    const cw = 360, ch = 640, labelH = 44;
    const sheet = document.createElement('canvas');
    sheet.width = items.length * cw;
    sheet.height = ch + labelH;
    const ctx = sheet.getContext('2d');
    ctx.fillStyle = '#111216';
    ctx.fillRect(0, 0, sheet.width, sheet.height);
    for (let i = 0; i < items.length; i++) {
      const img = new Image();
      img.src = items[i].dataUrl;
      await img.decode();
      ctx.drawImage(img, i * cw, 0, cw, ch);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(items[i].label, i * cw + cw / 2, ch + 28);
    }
    return sheet.toDataURL('image/png').split(',')[1];
  }, frames);

  fs.writeFileSync(outPath, Buffer.from(sheetB64, 'base64'));
  console.log(`Saved skybox moods sheet -> ${outPath}`);
} finally {
  await close();
}
