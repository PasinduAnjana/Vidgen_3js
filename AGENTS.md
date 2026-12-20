# Vidgen_3js — Mandatory Agent Rules (Loaded Automatically on Turn 1)

Before creating or editing any video in this repository, read `threejs-in-this-town/SKILL.md` and `threejs-toolkit/TOOLS.md`, and strictly follow these rules:

## 1. ALWAYS Use Google Colab T4 GPU for Voice & Full Video Renders (NEVER Render Locally on CPU)
- If this machine has no local GPU (`nvidia-smi` fails), **NEVER** run `tools/render.mjs` for full video renders and **NEVER** silently fall back to `tools/voice.mjs` (Edge TTS) without explicit user approval.
- **Voiceover (Mandatory Default):** Use **OmniVoice (`float16`, 32 steps) + `faster-whisper`** on Colab T4 GPU:
  ```bash
  node tools/voice-omnivoice.mjs ../projects/<story>/script.txt ../projects/<story> --speed 1.12 --sentence-pause 0.16 --scene-pause 0.45 --gpu T4
  ```
- **Full Video Rendering (Mandatory Default):** Use Colab T4 GPU:
  ```bash
  node tools/render-colab.mjs ../projects/<story>/plan.resolved.json ../projects/<story>/output/<story>.mp4 --voice ../projects/<story>/voice.wav [--music ...] [--music-stop <sec>] --workers 4 --gpu T4
  ```
- Local CPU may ONLY be used for fast stills contact sheets (`tools/stills.mjs`) and plan checks (`tools/resolve-plan.mjs`).

## 2. Colab CLI Sign-In & Channel Voice Profile (On Fresh Cloud VMs)
- `google-colab-cli` (`colab`) is pre-installed by `/home/antigravity/env-setup.sh` at `/home/antigravity/omnivoice-venv/bin/colab`.
- **Portable Auth (`COLAB_TOKEN_JSON`):** If `COLAB_TOKEN_JSON` is set as an environment secret (in Antigravity, Codex, or CI), `env-setup.sh` and both Colab tools automatically restore `~/.config/colab-cli/token.json` (`chmod 600`) with zero sign-in prompts.
- **Check Colab auth first** (`colab sessions`). If not signed in and `COLAB_TOKEN_JSON` is not set, **do not fall back to local CPU** — generate a PKCE-enabled OAuth URL (`autogenerate_code_verifier=True`, saving `flow.code_verifier` to `~/.config/colab-cli/.pkce_verifier`), share the link, and emit `<credential-card kind="raw_secret" label="Google Colab Authorization Code" env-var="COLAB_AUTH_CODE" reason="One-time PKCE Google OAuth code for google-colab-cli T4 GPU runtimes."></credential-card>`. Once the user completes it, exchange `COLAB_AUTH_CODE` with the saved verifier and write credentials (`chmod 600`) to `~/.config/colab-cli/token.json`.
- **Channel Voice Profile:** Before running `voice-omnivoice.mjs`, check `/home/antigravity/voice-profiles/default_ref.wav` and `default_ref.txt`. If missing and `gdrive` is connected, download them from Google Drive folder `Vidgen/voice-profile/` (`gdrive readonly search --name-contains "default_ref"`).

## 3. Locked TikTok Production Style (Default for Every New Video)
- **Isolated Project Folders:** Put every new video in `projects/<story-name>/` with custom `places.js` and `props.js`. Keep `threejs-toolkit/scene/` and `threejs-toolkit/tools/` untouched.
- **Two-Gear Pacing & Sound:** Fast, zero-dead-air setup (`--sentence-pause 0.16`, snappy 1.2–2.2s cuts) with continuous upbeat BGM (`--music-db -10`) + timed SFX, then `[pause 0.55]` and a **hard `--music-stop <sec>` silence drop** right at the twist.
- **Captions:** Always set `"captionStyle": "single"` in `plan.json` for bold centered 1-word TikTok captions (yellow highlight on ALL-CAPS / `!` shouts).
- **Visuals & Cameras:** Use the upgraded rounded cylindrical R6 rigs (`rig.js` with grounded contact shadows, ribbed star beanies, party hats, 3D glasses, `shirtText`), bold cartoon faces (`wink`, `happy`, `laugh`, `shocked`), physical action animations (`run`, `flinch`, `look_around`, `cover_eyes`, `dribble`, `throw`), dynamic camera presets (`aerial`, `low_hero`, `crashZoom`), comic `speed_lines`, skybox-safe horizon/moon/lamp-cone helpers (`/scene/atmosphere.js`), and CC0 `.glb` loader (`/scene/kits.js`).
- **Camera & Accessory Guardrails:** Keep framing comfortable — never let `maxHeadSharePct` exceed `28%` in `tools/stills.mjs` (avoid pairing `mcu` with large `crashZoom` deltas). For interior window-peek shots, frame from *inside* the room looking through the framed window (and place thin frames/glass in `foliage` so `avoidObstacles` doesn't snap into the actor's head). When attaching custom hats/costumes dynamically, never match `hip` by `Math.abs(c.position.y - 3.0) < 0.05` (walk bobbing skips it) and remember `SphereGeometry` `phi = π/2` faces `+Z` (front of face).
- **Single Compressed Output & Delivery:** `render.mjs` and `render-colab.mjs` now output **only the single compressed mobile-ready MP4** by default (`CQ 25` / `CRF 24` with `+faststart`; pass `--keep-master` only if a high-bitrate archive copy is needed). Upload the finished MP4 directly to Google Drive folder **`Vidgen/vids/`** when `gdrive` is connected, trash superseded drafts, and bookmark it as an actionable `.url.json` artifact.
