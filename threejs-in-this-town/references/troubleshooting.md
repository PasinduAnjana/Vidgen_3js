# Troubleshooting: every bug this workflow has hit, and the fix (Three.js)

Look here first when something looks wrong. Each entry: what you see -> why -> what to do. Build the fixes into your tools from the start.

## Picture quality & Three.js rendering
| You see | Why | Fix |
|---|---|---|
| Blank black frames from Chromium screenshots | `preserveDrawingBuffer` was false or `renderFrame(t)` was not awaited before screenshot | Create `WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })` and `await page.evaluate(...)` before `screenshot()` |
| Whole picture looks washed out, milky, or way too dark | Missing `SRGBColorSpace` or tone mapping | Set `renderer.outputColorSpace = THREE.SRGBColorSpace`, `renderer.toneMapping = THREE.ACESFilmicToneMapping`, and `tex.colorSpace = THREE.SRGBColorSpace` on every colour texture |
| Characters near the camera soft or blurred | A DepthOfField / `BokehPass` or blur shader enabled in `EffectComposer` | Never use DoF/blur passes; remove them from post-processing |
| Jagged / crawling edges between frames | Antialiasing disabled or low-res render target | Enable `antialias: true` on `WebGLRenderer` (or `samples: 4` on `WebGLRenderTarget` if using `EffectComposer`) and render at native 1080×1920 |
| Face flickers or clips into the head (z-fighting) | Face plane sits at the exact same Z as the head front (`0.625`) | Place face plane at `z = 0.635` with `polygonOffset: true`, `polygonOffsetFactor: -1`, `depthWrite: false` |
| Face looks blurry in close-ups | Low-res texture or anisotropy left at 1 | Generate 1024×1024 PNG faces and set `tex.anisotropy = renderer.capabilities.getMaxAnisotropy()` |
| Striped shadow artifacts (shadow acne) or floating shadows (peter-panning) | Default directional shadow bias | Set `sun.shadow.bias = -0.0005` and `sun.shadow.normalBias = 0.04` on `DirectionalLight` |
| Shadows cut off mid-street | Shadow camera frustum too small | Size `sun.shadow.camera` (`left/right/top/bottom = ±55`, `near = 1`, `far = 160`) to cover the active place and call `updateProjectionMatrix()` |
| World looks like a flat plastic toy set | Untextured `BoxGeometry` + flat lighting | Use CC0 glTF kits + high-detail stylized cartoony PBR textures (`512×512`+ from `freestylized.com/all-textures/` or image-generated seamless textures, never procedural math) + `RoundedBoxGeometry` + directional sun + sky/fog (`world_and_light.md`) |
| Textures look stretched, squashed, rotated, or unclear on walls/floors/props | UV scale, proportions, or direction do not match the mesh face dimensions | Compute `repeat` from real world face dimensions, check UV orientation on every mesh, and verify on test stills before planning shots |
| Bloom washes out faces, signs, or brick details | `UnrealBloomPass` threshold too low (`< 0.85`) or radius/strength too high | Keep `threshold >= 0.92`, `strength: 0.14–0.24`, `radius: 0.28`, and window `emissiveIntensity <= 0.6` so only true light orbs glow |
| Foliage/tree leaves look dark, muddy, or blotchy | Leaf cards self-shadowing (`receiveShadow = true`) or standard PBR killing shadow side | Use Ghibli Half-Lambert + SSS `ShaderMaterial` with radial sphere normals, `receiveShadow = false` on canopies, and `customDepthMaterial` for dappled ground shadows |
| Colours shrill | Many competing hues (neon + pastel rainbow), not the saturation number | One colour world per place (a neon world is fine, a neon-pastel mix reads shrill) |
| Colours doubled or overly bright | Two lighting presets stacked without clearing the previous one | Keep all preset lights inside one `lightingGroup` and clear it before applying any preset |

