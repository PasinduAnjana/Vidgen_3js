import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';

const args = process.argv.slice(2);
const scriptPath = args[0];
if (!scriptPath) {
  console.error(
    'Usage: node tools/voice-omnivoice.mjs <script.txt> [outDir] [--ref-audio ref.wav] [--ref-text "..."] [--instruct "..."] [--speed 1.12] [--sentence-pause 0.16] [--scene-pause 0.45] [--gpu T4]'
  );
  process.exit(1);
}

const getFlag = (name, fallback = null) => {
  const i = args.indexOf(name);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};

const outDir = path.resolve(args[1] && !args[1].startsWith('--') ? args[1] : path.dirname(scriptPath));
const speed = Number(getFlag('--speed', '1.12')) || 1.12;
const sentencePause = Math.max(0, Number(getFlag('--sentence-pause', '0.16')) || 0.16);
const scenePause = Math.max(0, Number(getFlag('--scene-pause', '0.45')) || 0.45);
const gpu = getFlag('--gpu', 'T4');
const instruct = getFlag('--instruct', 'male, young adult, high pitch, american accent');

// Resolve default reference audio profile if not explicitly provided
const defaultRefWav = path.join(os.homedir(), 'voice-profiles', 'default_ref.wav');
const defaultRefTxt = path.join(os.homedir(), 'voice-profiles', 'default_ref.txt');
let refAudio = getFlag('--ref-audio', null);
let refText = getFlag('--ref-text', null);
if (!refAudio && fs.existsSync(defaultRefWav)) {
  refAudio = defaultRefWav;
  if (!refText && fs.existsSync(defaultRefTxt)) {
    refText = fs.readFileSync(defaultRefTxt, 'utf8').trim();
  }
}

function findColabBin() {
  const candidates = [
    process.env.COLAB_BIN,
    path.join(os.homedir(), 'omnivoice-venv', 'bin', 'colab'),
    '/usr/local/bin/colab',
    'colab',
  ].filter(Boolean);
  for (const c of candidates) {
    if (c === 'colab' || fs.existsSync(c)) return c;
  }
  throw new Error('google-colab-cli (colab) not found. Install with: pip install google-colab-cli');
}

const colabBin = findColabBin();
if (process.env.COLAB_TOKEN_JSON) {
  const tokPath = path.join(os.homedir(), '.config', 'colab-cli', 'token.json');
  if (!fs.existsSync(tokPath)) {
    fs.mkdirSync(path.dirname(tokPath), { recursive: true });
    fs.writeFileSync(tokPath, process.env.COLAB_TOKEN_JSON, { mode: 0o600 });
  }
}
const rawScript = fs.readFileSync(scriptPath, 'utf8').trim();
if (!rawScript) {
  console.error('script.txt is empty.');
  process.exit(1);
}

// Script hygiene check: warn on digits
const digitMatches = rawScript.replace(/\[pause[^\]]*\]/gi, '').match(/\b\d+\b/g);
if (digitMatches) {
  console.warn(
    `Warning: digits found in script (${digitMatches.join(', ')}). Write numbers as words for cleaner TTS and captions.`
  );
}

// Parse script.txt into ordered speech segments with natural pauses
const ABBREV_RE = /\b(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc)\.$/i;
function splitIntoSentences(line) {
  const parts = [];
  let cur = '';
  for (const tok of line.trim().split(/\s+/)) {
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
  const items = [];
  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || /^(?:---+|\[\s*scene\s*\])$/i.test(line)) {
      items.push({ type: 'pause', sec: scenePause });
      continue;
    }
    const pauseOnly = line.match(/^\[\s*pause(?:\s+([0-9.]+)s?)?\s*\]$/i);
    if (pauseOnly) {
      items.push({ type: 'pause', sec: pauseOnly[1] ? Number(pauseOnly[1]) : 0.5 });
      continue;
    }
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
          if (i < sentences.length - 1) items.push({ type: 'pause', sec: sentencePause });
        }
      }
    }
    items.push({ type: 'pause', sec: sentencePause });
  }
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
const tmpDir = path.join(outDir, '.voice_omni_tmp');
fs.mkdirSync(tmpDir, { recursive: true });

