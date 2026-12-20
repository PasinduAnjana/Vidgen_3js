# TOOLS.md — Three.js Story Shorts Toolkit

One-page command & layout sheet (read this instead of the source code on every new video).

> **Cloud / CPU-only VM Default:** Never render full videos locally on a no-GPU VM. **Always** use `tools/voice-omnivoice.mjs` (Colab T4 GPU) and `tools/render-colab.mjs` (Colab T4 GPU) by default. Use local `tools/stills.mjs` only for fast stills/overlap checks.

## Commands
| Command | Purpose |
|---|---|
| `node tools/voice-omnivoice.mjs <script.txt> [outDir] [--ref-audio ref.wav] [--ref-text "..."] [--speed 1.12] [--gpu T4]` | **(DEFAULT)** Generate consistent, punchy **OmniVoice (`float16`, 32 steps)** narration + `faster-whisper` word timestamps on a Colab GPU (auto-stops GPU on exit) |
| `node tools/render-colab.mjs <plan.resolved.json> [out.mp4] [--voice voice.wav] [--music bgm.mp3] [--music-stop 41.6] [--workers 3] [--gpu T4] [--keep-master]` | **(DEFAULT)** Offload full 1080×1920 @ 30 fps rendering + audio mix to a Colab GPU via `google-colab-cli`, download single compressed MP4 (`--keep-master` optional), and auto-stop GPU on exit |
| `node tools/resolve-plan.mjs <plan.json> [words.json]` | Resolve word anchors (`word#1+0.2`) to seconds and run plan rule checks |
| `node tools/stills.mjs <plan.json> [out.png]` | Render a compact stills contact sheet + print composition, overlap/clipping, and `maxHeadSharePct > 28%` warnings (no full render) |
| `node tools/voice.mjs <script.txt> [outDir] [--preset tiktok] [--voice en-US-BrianNeural] [--rate +12%] [--pitch +16Hz] [--formant-lift 1.12]` | Local Edge TTS fallback (use only if explicitly requested or Colab is unavailable) |
| `node tools/render.mjs <plan.json> [out.mp4] [--voice voice.wav] [--music bgm.mp3] [--music-stop 41.6] [--workers 2] [--resume] [--keep-master]` | Outputs a single compressed mobile-ready MP4 (`CQ 25` / `CRF 24`) with un-clipped padded audio mix (invoked internally by `render-colab.mjs` on Colab GPU) |
| `node tools/report.mjs <video.mp4> [plan.resolved.json]` | Post-render QA report (brightness, saturation, flicker, loudness, end-of-audio cutoff check vs `words.json`, composition) + 0.25 s hook strip |
| `node tools/fetch-freestylized.mjs [matName ...]` | Download/update 1K PBR sets from `freestylized.com` into `assets/materials/` |
| `node tools/fetch-skyboxes.mjs` | Download 2K cubemap skyboxes from `freestylized.com` into `assets/skyboxes/` |
| `node tools/preview-materials.mjs` / `preview-skyboxes.mjs` / `preview-trees.mjs` | Render visual inspection sheets for materials, lighting moods, and Ghibli trees |

> **Speed:** Uses hardware WebGL by default (~0.44 s/frame at 1080×1920 with MSAA + bloom). Set `SWIFTSHADER=1` only if a machine has no GPU.

## Creating New Videos & Scenes (Isolated Project Folders — Engine Stays Untouched)
> **Keep `threejs-toolkit/scene/` and `threejs-toolkit/tools/` untouched when making a new video.** Put each video in its own project folder (e.g. `../projects/<story-name>/` or `projects/<story-name>/`):
> ```
> projects/<story-name>/
> ├── script.txt
> ├── plan.json / plan.resolved.json
> ├── voice.wav / words.json / captions.json
> ├── places.js            # optional: custom story-specific places (export const PLACES = { my_place: buildMyPlace })
> ├── props.js             # optional: custom hand props (export const PROPS = { my_prop: buildMyProp })
> ├── assets/
> │   ├── materials/<name>/albedo.png (+ optional normal.png, roughness.png, metalness.png, ao.png)
> │   └── sfx/*.wav
> └── output/
> ```
> **How auto-loading works:** `tools/stills.mjs` and `tools/render.mjs` automatically mount the plan's directory at `/project/` and load `places.js`, `props.js`, and `assets/materials/*` from it (you can also set explicit paths in `plan.json` via `"modules": { "places": "/project/...", "props": "/project/..." }`).
> - Inside `places.js`, import `'three'` and any engine helpers like `import { createFoliageSystem } from '/scene/foliage.js';`.
> - **Do NOT force every video into the 4 starter scenes below.** Whenever a story calls for a different setting (e.g., classroom, grocery store, courtroom, subway, alley, rooftop, office, lab), build it in `<project>/places.js` returning `{ root, buildings, props, foliage, ground, anchors, getGroundY, updateWind }`, using stylized PBR textures (`freestylized.com/all-textures/` first, or image-generated seamless textures — never procedural math).
> - Verify UV direction/scale/proportions and run `node tools/stills.mjs <project>/plan.json` to confirm zero overlaps or visual artifacts.

