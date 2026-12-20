import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';
import { launchSceneBrowser } from './browser.mjs';

const videoPath = process.argv[2];
const planPath = process.argv[3];
if (!videoPath) {
  console.error('Usage: node tools/report.mjs <video.mp4> [plan.resolved.json]');
  process.exit(1);
}

const outDir = path.dirname(videoPath);
const base = path.basename(videoPath, path.extname(videoPath));

// 1. Measure loudness & stream info via ffmpeg loudnorm analysis
let loudnessText = '';
try {
  execFileSync(ffmpegPath, ['-i', videoPath, '-af', 'loudnorm=I=-15:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], {
    stdio: ['ignore', 'ignore', 'pipe'],
  });
} catch (err) {
  loudnessText = err.stderr?.toString() || '';
}
const jsonMatch = loudnessText.match(/\{[\s\S]*?"input_i"[\s\S]*?\}/);
const loud = jsonMatch ? JSON.parse(jsonMatch[0]) : null;

// 2. Generate 0.25s hook strip of the first 3 seconds (12 frames, 1440 px wide)
const hookStripPath = path.join(outDir, `${base}_hook_strip.png`);
execFileSync(ffmpegPath, [
  '-y', '-i', videoPath,
  '-t', '3.0',
  '-vf', 'fps=4,scale=240:426,tile=6x2',
  hookStripPath,
], { stdio: 'ignore' });

// 3. Measure brightness, saturation, and unplanned single-frame flashes / black frames
const rawBuf = execFileSync(ffmpegPath, [
  '-i', videoPath,
  '-vf', 'fps=10,scale=90:160',
  '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-',
], { maxBuffer: 64 * 1024 * 1024 });

const frameBytes = 90 * 160 * 3;
const numFrames = Math.floor(rawBuf.length / frameBytes);
const lumas = [];
const sats = [];
let blackFrames = 0;

for (let f = 0; f < numFrames; f++) {
  let lSum = 0, sSum = 0;
  const off = f * frameBytes;
  for (let p = 0; p < frameBytes; p += 3) {
    const r = rawBuf[off + p] / 255;
    const g = rawBuf[off + p + 1] / 255;
    const b = rawBuf[off + p + 2] / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    lSum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
    sSum += mx > 0.01 ? (mx - mn) / mx : 0;
  }
  const px = 90 * 160;
  const luma = lSum / px;
  lumas.push(luma);
  sats.push(sSum / px);
  if (luma < 0.03) blackFrames++;
}

const median = (arr) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

let flickerSpikes = 0;
for (let i = 1; i < lumas.length - 1; i++) {
  const d1 = Math.abs(lumas[i] - lumas[i - 1]);
  const d2 = Math.abs(lumas[i] - lumas[i + 1]);
  if (d1 > 0.28 && d2 > 0.28) flickerSpikes++;
}

console.log(`\n=== Quality Report: ${videoPath} ===`);
console.log(`  Hook strip (first 3s @ 0.25s): ${hookStripPath}`);
console.log(`  Mean brightness (luma):        ${(lumas.reduce((a, b) => a + b, 0) / Math.max(1, lumas.length)).toFixed(3)} (target 0.27-0.55)`);
console.log(`  Median saturation:             ${median(sats).toFixed(3)} (target 0.40-0.75)`);
console.log(`  Black frames (at 10 fps):      ${blackFrames}`);
console.log(`  Single-frame flash spikes:     ${flickerSpikes}`);
if (loud) {
  console.log(`  Loudness:                      ${loud.input_i} LUFS | True Peak: ${loud.input_tp} dBTP (target ~ -15 LUFS)`);
}

// 4. Optional composition report + end-of-audio cutoff check from plan.resolved.json
if (planPath && fs.existsSync(planPath)) {
  const plan = JSON.parse(fs.readFileSync(planPath, 'utf8'));
  const projectDir = path.dirname(path.resolve(planPath));
  const dur = plan.duration || 5;

  // Check for accidentally truncated ending audio against words.json
  const wordsFile = path.join(projectDir, 'words.json');
  if (fs.existsSync(wordsFile)) {
    const words = JSON.parse(fs.readFileSync(wordsFile, 'utf8'));
    const lastWord = Array.isArray(words) && words.length ? words[words.length - 1] : null;
    if (lastWord && typeof lastWord.e === 'number') {
      let silOut = '';
      try {
        execFileSync(ffmpegPath, ['-i', videoPath, '-vn', '-af', 'silencedetect=noise=-40dB:d=0.5', '-f', 'null', '-'], {
          stdio: ['ignore', 'ignore', 'pipe'],
        });
      } catch (err) {
        silOut = err.stderr?.toString() || '';
      }
      const starts = [...silOut.matchAll(/silence_start:\s*([0-9.]+)/g)].map((m) => Number(m[1]));
      const tailStart = starts.length ? starts[starts.length - 1] : null;
      if (tailStart !== null && tailStart < lastWord.e - 0.15) {
        console.warn(`  ⚠ AUDIO CUTOFF WARNING: Silence starts at ${tailStart.toFixed(2)}s before last word "${lastWord.w}" ends at ${lastWord.e.toFixed(2)}s!`);
      } else {
        console.log(`  Audio tail check:              OK (last word "${lastWord.w}" ends at ${lastWord.e.toFixed(2)}s)`);
      }
    }
  }

  const { page, close } = await launchSceneBrowser(plan, { projectDir });
  try {
    let multiPerson = 0, closeUps = 0, total = 0;
    for (let t = 0; t < dur; t += 0.5) {
      const m = await page.evaluate((time) => window.measureComposition(time), t);
      if (m.peopleInFrame >= 2) multiPerson++;
      if (m.maxHeadSharePct >= 18) closeUps++;
      total++;
    }
    console.log(`  Composition (0.5s samples):    2+ people ${((multiPerson / total) * 100).toFixed(0)}% (target 40-60%) | MCU/CU ${((closeUps / total) * 100).toFixed(0)}% (target 10-15%)`);
  } finally {
    await close();
  }
}
