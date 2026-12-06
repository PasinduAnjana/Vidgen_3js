import fs from 'node:fs';
import path from 'node:path';
import { launchSceneBrowser } from './browser.mjs';

const outPath = process.argv[2] || 'output/material_pack_sheet.png';
fs.mkdirSync(path.dirname(outPath), { recursive: true });

const { page, close } = await launchSceneBrowser({ cast: [], shots: [], mood: 'day' });
try {
  await page.evaluate(() => window.renderMaterialSheet());
  await page.screenshot({ path: outPath, type: 'png' });
  console.log(`Saved stylized PBR material sheet -> ${outPath}`);
} finally {
  await close();
}
