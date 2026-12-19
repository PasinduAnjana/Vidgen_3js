import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';
import { launchSceneBrowser } from './browser.mjs';

const args = process.argv.slice(2);
const planPath = args[0];
const outVideo = args[1] && !args[1].startsWith('--') ? args[1] : 'output/demo.mp4';

const getFlag = (name) => {
  const i = args.indexOf(name);
  return i !== -1 && args[i + 1] ? args[i + 1] : null;
};

const voicePath = getFlag('--voice');
const musicPath = getFlag('--music');
const musicDb = Number(getFlag('--music-db') ?? -10); // skill default: 8-12 dB under voice
const workers = Math.max(1, Math.min(6, Number(getFlag('--workers') ?? 1) || 1));
const resume = args.includes('--resume');
const makePhoneCopy = !args.includes('--no-phone');

if (!planPath) {
  console.error('Usage: node tools/render.mjs <plan.json> [out.mp4] [--voice voice.wav] [--music bgm.mp3] [--music-db -10] [--workers 2] [--resume] [--no-phone]');
  process.exit(1);
}

const projectDir = path.dirname(path.resolve(planPath));
const plan = JSON.parse(fs.readFileSync(planPath, 'utf8'));
const fps = plan.fps || 30;
const duration = plan.duration || Math.max(...(plan.shots || []).map((s) => s.to || 0), 3);
const totalFrames = Math.ceil(duration * fps);
const framesDir = path.join(path.dirname(outVideo), `frames_${path.basename(outVideo, path.extname(outVideo))}`);

if (!resume && fs.existsSync(framesDir)) {
  fs.rmSync(framesDir, { recursive: true, force: true });
}
fs.mkdirSync(framesDir, { recursive: true });

const t0 = Date.now();
let completed = 0;

async function runWorker(workerIdx) {
  const { page, close } = await launchSceneBrowser(plan, { projectDir });
  try {
    await page.evaluate(() => window.renderFrame(0));
    for (let i = workerIdx; i < totalFrames; i += workers) {
      const frameFile = path.join(framesDir, `frame_${String(i).padStart(5, '0')}.png`);
      if (resume && fs.existsSync(frameFile)) {
        completed++;
        continue;
      }
      const t = i / fps;
      await page.evaluate((time) => window.renderFrame(time), t);
      await page.screenshot({ path: frameFile, type: 'png' });
      completed++;
      if (completed % 30 === 0 || completed === totalFrames) {
        const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
        console.log(`Rendered ${completed}/${totalFrames} frames (${elapsed}s)`);
      }
    }
  } finally {
    await close();
  }
}

await Promise.all(Array.from({ length: workers }, (_, w) => runWorker(w)));

// Assemble MP4 with ffmpeg-static (+ optional voice, music, and timed SFX from plan.sfx)
const ffArgs = ['-y', '-framerate', String(fps), '-i', path.join(framesDir, 'frame_%05d.png')];
const hasVoice = voicePath && fs.existsSync(voicePath);
const hasMusic = musicPath && fs.existsSync(musicPath);
const resolveSfxPath = (file) => {
  if (!file) return null;
  const fromProject = path.resolve(projectDir, file);
  if (fs.existsSync(fromProject)) return fromProject;
  if (fs.existsSync(file)) return file;
  return null;
};
const sfxList = (plan.sfx || [])
  .map((s) => ({ ...s, resolvedFile: resolveSfxPath(s.file) }))
  .filter((s) => s.resolvedFile);

let inputIdx = 1;
let voiceIdx = -1;
let musicIdx = -1;
const sfxIndices = [];

if (hasVoice) { ffArgs.push('-i', voicePath); voiceIdx = inputIdx++; }
if (hasMusic) { ffArgs.push('-stream_loop', '-1', '-i', musicPath); musicIdx = inputIdx++; }
for (const s of sfxList) {
  ffArgs.push('-i', s.resolvedFile);
  sfxIndices.push({ idx: inputIdx++, atMs: Math.round((s.at || 0) * 1000), volDb: s.volDb ?? -4 });
}

if (hasVoice || hasMusic || sfxIndices.length > 0) {
  const filters = [];
  const mixInputs = [];
  const musicStopFlag = getFlag('--music-stop');
  const musicStop = musicStopFlag !== null ? Number(musicStopFlag) : (plan.musicStop ?? null);
  const bgmEndFilter = (musicStop !== null && Number.isFinite(musicStop) && musicStop > 0)
    ? `afade=t=out:st=${Math.max(0, musicStop - 0.08).toFixed(3)}:d=0.08,volume=enable='gte(t,${musicStop.toFixed(3)})':volume=0`
    : `afade=t=out:st=${Math.max(0, duration - 1.0).toFixed(2)}:d=1.0`;

  if (hasVoice && hasMusic) {
    // Normalize voice and split so BGM smoothly ducks under narration + hard-cuts or fades out
    filters.push(`[${voiceIdx}:a]loudnorm=I=-15:TP=-1.5:LRA=11,asplit=2[vnorm][vside]`);
    mixInputs.push('[vnorm]');
    const gain = Math.pow(10, musicDb / 20).toFixed(4);
    filters.push(
      `[${musicIdx}:a]volume=${gain},${bgmEndFilter}[bgmraw]`,
      `[bgmraw][vside]sidechaincompress=threshold=0.04:ratio=4:attack=35:release=320[bgm]`
    );
    mixInputs.push('[bgm]');
  } else {
    if (hasVoice) {
      filters.push(`[${voiceIdx}:a]loudnorm=I=-15:TP=-1.5:LRA=11[vnorm]`);
      mixInputs.push('[vnorm]');
    }
    if (hasMusic) {
      const gain = Math.pow(10, musicDb / 20).toFixed(4);
      filters.push(`[${musicIdx}:a]volume=${gain},${bgmEndFilter}[bgm]`);
      mixInputs.push('[bgm]');
    }
  }
  sfxIndices.forEach((s, n) => {
    const gain = Math.pow(10, s.volDb / 20).toFixed(4);
    filters.push(`[${s.idx}:a]adelay=${s.atMs}|${s.atMs},volume=${gain}[sfx${n}]`);
    mixInputs.push(`[sfx${n}]`);
  });

  if (mixInputs.length === 1) {
    const outLabel = mixInputs[0];
    filters.push(`${outLabel}apad[aout]`);
    ffArgs.push(
      '-filter_complex', filters.join(';'),
      '-map', '0:v', '-map', '[aout]',
      '-t', duration.toFixed(3),
      '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p',
      '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', outVideo,
    );
  } else {
    filters.push(`${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=longest:normalize=0,alimiter=limit=0.95,apad[aout]`);
    ffArgs.push(
      '-filter_complex', filters.join(';'),
      '-map', '0:v', '-map', '[aout]',
      '-t', duration.toFixed(3),
      '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p',
      '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', outVideo,
    );
  }
} else {
  ffArgs.push('-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', outVideo);
}

execFileSync(ffmpegPath, ffArgs, { stdio: 'inherit' });
console.log(`Encoded master video -> ${outVideo}`);

if (makePhoneCopy) {
  const phoneOut = path.join(path.dirname(outVideo), `${path.basename(outVideo, path.extname(outVideo))}_phone.mp4`);
  execFileSync(ffmpegPath, [
    '-y', '-i', outVideo,
    '-c:v', 'libx264', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    '-c:a', 'copy', phoneOut,
  ], { stdio: 'ignore' });
  const mb = (fs.statSync(phoneOut).size / 1048576).toFixed(2);
  console.log(`Encoded phone copy   -> ${phoneOut} (${mb} MB)`);
}
