# The production pipeline: what to build for the user, and the traps (Three.js)

You build these tools once per user (in their project folder), in small files, then reuse them for every video. Keep each tool small and
testable; check every step with pictures. The code below is only for the spots where things silently go wrong; write the rest yourself.
**This is one way that worked, not the only way.** Ordinary parts (running ffmpeg, text-to-speech, drawing captions) you know already;
what is easy to miss are the Three.js / headless Chromium traps below. Structure and file names are up to you and the user, as long as
the four ideas of section 0 hold.

## 0. Architecture (why it is built this way)
- **The agent plans, scripts execute.** A video has thousands of frames; posing and capturing them must run in a Node render loop, never one tool
  call per frame from you (that would cost millions of tokens).
- **Everything is code and files.** Places, cast, plan, face PNGs, glTF kits: all rebuilt deterministically from files in seconds.
- **The voice is the clock.** Script -> voice -> word times -> a plan whose events are anchored to words ("vanishes#1" = the first time the word
  "vanishes" is spoken, plus an optional offset) -> resolved to seconds -> every frame posed at time `t`.
- **One pure frame function.** In the Three.js page, `window.renderFrame(t)` positions every character, sets animations, faces, poses, effects,
  light, camera, and calls `renderer.render(scene, camera)` (or `composer.render()`). It must be a **pure function of `t`** (no state carried
  between frames, no `requestAnimationFrame` loop running during capture).

Before the first real video, run a two-sentence story through the whole chain (voice, cast, plan, stills, render, assembly, report):
it finds broken joints, colour-space issues, or ffmpeg mismatches in minutes instead of in the middle of a video.

When the tools work, write a one-page `TOOLS.md` next to them: each command with its measured time; the places, their anchors and their
layout facts (which axis a street runs along, road and sidewalk widths, where trees and lamp posts stand, how big a room is); the cast
options; the plan defaults; and one-line query helpers. Every later chat reads that page instead of the source code.

Suggested pieces (all Node.js ES modules + Three.js):
- `scene/` — Three.js runtime (`index.html`, `rig.js`, `animations.js`, `places.js`, `lighting.js`, `camera.js`, `effects.js`, `planRunner.js`)
- `tools/resolve-plan.mjs` — word anchors -> seconds, rule checks
- `tools/stills.mjs` — captures a contact sheet of key times in headless Chromium
- `tools/render.mjs` — renders native 1080×1920 frames (resumable PNGs or raw RGBA piped to ffmpeg)
- `tools/assemble.mjs` — draws captions & post effects, muxes voice, normalises to -15 LUFS, makes phone copy
- `tools/voice.py` (or Node TTS/alignment) — generates `voice.wav` and `words.json`
- `tools/report.mjs` — composition projection + video quality report

