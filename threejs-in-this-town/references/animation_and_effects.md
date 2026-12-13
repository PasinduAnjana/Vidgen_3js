# Animation, acting and effects (Three.js)

## 1. Moving characters (frame by frame, deterministic)
- Every frame is posed from scratch as a **pure function of time `t`**, so any frame can be rendered alone and renders can resume.
- Reset all character joint rotations (`hip`, `neck`, `leftShoulder`, `rightShoulder`, `leftHip`, `rightHip`) to zero (rest pose) at the start
  of `poseCharacter(rig, t, state)` before applying the current animation and pose offsets. Never read back previous-frame rotations as rest.
- **Built-in R6 animation curves (pure functions of `t`):**
  - `idle(t, phase)` — gentle breathing bob (`hip.position.y = 3.0 + Math.sin(t * 2.4 + phase) * 0.03`), subtle arm sway (`±0.05 rad`), tiny head drift.
  - `walk(t, speed)` — cycle frequency `omega = (speed / 14.5) * Math.PI * 2 * 2.2` (matches Roblox R6 stride cadence); opposite arm/leg swing
    (`±0.65 rad` legs, `±0.55 rad` arms), double-frequency vertical hip bob (`Math.abs(Math.sin(phase)) * 0.12`), slight torso twist (`±0.06 rad`).
  - `wave(t)` — right arm raised (`x = -2.4 rad`, `z = -0.35 rad`) waving side to side (`z += Math.sin(t * 10) * 0.35`), gentle torso lean.
  - `point(t)` — right arm extended forward (`x = -1.55 rad`), torso twisted slightly toward target, subtle hold drift.
  - `laugh(t)` — torso leaning back (`x = -0.2 rad`) with rapid chest bounce (`Math.sin(t * 14) * 0.08`), arms lifted slightly.
  - `cheer(t)` / `dance(t)` — both arms up waving out of phase + hip bounce + alternating leg lift.
  - `jump(t)` — tucked legs, arms raised, parabolic hip elevation.
  - `sit(t)` — both hips pitched forward (`x = -1.48 rad`), hip lowered (`y = 2.0`), slight idle upper-body sway.
- **Do not pose arms on top of the walk animation** (they fight it); start a walk ~0.2 s after a pose ends. Carried props attach to the torso
  during walks.
- **Place characters by their feet on the ground** (`root.position.y = groundY` from downward raycast). Since `hip` is at `y = 3.0` inside
  `root`, positioning `root` at `groundY` keeps feet cleanly planted.
- **A walk must end before the next turn starts.** A path still running when a turn begins makes the body snap in one frame on arrival. Switch
  to a big state change (sit, dance, fall) exactly on a cut.
- **Props in the hand:** build each prop with its grip at `(0, 0, 0)` and attach it directly to `rig.rightHandAnchor` (which moves with
  `rightShoulder` automatically after `scene.updateMatrixWorld(true)`). Set `prop.visible = false` outside its time window.
- **A character lying down** (knocked over, asleep on the floor): rotate `rig.hip` around X by `+Math.PI / 2 * k` (with `k` easing out 0 -> 1
  over ~0.35 s) and lower `rig.hip.position.y` from `3.0` to `0.55` so the back rests flat on the floor.

## 2. Acting, movement, and lip-sync (characters must feel very live, never static poses)
- **Very live, never static poses:** Never leave characters frozen in static poses! Every character on screen must feel genuinely alive at all
  times — actively moving, walking, gesturing, breathing, shifting weight, turning their head, blinking, reacting to surroundings, and
  **lip-syncing** whenever they speak. Avoid holding static poses (`pose: "shock"`, `"point"`, `"shrug"`, etc.) for long stretches; transition
  between active animations (`walk`, `wave`, `eat`, `flip_burger`, `laugh`, `cheer`, `phone`, lively talking gestures) and expressive poses
  that still breathe and move.
- **Active lip-sync + talking body language:** Whenever a character speaks (`talking: true`), they must visibly **lip-sync** (cycling mouth
  shapes `talk_a`/`talk_b`/`talk_c` even over expressive faces like `smug`, `happy`, `worried`, `determined`, closing their mouth during
  pauses) AND animate with natural talking body language (head nods, expressive hand gestures, shoulder emphasis, and subtle torso bounce).
- Pose to pose: 1-3 key poses per sentence; anticipation 4-8 frames, the move, 10-20 % overshoot, settle 6-12 frames, then a moving hold
  (tiny drift, never a dead freeze). Useful poses: `arms_up`, `shock` (arms out, lean back), `point`, `shrug`, `hand_to_mouth`, `facepalm`,
  `head_down`, `look_up`.
