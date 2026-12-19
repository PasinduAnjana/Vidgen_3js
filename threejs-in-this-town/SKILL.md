---
name: threejs-in-this-town
description: Know-how and workflow for making viral-quality vertical (9:16) narrated blocky story shorts ("In this town, ..." and similar) rendered standalone with Three.js, headless Chromium, and ffmpeg (no Roblox Studio required) - what goes viral and what does not (measured), how to build PBR places from CC0 glTF kits, R6-proportioned Three.js characters, sharp 2D faces, deterministic acting, camera moves, effects, voice, captions, and quality checks, plus known pitfalls and fixes. Use when the user wants to make blocky/Roblox-style story videos, an "In this town" short, or a 3D TikTok/YouTube Short with narration without Roblox Studio.
---

# Blocky story shorts with Three.js ("In this town, ...")

This skill is knowledge and a workflow, not a template. It tells you what viral blocky story shorts have in common, what to avoid, how to build every piece in **Three.js + headless Chromium + ffmpeg**, and where things silently go wrong. You build the user's own tools, places, characters, and faces with them, in their style. Nothing here should make two users' videos look the same.

## Principles
1. **The story is king.** Hits share a production baseline (`references/viral_patterns.md`); the story decides. Protect the baseline, help sharpen the story, never replace the user's idea with your own.
2. **The voice is the clock — and it must feel human.** Script -> voice -> word times -> every event anchored to a spoken word. Voice delivery must be at a **natural speed** (neither rushed nor sluggish: `2.9–3.6 words/s`, `--rate +4%`), with a **slightly high-pitched, lively cartoony voice** (`--pitch +5Hz` — upbeat and expressive, never a squeaky baby voice), real emotion, and crisp pauses between sentences (`0.28s`) and scenes (`0.55s`).
3. **Build new, story-specific places inside the video's project folder — keep the core engine untouched.** The 4 built-in scenes (`main_street`, `park`, `bedroom`, `diner_interior`) are starter examples, NOT a fixed menu. For every new video, create an isolated project folder (e.g. `projects/<story-name>/`) and **design and build new custom scenes** in `<project>/places.js` (`export const PLACES = { ... }`), optional custom props in `<project>/props.js` (`export const PROPS = { ... }`), and story-specific textures/SFX in `<project>/assets/` — without editing `threejs-toolkit/scene/` or `tools/`. Only reuse an existing place when the story explicitly takes place there AND the user wants it reused. Few places per video (2–4), revisited; each place has the people who belong there; cut only for a reason. Always verify that UVs on every mesh are in the correct direction, scale, and proportions (no stretched or unclear UVs). Characters must always feel **very live, never static poses** — actively moving, gesturing, breathing, shifting weight, reacting, and **lip-syncing** whenever they speak. The tested default camera travels through a place like a player camera (wide lens, above head height); other camera styles are in `references/styles.md`.
4. **Look before you show — and check for overlaps/artifacts.** After creating any scene, prop, cast placement, or video, always check stills and run overlap/artifact checks (`tools/stills.mjs`) for clipping, overlapping characters/props/walls, floating objects, z-fighting, UV stretching, and camera obstructions. Check the first 3 s as a 0.25 s strip and faces at full size. The camera inside a tree, wall, or person, overlapping geometry, and faces turned away from the camera are the most common failures.
5. **One place first.** Build and render place 1 (5-15 s), get the user's yes, then the rest. Change one thing at a time.
6. **Readable beats busy, and surprising beats flat.** In every style the viewer must see at once who, where and what happens. Within that, stage each sentence as boldly as it allows: bigger, funnier, stranger (`references/directing.md`). Never add story the script does not have. Random extras, effects and cuts that serve nothing make videos worse.
7. **Studio-quality 3D assets + PBR materials with color & normal maps (NEVER math textures).**
   - **Geometry quality:** Build studio-grade stylized 3D scenes and hero props with rich, readable detail — beveled edges (`RoundedBoxGeometry`), framed mullioned windows, layered cornices/baseboards/ceilings, world-scaled UVs (`makeWorldUVBox` from `/scene/places.js` so textures never stretch or mis-orient), and grounded contact shadows. High-detail stylized meshes are welcome whenever they elevate silhouette and storytelling; never settle for bare untextured boxes.
   - **Textures (strict source order):**
     1. Always check **`https://freestylized.com/all-textures/`** first for common PBR materials (brick, wood, stone, tile, grass, concrete, plaster, metal, roof, asphalt, fabric).
     2. For any custom/story-specific surface or hero prop texture not found on `freestylized.com`, **generate seamless color (`albedo.png`) and normal (`normal.png`) maps using image generation** (save into `<project>/assets/materials/<name>/` along with optional `roughness.png`, `metalness.png`, `ao.png`).
     3. **NEVER generate textures with math functions** (no procedural canvas pixel noise, sine-wave wood, or programmatic brick/tile loops). Always verify UV direction, scale, and proportions on every mesh.
8. **Fair play.** Never copy another channel's characters, faces, scripts, or videos. Use only CC0 or properly licensed 3D models, textures, fonts, music, and voices.

