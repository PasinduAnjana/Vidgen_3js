# Blocky story shorts with Three.js (no Roblox Studio)

A free agent skill for making viral-quality vertical (9:16) narrated blocky story shorts in the style of the viral "In this town, ..." videos — **rendered entirely with Three.js + headless Chromium + ffmpeg**, with **zero Roblox Studio dependency**.

A narrator tells a strange little story, and articulated 3D blocky (R6-proportioned) characters act it out in rich PBR 3D towns and interiors. The agent builds the places, dresses the characters, plans every camera move to the spoken words, renders native 1080×1920 frames headlessly in the background, and adds voice and captions. No AI video generator is involved: everything you see is deterministic 3D code you own.

The skill is a foundation, not a template. Your story, your characters, and your style stay your own.

## Why Three.js instead of Roblox Studio?
- **No Roblox Studio or MCP required.** Runs anywhere Node.js and Chromium run (Windows, macOS, Linux, CI/headless servers).
- **Native 1080×1920 sharpness.** Renders directly at full vertical HD (instead of cropping a ~534 px-wide Studio viewport).
- **True background rendering.** Headless Chromium renders without needing a visible window on screen, with no Studio crashes or MCP timeouts.
- **No engine quirks.** Crisp 1024×1024 PNG/SVG face textures map directly onto the head; 3D/2D comic stickers render cleanly; no `AvatarJointUpgrade` toggle, `WeldConstraint` artifacts, or hidden Creator Store scripts.

## What you get instead of starting from zero
- **The traps, already solved.** All visual, camera, staging, acting, lighting, caption, and WebGL/Three.js pitfalls documented with fixes: flickering transparent bodies, washed-out tone mapping, camera inside walls/trees, captions out of sync, z-fighting face cards, flat "toy block" worlds.
- **Measured numbers instead of guesses.** What viral shorts of this kind had in common and what weak ones got wrong, measured frame by frame: the first 1.5 seconds, how many places, how the camera moves, how long a shot lasts, how loud, how fast the narrator talks.
- **A workflow that does not waste your time.** Story, voice, first place, your yes, then the rest. Built-in composition checks find problems in seconds before a full render does, and token rules keep chats fast.
- **A style menu instead of one look.** Options for tone, world, faces, camera, captions, voice, graphics, and sound. Pick what you like; everything you do not choose stays on tested defaults.

## What you need
- Node.js 20+ (with `three`, `playwright` or `puppeteer-core`, and `ffmpeg` or `ffmpeg-static`)
- Optional: Python 3.10+ for local TTS (`kokoro-onnx`) and word alignment (`faster-whisper`), or any voice recording / TTS provider you have rights to.

## What happens
**The first time (once):** The agent checks your environment and sets up your reusable Three.js toolkit in your project folder (or uses the included starter toolkit): the R6-proportioned Three.js rig, animation library, PBR place builders & glTF loader, face generator, camera & collision engine, headless Chromium frame renderer, ffmpeg assembler, voice/alignment script, and quality report. You choose your style from the menu and your channel's hero from a few options.

**Every video:**
1. You bring the story. The agent shapes it into a script with the structure of the hits and changes nothing without your yes.
2. Voice: a free local text-to-speech voice, or your own recording. The spoken words become the clock of the whole video.
3. The agent plans and renders the **first place only** (5–15 s) and shows it to you.
4. After your yes, it renders the rest in the background, checks the finished video against measured numbers, and shows it to you.

Use one fresh chat per video; long chats get slow and expensive.

## What's inside
| File | What it is |
|---|---|
| `SKILL.md` | Principles, what is fixed and what is free, the workflow step by step, the time and token budget |
| `references/styles.md` | The style menu: options per area, marked tested / seen in hits / possible |
| `references/viral_patterns.md` | What viral shorts do and weak ones do not (story, hook, places, camera, look, cast, faces, captions, sound) |
| `references/story.md` | Story structure, writing rules, the hook check |
| `references/directing.md` | Staging: how to show each sentence so it is funny, exciting, mysterious, eerie or warm, without changing the story |
| `references/camera_and_shots.md` | Shot size per sentence, when to move and when to cut, distances, 9:16 framing, staging for the camera |
| `references/world_and_light.md` | Building rich PBR places from CC0 glTF kits + textures, filling them with life, Three.js lighting per mood, colour |
| `references/characters_and_faces.md` | Building & dressing R6-proportioned Three.js characters by code, the cast system, drawing your face set, sharp faces |
| `references/animation_and_effects.md` | Deterministic `frame(t)` animation, acting, hand props, flicker-free effects, comic stickers |
| `references/pipeline.md` | How the Three.js + headless Chromium + ffmpeg toolkit fits together, with code for the spots where things silently go wrong |
| `references/troubleshooting.md` | Every bug hit so far (film craft + Three.js/WebGL): what you see, why, what to do |
| `references/craft.md` | Film craft research with sources (cutting, moves, framing math, acting, Three.js lighting) |

## Fair play
- Use your own stories and characters. Never copy another channel's characters, videos, or look one to one.
- Use only CC0 / properly licensed glTF models, PBR textures, fonts, music, and sound effects.

## License
MIT (see `LICENSE`). Adapted from `roblox-in-this-town` to run standalone with Three.js.