const jobConfig = {
  segments,
  speed,
  instruct,
  hasRef: Boolean(refAudio && fs.existsSync(refAudio)),
  refText: refText || '',
};
fs.writeFileSync(path.join(tmpDir, 'job.json'), JSON.stringify(jobConfig, null, 2));

const pyJob = `import json, re, time, subprocess, sys
subprocess.check_call([sys.executable, "-m", "pip", "install", "-q", "omnivoice", "faster-whisper", "soundfile"])

import torch, numpy as np, soundfile as sf
from omnivoice import OmniVoice, OmniVoiceGenerationConfig
from faster_whisper import WhisperModel

with open("/content/job.json", "r", encoding="utf-8") as f:
    job = json.load(f)

device = "cuda:0" if torch.cuda.is_available() else "cpu"
dtype = torch.float16 if torch.cuda.is_available() else torch.float32
print(f"Device: {device} ({torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'CPU'}) dtype={dtype}", flush=True)

t0 = time.time()
model = OmniVoice.from_pretrained("k2-fsa/OmniVoice", device_map=device, dtype=dtype)
sr = getattr(model, "sample_rate", 24000)
print(f"Loaded OmniVoice in {time.time()-t0:.1f}s (sr={sr})", flush=True)

cfg = OmniVoiceGenerationConfig(num_step=32, guidance_scale=2.0)

def clean_edges(w, sr):
    # Trim leading/trailing near-silence and apply crisp 12ms fade-in/out to prevent splice clicks
    amp = np.abs(w)
    thr = max(0.008, float(np.max(amp)) * 0.015) if len(amp) else 0.01
    idx = np.where(amp > thr)[0]
    if len(idx) > 0:
        pad_l = int(sr * 0.025)
        pad_r = int(sr * 0.045)
        s0 = max(0, int(idx[0]) - pad_l)
        s1 = min(len(w), int(idx[-1]) + pad_r)
        w = w[s0:s1].copy()
    fi = min(int(sr * 0.012), len(w) // 3)
    fo = min(int(sr * 0.014), len(w) // 3)
    if fi > 1:
        w[:fi] *= np.linspace(0.0, 1.0, fi, dtype=np.float32)
    if fo > 1:
        w[-fo:] *= np.linspace(1.0, 0.0, fo, dtype=np.float32)
    return w

chunks = [np.zeros(int(sr * 0.08), dtype=np.float32)]
t1 = time.time()
for i, seg in enumerate(job["segments"]):
    kwargs = dict(
        text=seg["text"],
        language="en",
        speed=job["speed"],
        generation_config=cfg,
    )
    if job["hasRef"]:
        kwargs["ref_audio"] = "/content/ref_audio.wav"
        if job["refText"]:
            kwargs["ref_text"] = job["refText"]
    else:
        kwargs["instruct"] = job["instruct"]
    wavs = model.generate(**kwargs)
    w = wavs[0]
    if isinstance(w, torch.Tensor):
        w = w.float().cpu().numpy()
    w = clean_edges(np.asarray(w, dtype=np.float32).squeeze(), sr)
    chunks.append(w)
    if i < len(job["segments"]) - 1 and seg["pauseAfter"] > 0:
        chunks.append(np.zeros(int(sr * seg["pauseAfter"]), dtype=np.float32))
chunks.append(np.zeros(int(sr * 0.25), dtype=np.float32))

full = np.concatenate(chunks)
sf.write("/content/voice_raw.wav", full, sr)
dur = len(full) / sr
print(f"Synthesized {dur:.2f}s across {len(job['segments'])} lines in {time.time()-t1:.1f}s", flush=True)

# Exact word-level alignment via faster-whisper on GPU
t2 = time.time()
wmodel = WhisperModel("base.en", device="cuda" if torch.cuda.is_available() else "cpu", compute_type="float16" if torch.cuda.is_available() else "int8")
w_segs, _ = wmodel.transcribe("/content/voice_raw.wav", word_timestamps=True, language="en")
words = []
for s in w_segs:
    for w in (s.words or []):
        tok = (w.word or "").strip()
        if tok:
            words.append({"w": tok, "s": round(float(w.start), 3), "e": round(float(w.end), 3)})

# Re-attach original script punctuation/casing where tokens align
orig_tokens = " ".join(seg["text"] for seg in job["segments"]).split()
oi = 0
for wobj in words:
    cw = re.sub(r"[^a-z0-9']", "", wobj["w"].lower())
    for look in range(oi, min(len(orig_tokens), oi + 3)):
        co = re.sub(r"[^a-z0-9']", "", orig_tokens[look].lower())
        if cw and cw == co:
            wobj["w"] = orig_tokens[look]
            oi = look + 1
            break

with open("/content/words.json", "w", encoding="utf-8") as f:
    json.dump(words, f, indent=2)
print(f"Aligned {len(words)} words in {time.time()-t2:.1f}s", flush=True)
`;

