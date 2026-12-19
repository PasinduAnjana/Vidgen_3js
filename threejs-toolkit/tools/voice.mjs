import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import ffmpegPath from 'ffmpeg-static';

const args = process.argv.slice(2);
const scriptPath = args[0];
if (!scriptPath) {
  console.error(
    'Usage: node tools/voice.mjs <script.txt> [outDir] [--voice en-US-AndrewNeural] [--rate +4%] [--pitch +5Hz] [--sentence-pause 0.28] [--scene-pause 0.55]'
  );
  process.exit(1);
}

const getFlag = (name, fallback) => {
  const i = args.indexOf(name);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};

const outDir = args[1] && !args[1].startsWith('--') ? args[1] : path.dirname(scriptPath);
const preset = getFlag('--preset', 'default');
const isTiktok = preset === 'tiktok';
const voiceName = getFlag('--voice', 'en-US-BrianNeural');
const rate = getFlag('--rate', isTiktok ? '+12%' : '+4%');
const pitch = getFlag('--pitch', isTiktok ? '+16Hz' : '+5Hz');
const sentencePause = Math.max(0, Number(getFlag('--sentence-pause', isTiktok ? '0.16' : '0.28')) || (isTiktok ? 0.16 : 0.28));
const scenePause = Math.max(0, Number(getFlag('--scene-pause', isTiktok ? '0.45' : '0.55')) || (isTiktok ? 0.45 : 0.55));
const formantLift = Number(getFlag('--formant-lift', isTiktok ? '1.12' : '1.0')) || 1.0;
const broadcastEq = isTiktok || args.includes('--broadcast') || formantLift !== 1.0;

const rawScript = fs.readFileSync(scriptPath, 'utf8').trim();
if (!rawScript) {
  console.error('script.txt is empty.');
  process.exit(1);
}

// Script hygiene check: warn on digits (story.md / troubleshooting.md)
const digitMatches = rawScript.replace(/\[pause[^\]]*\]/gi, '').match(/\b\d+\b/g);
if (digitMatches) {
  console.warn(
    `Warning: digits found in script (${digitMatches.join(', ')}). Write numbers as words for cleaner TTS and captions.`
  );
}

// Parse script.txt into ordered speech segments with natural pauses between sentences & scenes.
// - Each sentence gets `sentencePause` (default 0.38s) after it.
// - Blank lines or `[scene]` / `---` markers upgrade the gap to `scenePause` (default 0.75s).
// - Explicit `[pause 0.6]` or `[pause]` markers set a custom pause duration.
const ABBREV_RE = /\b(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc)\.$/i;

function splitIntoSentences(line) {
  const parts = [];
  let cur = '';
  const tokens = line.trim().split(/\s+/);
  for (const tok of tokens) {
    cur = cur ? `${cur} ${tok}` : tok;
    if (/[.!?]["'”’]?$/.test(tok) && !ABBREV_RE.test(tok)) {
      parts.push(cur);
      cur = '';
    }
  }
  if (cur) parts.push(cur);
  return parts;
}

function parseScriptSegments(raw) {
  const lines = raw.split(/\r?\n/);
  const items = []; // { type: 'speech', text } | { type: 'pause', sec }

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      items.push({ type: 'pause', sec: scenePause });
      continue;
    }
    if (/^(?:---+|\[\s*scene\s*\])$/i.test(line)) {
      items.push({ type: 'pause', sec: scenePause });
      continue;
    }
    const pauseOnly = line.match(/^\[\s*pause(?:\s+([0-9.]+)s?)?\s*\]$/i);
    if (pauseOnly) {
      items.push({ type: 'pause', sec: pauseOnly[1] ? Number(pauseOnly[1]) : 0.5 });
      continue;
    }

    // Handle inline [pause ...] markers within a line
    const chunks = line.split(/(\[\s*pause(?:\s+[0-9.]+s?)?\s*\])/gi).filter(Boolean);
    for (const chunk of chunks) {
      const m = chunk.match(/^\[\s*pause(?:\s+([0-9.]+)s?)?\s*\]$/i);
      if (m) {
        items.push({ type: 'pause', sec: m[1] ? Number(m[1]) : 0.5 });
      } else {
        const cleaned = chunk.trim();
        if (!cleaned) continue;
        const sentences = splitIntoSentences(cleaned);
        for (let i = 0; i < sentences.length; i++) {
          items.push({ type: 'speech', text: sentences[i] });
          if (i < sentences.length - 1) {
            items.push({ type: 'pause', sec: sentencePause });
          }
        }
      }
    }
    items.push({ type: 'pause', sec: sentencePause });
  }

  // Collapse consecutive pauses into the maximum requested pause between speech segments
  const segments = [];
  let pendingPause = 0;
  for (const item of items) {
    if (item.type === 'pause') {
      pendingPause = Math.max(pendingPause, item.sec);
    } else {
      if (segments.length > 0) {
        segments[segments.length - 1].pauseAfter = Math.max(
          segments[segments.length - 1].pauseAfter,
          pendingPause || sentencePause
        );
      }
      segments.push({ text: item.text, pauseAfter: 0 });
      pendingPause = 0;
    }
  }
  return segments;
}