## Camera
| You see | Why | Fix |
|---|---|---|
| Camera inside a tree, a wall, a person; a shoulder fills the frame | Station too close or on the wrong side | Check stills at every station; keep 12-14 units for full shots; line-of-sight and free-angle rules in `camera_and_shots.md` |
| Camera pulled close in front of leaves | Tree crowns included in the collision raycast | Keep trees and thin lamp posts in `place.foliage` and exclude it from camera `Raycaster` |
| During a big turn the view swings into the sky or the floor | Blending two opposite look directions as vectors cancels them out | Blend directions as yaw/pitch angles (`pipeline.md` section 3) |
| Long turns show parked cars and empty pavement | A slow drift between far-apart subjects | Stay on the old framing and whip over in ~0.27 s (or turn in ~0.6 s) |
| Camera at foot height | A ground point (`anchor.pos`) used directly as camera position | Lift ground points to eye/player height for cameras |
| Pans judder | Mid-speed pure rotation without motion blur | Travel with the subject, or turn slowly (< ~4 degrees/s) or as a whip |
| Rows of characters come out mirrored | Looking along `-Z`, `+X` is screen-right; looking along `+Z`, `+X` is screen-left | Check orientation on the first stills sheet |
| In a room the camera films from outside through the window | The wanted side was behind the back wall and the window opening let the ray through | Put invisible blocker meshes in window openings inside `place.buildings`; move blocked camera to nearest free angle; let characters face the open side |
| A pillow or chair fills half the frame | The camera stood inside furniture | Keep the camera 1.2+ units from `place.props`; props on the line of sight block the angle too |
| A two-shot shows an empty floor | The two characters stand further apart than the 9:16 frame is wide | Widen two-shots until both fit (`W = 0.5625 * H`); better: stand them 2.5-3 units apart |
| A wide shot looks up from below the floor | The level-camera height formula goes negative for very wide framings | Clamp camera height `>= 2.2` units; raise camera for wide framings |
| The video feels lifeless and "too close", always one person | Eye-level long-lens framing per sentence; places without their people | Base camera = player camera, every place gets its people (`camera_and_shots.md` 1b, `world_and_light.md` 3); measure composition |
| The subject slides out of frame in the middle of a camera move | Two stations on the same subject from very different angles; view direction blended | Blend the look-at point instead, or cut |
| The camera flies to the other side after a character turns | "Front"/"three-quarter" are relative to where the character faces | Use a fixed camera position for shots after a turn |
| A two-shot shows two backs of heads, or sits inside a crowd | Automatic two-shot camera goes to "the side both face" | Stage the meeting for the camera (photo pose, over the shoulder) with a fixed position |
| A seated character's head is cut off at the bottom | Framing heights assume standing people | Lower the camera height (~1.5 units) for seated characters |
| A face turns away and the character looks faceless | Look target far to the side | Keep look targets within ~35 degrees of the body direction |
| A prop on the counter covers the face in three-quarter shots | Props between the camera side and the character | Place props on the side away from the cameras; check every angle |
| High wide shots show only tree crowns | Street trees between camera and action | Hide trees near the action (`tree.visible = false`) for that shot |
| Two characters fight or argue and neither face is visible | Staged in pure profile | Turn both ~45 degrees towards the camera |
| A group stands with its backs to the camera | Staged as a closed circle | Open the group towards the camera (horseshoe); turn them to the camera on their reaction |
| Someone runs through the camera | An escape path crosses the lens | Send paths away from the camera, to the sides |
| A giant thing does not look giant | It stands too far away | Bring it closer and film it from a low camera looking up |

## Characters and faces
| You see | Why | Fix |
|---|---|---|
| Hair hides the eyes; glasses hide expression | Accessory covers the face plane | Check head portraits; keep hair above brows; draw glasses/moustaches into the face PNG |
| The hero reads as the wrong gender | On R6 only hair, face, and colours tell | Short hair or cap for male; longer hair + female face variant for female |
| Poses fight the walk animation / arms stick out weirdly | Arm pose applied on top of walk cycle | No arm poses during walks; attach carried props to torso; start walks 0.2 s after a pose ends |
| Previous frame's pose bleeds into later frames | Joint rotations not reset before applying `frame(t)` | Reset every joint's `.rotation.set(0, 0, 0)` and `.position` to rest at the top of `poseCharacter` |
| A character sinks into or floats over the floor | Root placed at hip height or constant Y instead of ground raycast | Keep `root` at feet (`y = 0` local, `hip` at `y = 3.0`) and raycast down onto `place.ground` at `(x, z)` |
| Grunts or effort sounds look like random face changes | Talking-mouth faces swap eyes and brows too | Use one strong expression face (`angry`, `furious`, `shocked`) for effort sounds and shouts |
| A character pops from sitting to standing, or a prop just vanishes | State change inside a running shot | Cut on that moment |
| A walker passes through the hero | Fixed walker lane crosses a story mark | Check walker lanes against story positions |
| Heads turn away after someone vanished | Others still look at the vanished character | After a vanish, look at fixed points |
| A character arrives in a new place still looking at the old one | Character state carried across places | Reset look target, pose, and talking state per place; make `frame(t)` pure |
| Body jumps round in one frame when a walk ends | Walk was still running when a turn began | End walks before the next turn; switch to big animations on a cut |
| Characters feel stiff, frozen in static poses, or don't lip-sync while talking | Static poses held too long, missing talking body language, or lip-sync skipped on expressive faces | Keep characters actively moving and gesturing (`talking: true` triggers automatic talking gestures + lip-sync across expressive faces in `animations.js`), avoid long static pose holds, and vary animations (`animation_and_effects.md` 2) |
| Characters, props, or walls overlap, clip into each other, float, or show visual artifacts | Missing post-creation overlap & artifact inspection | Always run `tools/stills.mjs` (`window.checkOverlaps(t)`) and visually inspect stills after creating any scene, prop, or cast placement; fix all clipping/overlaps/z-fighting before rendering |

