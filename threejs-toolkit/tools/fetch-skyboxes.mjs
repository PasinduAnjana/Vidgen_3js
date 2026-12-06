import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT_DIR } from './browser.mjs';

const SKYBOXES = {
  sky_09: 'https://pub-a67cbe8efa4c4ce3b56e525e91e4c311.r2.dev/Skybox/2k/sky_09_2k.zip',
  sky_clouds_12: 'https://pub-a67cbe8efa4c4ce3b56e525e91e4c311.r2.dev/Skybox/2k/sky_12_2k.zip',
  sky_clouds_06: 'https://pub-a67cbe8efa4c4ce3b56e525e91e4c311.r2.dev/Skybox/2k/sky_06_2k.zip',
  sky_87: 'https://pub-a67cbe8efa4c4ce3b56e525e91e4c311.r2.dev/Skybox/2k/sky_87_2k.zip',
};

const OUT_ROOT = path.join(ROOT_DIR, 'assets', 'skyboxes');
const TMP_ROOT = path.join(ROOT_DIR, '.tmp_skyboxes');
fs.mkdirSync(OUT_ROOT, { recursive: true });
fs.mkdirSync(TMP_ROOT, { recursive: true });

function listFilesRecursive(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listFilesRecursive(full));
    else out.push(full);
  }
  return out;
}

for (const [name, zipUrl] of Object.entries(SKYBOXES)) {
  console.log(`Downloading ${name} (${zipUrl})...`);
  const zipPath = path.join(TMP_ROOT, `${name}.zip`);
  const extractDir = path.join(TMP_ROOT, name);
  fs.rmSync(extractDir, { recursive: true, force: true });
  fs.mkdirSync(extractDir, { recursive: true });

  const res = await fetch(zipUrl);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${zipUrl}`);
  fs.writeFileSync(zipPath, Buffer.from(await res.arrayBuffer()));

  execFileSync('powershell.exe', [
    '-NoProfile',
    '-Command',
    `Expand-Archive -LiteralPath '${zipPath}' -DestinationPath '${extractDir}' -Force`,
  ]);

  const files = listFilesRecursive(extractDir).filter((f) => /\.(png|jpg|jpeg|hdr|exr)$/i.test(f));
  const dstDir = path.join(OUT_ROOT, name);
  fs.rmSync(dstDir, { recursive: true, force: true });
  fs.mkdirSync(dstDir, { recursive: true });

  for (const f of files) {
    const base = path.basename(f);
    fs.copyFileSync(f, path.join(dstDir, base));
  }
  console.log(`  Extracted ${name}: ${files.map((f) => path.basename(f)).join(', ')}`);
}

fs.rmSync(TMP_ROOT, { recursive: true, force: true });
console.log('All 4 skyboxes installed in assets/skyboxes/!');