const pyJobPath = path.join(tmpDir, 'colab_omni_job.py');
fs.writeFileSync(pyJobPath, pyJob);

const sessionName = `omnivoice-${Date.now().toString(36)}`;
const runColab = (cliArgs) => execFileSync(colabBin, cliArgs, { stdio: 'inherit' });

try {
  console.log(`Starting Colab ${gpu} GPU session '${sessionName}'...`);
  runColab(['new', '-s', sessionName, '--gpu', gpu]);
  runColab(['upload', '-s', sessionName, path.join(tmpDir, 'job.json'), '/content/job.json']);
  if (jobConfig.hasRef) {
    runColab(['upload', '-s', sessionName, path.resolve(refAudio), '/content/ref_audio.wav']);
  }
  runColab(['exec', '-s', sessionName, '--timeout', '600', '-f', pyJobPath]);

  const rawLocalWav = path.join(tmpDir, 'voice_raw.wav');
  const wordsPath = path.join(outDir, 'words.json');
  runColab(['download', '-s', sessionName, '/content/voice_raw.wav', rawLocalWav]);
  runColab(['download', '-s', sessionName, '/content/words.json', wordsPath]);

  // Master voice locally to 48kHz mono WAV @ -15 LUFS
  const wavPath = path.join(outDir, 'voice.wav');
  execFileSync(
    ffmpegPath,
    [
      '-y', '-i', rawLocalWav,
      '-af', 'highpass=f=85,acompressor=threshold=-18dB:ratio=3:attack=5:release=50:makeup=2,loudnorm=I=-15:TP=-1.5:LRA=5',
      '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', wavPath,
    ],
    { stdio: 'ignore' }
  );

  // Build 1-3 word caption chunks from aligned words.json
  const words = JSON.parse(fs.readFileSync(wordsPath, 'utf8'));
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
  for (let i = 0; i < captions.length - 1; i++) {
    if (captions[i].to > captions[i + 1].from) captions[i].to = captions[i + 1].from;
  }
  const captionsPath = path.join(outDir, 'captions.json');
  fs.writeFileSync(captionsPath, JSON.stringify(captions, null, 2));

  console.log(`\nOmniVoice GPU generation complete!`);
  console.log(`  Audio:    ${wavPath}`);
  console.log(`  Words:    ${wordsPath} (${words.length} words)`);
  console.log(`  Captions: ${captionsPath} (${captions.length} chunks)`);
} finally {
  console.log(`Stopping Colab GPU session '${sessionName}'...`);
  try {
    execFileSync(colabBin, ['stop', '-s', sessionName], { stdio: 'inherit' });
  } catch {
    // Ignore if already stopped
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
