# Film craft for code-driven Three.js blocky story shorts

Goal: rules a script can apply on its own for 9:16 (1080×1920, 30 fps) narrated "In this town" shorts with blocky R6-proportioned characters.
Tags: **[n]** = source in the list at the end. **[C]** = craft knowledge, unsourced. **[D]** = derived here by calculation.
**[M]** = measured on viral videos (shot median 1.35-2.6 s, 15-73 % of time in moves longer than 3 s, camera moving 68-96 % of the time,
captions one word in the middle or 1-3 small words in the lower third, saturation 0.45-0.75 inside one colour world; hits show a face big
and free by 1.5 s; close-ups in hits = head ~30 % of frame height).
**Where this file and the other references disagree, the other references win:** they come from building and testing real videos.
The main case: the base camera of a video is a raised player camera looking down (`camera_and_shots.md` 1b), not a level camera at eye height.

---

## 1. Shot grammar

**Order of shots in a scene**
- Default progression: wide/establishing, then medium, then close, getting tighter as emotion rises [1][2]. Reverse it (open close, withhold the place) only for the hook [2] [M: hits show a face within 1.5 s].
- Every new place opens with a wide that shows geography within its first 2 s, even inside one continuous drone move [1] [C].
- **Wide** for geography, a new place, scale, crowds and *physical comedy of the whole body* ("life is a tragedy in close-up, a comedy in long shot") [29]. **Close** for emotion, a reveal, a decision, the punchline face [1][2]. **Insert** (object, clock, sign, phone) whenever the narration names a thing the viewer must read or notice [2][39].
- Close-ups need a still or very slow camera [2]. Rule: during a CU, translation speed < 0.3 units/s and no rotation faster than 2 deg/s [C].

