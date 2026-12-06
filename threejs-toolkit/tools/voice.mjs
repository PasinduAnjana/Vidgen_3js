import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import ffmpegPath from 'ffmpeg-static';

const args = process.argv.slice(2);
const scriptPath = args[0];
if (!scriptPath) {
  console.error('Usage: node tools/voice.mjs <script.txt> [outDir] [--voice en-US-AndrewNeural] [--rate +8%] [--pitch +0Hz]');
  process.exit(1);
}

const getFlag = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};

const outDir = args[1] && !args[1].startsWith('--') ? args[1] : path.dirname(scriptPath);
const voiceName = getFlag('--voice', 'en-US-AndrewNeural');
const rate = getFlag('--rate', '+8%');
const pitch = getFlag('--pitch', '+0Hz');

const rawScript = fs.readFileSync(scriptPath, 'utf8').trim();
if (!rawScript) {
  console.error('script.txt is empty.');
  process.exit(1);
}

// Script hygiene check: warn on digits (story.md / troubleshooting.md)
const digitMatches = rawScript.match(/\b\d+\b/g);
if (digitMatches) {
  console.warn(`Warning: digits found in script (${digitMatches.join(', ')}). Write numbers as words for cleaner TTS and captions.`);
}

const text = rawScript.replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ').trim();
fs.mkdirSync(outDir, { recursive: true });

const tmpDir = path.join(outDir, '.voice_tmp');
fs.mkdirSync(tmpDir, { recursive: true });

const tts = new MsEdgeTTS();
await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3, {
  wordBoundaryEnabled: true,
});

const { audioFilePath, metadataFilePath } = await tts.toFile(tmpDir, text, { rate, pitch });
tts.close();

// Convert to 48kHz WAV for clean assembly
const wavPath = path.join(outDir, 'voice.wav');
execFileSync(ffmpegPath, ['-y', '-i', audioFilePath, '-ar', '48000', '-ac', '1', wavPath], { stdio: 'ignore' });

// Parse Edge TTS WordBoundary metadata (100ns ticks -> seconds)
const rawMeta = JSON.parse(fs.readFileSync(metadataFilePath, 'utf8'));
const metaItems = Array.isArray(rawMeta) ? rawMeta : rawMeta.Metadata || [];
const words = [];
for (const item of metaItems) {
  if (item.Type !== 'WordBoundary') continue;
  const d = item.Data || item;
  const s = Number(((d.Offset ?? 0) / 1e7).toFixed(3));
  const dur = (d.Duration ?? 0) / 1e7;
  const e = Number((s + dur).toFixed(3));
  const w = (d.text?.Text ?? d.Text ?? '').trim();
  if (w) words.push({ w, s, e });
}

// Re-attach trailing punctuation from script.txt where words align
const scriptTokens = text.split(/\s+/);
let si = 0;
for (const wObj of words) {
  const cleanW = wObj.w.toLowerCase().replace(/[^a-z0-9']/g, '');
  if (si < scriptTokens.length) {
    const cleanS = scriptTokens[si].toLowerCase().replace(/[^a-z0-9']/g, '');
    if (cleanW === cleanS) {
      wObj.w = scriptTokens[si];
      si++;
    }
  }
}

const wordsPath = path.join(outDir, 'words.json');
fs.writeFileSync(wordsPath, JSON.stringify(words, null, 2));

// Build 1-3 word caption chunks broken at punctuation (every spoken word exactly once)
const captions = [];
let buf = [];
const flushChunk = () => {
  if (!buf.length) return;
  const chunkText = buf.map((x) => x.w).join(' ');
  const longest = buf.reduce((a, b) => (b.w.length > a.w.length ? b : a), buf[0]);
  captions.push({
    from: buf[0].s,
    to: Number((buf[buf.length - 1].e + 0.08).toFixed(3)),
    text: chunkText,
    stress: longest.w.replace(/[^a-zA-Z0-9]/g, ''),
  });
  buf = [];
};
for (const wObj of words) {
  buf.push(wObj);
  if (/[.,!?;:]$/.test(wObj.w) || buf.length >= 3) flushChunk();
}
flushChunk();

// Prevent overlapping caption timestamps
for (let i = 0; i < captions.length - 1; i++) {
  if (captions[i].to > captions[i + 1].from) captions[i].to = captions[i + 1].from;
}

// Assert every spoken word appears exactly once in captions
const capWordCount = captions.reduce((n, c) => n + c.text.split(/\s+/).length, 0);
if (capWordCount !== words.length) {
  throw new Error(`Caption word mismatch: ${capWordCount} vs ${words.length}`);
}

const captionsPath = path.join(outDir, 'captions.json');
fs.writeFileSync(captionsPath, JSON.stringify(captions, null, 2));

// Cleanup tmp dir
fs.rmSync(tmpDir, { recursive: true, force: true });

// Pacing report (viral_patterns.md: 3.5-4.7 words/s, max pause <= 0.8s)
const totalDur = words.length ? words[words.length - 1].e : 0;
const wps = totalDur > 0 ? words.length / totalDur : 0;
let maxPause = 0;
for (let i = 1; i < words.length; i++) {
  const gap = words[i].s - words[i - 1].e;
  if (gap > maxPause) maxPause = gap;
}

console.log(`Generated voice (${voiceName}, rate ${rate}):`);
console.log(`  Audio:    ${wavPath}`);
console.log(`  Words:    ${wordsPath} (${words.length} words)`);
console.log(`  Captions: ${captionsPath} (${captions.length} chunks)`);
console.log(`  Duration: ${totalDur.toFixed(2)}s | Speed: ${wps.toFixed(2)} words/s (target 3.5-4.7) | Max pause: ${maxPause.toFixed(2)}s (limit 0.80s)`);
if (wps < 3.5 || wps > 4.7) {
  console.log(`  Tip: adjust --rate (e.g. --rate +15% or --rate -5%) to hit 3.5-4.7 words/s.`);
}
