import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TOOLKIT_DIR = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const planPath = args[0];
if (!planPath) {
  console.error(
    'Usage: node tools/render-colab.mjs <plan.resolved.json> [out.mp4] [--voice voice.wav] [--music bgm.mp3] [--music-db -10] [--music-stop 41.6] [--workers 4] [--gpu T4]'
  );
  process.exit(1);
}

const getFlag = (name, fallback = null) => {
  const i = args.indexOf(name);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};

const absPlan = path.resolve(planPath);
const projectDir = path.dirname(absPlan);
const planBase = path.basename(absPlan);
const outVideo = path.resolve(
  args[1] && !args[1].startsWith('--') ? args[1] : path.join(projectDir, 'output', 'video.mp4')
);
const voicePath = getFlag('--voice');
const musicPath = getFlag('--music');
const musicDb = getFlag('--music-db', '-10');
const musicStop = getFlag('--music-stop');
const workers = getFlag('--workers', '3');
const gpu = getFlag('--gpu', 'T4');
const keepMaster = args.includes('--keep-master');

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
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vidgen-colab-'));
const toolkitTar = path.join(tmpDir, 'toolkit.tar.gz');
const projectTar = path.join(tmpDir, 'project.tar.gz');

// Pack toolkit & isolated project folder cleanly (excluding node_modules and heavy outputs)
execFileSync('tar', [
  '-czf', toolkitTar,
  '--exclude=node_modules',
  '--exclude=output',
  '--exclude=.git',
  '-C', TOOLKIT_DIR, '.',
]);
execFileSync('tar', [
  '-czf', projectTar,
  '--exclude=output',
  '--exclude=.voice_tmp',
  '--exclude=.voice_omni_tmp',
  '--exclude=*.mp4',
  '-C', projectDir, '.',
]);

const renderCliArgs = [
  'tools/render.mjs',
  `/content/project/${planBase}`,
  '/content/out/video.mp4',
  '--workers', String(workers),
];
if (voicePath) {
  const relVoice = path.relative(projectDir, path.resolve(voicePath));
  renderCliArgs.push('--voice', relVoice.startsWith('..') ? '/content/extra_voice' : `/content/project/${relVoice}`);
}
if (musicPath) {
  const relMusic = path.relative(projectDir, path.resolve(musicPath));
  renderCliArgs.push('--music', relMusic.startsWith('..') ? '/content/extra_music' : `/content/project/${relMusic}`);
  renderCliArgs.push('--music-db', String(musicDb));
}
if (musicStop !== null) {
  renderCliArgs.push('--music-stop', String(musicStop));
}
if (keepMaster) {
  renderCliArgs.push('--keep-master');
}

const pyJob = `import json, os, subprocess, sys

def run(cmd, cwd=None):
    print("+", cmd if isinstance(cmd, str) else " ".join(cmd), flush=True)
    subprocess.check_call(cmd, shell=isinstance(cmd, str), cwd=cwd)

os.makedirs("/content/toolkit", exist_ok=True)
os.makedirs("/content/project", exist_ok=True)
os.makedirs("/content/out", exist_ok=True)

# Register Colab NVIDIA EGL ICD so headless Chrome uses the T4 GPU instead of CPU llvmpipe
for egl_lib in ("/usr/lib64-nvidia/libEGL_nvidia.so.0", "/usr/lib/x86_64-linux-gnu/libEGL_nvidia.so.0"):
    if os.path.exists(egl_lib):
        os.makedirs("/usr/share/glvnd/egl_vendor.d", exist_ok=True)
        with open("/usr/share/glvnd/egl_vendor.d/10_nvidia.json", "w") as f:
            json.dump({"file_format_version": "1.0.0", "ICD": {"library_path": egl_lib}}, f)
        os.environ["__EGL_VENDOR_LIBRARY_FILENAMES"] = "/usr/share/glvnd/egl_vendor.d/10_nvidia.json"
        os.environ["CHROME_ANGLE_BACKEND"] = "gl-egl"
        os.environ["LD_LIBRARY_PATH"] = "/usr/lib64-nvidia:" + os.environ.get("LD_LIBRARY_PATH", "")
        print(f"Registered NVIDIA EGL ICD -> {egl_lib}", flush=True)
        break

run(["tar", "-xzf", "/content/toolkit.tar.gz", "-C", "/content/toolkit"])
run(["tar", "-xzf", "/content/project.tar.gz", "-C", "/content/project"])

# Ensure Node.js 22 + Chromium/Chrome are available on Colab
run("which node >/dev/null 2>&1 && node -v || (curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt-get install -y -qq nodejs)")
run("which google-chrome >/dev/null 2>&1 || which chromium >/dev/null 2>&1 || (wget -q -O /tmp/chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb && apt-get update -qq && apt-get install -y -qq /tmp/chrome.deb)")

run(["npm", "ci", "--no-audit", "--no-fund"], cwd="/content/toolkit")
run("which ffmpeg >/dev/null 2>&1 || test -x node_modules/ffmpeg-static/ffmpeg || node node_modules/ffmpeg-static/install.js", cwd="/content/toolkit")

render_cmd = ["node"] + ${JSON.stringify(renderCliArgs)}
run(render_cmd, cwd="/content/toolkit")
`;

const pyJobPath = path.join(tmpDir, 'colab_render_job.py');
fs.writeFileSync(pyJobPath, pyJob);

const sessionName = `render-${Date.now().toString(36)}`;
const runColab = (cliArgs) => execFileSync(colabBin, cliArgs, { stdio: 'inherit' });

try {
  fs.mkdirSync(path.dirname(outVideo), { recursive: true });
  console.log(`Starting Colab ${gpu} GPU render session '${sessionName}'...`);
  runColab(['new', '-s', sessionName, '--gpu', gpu]);
  runColab(['upload', '-s', sessionName, toolkitTar, '/content/toolkit.tar.gz']);
  runColab(['upload', '-s', sessionName, projectTar, '/content/project.tar.gz']);
  if (voicePath && path.relative(projectDir, path.resolve(voicePath)).startsWith('..')) {
    runColab(['upload', '-s', sessionName, path.resolve(voicePath), '/content/extra_voice']);
  }
  if (musicPath && path.relative(projectDir, path.resolve(musicPath)).startsWith('..')) {
    runColab(['upload', '-s', sessionName, path.resolve(musicPath), '/content/extra_music']);
  }

  runColab(['exec', '-s', sessionName, '--timeout', '1800', '-f', pyJobPath]);

  runColab(['download', '-s', sessionName, '/content/out/video.mp4', outVideo]);
  console.log(`Downloaded compressed MP4 -> ${outVideo}`);
  if (keepMaster) {
    const phoneOut = path.join(path.dirname(outVideo), `${path.basename(outVideo, path.extname(outVideo))}_phone.mp4`);
    runColab(['download', '-s', sessionName, '/content/out/video_phone.mp4', phoneOut]);
    console.log(`Downloaded phone MP4      -> ${phoneOut}`);
  }
} finally {
  console.log(`Stopping Colab GPU session '${sessionName}'...`);
  try {
    execFileSync(colabBin, ['stop', '-s', sessionName], { stdio: 'inherit' });
  } catch {
    // Ignore if already stopped
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