## Starter Example Places & Anchors (`"place"` in `plan.json` — reuse only if the story truly fits)
### `main_street` (default)
- Street runs along **X** (`x = -45..45`), road center `z = 0` (`y = 0`, width `14`), north sidewalk `z = -12..-7` (`y = 0.28`), storefronts along `z = -13.5` facing `+Z`.
- Anchors: `hero_start` `[0, 0.28, -9.2]`, `friend_spot` `[3.6, 0.28, -8.8]`, `cafe_front` `[-4.5, 0.28, -9.5]`, `crosswalk` `[0, 0, -2.0]`, `crowd_1` `[-6.5, 0.28, -8.6]`, `crowd_2` `[6.2, 0.28, -9.2]`, `crowd_3` `[-11.0, 0.28, -9.0]`.

### `park` (`buildParkCourtyard`)
- Lush `grass_07` park lawn with `ground_tiles_21` cobblestone walkway & central plaza (`z = -4`), `bricks_wall_03` back wall (`z = -20`), `roof_tiles_02` wooden gazebo (`[11.5, 0, -11.5]`), benches, warm lanterns, and giant Ghibli whispering tree + sakura/golden grove.
- Anchors: `path_start` `[0, 0.14, 3.5]`, `plaza_center` `[0, 0.14, -3.5]`, `friend_park` `[3.2, 0.14, -4.2]`, `jogger_left` `[-4.2, 0.14, -5.8]`, `tree_spot` `[0, 0.14, -10.0]`.

### `bedroom` & `diner_interior` (film-set interiors, open on `+Z` for cameras)
- `bedroom` anchors: `bed_side` `[-2.2, 0, -4.2]`, `room_center` `[0.5, 0, -2.5]`, `desk_spot` `[4.8, 0, -4.5]`, `door_entry` `[5.5, 0, 1.0]`.
- `diner_interior` anchors: `counter_staff` `[0, 0, -7.8]`, `counter_front` `[0, 0, -3.2]`, `diner_hero` `[-1.8, 0, -2.6]`, `diner_friend` `[2.2, 0, -2.6]`, `booth_left` `[-6.8, 0, -2.0]`, `booth_right` `[6.8, 0, -2.0]`.
- **Multi-place videos:** Any shot in `plan.shots` can override `"place"`, `"mood"`, and `"skybox"` to cut between places in one video.

## Sound Effects & Hand Props
- **Hand props (`scene/props.js`):** set `"prop": "burger" | "phone" | "cup" | "broom" | "box" | "none"` in character `beats`.
- **Sound effects:** source free SFX from open libraries like `https://github.com/wyzowl/sfx-kit` and schedule them in `plan.sfx` (`[{"file": "assets/sfx/pop.wav", "at": "word#1", "volDb": -4}]`).