const segments = parseScriptSegments(rawScript);
if (!segments.length) {
  console.error('No speakable text found in script.txt.');
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });
const tmpDir = path.join(outDir, '.voice_tmp');
fs.mkdirSync(tmpDir, { recursive: true });

const SAMPLE_RATE = 48000;
const BYTES_PER_SAMPLE = 2; // 16-bit signed mono PCM
const BYTES_PER_SEC = SAMPLE_RATE * BYTES_PER_SAMPLE;

function secToBytes(sec) {
  const samples = Math.max(0, Math.round(sec * SAMPLE_RATE));
  return samples * BYTES_PER_SAMPLE;
}

function makeWavHeader(dataByteLength) {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataByteLength, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // PCM format
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(BYTES_PER_SEC, 28);
  header.writeUInt16LE(BYTES_PER_SAMPLE, 32);
  header.writeUInt16LE(16, 34); // bits per sample
  header.write('data', 36);
  header.writeUInt32LE(dataByteLength, 40);
  return header;
}

const LEAD_KEEP = 0.04; // preserve crisp consonant attack
const TAIL_KEEP = 0.09; // preserve natural breath/release
const pcmChunks = [];
const words = [];

// Small clean lead-in so word 0 never clips at t = 0.000
const initialLeadIn = 0.08;
pcmChunks.push(Buffer.alloc(secToBytes(initialLeadIn)));
let cursorSec = initialLeadIn;