## What is fixed and what is free
Keep these three layers apart, also when you talk to the user:
1. **Technical foundation - always.** How Three.js, WebGL rendering, shadows, colour spaces, voice, and assembly break, and the fixes (`troubleshooting.md`, `pipeline.md`). This is not taste: a flickering body, washed-out linear colours, a camera inside a wall, or captions out of sync are broken in every style.
2. **Measured baseline - the default.** What viral shorts of this kind had in common (`viral_patterns.md`): a readable face early, few places, captions, a clear voice. Formats move; break a point on purpose if the user wants to, and look at the result.
3. **Style - the user's.** World, body proportions, faces, camera style, captions, voice, tone, graphics, music. The numbers in this skill describe the tested defaults, not the only way. Offer the options in `styles.md`, build one sample in the chosen style, let the user judge it.

## Channel Production Defaults (Locked Style — Apply Automatically in Every New Chat)
Unless the user explicitly asks for a different style, every new video in this repo uses these tested viral TikTok defaults:
- **Voice & Speech Style (OmniVoice on Colab T4 GPU):**
  - Use `node tools/voice-omnivoice.mjs <script.txt> <outDir> --speed 1.12 --sentence-pause 0.16 --scene-pause 0.45 --gpu T4` (runs OmniVoice `float16`, 32 steps + `faster-whisper` word alignment on Colab T4 GPU and auto-stops the GPU on exit).
  - Before running `voice-omnivoice.mjs` in a fresh VM, ensure the channel voice profile exists at `/home/antigravity/voice-profiles/default_ref.wav` and `default_ref.txt` (if missing and `gdrive` is connected, download them from Google Drive `Vidgen/voice-profile/`).
  - If `colab` is not yet signed in, run the quick PKCE OAuth flow (`colab_cli/auth.py` with `autogenerate_code_verifier=True` + `<credential-card>`), or fall back to `node tools/voice.mjs <script.txt> <outDir> --preset tiktok` if the user prefers local Edge TTS.
- **Two-Gear Pacing & Sound Design:**
  - **Setup gear:** Snappy, zero-dead-air narration (`--sentence-pause 0.16`, fast 1.2–2.2s camera cuts) with continuous upbeat BGM (`--music-db -10`) and timed SFX on physical actions.
  - **Twist gear:** Use `[pause 0.55]` in `script.txt` and `--music-stop <sec>` (or `plan.musicStop`) in `render.mjs`/`render-colab.mjs` to **hard-cut the background music to dead silence** right when the twist lands.
- **Captions:** Set `"captionStyle": "single"` in `plan.json` for bold centered 1-word TikTok captions (auto-highlighted yellow on ALL-CAPS / `!` shouts).
- **3D Look & Camera Energy:**
  - Use the upgraded smooth cylindrical R6 rig (`rig.js` with grounded contact shadows, ribbed star beanies, party hats, 3D glasses, custom `shirtText`), bold cartoon faces (`wink`, `happy`, `laugh`, `shocked`), and expressive physical animations (`run`, `flinch`, `look_around`, `cover_eyes`, `dribble`, `throw`).
  - Mix dynamic camera angles: `aerial` neighborhood establishing sweeps, `low_hero` upward hero shots, `crashZoom` FOV punch-ins on reveals, comic `speed_lines`, skybox-safe horizon/moon/lamp-cone helpers (`/scene/atmosphere.js`), and CC0 `.glb` props (`/scene/kits.js`).
- **GPU Rendering:** Offload full `1080×1920 @ 30 fps` renders to Colab T4 GPU via `node tools/render-colab.mjs <plan.resolved.json> <out.mp4> --voice <voice.wav> [--music ...] [--music-stop ...] --workers 4 --gpu T4` (auto-stops GPU on exit), then upload finished MP4s to Google Drive when `gdrive` is connected.

## Workflow
**Once per user (setup)** - if the user's Three.js toolkit already exists, read their `TOOLS.md` and go straight to the per-video steps:
1. Check the environment: Node.js 20+, Chromium/Edge/Chrome (or Playwright bundled Chromium), ffmpeg (or `ffmpeg-static`), and optionally Python 3.10+ for local TTS (`kokoro-onnx`) / alignment (`faster-whisper`).
2. Build or configure the user's Three.js toolkit in their project folder, small and testable (`references/pipeline.md`):
   - Three.js scene runtime (`index.html` + ES modules: R6 rig, procedural/glTF place builders, light presets, animation & poses, effects, camera route & collision, deterministic `window.renderFrame(t)` API)
   - Plan resolver (word anchors -> seconds, rule checks)
   - Stills tool (captures a contact sheet of key times via headless Chromium)
   - Render loop (captures native 1080×1920 frames or pipes raw RGBA into ffmpeg)
   - Assembly (captions, full-frame post effects, voice mux, -15 LUFS loudness, phone copy)
   - Voice tool + quality report (composition projection + video metrics)
   Run a two-sentence story through the whole chain once, then write `TOOLS.md`. Reuse it for every video.
