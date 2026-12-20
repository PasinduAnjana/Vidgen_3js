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
const frameFormat = (getFlag('--format') || 'jpeg').toLowerCase() === 'png' ? 'png' : 'jpeg';
const frameExt = frameFormat === 'png' ? 'png' : 'jpg';
const jpegQuality = Math.max(70, Math.min(100, Number(getFlag('--quality') ?? 95) || 95));
const resume = args.includes('--resume');
const keepMaster = args.includes('--keep-master');
const allowCpu = args.includes('--allow-cpu');

if (!planPath) {
  console.error('Usage: node tools/render.mjs <plan.json> [out.mp4] [--voice voice.wav] [--music bgm.mp3] [--music-db -10] [--workers 2] [--format jpeg|png] [--quality 95] [--resume] [--keep-master] [--allow-cpu]');
  process.exit(1);
}

const projectDir = path.dirname(path.resolve(planPath));
const plan = JSON.parse(fs.readFileSync(planPath, 'utf8'));
const fps = plan.fps || 30;
const duration = plan.duration || Math.max(...(plan.shots || []).map((s) => s.to || 0), 3);
const totalFrames = Math.ceil(duration * fps);
const framesDir = path.join(path.dirname(outVideo), `frames_${path.basename(outVideo, path.extname(outVideo))}`);

// Guard against accidentally rendering full videos locally on a CPU-only VM
const hasLocalGpu = fs.existsSync('/dev/nvidia0') || process.platform === 'darwin' || process.platform === 'win32';
if (!hasLocalGpu && !allowCpu && totalFrames > 150) {
  console.error(
    `Refusing to render ${totalFrames} frames (${duration.toFixed(1)}s) on a CPU-only Linux VM.\n` +
    `Use Colab T4 GPU instead: node tools/render-colab.mjs ${planPath} ${outVideo} ...\n` +
    `(Pass --allow-cpu only if you intentionally want a slow CPU render.)`
  );
  process.exit(1);
}

if (!resume && fs.existsSync(framesDir)) {
  fs.rmSync(framesDir, { recursive: true, force: true });
}
fs.mkdirSync(framesDir, { recursive: true });

const t0 = Date.now();
let completed = 0;