## Effects & Lighting
| You see | Why | Fix |
|---|---|---|
| Bodies flicker or hair front/back pops during a vanish | Partial `opacity` (`transparent: true`) on multi-part 3D bodies causes WebGL sort errors | Keep bodies strictly opaque; vanish with white emissive blinks + opaque glowing cube burst scaling to 0 (`animation_and_effects.md` 3) |
| Vanish cubes missing or stuck from an earlier frame | Stateful particles instead of pure `f(t)` | Compute cube positions and scale purely from `dt = t - t0`; hide when `dt < 0` or `dt > duration` |
| Faces almost black at night or in a cold room | Real night light has too little front fill | Use Blue hour / Night + a camera-attached soft fill `PointLight` (`world_and_light.md` 4) |
| A dark object in a night room looks bright blue | High metalness/low roughness reflecting the sky/envMap | Keep `metalness <= 0.15` and `roughness >= 0.55` on dark matte objects |
| Text or a prop appears far too early | Word anchor hit an earlier occurrence of a common word | Check each anchor's sentence in `resolve-plan.mjs`; use `word#2`, `word#3` |

## Headless Chromium, Node & Performance
| You see | Why | Fix |
|---|---|---|
| `Failed to load module script` or CORS error in Chromium | Opened `index.html` via `file://` | Always serve the `scene/` directory via a local `http://127.0.0.1:<port>` server |
| WebGL context creation fails in headless Chrome | GPU blocked or unavailable in headless environment | Add `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader` to Chromium launch args |
| Render gets slower over time or crashes with OOM | Creating new `Geometry`, `Material`, or `CanvasTexture` inside `renderFrame(t)` | Build all geometries, materials, and face textures **once** at startup; only mutate transforms, visibility, and `.map` per frame |
| `frame(t)` renders before glTF models or PNG faces finish loading | Didn't await asset loaders | `await Promise.all(...)` for all textures/glTFs before setting `window.__READY__ = true` |
| Render takes too long (> 0.5 s/frame) | Too many shadow-casting lights or huge canvas textures | Only 1 `DirectionalLight` with `castShadow = true` (2048×2048); set `castShadow = false` on all practical `PointLight`s |

## Voice and sound
| You see | Why | Fix |
|---|---|---|
| Numbers take forever and captions show digits | Digits in `script.txt` | Write numbers as words |
| Captions drift from the voice | `words.json` does not belong to `voice.wav` | Regenerate both together; make assembly refuse mismatching words |
| Video too quiet | Voice not normalised | Normalise to `-15 LUFS` (`loudnorm=I=-15:TP=-1.5:LRA=11`) in assembly |
| Recording does not match the script (match under 90 %) | Speaker changed words | Edit `script.txt` to what was said, align again |
| Voice sounds robotic, too fast/too slow, too babyish, or sentences run straight into each other | Wrong `--rate`/`--pitch` or missing sentence/scene pauses | Use natural speed `--rate +4%` (target `2.9–3.6 words/s`), slightly high-pitched cartoony `--pitch +5Hz` (not squeaky/babyish), one sentence per line (`0.28s` sentence pause), blank line between scenes (`0.55s` scene pause), and `[pause 0.5]` for dramatic beats |
