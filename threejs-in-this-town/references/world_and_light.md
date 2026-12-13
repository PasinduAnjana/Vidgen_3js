# Places, light and colour: how to build them (Three.js)

## 1. Where the look comes from (avoiding the "plastic toy blocks" trap)
- Default look: places that feel like a real, lived-in stylized 3D game world — **not** untextured pastel boxes. Untextured flat-coloured
  `BoxGeometry` under flat light reads as a "toy world" and feels dead on a phone.
- Two proven ways to get rich, game-grade places in Three.js:
  1. **Free CC0 glTF/GLB modular kits** (downloaded once into `assets/kits/`):
     - **Kenney** (kenney.nl — City Kit Commercial, Suburban, Roads, Furniture Kit, Food Kit, Car Kit, Nature Kit; all CC0).
     - **Quaternius** (quaternius.com — Modular Buildings, Stylized Nature, Ultimate Modular Rooms; all CC0).
     - **Poly Pizza** / **Sketchfab CC0** for hero props (cars, burger counters, trees, street lamps).
     Load with `GLTFLoader` (and `DRACOLoader` if compressed). Normalize scale once so 1 unit = 1 stud (a character is 5 units tall; a doorway
     is ~6.5 units tall; a story floor is ~12 units tall).
  2. **Reusable seamless stylized cartoony PBR materials (`assets/materials/` + `scene/materials.js`):**
     The starter toolkit includes 12 seamless PBR material sets from `freestylized.com` (each with `albedo.png`, OpenGL `normal.png`,
     `roughness.png`, `metalness.png`, and optional `ao.png`): `brick_warm` (`bricks_wall_03`), `brick_cream` (`white_bricks_wall_01`),
     `plaster_painted` (`plaster_wall_01`, tintable), `wood_planks` (`wooden_planks_22`), `wood_dark` (`wood_02`), `asphalt_road` (`asphalt_01`),
     `sidewalk_paver` (`concrete_tiles_01`), `cobblestone` (`ground_tiles_21`), `diner_tile` (`floor_tiles_01`), `grass_stylized` (`grass_07`),
     `metal_painted` (`metal_01`, tintable), and `roof_shingles` (`roof_tiles_02`). Load them via
     `matPack.getMaterial(name, { repeat: [x, y], color, normalScale })`.
     - **Asset quality (studio-grade 3D animation):** Build detailed stylized meshes with crisp silhouettes, beveled corners (`RoundedBoxGeometry`), layered trims, mullioned window frames, baseboards, ceilings, and grounded storytelling props. Use `makeWorldUVBox` (from `/scene/places.js`) on architectural boxes so UVs never stretch or mis-orient. High-detail meshes are welcome for hero props and sets; never leave bare untextured boxes.
     - **Creating new materials:** Always use **stylized cartoony PBR textures with high detail (`512×512` or `1024×1024`)**.
     - **Source order:** First check **`https://freestylized.com/all-textures/`** for common materials (brick, wood, stone, tile, grass, plaster, metal, asphalt, roof). **Only generate a new texture if it is not found there.**
     - **Color + normal maps via image generation (NO math/procedural textures):** When generating new textures for custom surfaces or hero props, **NEVER** generate textures with math functions (no canvas noise/pixel loops, sine-wave wood grain, or programmatic brick/tile grids). Always use **image generation** to produce seamless color (`albedo.png`) and normal (`normal.png`) maps (plus optional `roughness.png`, `metalness.png`, `ao.png`) and save them in `<project>/assets/materials/<name>/`.
  3. **Ghibli/BOTW Stylized Foliage (`scene/foliage.js`):**
     For bright, puffy painterly trees instead of faceted blocks, use a custom `ShaderMaterial` combining **blended radial sphere normals**,
     **Half-Lambert wrapped diffuse** mapped onto a vibrant 3-stop chromatic ramp (`uColorShadow -> uColorMid -> uColorHighlight`), **fake
     Subsurface Scattering (SSS) + sunlit rim glow**, and **crossed alpha-cutout leaf cards** (`alphaTest: 0.42`). Set `receiveShadow = false`
     on leaf canopies (prevents muddy dark self-shadowing) while keeping `castShadow = true` with a matching `customDepthMaterial` so trees cast
     crisp dappled leaf shadows onto trunks and ground. Drive gentle wind sway purely from `t` (`updateWind(t)`).
- A story needs 2-5 places, revisited from new angles. Typical: a main street, a home interior, a school or workplace, a shop or cafe, one
  special place for the twist.