## 1. Running Three.js in headless Chromium
Serve the `scene/` folder over a tiny local HTTP server (so ES modules, glTF files, and PNG textures load cleanly without CORS errors) and
drive it with `puppeteer-core` (reusing installed Chrome/Edge) or `playwright`:
```js
const browser = await puppeteer.launch({
  executablePath: chromePath, // local Chrome or Edge
  headless: 'new',
  args: [
    '--use-gl=angle',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--no-sandbox',
    '--disable-dev-shm-usage',
  ],
});
const page = await browser.newPage();
await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
await page.goto(`http://127.0.0.1:${port}/index.html`);
await page.waitForFunction(() => window.__READY__ === true);
```
Traps:
- **Hardware WebGL vs Software fallback (SwiftShader):** Use hardware WebGL by default (`--use-gl=angle`, ~0.1–0.45 s/frame at 1080×1920 with MSAA + bloom). Only pass `--use-angle=swiftshader --enable-unsafe-swiftshader` (e.g. via `SWIFTSHADER=1`) on headless machines without GPU access.
- **Colour space & tone mapping (critical):** Always configure the renderer explicitly so colours are never washed out or linear-dark:
  ```js
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(1080, 1920, false);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  ```
- **No `requestAnimationFrame` during capture:** Drive rendering strictly via `await page.evaluate((t) => window.renderFrame(t), t)`.
- **`preserveDrawingBuffer: true`:** Without it, canvas readbacks or screenshots between draws can return blank black frames.
- **Zero-copy / fast capture:** For 1080×1920 frames, `page.screenshot({ type: 'png' })` works cleanly (~0.06-0.25 s/frame). For even faster
  throughput, capture `canvas.toDataURL('image/png')` or `readPixels` RGBA piped directly into `ffmpeg` stdin (`-f rawvideo -pix_fmt rgba -s 1080x1920`).

## 2. Rendering frames
```js
await page.evaluate((t) => window.renderFrame(t), firstT); // warm-up: compiles shaders & uploads textures
for (let i = i0; i < i1; i++) {                            // global frame index -> resume & partial re-renders
  const outPath = path.join(framesDir, `frame_${String(i).padStart(5, '0')}.png`);
  if (fs.existsSync(outPath)) continue;
  const t = i / fps;
  await page.evaluate((time) => window.renderFrame(time), t);
  await page.screenshot({ path: outPath, type: 'png' });
}
```
- **Native 1080×1920:** Unlike Studio viewport crops (~534 px wide), Three.js renders every frame at full 1080×1920 with MSAA antialiasing.
  No cropping or upscaling is needed.
- **Resumable & partial re-renders:** Name frames by global index (`frame_00000.png`). When fixing one shot, delete only that shot's frame
  range and re-run.
- **Shadow performance:** Give story/practical `PointLight`s `castShadow = false` unless their shadow matters; keep `castShadow = true` on
  the main key `DirectionalLight` (2048×2048 shadow map).
- **No DepthOfField / Blur pass:** Never enable BokehPass or blur in `EffectComposer`; they blur characters near the camera and soften edges.

## 3. Camera code
```js
// Blend look directions as yaw/pitch angles, never as vectors (opposite vectors cancel out -> tips into sky or floor)
function dirToAngles(d) {
  const len = Math.hypot(d.x, d.y, d.z) || 1;
  return {
    yaw: Math.atan2(-d.x, -d.z),
    pitch: Math.asin(Math.max(-1, Math.min(1, d.y / len))),
  };
}
function blendLookDir(dir1, dir2, u) {
  const a1 = dirToAngles(dir1), a2 = dirToAngles(dir2);
  let dy = ((a2.yaw - a1.yaw + Math.PI) % (2 * Math.PI)) - Math.PI;
  if (dy < -Math.PI) dy += 2 * Math.PI;
  const yaw = a1.yaw + dy * u;
  const pitch = a1.pitch + (a2.pitch - a1.pitch) * u;
  return new THREE.Vector3(
    -Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    -Math.cos(yaw) * Math.cos(pitch),
  );
}
```
- Three.js `PerspectiveCamera.fov` is **vertical FOV in degrees** (identical to Roblox).
- Frame size from vertical FOV: `distance = H / (2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)))`, where `H` is frame height in world units
  (1 unit = 1 stud; R6 character = 5 units tall; eye height ~4.65). Level camera height = `4.65 - 0.167 * H`, clamped to `>= 2.2`.
- Always call `camera.updateProjectionMatrix()` after changing `camera.fov`, and `camera.lookAt(target)` after setting `camera.position`.
- Collision rules: `camera_and_shots.md` section 7 (use `THREE.Raycaster` against the `Buildings` and `Props` groups, skipping `Foliage`).

## 4. Sharp faces and characters
```js
// Crisp 1024x1024 transparent PNG face on a thin plane 0.015 units in front of the head front face
const tex = textureLoader.load(faceUrl);
tex.colorSpace = THREE.SRGBColorSpace;
tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
tex.generateMipmaps = true;
tex.minFilter = THREE.LinearMipmapLinearFilter;

