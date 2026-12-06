import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';
import { ROOT_DIR } from './browser.mjs';

const PACK_MAP = {
  brick_warm: 'bricks_wall_03',
  brick_cream: 'white_bricks_wall_01',
  plaster_painted: 'plaster_wall_01',
  wood_planks: 'wooden_planks_22',
  wood_dark: 'wood_02',
  asphalt_road: 'asphalt_01',
  sidewalk_paver: 'concrete_tiles_01',
  cobblestone: 'ground_tiles_21',
  diner_tile: 'floor_tiles_01',
  grass_stylized: 'grass_07',
  metal_painted: 'metal_01',
  roof_shingles: 'roof_tiles_02',
};

const OUT_ROOT = path.join(ROOT_DIR, 'assets', 'materials');
const TMP_ROOT = path.join(ROOT_DIR, '.tmp_freestylized');
fs.mkdirSync(TMP_ROOT, { recursive: true });

// 1x1 black PNG (for non-metallic materials that omit a metallic map)
const BLACK_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
// 1x1 mid-roughness PNG fallback (0.75)
const ROUGH_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mO8efPmfwAIUgNj0M9N0QAAAABJRU5ErkJggg==',
  'base64',
);

async function get1kZipUrl(slug) {
  const pageUrl = `https://freestylized.com/material/${slug}/`;
  const r = await fetch(pageUrl);
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${pageUrl}`);
  const html = await r.text();
  const matches = [...html.matchAll(/href="(https:\/\/[^"]*_1k\.zip)"/gi)].map((m) => m[1]);
  if (matches.length > 0) return matches[0];
  // Fallback: any .zip link with 1k
  const anyZip = [...html.matchAll(/href="(https:\/\/[^"]*\.zip)"/gi)].map((m) => m[1]);
  return anyZip.find((u) => /1k/i.test(u)) || anyZip[0];
}

function listFilesRecursive(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFilesRecursive(full));
    else out.push(full);
  }
  return out;
}

function copyAsPng(srcFile, dstPng) {
  if (srcFile.toLowerCase().endsWith('.png')) {
    fs.copyFileSync(srcFile, dstPng);
  } else {
    execFileSync(ffmpegPath, ['-y', '-i', srcFile, dstPng], { stdio: 'ignore' });
  }
}

function findMap(files, patterns) {
  for (const re of patterns) {
    const hit = files.find((f) => re.test(path.basename(f)));
    if (hit) return hit;
  }
  return null;
}

const only = process.argv.slice(2);
const entries = only.length ? Object.entries(PACK_MAP).filter(([k]) => only.includes(k)) : Object.entries(PACK_MAP);

for (const [matName, slug] of entries) {
  const zipUrl = await get1kZipUrl(slug);
  if (!zipUrl) throw new Error(`No 1K zip link found for ${slug}`);

  const zipPath = path.join(TMP_ROOT, `${slug}.zip`);
  const extractDir = path.join(TMP_ROOT, slug);
  fs.rmSync(extractDir, { recursive: true, force: true });
  fs.mkdirSync(extractDir, { recursive: true });

  console.log(`Downloading ${matName} <- ${slug} (${zipUrl})...`);
  const res = await fetch(zipUrl);
  if (!res.ok) throw new Error(`Download failed (${res.status}): ${zipUrl}`);
  fs.writeFileSync(zipPath, Buffer.from(await res.arrayBuffer()));

  execFileSync('powershell.exe', [
    '-NoProfile',
    '-Command',
    `Expand-Archive -LiteralPath '${zipPath}' -DestinationPath '${extractDir}' -Force`,
  ]);

  const files = listFilesRecursive(extractDir).filter((f) => /\.(png|jpg|jpeg|tga|webp)$/i.test(f));
  const albedo = findMap(files, [/base_?color/i, /albedo/i, /color/i, /diffuse/i]);
  const normal = findMap(files, [/normal.*gl/i, /normal(?!.*dx)/i, /normal/i]);
  const rough = findMap(files, [/roughness/i, /rough/i]);
  const metal = findMap(files, [/metallic/i, /metalness/i, /metal/i]);
  const ao = findMap(files, [/ambient_?occlusion/i, /(^|_)ao[._]/i]);

  const dstDir = path.join(OUT_ROOT, matName);
  fs.rmSync(dstDir, { recursive: true, force: true });
  fs.mkdirSync(dstDir, { recursive: true });

  if (!albedo || !normal) {
    throw new Error(`Missing core maps for ${slug}. Found: ${files.map((f) => path.basename(f)).join(', ')}`);
  }

  copyAsPng(albedo, path.join(dstDir, 'albedo.png'));
  copyAsPng(normal, path.join(dstDir, 'normal.png'));
  if (rough) copyAsPng(rough, path.join(dstDir, 'roughness.png'));
  else fs.writeFileSync(path.join(dstDir, 'roughness.png'), ROUGH_PNG);
  if (metal) copyAsPng(metal, path.join(dstDir, 'metalness.png'));
  else fs.writeFileSync(path.join(dstDir, 'metalness.png'), BLACK_PNG);
  if (ao) copyAsPng(ao, path.join(dstDir, 'ao.png'));

  fs.writeFileSync(path.join(dstDir, '.custom'), `freestylized:${slug}\n${zipUrl}\n`);
  console.log(`  Mapped -> assets/materials/${matName}/ (${[albedo, normal, rough, metal, ao].filter(Boolean).map((f) => path.basename(f)).join(', ')})`);
}

fs.rmSync(TMP_ROOT, { recursive: true, force: true });
console.log('All 12 freestylized.com 1K PBR materials installed!');
