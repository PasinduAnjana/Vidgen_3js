import fs from 'node:fs';
import path from 'node:path';
import { launchSceneBrowser } from './browser.mjs';

const outPath = process.argv[2] || 'output/trees_showcase.png';
fs.mkdirSync(path.dirname(outPath), { recursive: true });

const { page, close } = await launchSceneBrowser({ cast: [], shots: [], mood: 'day' });
try {
  await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
  await page.evaluate(() => {
    document.body.style.width = '1280px';
    document.body.style.height = '720px';
    const c = document.getElementById('webgl');
    c.style.width = '1280px';
    c.style.height = '720px';
    document.getElementById('overlay').style.display = 'none';
    window.renderTreeShowcase();
  });
  await page.screenshot({ path: outPath, type: 'png' });
  console.log(`Saved 3-tree meadow showcase -> ${outPath}`);
} finally {
  await close();
}