- **ALWAYS build new story-specific scenes in `<project>/places.js` (keep the core engine untouched):** Do NOT force a new story into the 4 starter scenes (`main_street`, `park`, `bedroom`, `diner_interior`). Every new video should live in its own isolated folder (e.g. `projects/<story-name>/`) with custom-built places in `<project>/places.js` (`export const PLACES = { ... }`) and custom hand props in `<project>/props.js` (`export const PROPS = { ... }`). Only reuse an existing place if it is a genuinely exact match for the story and the user approves reusing it.

## 2. Building a place (do it as code, so it can be rebuilt)
- One builder function per kind of place (`buildStreet(scene)`, `buildRoom(scene, kind)`, ...) that creates everything under a dedicated
  `THREE.Group` with three standard sub-groups:
  - `place.buildings` — walls, solid structures, window blockers (used by the camera collision `Raycaster`).
  - `place.props` — furniture, counters, cars, signs (checked for near-camera clearance).
  - `place.foliage` — tree crowns, leaves, thin lamp posts (explicitly **excluded** from camera collision raycasts so trees never push the camera into a close-up).
- Interiors: build them as a film set with **one open side (no fourth wall)** where the cameras stand; real PBR materials (wood planks,
  fabric, plaster); windows with light coming in (day) or dark blue + city dots (night); a warm practical lamp; a floor apron extending in
  front of the open side so wide shots never show the void. Put an invisible blocker mesh (`visible: false`, tagged `cameraBlocker`) in window
  openings so camera raycasts never slip outside.
- Export **named anchors** (`{ pos: [x, y, z], yaw }`) for every spot the story uses (`cafe_front`, `bed`, `desk`, `door`, `seat1` ...), so
  the plan says `"Hero at bed_side"` and not raw coordinates.
- Ground height comes from a downward `THREE.Raycaster` (`(x, 50, z)` straight down `(0, -1, 0)`) against `place.ground`, not from one constant
  per place: roads sit lower than sidewalks (~0.3 units), and characters placed at sidewalk height float over the road.
- **UV verification (mandatory on every scene):** Always check that UVs on all walls, floors, roofs, roads, furniture, and props are in the
  **correct direction/orientation, scale, and proportions** — **no stretched, squashed, rotated, or unclear UVs**. Compute `repeat` from each
  face's actual world width and height (e.g. `repeat: [width / tileSize, height / tileSize]`) so texel density stays consistent across surfaces,
  and inspect UVs closely on the first test stills before planning shots.
- **Post-creation overlap & artifact check (mandatory):** After creating or editing any place, prop, or cast layout, always run `tools/stills.mjs` (which executes `window.checkOverlaps(t)`) and inspect the 3-4 stills closely for **overlaps or visual artifacts**: characters clipping into walls, counters, furniture, or each other; props intersecting; floating or sunken objects; z-fighting; stretched/rotated UVs; or camera clipping. Fix every overlap/artifact before planning or rendering.

## 3. Life and story in the place
- **Every place has its people** (unless emptiness is the story: then show it on purpose). Before planning shots, write down who belongs in
  each place and what they do there: customers in a queue and at tables, coworkers behind the counter, kids in the cafeteria, people waiting at
  the bus stop. Stage them in depth (foreground, middle, background) so the base camera always sees some of them. Target: two or more people
  in the picture 40-60 % of the time.
- Each of them does the place's activity in a loop (eats, waits and looks around, carries, works); one or two come and go. They never cheer,
  dance, or run into the lens, react to the event together (head first, 0.25 s after it, a little staggered), and calm down during the
  punchline. Streets: walkers and 1-2 cars moving smoothly along road lanes.
- Check every walker lane against the story characters' anchors so walkers never walk through a lead character.
- **Crowds** ("a thousand people"): clone the R6 rig (sharing `BufferGeometry` and `Material` instances so memory stays tiny), place them in
  rows or groups, and switch the whole crowd between a few states on the beats (queue, eating, cheering, working) as a pure function of `t`.
  100+ clones render fast in Three.js when geometries are shared.
- **Story props are code too:** build them in a dressing step per story (burgers on the counter, a menu board, shelves in a freezer) and
  attach hand props (phone, broom, ice cream, hat) to the character's right-arm hand anchor every frame after posing.
- Text in the world: signs, calendars, clocks, counters, phone screens — render crisp text onto an offscreen HTML `<canvas>`, wrap it in a
  `THREE.CanvasTexture` (`colorSpace = THREE.SRGBColorSpace`), and apply it to a `MeshBasicMaterial` (unlit, like `LightInfluence = 0`) so
  signs are always bright and legible regardless of shadows.
- Before placing cameras, check trees, lamp posts, awnings, and doors near the camera path; toggle `obj.visible = false` for a shot if a tree
  blocks a high wide shot (film-set trick).