const faceMat = new THREE.MeshBasicMaterial({
  map: tex,
  transparent: true,
  alphaTest: 0.05,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -1,
});
const faceCard = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.18), faceMat);
faceCard.position.set(0, 0, 0.615); // +Z is character forward in Three.js
headMesh.add(faceCard);
```
Preload every face texture into a `Map` before `window.__READY__ = true` so swapping `faceMat.map = faceTextures.get(name)` is instantaneous
with zero late frames. Full rig & face drawing details: `characters_and_faces.md`.

## 5. Light preset reset
Keep a single `applyLightingPreset(scene, renderer, presetName)` function that **clears all existing lights, sky/background, and fog** from a
dedicated `lightingGroup` before adding the new preset's `DirectionalLight`, `HemisphereLight`, `Sky` / background colour, `FogExp2`, and
camera-attached fill `PointLight`. Never stack two light presets or leave stray lights from a previous place.

## 6. The plan (what you write per video)
A JSON file you write after the voice exists, read by the scene runner:
- `places`: which place, mood, life (groups that react to events, walkers, cars).
- `cast`: ids and appearance (saved hero from `my_cast.json`, archetypes).
- `shots`: from/to time (or word anchors), a `why`, and a camera route (stations with size, subject, side, or explicit position and look target; whip/turn timing).
- `beats` per character: start position (named anchor), walk paths, animation, face, pose (+ until), look at, turn to, effects (vanish), talking.
- `post`: full-frame flashes, black, tint, timed to words.
- **Per-story hook:** give `planRunner.js` a per-story JS hook `storyHook(t, ctx)` that runs every frame after posing, written as a pure
  function of `t`, using resolved anchor times from `resolved_plan.json` (e.g. `ctx.anchors["huss#10"]`) so re-recording the voice automatically
  re-times every prop and sticker.

Resolve word anchors to seconds in `resolve-plan.mjs`; check the plan (unknown characters, shots without a `why`, two close-ups in a row, a
single static station over 3 s; limits from `styles.md`) before rendering. Print every resolved anchor with its timestamp and surrounding
sentence so common words ("we", "the", "next") never pick the wrong occurrence.
- **Character state belongs to a place.** When a character vanishes, teleports, or moves to a new place, reset its look target, pose, and
  talking state; park hidden characters at `y = -500` (`visible = false`) and never let others look at them.

## 7. Voice
- **Natural speed, slightly cartoony pitch & crisp pauses (never robotic, rushed, or sluggish):** Voiceovers and dialogs must run at a **natural conversational speed** (**2.9–3.6 words/s**, default `--rate +4%`) with a **slightly high-pitched, lively cartoony voice** (default `--pitch +5Hz` — upbeat and expressive, **not** a squeaky baby voice), genuine emotion, and crisp breathing room between sentences (`0.28s`) and scenes (`0.55s`). Put one sentence per line in `script.txt`, a blank line or `[scene]` between scenes, and `[pause 0.5]` for dramatic beats before twists or punchlines.
- **Zero-setup Node option (included in `tools/voice.mjs`):** `msedge-tts` with `wordBoundaryEnabled: true` synthesizes segment-by-segment, stitches sample-accurate 48kHz PCM with deterministic sentence/scene pauses (`voice.wav`), and writes exact shifted word timings (`words.json`), 1–3 word caption chunks (`captions.json`), and a pacing report (words/s vs 2.9–3.6 target) in seconds with no large model downloads.
- **100 % offline local option:** Kokoro text-to-speech (`kokoro-onnx` / `kokoro-js`) for placeholder or final voice; word timings with `faster-whisper` (`word_timestamps=True`). Decode audio with ffmpeg and pass PCM samples (avoid PyAV decoder issues).
- Or the user's own recording / licensed AI voice: transcribe and align recognised words to `script.txt` with a sequence matcher (keep
  recognised timing, script spelling; spread unmatched words over their section).
- `words.json` = `[{"w": word, "s": start, "e": end}]`. Report words per second and longest pause.

## 8. Assembly
- Draw captions per frame (either in an HTML/Canvas overlay inside the render page or via Node/Canvas/Pillow/ffmpeg `drawtext` in assembly)
  and apply full-frame post effects (flash, red tint, shake), then encode with ffmpeg (`libx264`, `-crf 16`, `-pix_fmt yuv420p`, `30 fps`)
  and mux `voice.wav`.
- Assert in code before rendering that every spoken word appears in captions **exactly once** and in sync; break chunks at punctuation.
- Loudness: `ffmpeg -i in.mp4 -c:v copy -af loudnorm=I=-15:TP=-1.5:LRA=11 -ar 48000 -c:a aac -b:a 192k out.mp4`.
- Music and sound effects: ask the user (many add music in TikTok/YouTube). Never include copyrighted music. When sound effects are needed, pull free SFX from open libraries such as `https://github.com/wyzowl/sfx-kit` and time them in `plan.sfx` (`[{"file": "assets/sfx/pop.wav", "at": "shouting#1", "volDb": -4}]`) or mix background music with `--music track.mp3 --music-db -10`.
- Make a smaller phone copy (`-crf 24`, under ~30 MB) so the user can watch it on their phone immediately (built into `tools/render.mjs`).
- Fonts: bundle a bold open-source font (e.g. Montserrat ExtraBold, Poppins Black, or Inter ExtraBold) in the project folder.

## 9. Quality report (before showing the user)
Measure on the finished video and compare with `viral_patterns.md` and the user's chosen colour look:
- Resolution (1080×1920) and fps (30); first cut or strong motion by 1.5 s; median shot length; share of time with camera moving; share of
  time in shots >= 3 s; median saturation (mean of `(max - min) / max` on a small downscale); mean brightness; unplanned single-frame
  flashes/black frames/jumps (flicker); loudness and true peak; silence.
- **Composition & Overlap/Artifact Check (mandatory after creating anything):** in `stills.mjs` / `report.mjs`, run `window.measureComposition(t)` AND `window.checkOverlaps(t)` every 0.5 s (or across all key timestamps) to detect character-to-character overlaps, wall/prop clipping, camera clipping, and floating/sunken feet. Visually inspect stills for any remaining artifacts (z-fighting, stretched/rotated UVs, props intersecting counters/tables) and fix them before rendering.
- Generate a contact sheet (one frame per shot, ~1400 px wide) and a 0.25 s strip of the first 3 s. Numbers never replace looking: show the user the clip.