async function runWorker(workerIdx) {
  const { page, close } = await launchSceneBrowser(plan, { projectDir });
  try {
    if (workerIdx === 0) {
      const gpuInfo = await page.evaluate(() => {
        const c = document.querySelector('canvas');
        const gl = c && (c.getContext('webgl2') || c.getContext('webgl'));
        if (!gl) return 'unknown';
        const dbg = gl.getExtension('WEBGL_debug_renderer_info');
        return dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      });
      console.log(`WebGL Renderer: ${gpuInfo} | Capture: ${frameFormat.toUpperCase()}${frameFormat === 'jpeg' ? ` q=${jpegQuality}` : ''} | Workers: ${workers}`);
    }
    await page.evaluate(() => window.renderFrame(0));
    for (let i = workerIdx; i < totalFrames; i += workers) {
      const frameFile = path.join(framesDir, `frame_${String(i).padStart(5, '0')}.${frameExt}`);
      if (resume && fs.existsSync(frameFile)) {
        completed++;
        continue;
      }
      const t = i / fps;
      await page.evaluate((time) => window.renderFrame(time), t);
      await page.screenshot(
        frameFormat === 'png'
          ? { path: frameFile, type: 'png' }
          : { path: frameFile, type: 'jpeg', quality: jpegQuality }
      );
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

// Pick best ffmpeg binary and probe h264_nvenc hardware encoding (huge speedup on Colab T4)
function resolveEncoder() {
  const candidates = [];
  if (fs.existsSync('/usr/bin/ffmpeg')) candidates.push('/usr/bin/ffmpeg');
  if (ffmpegPath && fs.existsSync(ffmpegPath) && !candidates.includes(ffmpegPath)) candidates.push(ffmpegPath);
  if (candidates.length === 0) candidates.push('ffmpeg');

  if (process.env.USE_NVENC !== '0') {
    for (const bin of candidates) {
      try {
        execFileSync(bin, [
          '-hide_banner', '-loglevel', 'error',
          '-f', 'lavfi', '-i', 'color=c=black:s=256x256:d=0.04',
          '-c:v', 'h264_nvenc', '-f', 'null', '-',
        ], { stdio: 'ignore' });
        return { bin, nvenc: true };
      } catch {
        // NVENC not supported on this binary/host
      }
    }
  }
  return { bin: candidates[0], nvenc: false };
}

const enc = resolveEncoder();
const compressedVideoArgs = enc.nvenc
  ? ['-c:v', 'h264_nvenc', '-preset', 'p4', '-rc', 'vbr', '-cq', '25', '-b:v', '0', '-pix_fmt', 'yuv420p', '-movflags', '+faststart']
  : ['-c:v', 'libx264', '-preset', 'fast', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
const archiveVideoArgs = enc.nvenc
  ? ['-c:v', 'h264_nvenc', '-preset', 'p4', '-rc', 'vbr', '-cq', '17', '-b:v', '0', '-pix_fmt', 'yuv420p', '-movflags', '+faststart']
  : ['-c:v', 'libx264', '-preset', 'fast', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
const masterVideoArgs = keepMaster ? archiveVideoArgs : compressedVideoArgs;
console.log(`Encoding ${keepMaster ? 'archive master + compressed copy' : 'compressed single MP4'} with ${enc.nvenc ? 'h264_nvenc (GPU)' : 'libx264 (CPU)'} via ${enc.bin}...`);

// Assemble MP4 with ffmpeg (+ optional voice, music, and timed SFX from plan.sfx)
const ffArgs = ['-y', '-framerate', String(fps), '-i', path.join(framesDir, `frame_%05d.${frameExt}`)];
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
    // voice.wav is already mastered to -15 LUFS; avoid loudnorm inside asplit (its ~3s buffer truncates the ending)
    filters.push(`[${voiceIdx}:a]aresample=48000,apad=pad_dur=1.0,asplit=2[vnorm][vside]`);
    mixInputs.push('[vnorm]');
    const gain = Math.pow(10, musicDb / 20).toFixed(4);
    filters.push(
      `[${musicIdx}:a]aresample=48000,volume=${gain},${bgmEndFilter}[bgmraw]`,
      `[bgmraw][vside]sidechaincompress=threshold=0.04:ratio=4:attack=35:release=320[bgm]`
    );
    mixInputs.push('[bgm]');
  } else {
    if (hasVoice) {
      filters.push(`[${voiceIdx}:a]aresample=48000,apad=pad_dur=1.0[vnorm]`);
      mixInputs.push('[vnorm]');
    }
    if (hasMusic) {
      const gain = Math.pow(10, musicDb / 20).toFixed(4);
      filters.push(`[${musicIdx}:a]aresample=48000,volume=${gain},${bgmEndFilter}[bgm]`);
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
      ...masterVideoArgs,
      '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', outVideo,
    );
  } else {
    filters.push(`${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=longest:normalize=0,alimiter=limit=0.95,apad[aout]`);
    ffArgs.push(
      '-filter_complex', filters.join(';'),
      '-map', '0:v', '-map', '[aout]',
      '-t', duration.toFixed(3),
      ...masterVideoArgs,
      '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', outVideo,
    );
  }
} else {
  ffArgs.push(...masterVideoArgs, outVideo);
}

const tEnc = Date.now();
execFileSync(enc.bin, ffArgs, { stdio: 'inherit' });
console.log(`Encoded video -> ${outVideo} (${((Date.now() - tEnc) / 1000).toFixed(1)}s)`);

if (keepMaster) {
  const tPhone = Date.now();
  const phoneOut = path.join(path.dirname(outVideo), `${path.basename(outVideo, path.extname(outVideo))}_phone.mp4`);
  execFileSync(enc.bin, [
    '-y', '-i', outVideo,
    ...compressedVideoArgs,
    '-c:a', 'copy', phoneOut,
  ], { stdio: 'ignore' });
  const mb = (fs.statSync(phoneOut).size / 1048576).toFixed(2);
  console.log(`Encoded phone copy   -> ${phoneOut} (${mb} MB, ${((Date.now() - tPhone) / 1000).toFixed(1)}s)`);
}