**When to cut**
- Priority for every cut (Murch's Rule of Six): emotion 51 %, story 23 %, rhythm 10 %, eye-trace 7 %, 2D plane 5 %, 3D space 4 %. Give up the bottom ones first [5]. In fast short-form, put the next shot's focus point within ~15 % of the frame width of the previous focus point [6].
- **30-degree rule:** two consecutive shots of the same subject must differ by >= 30 deg in camera direction, or the cut reads as a jump cut [4]. Code: flag if `angle < 30 deg AND frame-height ratio < 1.5` [4][D]. Exception: a *punch-in* on the same axis is allowed if frame height shrinks by >= 1.6x on a stressed word [C].
- **Cut on action:** cut while the character moves (turn, sit, stand, door opens), at the fastest part of the motion. Use a straight cut on the single simulation clock [9].
- **Cut on narration:** the new image lands on the word that names it, 0-3 frames early [C]. At least one visual change per sentence and every 2-3 s at the latest [37][M].
- **Do not cut less than ~1 s after a key line or punchline** [7]. Code: after a line tagged `punch`, hold >= 30 frames.
- **Reaction shots:** hold 0.8-1.5 s [38][C].
- **Inserts with text:** hold `0.5 s + 0.25 s per word`, minimum 0.6 s [C].
- **J/L cuts with narration:** J-cut starts next place ambience 6-12 frames early; L-cut holds on the listener while the line finishes [8].
- **Match cut:** keep matched object's screen centre within 5 % between shots [10][C].
- **Smash cut:** hard cut between contrasting moods for comedy or shock [10].

**180-degree rule and eyelines in code** [3]
- Per scene, define the action line through the two characters or along direction of travel.
- Every camera stays on one side: `Math.sign(cross(lineDir, camPos - A).y)` is constant for all shots of the scene.
- Allowed ways to cross: a continuous camera move across the line, a neutral shot on the line, or an insert [3].
- Screen direction: a character walking left-to-right keeps doing so until we see them turn [3]. Left-to-right reads natural, right-to-left uneasy [13].
- Leave open space in front of the face (nose room) [22].

---

## 2. Camera moves: meaning, speed, chaining

| Move | Use it for | Duration / size [C unless noted] |
|---|---|---|
| Push-in (dolly forward) | tension, realisation, "this matters" [11] | 2-4 s, frame height shrinks 20-35 % |
| Pull-back / crane up | reveal of place or problem, isolation [11] | 1.5-3 s, frame height grows 2-4x |
| Track / follow | travel with a character, keeps viewer inside the action [11] | as long as the walk, camera lags 0.2-0.4 s |
| Pan / tilt | follow a head turn, show new information [11] | see speed rule below |
| Crane / drone | establishing, scale, grandeur [11] | 2.5-5 s, starts 25-60 units high |
| Arc / orbit | intensify a still moment, hero beat [11] | 20-60 deg in 2-4 s, never more than 90 deg |
| Whip pan | energetic transition between places/times, hides a cut [10][11] | 6-10 frames, cut at the blur midpoint |
| Handheld / shake | shock, chaos, subjective panic [11][16] | see shake rule |
| Locked / hold | punchline, stillness, control [12][13] | 0.6-1.5 s after the punchline |
| Crash zoom (FOV) | comedic punch-in on a face or object | 3-5 frames, frame height / 1.5-2 |

- **Every move needs a motive** (`follow`, `reveal`, `push`, `establish`, `orbit`, `transition`) and a target [12].
- **Dolly, don't zoom:** move the camera for parallax; FOV zoom only for comic crash zooms [C].
- **Speed (rotation):** in 9:16 at vertical FOV 50, frame width is ~29 deg, so a smooth pan is <= ~4 deg/s [14][D]. Without motion blur, mid-speed pure rotation strobes; prefer translation or fast whips.
- **Easing:** ease in/out over >= 8 frames (smoothstep/cubic), never linear [41][C].
- **Shake:** smooth noise scaled by `trauma^2`, decaying in 0.3-0.6 s [16]. Shock: rotation 1-3 deg, position 0.05-0.2 units, 8-15 Hz. Handheld idle: 0.2-0.5 deg, 0.5-1.5 Hz [C].
- **Continuous route:** `THREE.CatmullRomCurve3` for position, yaw/pitch angle blending for look direction; keep yaw changes <= 90 deg per sentence [C].

---

## 3. Framing in 9:16 with numbers

**Safe areas (1080×1920).** Common TikTok/Shorts safe box: **x 120-900 px, y 240-1260 px** (centre at x 0.47, y 0.39) [19][20][D].
- Caption band (one word, middle): y 0.50-0.62. Lower-third captions: y 0.55-0.80.
- Headroom: eyes on upper third (`0.30` of height for MCU). Look room: face centre at x 0.38-0.42 looking right, 0.52-0.56 looking left [21][22][D].

**Character model (R6, 1 unit = 1 stud):** legs `0..2`, torso `2..4` (`2` wide, `1` deep), arms span `4` wide, head `4.0..5.25` (`1.25` cube), eyes at `~4.65`.

**Math [D].** Three.js `PerspectiveCamera.fov` is vertical FOV in degrees:
- `H = 2 * d * Math.tan(THREE.MathUtils.degToRad(fov / 2))`, `d = H / (2 * Math.tan(fov_rad / 2))`, `W = 0.5625 * H`.
- Level camera height (pitch 0): `y = 4.65 - 0.167 * H` (clamped `>= 2.2`).

| Size | Head share | H (units) | What you see | FOV | Distance | Camera height |
|---|---|---|---|---|---|---|
| Extreme close-up | ~78 % | 1.6 | face fills frame | 25 | 3.6 | 4.4 |
| Close-up | ~45 % | 2.8 | head + upper chest | 30 | 5.2 | 4.2 |
| Medium close-up | ~30 % | 4.2 | to the belt | 35 | 6.7 | 3.9 |
| Medium | ~20 % | 6.3 | to the shins | 40 | 8.7 | 3.6 |
| Full | ~12 % | 10 | whole body | 45 | 12.1 | 3.0 |
| Wide | ~6 % | 20 | place readable | 50 | 21.4 | 6-15, pitch -10..-20 |
| Extreme wide / drone | ~2 % | 60 | town, dots | 60 | 52 | 25-60, pitch -15..-35 |

- **Never use FOV > 45 for MCU or tighter** [D][C].
- Two-shots: profile facing each other `2.5-3` units apart (`H ~ 8-9.3`), or over-the-shoulder with near shoulder covering `20-35 %` width [3][40][C].

---

## 4. Acting for blocky characters (no face animation)

- **Staging first** [24]: one action at a time.
- **Pose-to-pose:** 1-3 key poses per sentence, moving hold (`1-3 deg` drift/breathing, never dead freeze) [24][25][C].
- **Anticipation (4-8 f) -> action (4-8 f) -> overshoot (10-20 %, 2-4 f) -> settle (6-12 f)** [24][25][C].
- **Silhouette:** lift arms away from torso or shoot 3/4; lean torso 5-15 deg along intent; head tilt 10-20 deg [26][C].
- **Reactions:** start 6-8 frames (~0.22 s) after the event; head snaps first (3-4 f), torso follows 3-6 f later [24][27][C]. Double take: glance, 12-20 f away, snap back 3-4 f, hold 15-30 f [28][C].
- **Comic timing:** wide/full setup, pause 0.3-0.6 s before payoff, hold >= 1 s after [7][29][C].
- **Background characters:** random phase, ~50 % amplitude, no twins; place people keep doing place activity calmly [24][M].

---

## 5. Light and colour (Three.js)

- **Colour script:** one mood preset per place; light changes tween over 1-2 s inside a shot [31][C].
- **Key/fill/rim:** key 30-45 deg off camera axis and 30-45 deg high; fill opposite; rim behind [32][C]. High key 1:1-2:1 (comedy), low key 8:1 (mystery) [32].
- **Value separation:** character mask vs. surrounding ring luminance ratio >= 1.3:1 [35][C].
- **Phone grading:** night shots still need mean luma >= 0.15 and faces >= 0.35 [36][C].
- **Three.js renderer baseline:** `outputColorSpace = THREE.SRGBColorSpace`, `toneMapping = THREE.ACESFilmicToneMapping`, `PCFSoftShadowMap`. Starting presets are in `world_and_light.md` section 4.

---

## 6. Amateur mistakes and automatic checks

| Mistake | Automatic check |
|---|---|
| Default FOV 70 for close-ups | flag `fov > 45` when head share > 25 % |
| Jump cuts [4][7] | consecutive shots: angle < 30 deg and size ratio < 1.5 |
| Crossing the line [3] | side sign of camera vs. action line changes without move/neutral/insert |
| Unmotivated moves [12] | moves without `why`/target; direction reversal within 1 s |
| Robotic starts/stops [41] | acceleration spike > 3x median at keyframes |
| Strobing pans [14] | pure rotation between 1 frame width per 0.25 s and per 7 s |
| Cutting too soon after punchline [7] | cut < 30 frames after line tagged `punch` |
| Long static stretches [M] | frame diff ~0 for > 3 s |
| Face under caption or UI [19] | projected head box outside safe box or overlapping caption band |
| Reaction timing [27] | reaction key < 6 or > 20 frames after event (unless `delayed`) |
| Twin extras [24][M] | identical animation phase; > 2 random extras moving during `punch` |
| Character merges with background [35] | mask/ring luminance ratio < 1.3 |
| Garish or too dark [36][M] | > 2 % clipped pixels; mean luma < 0.12, face < 0.30 |
| Occluded face / camera inside wall | raycast camera to head blocked; camera inside `Buildings` |
| Missing establishing shot [1] | first 2 s in a new place without head share < 8 % |

---

## Sources
1. StudioBinder, shot sizes: https://www.studiobinder.com/blog/types-of-camera-shot-sizes-in-film/
2. LearnAboutFilm, shot size and sequences: https://learnaboutfilm.com/film-language/picture/shotsize/
3. StudioBinder, 180-degree rule: https://www.studiobinder.com/blog/what-is-the-180-degree-rule/
4. 30-degree rule: https://en.wikipedia.org/wiki/30-degree_rule
5. No Film School, Murch's Rule of Six: https://nofilmschool.com/2016/11/6-rules-good-cutting-according-oscar-winning-editor-walter-murch
6. No Film School, eye-trace: https://nofilmschool.com/2018/08/editing-eye-trace-mind-rule-six-incorrect
7. No Film School, 8 common editing mistakes: https://nofilmschool.com/eight-common-editing-mistakes
8. No Film School, J and L cuts: https://nofilmschool.com/2017/10/editing-101-what-are-j-and-l-cuts-and-why-should-you-be-using-them
9. Match on action: https://howtofilmschool.com/dictionary/match-on-action/
10. StudioBinder, match cuts: https://www.studiobinder.com/blog/match-cuts/
11. StudioBinder, camera movements: https://www.studiobinder.com/blog/different-types-of-camera-movements-in-film/
12. Motivated camera movement: https://howtofilmschool.com/dictionary/motivated-camera-movement/
13. AnimSchool, camera tips: https://blog.animschool.edu/2025/02/07/camera-tips-for-games-and-films/
14. RED, panning speed (7-second rule): https://www.red.com/red-101/camera-panning-speed
15. Unity Cinemachine composer: https://docs.unity3d.com/Packages/com.unity.cinemachine@3.1/manual/CinemachineRotationComposer.html
16. Eiserloh, "Juicing Your Cameras With Math", GDC 2016: https://gdcvault.com/play/1023146/Math-for-Game-Programmers-Juicing
17. Patrick Lin (Pixar), camera structure in Inside Out: https://www.pluralsight.com/resources/blog/software-development/camera-structure-language-within-inside
18. Three.js PerspectiveCamera docs: https://threejs.org/docs/#api/en/cameras/PerspectiveCamera
19. TikTok safe zones: https://www.manypixels.co/blog/social-media-design/tiktok-ad-specs
20. YouTube Shorts safe zones: https://www.clipspeed.ai/blog/youtube-shorts-size.html
21. Headroom, eyes on upper third: https://human.libretexts.org/Courses/City_College_of_San_Francisco/Video_Production_Handbook_I/08:_Video_Aesthetics/8.05:_Video_Composition
22. Nose room / lead room: https://howtofilmschool.com/dictionary/nose-room-lead-room/
23. StudioBinder, camera angles: https://www.studiobinder.com/blog/types-of-camera-shot-angles-in-film/
24. Twelve principles of animation: https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation
25. Animation Mentor, the moving hold: https://animationmentor.com/blog/why-all-animators-need-to-master-the-moving-hold
26. AnimSchool, line of action: https://blog.animschool.edu/tag/line-of-action/
27. Woods et al. 2015, visual reaction time: https://www.frontiersin.org/journals/human-neuroscience/articles/10.3389/fnhum.2015.00131/full
28. Double take: https://en.wikipedia.org/wiki/Double-take_(comedy)
29. "Comedy in long shot": https://quoteinvestigator.com/2017/02/05/comedy/
30. Every Frame a Painting, Visual Comedy: https://gotranscript.com/public/exploring-edgar-wrights-visual-comedy-a-masterclass-in-filmmaking
31. Pixar colour scripts: https://hyperallergic.com/610771/the-art-of-pixar-chronicle-books/
32. Lighting ratio: https://howtofilmschool.com/dictionary/lighting-ratio/
33. StudioBinder, golden hour: https://www.studiobinder.com/blog/when-is-golden-hour
34. Three.js Lighting & ToneMapping docs: https://threejs.org/docs/#api/en/renderers/WebGLRenderer
35. Readable lighting for animation: https://cursa.app/en/page/blender-basics-for-animation-lights-for-readable-animation-and-simple-materials
36. Phone colour grading: https://spliceapp.com/blog/aviation-b-roll-color-grading-checklist-for-youtube-shorts/
37. Pattern interrupts: https://www.opus.pro/blog/ideal-youtube-shorts-length-format-retention
38. Reaction shots: https://www.backstage.com/magazine/article/reaction-shot-explained-77723/
39. Insert shots: https://www.premiumbeat.com/blog/insert-shots-for-film-and-video/
40. Vertical two-shot / OTS: https://morphic.com/resources/shots/vertical-two-shot
41. Easing camera moves: https://docs.toonboom.com/help/storyboard-pro-20/storyboard/camera/add-ease.html