## Stylized PBR Material Pack (`assets/materials/<name>/`, from `freestylized.com`)
Each set has seamless `albedo.png`, OpenGL `normal.png`, `roughness.png`, `metalness.png`, and optional `ao.png`, loaded via `matPack.getMaterial(name, { repeat: [x, y], color, normalScale })`:
- `brick_warm` (`bricks_wall_03`), `brick_cream` (`white_bricks_wall_01`), `plaster_painted` (`plaster_wall_01`, tintable), `wood_planks` (`wooden_planks_22`), `wood_dark` (`wood_02`), `asphalt_road` (`asphalt_01`), `sidewalk_paver` (`concrete_tiles_01`), `cobblestone` (`ground_tiles_21`), `diner_tile` (`floor_tiles_01`), `grass_stylized` (`grass_07`), `metal_painted` (`metal_01`, tintable), `roof_shingles` (`roof_tiles_02`).
- **Asset & geometry standard (studio-quality 3D):** Build detailed, studio-grade stylized meshes with crisp silhouettes, beveled corners (`RoundedBoxGeometry`), layered architectural trims/frames/ceilings, and world-scaled UVs (`import { makeWorldUVBox } from '/scene/places.js'`) so textures never stretch or rotate incorrectly. High-detail meshes are welcome for hero props and environments; never leave bare untextured boxes.
- **Adding new materials (NO math/procedural textures):**
  1. Check **`https://freestylized.com/all-textures/`** first for common stylized PBR materials (brick, wood, stone, tiles, concrete, grass, metal, plaster, roof, etc.).
  2. For any surface or hero prop texture not found on `freestylized.com`, **generate color (`albedo.png`) and normal (`normal.png`) maps with image generation** (`512×512` or `1024×1024`) and save under `<project>/assets/materials/<name>/` (plus optional `roughness.png`, `metalness.png`, `ao.png`).
  3. **NEVER generate textures using math functions** (no canvas pixel/noise/brick/wood loops). Always verify UV direction, scale, and proportions on every mesh.

## Magical Cinematic Lighting & 2K Skyboxes (`assets/skyboxes/`)
- Presets: `day` (`sky_09`), `golden_hour` (`sky_clouds_06`), `blue_hour` (`sky_clouds_12`), `night` (`sky_87`), `cold_room`, `warm_interior`, `danger`.
- Override skybox in `plan.json` with `"skybox": "sky_09" | "sky_clouds_06" | "sky_clouds_12" | "sky_87" | "none"`.
- Post-processing: 4× MSAA `EffectComposer` → tight selective `UnrealBloomPass` (threshold `0.92–0.96`, strength `0.14–0.24`, radius `0.28`) → ACES `OutputPass` → post-ACES `CinematicGradeShader` (cool shadows / warm highlights + soft vignette, no HDR clipping). Includes rim lighting and optional mood-aware floating motes (`"motes": true | false`).

## Stylized Ghibli Foliage (`scene/foliage.js`)
- Custom Ghibli `ShaderMaterial` (blended radial sphere normals, Half-Lambert 3-stop chromatic ramp, fake SSS + rim glow, `receiveShadow = false` + `customDepthMaterial` dappled shadows, deterministic wind sway via `place.updateWind(t)`):
  - `createGhibliTree(x, z, scale, 'green' | 'sakura' | 'golden')` — flared `LatheGeometry` trunk + fluffy crossed leaf-cluster cloud canopy.
  - `createTieredTree(x, z, scale, 'spring')` — slender S-curved branching trunk + airy two-tier fine leaf spray.
  - `createGhibliBushPlanter(x, z, withBlossoms)`, `createGrassTuft(x, y, z, scale)`, and `loadCustomGLB(url, targetHeight)`.

## Character Options (R6 rig, 5.0 units tall, rounded cylindrical head + grounded contact shadow)
- Accessories: `cap`, `hair_short`, `hair_long`, `chef_hat`, `beanie` (ribbed cuff + star badge), `party_hat`, `headphones`, `none` (plus optional `"glasses": true` and `"shirtText": "..."`)
- Shirt styles: `hoodie`, `jacket`, `tshirt`, `apron`
- Animations: `idle`, `walk`, `run`, `wave`, `point`, `laugh`, `cheer`, `dance`, `jump`, `sit`, `eat`, `phone`, `flip_burger`, `flinch`, `look_around`, `cover_eyes`, `dribble`, `throw`
- Poses: `none`, `arms_up`, `shock`, `shrug`, `facepalm`, `head_down`, `point`
- Faces (30): `neutral`, `talk_a`, `talk_b`, `talk_c`, `blink`, `smile`, `grin`, `laugh`, `happy`, `wink`, `smug`, `side_eye`, `bored`, `worried`, `sad`, `cry`, `angry`, `furious`, `shocked`, `scared`, `surprised`, `suspicious`, `determined`, `nervous`, `sleepy`, `evil`, `confused`, `embarrassed`, `love`, `dead`
- Camera & Overlay Extras: `"captionStyle": "single"` for 1-word bold centered TikTok captions; shot sizes include `low_hero` & `aerial`; shots support `"crashZoom": { "at": 3.5, "dur": 0.16, "fovDelta": -14 }`; skybox-safe depth helpers in `/scene/atmosphere.js` (`createHorizonBackdrop`, `createLampLightCone`, `createNightMoon`) and CC0 `.glb` loader in `/scene/kits.js` (`loadGLBAsset`).
