# Characters and faces: how to make them for each user (Three.js)

Every user gets their own cast. Build it with them; never reuse another channel's characters.

## 1. Building an R6-proportioned character in Three.js
- Default: the classic **R6 6-block body** (5.0 world units tall; 1 unit = 1 stud), simple to pose, instantly readable in silhouette at phone size.
- **Exact R6 dimensions & joint hierarchy** (build as nested `THREE.Group` pivots so rotations behave identically to `Motor6D` joints):
  - `root` (at ground feet `y = 0`, facing `+Z`)
    - `hip` at `(0, 3.0, 0)` — holds `torso` (`2.0 W × 2.0 H × 1.0 D`, centered at `hip` so torso spans `y = 2.0..4.0`)
      - `neck` pivot at `(0, 1.0, 0)` relative to `hip` (top of torso, `y = 4.0`)
        - `head` mesh (`1.25 W × 1.25 H × 1.25 D` rounded/beveled block or cylinder-bevel head, centered at `(0, 0.625, 0)` -> spans `y = 4.0..5.25`, eyes at `y ≈ 4.65`)
        - `faceCard` plane (`1.18 × 1.18`) at `(0, 0.625, 0.635)` facing `+Z`
        - `hairGroup` / `hatGroup` attached to `head`
      - `leftShoulder` pivot at `(1.5, 0.75, 0)` (screen-left when facing camera; character's left is `+X` when facing `+Z`)
        - `leftArm` (`1.0 W × 2.0 H × 1.0 D`) centered at `(0, -0.75, 0)`
      - `rightShoulder` pivot at `(-1.5, 0.75, 0)`
        - `rightArm` (`1.0 W × 2.0 H × 1.0 D`) centered at `(0, -0.75, 0)`
        - `rightHandAnchor` at `(0, -1.75, 0)` (bottom of right arm, for attaching hand props)
      - `leftHip` pivot at `(0.5, -1.0, 0)`
        - `leftLeg` (`1.0 W × 2.0 H × 1.0 D`) centered at `(0, -1.0, 0)` (feet touch `y = 0`)
      - `rightHip` pivot at `(-0.5, -1.0, 0)`
        - `rightLeg` (`1.0 W × 2.0 H × 1.0 D`) centered at `(0, -1.0, 0)`
- **Beveled geometry matters:** sharp 90-degree `BoxGeometry` edges look flat and harsh. Use a slightly chamfered/rounded box (`RoundedBoxGeometry`
  from `three/addons/geometries/RoundedBoxGeometry.js`, radius `0.06`, segments `2`) for torso/limbs and a soft beveled head (radius `0.18`)
  so highlights catch the edges like real Roblox/game characters.
- **Dressing characters by code (no catalog rate limits or dropped accessories):**
  - **Skin & clothing materials:** `MeshStandardMaterial` (`roughness: 0.72`, `metalness: 0.02`). Generate shirt/hoodie/jacket/pants textures
    procedurally on an offscreen `<canvas>` (collar, zipper, hoodie pocket, stripes, plaid, emblem on chest, belt, shoes on bottom 20 % of
    legs) so characters look dressed like real players instead of monochrome blocks.
  - **Accessories (hair, caps, hats, headphones, backpacks):** build clean modular 3D pieces (procedural multi-block/curved hair meshes,
    baseball cap with brim, chef toque, police cap, beanie, headphones) OR load CC0 glTF hats/hair and attach to `head` / `torso`.
  - Dye any accessory cleanly in code by setting its material `.color`.

## 2. The cast system
- **A recurring hero** (the default; the hits have one, an anthology channel may not): chosen once by the user from 2-3 options you build and
  show as a sheet (whole figure + head portrait, in a real place). Save the choice (e.g. `my_cast.json`) and reuse it in every video.
  Signature look: one colour, one emblem or one iconic piece.
  On R6 only hair, face, and colours tell gender: short hair or a cap reads male; long hair or a ponytail plus the female face variant
  (small lashes, finer brows) reads female. Check it on the cast sheet.
- **Colours that feel fun, not shrill:** every main character owns one strong, saturated colour (a red cap, a yellow hoodie, a green jacket),
  different from the other main characters and from the colour world of the place, so each is found at a glance on a phone. Side characters
  and the people of a place wear calmer tones. Vary skin tones. Tested default: no neon on clothes, no pattern mixes, no shirts with text.
  Judge colours on the cast sheet in the place's real light: a colour that pops by day can turn muddy at night.
- **Side characters** read their role from one piece (chef hat, police cap, top hat with sash, party hat, nightcap and glasses).
- **Archetypes:** give every character an attitude and let its default face show it (bored, smug, calm grandma smile, blank dad stare);
  plain clothes in 1-2 colours, exactly one detail that gives the type away: exaggerated in attitude, minimal in clutter.
- **Keep the face free:** the drawn face carries all the acting, so bangs over the eyes or bulky glasses hide it. Draw glasses or a moustache
  directly into the face texture instead.
- 1 hero plus 1-2 partners most of the time; side characters return instead of new faces. Besides them, every place has its own people
  (customers, coworkers, passers-by): they are part of the place, not new story characters (`world_and_light.md` section 3).

## 3. Faces: draw your own set
Generate a reusable face set by code (SVG -> PNG, HTML5 `<canvas>`, or Python + Pillow):
- **1024 × 1024 PNG**, transparent background, features inside the middle ~70 % of the square, eyes at ~40-45 % height, mouth at ~62-68 %.
- Tested default: simple and readable — solid dot or oval eyes with a tiny white highlight, strong brows, simple mouth lines; expression from
  brows and mouth. Other styles (exaggerated meme faces, anime eyes, classic smiley) follow the same technical rules.
- About **25-30 expressions**: `neutral`, `talk_a`, `talk_b`, `talk_c` (only the mouth changes, for lip sync), `blink`, `smile`, `grin`,
  `laugh`, `happy`, `smug`, `side_eye`, `bored`, `worried`, `sad`, `cry`, `angry`, `furious`, `shocked`, `scared`, `surprised`, `suspicious`,
  `determined`, `nervous`, `sleepy`, `evil`, `confused`, `embarrassed`, `love`, `dead`. Plus a female variant (small lashes, finer brows).
- Draw thick strokes with round caps/joins (or filled polygons); check every face at phone size (~96 px) before using it.
- Make expressions bigger than life: a blocky head has no other way to act. Useful extras: eye size changes (tiny pupils for shock, huge
  eyes for love), a sweat drop, blush marks, a tear streak, sharp brows for a villain, heavy lids for a tired character.
- Give each main character one signature face that fits their attitude (smug half smile, permanent bored stare), not only the shared set.
- Meme energy is welcome, copies are not: draw your own version of an expression, never a known meme image or another creator's face.

## 4. Showing faces sharp in Three.js
- Place the face on a dedicated `PlaneGeometry(1.18, 1.18)` parented to `head`, positioned at `z = 0.635` (just in front of the `1.25`-deep
  head front at `z = 0.625`).
- Use `MeshBasicMaterial` (or `MeshStandardMaterial` with `roughness: 0.9` if you want subtle scene lighting on the face; `MeshBasicMaterial`
  keeps faces crisp and readable even in dim rooms — or multiply by a subtle mood tint). Set:
  - `transparent: true`, `alphaTest: 0.05`, `depthWrite: false`
  - `polygonOffset: true`, `polygonOffsetFactor: -1` (prevents z-fighting at all distances)
  - `texture.colorSpace = THREE.SRGBColorSpace`
  - `texture.anisotropy = renderer.capabilities.getMaxAnisotropy()`
- Preload all face textures into a `Map` before rendering begins. Swapping `faceCard.material.map = faces.get(expr)` updates on the exact
  same frame with zero lag.

## 5. Face dosing
- A calm talking face most of the time; blinks every ~3-4 s (for ~0.12 s); mouth shapes (`talk_a`/`b`/`c`) switch every ~0.12 s on spoken lines.
- Shock at most about twice per video; "traumatized" stays comic. Big expressions only at turning points.
- Faces switch on the beat word; characters near an event react 6-8 frames after it, head first, then body.