- Give rooms explicit world offsets (e.g. place 0 at `x = 0`, place 1 at `x = 200`, place 2 at `x = 400`) or load one place per scene so
  places never collide.

## 4. Light per mood in Three.js (one preset per place, change only on a story turn)
Use `THREE.ACESFilmicToneMapping` + `THREE.PCFSoftShadowMap` (2048×2048 on the sun/key `DirectionalLight`).

| Mood | When | Starting Three.js values (check with a test frame) |
|---|---|---|
| **Day** | normal life, comedy | Sun `DirectionalLight` `#fff8eb` intensity `2.6` at `(35, 55, 28)` (`castShadow: true`), `HemisphereLight` sky `#9fd0ff` / ground `#6e6357` intensity `0.95`, sky `#78b9f5`, `FogExp2('#c8dff5', 0.0035)`, exposure `1.05` |
| **Golden hour** | cosy, nostalgic, happy end | Sun `#ffb46b` intensity `2.8` low from the side `(55, 16, 20)`, `HemisphereLight` sky `#ffd1a3` / ground `#5e4336` intensity `0.85`, sky `#e89c68`, `FogExp2('#f0b684', 0.005)`, exposure `1.05` |
| **Blue hour** | calm, melancholy, "before it happened" | Sun `#8ba8e8` intensity `0.9` at `(-40, 12, -20)`, `HemisphereLight` sky `#566da8` / ground `#262b3d` intensity `0.75`, sky `#2d3f6b`, `FogExp2('#364973', 0.006)`, warm window/lamp `PointLight`s `#ffb86c` |
| **Night** | mystery, horror | Moon `#7c94c8` intensity `0.45` at `(-30, 45, -20)`, `HemisphereLight` `#252e4a` / `#141722` intensity `0.45`, sky `#0e1424`, `FogExp2('#121a2e', 0.008)`, practical lamps (`distance: 28`, `decay: 1.5`) + camera fill light |
| **Cold room** | freezer, ice, hospital | `HemisphereLight` `#cbe6ff` / `#5d738a` intensity `0.9`, overhead `PointLight` `#d8f0ff` intensity `1.8`, `FogExp2('#b9d6eb', 0.012)`, camera fill light |
| **Warm interior** | home, secrets | `HemisphereLight` `#ffe3c2` / `#594538` intensity `0.75`, warm practical lamps `#ffbe78` intensity `2.2` (`distance: 24`), exposure `1.0` |
| **Danger** | twist, climax | Low cool ambient `#2b1c24`, red-orange practicals `#ff3b1f` pulsing `1-2 Hz` via `Math.sin(t * Math.PI * 2 * 1.5)`, higher contrast (`exposure: 1.15`), or full-frame red tint in assembly |

- **Faces must stay readable in every mood.** Real night light leaves faces almost black; use Blue hour or Night plus a **camera-attached soft
  fill light**: a `PointLight('#dce6ff', 0.9, 18, 1.5)` (`castShadow = false`) positioned every frame 3 units in front of the camera towards
  the subject. It lights what the camera sees and nothing else. Use it at night, in dark rooms, and in cold rooms.
- **Magical cinematic lighting & skyboxes:** Pair each outdoor mood with a 2K stylized cubemap skybox (`assets/skyboxes/`: `sky_09` for day,
  `sky_clouds_06` for golden hour, `sky_clouds_12` for blue hour, `sky_87` for night) as both `scene.background` and PMREM `scene.environment`.
  Add a dedicated **rim/backlight** `DirectionalLight`, warm practical `PointLight` pools at lamps/storefronts, and subtle deterministic floating
  magic motes/fireflies (`THREE.Points`).
- **Selective bloom + split-tone grading (no DoF/blur):** Run `EffectComposer` (4× MSAA `HalfFloatType` render target) → `UnrealBloomPass`
  kept **tight and subtle** (`threshold: 0.92–0.96`, `strength: 0.14–0.24`, `radius: 0.28`) so only true emissive lamps/blossoms glow while
  brick, signs, and faces stay razor-sharp → subtle split-tone `CinematicGradeShader` (cool shadows, warm highlights, gentle vignette) → ACES
  `OutputPass`. Never enable `BokehPass` or blur shaders.
- **Dark shiny objects:** keep `metalness <= 0.15` and `roughness >= 0.55` on dark surfaces in night rooms so they do not mirror a bright sky
  or environment map.
- **Colour:** the overall look is the user's choice (`styles.md`, colour look). Inside it, one colour world per place (warm red-orange, cold
  blue, green-gold); saturation 0.45-0.75 inside it is fine. A neon world is a look of its own; neon mixed with pastels reads shrill.