3. Agree on their style (`references/styles.md`): first the colour look as a picture choice (one sample corner rendered in three looks: Bright game, Natural, Film mood), then at most 2-3 questions about feeling and taste and links to creators they like. Change the sample until they say yes. Unchosen areas stay on the defaults.
4. Build their cast: if they want a recurring hero, 2-3 options in their style, shown as a sheet; the user picks; save it (`my_cast.json`). Generate their face set (`references/characters_and_faces.md`).
5. Build the places their stories need (`references/world_and_light.md`). New stories add places over time.

**Per video:**
| # | Step | Read |
|---|---|---|
| 1 | Story: idea -> script. Rule stories: rule, hero, planted details, escalation, twist; other stories keep their own shape. **User approves.** | `story.md`, `viral_patterns.md` |
| 2 | Voice and word times (natural, emotional flow with pauses — never robotic) | `pipeline.md` 7 |
| 3 | **Build new story-specific places** in `<project>/places.js` (`export const PLACES = { ... }`, leaving the core engine untouched; do NOT force the story into the 4 starter places; check UVs for direction, scale, and proportions + run overlap check), and cast each place with living, active people and story props | `world_and_light.md`, `characters_and_faces.md` |
| 4 | Plan **place 1 only**: per sentence what the viewer sees and the idea that makes it worth watching, camera route, beats per character, effects | `directing.md`, `camera_and_shots.md`, `animation_and_effects.md`, `pipeline.md` 6 |
| 5 | Measure composition + check for overlaps and visual artifacts (clipping, floating objects, UV issues, z-fighting), one stills sheet; fix in one pass | `troubleshooting.md`, `pipeline.md` 9 |
| 6 | Render place 1 + assemble, look at it yourself -> **user approves**. While they watch, build and check place 2 (do not render it yet) | `pipeline.md` 2, 8 |
| 7 | Plan the other places the same way (measure, one sheet each), render all in the background, assemble, quality report, fix, show | `pipeline.md` 9 |

## Token and time budget
- **One video = one fresh chat.** Never continue a long conversation or fork one: every step re-reads the whole history.
- **Keep a one-page command sheet** (`TOOLS.md`) next to the user's tools: commands, measured render speeds, existing places and anchors, cast options. Read it instead of the source code.
- **Plan place by place.** Write the plan for place 1 only, take stills, render it, get the user's yes, then plan the rest.
- **Short plans through good defaults:** the scene code's default framing is the player camera; write sizes only for accents. Fix plans with small edits, not scripts that rewrite the file.
- **Measure before you render:** the composition check (people in frame, close-up share, field of view) runs in milliseconds in Three.js from the plan and finds "too close, only one person" before a render does.
- **Stills: one sheet per place** (8-12 frames), fix everything you see on it in one pass, then confirm only the frames you changed. Keep sheets compact (~1400 px wide is enough to judge).
- Read a reference when you reach its step, not all at once. `craft.md` (film craft with sources, long) only for specific questions: search it.
- Never pose and capture frames one tool call at a time: the render loop is a Node script running in the background (~0.04-0.25 s per 1080×1920 frame depending on GPU/SwiftShader; a 60-75 s video takes ~2-10 minutes). Wait for it to finish; do not poll.
- Read the quality report as text first. Core tools (`render.mjs`, `voice.mjs`, `rig.js`, `faces.js`) and the user's recurring hero are reused across videos without editing the engine; **new stories build fresh, story-specific places in `<project>/places.js`** rather than recycling the same starter scenes in every video.

## Talking to the user
- Talk in their language. Ask once which language the video's voice and on-screen text should be in, and keep it.
- Ask about feelings and choices they can judge ("should the shock feel bigger?", "which hero?"), never about technique; give one recommendation.
- After criticism: measure and look first, then change one thing, then show the same moment again. Keep every version; never overwrite an approved one.

## References
- `references/styles.md` - the style menu: options per area (world, body, faces, camera, captions, voice, tone, graphics, music) and how to choose
- `references/directing.md` - staging each sentence so it is funny, exciting, mysterious, eerie or warm, without adding story
- `references/viral_patterns.md` - what hits do and weak videos do not (story, hook, places, camera, look, cast, faces, captions, sound)
- `references/story.md` - structure, writing rules, hook check
- `references/camera_and_shots.md` - shot size per sentence, move or cut, routes, distances, 9:16 framing, keeping the camera out of things
- `references/world_and_light.md` - loading CC0 glTF kits + PBR textures, building places, life, Three.js mood light, colour
- `references/characters_and_faces.md` - building and dressing R6-proportioned Three.js rigs by code, the cast system, drawing a face set, sharp faces in WebGL
- `references/animation_and_effects.md` - deterministic `frame(t)` animation, poses, acting timing, flicker-free effects, comic stickers
- `references/pipeline.md` - what to build and how it fits together, with code for the traps (Three.js + headless Chromium, rendering, camera, faces, light, voice, assembly, QA)
- `references/craft.md` - film craft research with sources (cutting, moves, framing math, acting, Three.js lighting)
- `references/troubleshooting.md` - every known bug (craft + Three.js/WebGL) and its fix