- Reactions start 6-8 frames after the event; the head snaps first (`neck` yaw/pitch), the body follows 3-6 frames later.
- Silhouette: blocky arms in front of the torso vanish; lift them away from the body or show the pose in three-quarter view.
- Comedy in the wide shot, feelings in the close shot; hold at least 1 s after a punchline.
- Extras: random phase, ~50 % of the hero's amplitude, never in sync ("twins"), calm during the hero's key moment.
- **Activity, not idle.** Every character in a place does what the place is for, as a pure loop tied to `t`: flipping burgers, packing, typing,
  sweeping, eating (hand to mouth with food), scrolling a phone (head down, small screen `PointLight` on the face). Standing in idle carries
  no scene.
- A "talking mouth" made by swapping face images resets eyes and brows to the talking face: on grunts, effort sounds, shouts, and screams, use
  one strong expression face (`angry`, `furious`, `shocked`) instead of friendly talking mouths.

## 3. Effects without glitches
- **Never use partial `opacity` (`transparent: true, opacity < 1`) on articulated character body parts.** Transparent multi-part meshes suffer
  from WebGL alpha-sorting glitches (limbs popping in front of torso, hair front/back layers flickering from frame to frame). Keep all character
  body and hair materials strictly opaque (`transparent: false`, `opacity: 1`).
- **A vanish / teleport that works cleanly in Three.js:**
  - `0.8 s` before vanish: 3-4 single-frame white blinks with a tiny sideways jitter (temporarily swap character materials to an unlit white
    `MeshBasicMaterial('#ffffff')` or set `emissive = '#ffffff'`, `emissiveIntensity = 1.5`).
  - Last `0.2 s`: hold solid white.
  - At vanish time `t0`: hide the character (`rig.root.visible = false`) and spawn 24-36 deterministic glowing cubes (`BoxGeometry(0.45, 0.45, 0.45)`,
    `MeshBasicMaterial` or high-emissive `MeshStandardMaterial`, opaque!) whose position and scale are pure functions of `dt = t - t0`: flying
    outward along seeded directions and shrinking `scale` from `1 -> 0` over `0.6 s` (never animate opacity).
- **Auras, glows, danger:** emissive rim/shell mesh (`BackSide` scaled `1.06×`), `PointLight` on the character, or deterministic particle
  meshes driven directly by `t` (never stateful emitters that depend on previous frames).
- **Full-frame effects** (white flash, black, red tint, camera shake): either applied in `camera.js` (shake) or composited in assembly (flash,
  tint), timed to resolved word anchors.
- One effect at a time with space around it; busy effects read as confusing.

## 4. The graphic layer: comic stickers
Viral narrated shorts put small comic graphics into the picture on the words: speed lines while someone works fast, `"ZZZ"` over a sleeper,
`"???"` over a confused crowd, `"!"` on a shock, a ticking clock, `"1 HOUR LATER"`, a label on a door. They make a scene readable with the
sound off and give the comedy a rhythm. One sticker at a time, short (`0.5-2 s`), never over a face.
- **In Three.js, stickers work cleanly both in 3D and 2D:**
  - **3D world-anchored stickers:** draw crisp text/graphics onto a transparent `<canvas>` (`CanvasTexture`, `SRGBColorSpace`) and put it on a
    `THREE.Sprite` (always faces the camera automatically, renders cleanly in headless Chromium) anchored above the character's head or prop.
  - **2D screen-space overlays:** project a world point to 2D via `pos.clone().project(camera)` and draw on an HTML `<canvas>` overlay layered
    over the WebGL canvas (zero perspective distortion, razor-sharp typography).
- **Speed lines that read:** 15-25 thin white unlit bars (`PlaneGeometry` or 2D canvas lines) radiating around the character's upper body,
  starting outside the head (no line over the face), length and angle jittered deterministically ~15 times per second (`Math.floor(t * 15)`).
- **Rising "Z" letters:** three `Sprite`s drifting up and to the side from the head, growing in scale as `dt` increases, and disappearing at
  the end of their path (opacity fade on a single flat `Sprite` is fine — the no-transparency rule is about multi-part 3D bodies).
- **Text on a surface (sign, phone screen):** render onto a `CanvasTexture` sized to match the aspect ratio (e.g. `1024×512`), measure text
  with `ctx.measureText()` so long words auto-fit cleanly without clipping, and check the longest word in a still.