for (let idx = 0; idx < segments.length; idx++) {
  const seg = segments[idx];
  const segDir = path.join(tmpDir, `seg_${idx}`);
  fs.mkdirSync(segDir, { recursive: true });

  const tts = new MsEdgeTTS();
  await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3, {
    wordBoundaryEnabled: true,
  });
  const { audioFilePath, metadataFilePath } = await tts.toFile(segDir, seg.text, { rate, pitch });
  tts.close();

  // Decode segment MP3 to raw 48kHz 16-bit mono PCM
  const rawPcmPath = path.join(segDir, 'seg.pcm');
  execFileSync(
    ffmpegPath,
    ['-y', '-i', audioFilePath, '-f', 's16le', '-acodec', 'pcm_s16le', '-ar', String(SAMPLE_RATE), '-ac', '1', rawPcmPath],
    { stdio: 'ignore' }
  );
  const fullPcm = fs.readFileSync(rawPcmPath);
  const fullDurSec = fullPcm.length / BYTES_PER_SEC;

  // Parse WordBoundary timestamps for this segment
  const rawMeta = JSON.parse(fs.readFileSync(metadataFilePath, 'utf8'));
  const metaItems = Array.isArray(rawMeta) ? rawMeta : rawMeta.Metadata || [];
  const segWords = [];
  for (const item of metaItems) {
    if (item.Type !== 'WordBoundary') continue;
    const d = item.Data || item;
    const s = (d.Offset ?? 0) / 1e7;
    const dur = (d.Duration ?? 0) / 1e7;
    const e = s + dur;
    const w = (d.text?.Text ?? d.Text ?? '').trim();
    if (w) segWords.push({ w, s, e });
  }

  // Re-attach original punctuation from this segment's text
  const segTokens = seg.text.split(/\s+/);
  let si = 0;
  for (const wObj of segWords) {
    const cleanW = wObj.w.toLowerCase().replace(/[^a-z0-9']/g, '');
    if (si < segTokens.length) {
      const cleanS = segTokens[si].toLowerCase().replace(/[^a-z0-9']/g, '');
      if (cleanW === cleanS) {
        wObj.w = segTokens[si];
        si++;
      }
    }
  }

  const firstS = segWords.length ? segWords[0].s : 0;
  const lastE = segWords.length ? segWords[segWords.length - 1].e : fullDurSec;

  const trimStartSec = Math.max(0, firstS - LEAD_KEEP);
  const trimEndSec = Math.min(fullDurSec, lastE + TAIL_KEEP);
  const startByte = secToBytes(trimStartSec);
  const endByte = Math.min(fullPcm.length, Math.max(startByte, secToBytes(trimEndSec)));
  const trimmedPcm = Buffer.from(fullPcm.subarray(startByte, endByte));
  // Apply short 6ms fade-in and 8ms fade-out ramps so segment splices never click/pop
  const totalSamples = Math.floor(trimmedPcm.length / 2);
  const fadeInSamples = Math.min(Math.round(SAMPLE_RATE * 0.006), Math.floor(totalSamples / 2));
  const fadeOutSamples = Math.min(Math.round(SAMPLE_RATE * 0.008), Math.floor(totalSamples / 2));
  for (let s = 0; s < fadeInSamples; s++) {
    const k = s / Math.max(1, fadeInSamples);
    trimmedPcm.writeInt16LE(Math.round(trimmedPcm.readInt16LE(s * 2) * k), s * 2);
  }
  for (let s = 0; s < fadeOutSamples; s++) {
    const idxSample = totalSamples - 1 - s;
    const k = s / Math.max(1, fadeOutSamples);
    trimmedPcm.writeInt16LE(Math.round(trimmedPcm.readInt16LE(idxSample * 2) * k), idxSample * 2);
  }
  const actualTrimStart = startByte / BYTES_PER_SEC;
  const actualTrimDur = trimmedPcm.length / BYTES_PER_SEC;

  // Emit shifted word timestamps
  for (const wObj of segWords) {
    words.push({
      w: wObj.w,
      s: Number((cursorSec + (wObj.s - actualTrimStart)).toFixed(3)),
      e: Number((cursorSec + (wObj.e - actualTrimStart)).toFixed(3)),
    });
  }

  pcmChunks.push(trimmedPcm);
  cursorSec += actualTrimDur;

  // Insert deterministic silence gap before next segment
  if (idx < segments.length - 1 && seg.pauseAfter > 0) {
    const tailPadAlready = Math.max(0, actualTrimStart + actualTrimDur - lastE);
    const extraSilenceSec = Math.max(0, seg.pauseAfter - tailPadAlready - LEAD_KEEP);
    if (extraSilenceSec > 0) {
      const silBuf = Buffer.alloc(secToBytes(extraSilenceSec));
      pcmChunks.push(silBuf);
      cursorSec += silBuf.length / BYTES_PER_SEC;
    }
  }
}

// Add small clean tail room at the end of the file (0.25s)
const tailPadBuf = Buffer.alloc(secToBytes(0.25));
pcmChunks.push(tailPadBuf);
cursorSec += tailPadBuf.length / BYTES_PER_SEC;

// Write stitched 48kHz WAV (+ optional broadcast vocal EQ/compression for punchy close-mic TikTok clarity)
const pcmTotalBytes = pcmChunks.reduce((sum, b) => sum + b.length, 0);
const wavPath = path.join(outDir, 'voice.wav');
if (broadcastEq) {
  const rawWavPath = path.join(tmpDir, 'voice_raw.wav');
  fs.writeFileSync(rawWavPath, Buffer.concat([makeWavHeader(pcmTotalBytes), ...pcmChunks]));
  const chain = [];
  if (Math.abs(formantLift - 1.0) > 0.005) {
    const newRate = Math.round(SAMPLE_RATE * formantLift);
    const invTempo = (1 / formantLift).toFixed(5);
    chain.push(`asetrate=${newRate}`, `aresample=${SAMPLE_RATE}`, `atempo=${invTempo}`);
  }
  chain.push(
    'highpass=f=90',
    'equalizer=f=240:t=q:w=1.0:g=1.4',
    'equalizer=f=3400:t=q:w=1.2:g=3.2',
    'acompressor=threshold=-18dB:ratio=3:attack=5:release=60:makeup=2',
    'loudnorm=I=-15:TP=-1.5:LRA=5'
  );
  execFileSync(
    ffmpegPath,
    [
      '-y', '-i', rawWavPath,
      '-af', chain.join(','),
      '-ar', String(SAMPLE_RATE), '-ac', '1', '-c:a', 'pcm_s16le', wavPath,
    ],
    { stdio: 'ignore' }
  );
} else {
  fs.writeFileSync(wavPath, Buffer.concat([makeWavHeader(pcmTotalBytes), ...pcmChunks]));
}

const wordsPath = path.join(outDir, 'words.json');
fs.writeFileSync(wordsPath, JSON.stringify(words, null, 2));

// Build 1-3 word caption chunks broken at punctuation (every spoken word exactly once)
const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'from', 'they', 'them', 'their', 'there', 'where',
  'when', 'what', 'which', 'about', 'into', 'just', 'very', 'really', 'actually', 'something',
  'anything', 'everything', 'because', 'through', 'before', 'after', 'would', 'could', 'should',
]);
const captions = [];
let buf = [];
const flushChunk = () => {
  if (!buf.length) return;
  const chunkText = buf.map((x) => x.w).join(' ');
  const candidates = buf.filter((x) => !STOP_WORDS.has(x.w.toLowerCase().replace(/[^a-z]/g, '')));
  const pool = candidates.length ? candidates : buf;
  const stressWord = pool.reduce((a, b) => (b.w.length > a.w.length ? b : a), pool[0]);
  captions.push({
    from: buf[0].s,
    to: Number((buf[buf.length - 1].e + 0.08).toFixed(3)),
    text: chunkText,
    stress: stressWord.w.replace(/[^a-zA-Z0-9]/g, ''),
    words: buf.map((x) => ({ w: x.w, s: x.s, e: x.e })),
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

// Pacing report (natural lively storytelling: 2.9-3.6 words/s, clean sentence & scene pauses)
const totalDur = words.length ? words[words.length - 1].e : 0;
const spokenSpan = words.length ? Math.max(0.01, words[words.length - 1].e - words[0].s) : 0;
const wps = spokenSpan > 0 ? words.length / spokenSpan : 0;
let maxPause = 0;
for (let i = 1; i < words.length; i++) {
  const gap = words[i].s - words[i - 1].e;
  if (gap > maxPause) maxPause = gap;
}

console.log(
  `Generated voice (${voiceName}, rate ${rate}, pitch ${pitch}, sentencePause ${sentencePause}s, scenePause ${scenePause}s):`
);
console.log(`  Audio:    ${wavPath} (${cursorSec.toFixed(2)}s)`);
console.log(`  Words:    ${wordsPath} (${words.length} words across ${segments.length} sentences)`);
console.log(`  Captions: ${captionsPath} (${captions.length} chunks)`);
console.log(
  `  Speed:    ${wps.toFixed(2)} words/s (target 2.9-3.6 natural speed) | Max pause: ${maxPause.toFixed(2)}s`
);
if (wps < 2.8 || wps > 3.7) {
  console.log(`  Tip: adjust --rate (e.g. --rate +2% or --rate +7%) to hit 2.9-3.6 words/s.`);
}
