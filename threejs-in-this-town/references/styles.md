# Style menu: what the user chooses (Three.js)

Everything in this file is the user's choice. The technical rules of this skill work for all of it.
- **tested** = proven defaults of this workflow
- **seen** = found in viral videos of the niche
- **possible** = ordinary 3D or video craft, build a sample before a whole video
- ★ = the default when the user has no wish

**How to choose with the user:** ask about feelings, not technique ("eerie or funny?", "like a real game or like a toy?"), at most 3-4
questions, and ask for 1-3 links to creators they like (to look at, never to copy). Build one sample place with one character in the chosen
style, show a still and 3 seconds of video, change it until they say yes. Areas they do not care about stay on ★.
Start with the colour look (below): it is the choice people care most about and can least put into words.

## Tone and genre
How to stage each feeling: `directing.md` section 3.
- ★ Rule world with a twist ("In this town, ..."): tested.
- Eerie / horror: seen, among the strongest genres. Darker moods, slower camera, fewer jokes; faces still readable.
- Comedy and chaos: seen. Body comedy in wide shots, stickers, quick cuts on gags.
- Warm and emotional: seen. Golden light, slower moves, close-ups kept for the key reactions.
- Dark hero stories, classic tales retold in blocky 3D: seen.

## World
- ★ Looks like a real stylized 3D game, built from CC0 glTF modular kits + PBR textures: tested.
- One strong colour or mood world (all-red horror, foggy and empty, pastel dream): possible. Keep it consistent from place to place.
- Simple self-built untextured blocks: reads as a toy world in weak videos. Use it only on purpose (e.g. a nostalgic "retro blocky" story).

## Colour look (choose with a picture)
People cannot describe a colour look in words, but they know it at once when they see it. Build one sample corner with one character, render
the same frame in the three looks below as one sheet, and ask one question: "Which one feels like your channel?"

| Look | What makes it | Saturation |
|---|---|---|
| **Bright game** | daylight, many clear colours on real PBR materials, colourful props; comedy | 0.50-0.75 |
| **Natural** | real kit materials (brick, cobblestone, wood), natural light (afternoon, golden hour, evening), calmer colours | 0.40-0.50 |
| **Film mood** | darker, one colour world per place, strong practical lamps, exponential fog/haze; horror, drama | mood-dependent |

- Not offered: the **toy look** (smooth flat plastic, flat noon light, empty places; saturation 0.24-0.30). It is the beginner trap and reads
  as "dead". Use it only on purpose.
- Save the choice with its saturation range in `TOOLS.md`. The quality report compares every video with it.

## Cast
- ★ A recurring hero with one signature look, the same in every video: seen in the hits.
- A new lead for every story (anthology channel): possible. Recurring side characters still help.

## Body
- ★ R6-proportioned 6-block articulated rig (beveled edges, 5 units tall): tested.
- Articulated bendable limbs (R15-style elbows/knees): possible; needs its own pose table and animation curves.

## Faces
- ★ An own drawn 1024×1024 PNG/SVG set, simple and readable: tested.
- An exaggerated meme-style set for punchlines: tested. Dose it: shock faces all the time turns comic into grim.
- Other drawing styles (anime eyes, classic smiley look): possible, same plane-mapped technique.

## Camera
- ★ Player camera: wide lens (`fov` 55-70), above head height, the place and its people in the picture, close-ups as accents: tested.
- Cinematic drama: more medium close-ups and close-ups (about a third of the shots in drama hits), slow push-ins: seen.
- Drone documentary: long glides over the town while the narrator explains: seen (34-73 % of the time in moves of 3 s or longer).
- First person: camera at the hero's eyes, hands in the picture: possible.
- One person in close-up at eye level, sentence after sentence: avoid for town stories (feels dead); fine only for an intimate monologue on purpose.

## Captions
- ★ Small bold text in the lower third, 1-3 words, the stressed word highlighted: tested.
- One big word in the middle: seen (soft-render channels). Keep faces out of the middle band.
- A whole line on screen with the spoken word lighting up: possible.
- None in the file, the user adds them in the app: possible; app captions are less exact.

## Voice
- ★ A free local text-to-speech voice: tested. Pick a lively, clear voice at **natural speed** (**2.9–3.6 words per second**, `--rate +4%`), with a **slightly high-pitched cartoony tone** (`--pitch +5Hz`, not babyish) and crisp sentence (`0.28s`) and scene (`0.55s`) pauses.
- The user's own recording, or a licensed AI voice, aligned to the script: tested.
- Delivery: lively storyteller or flat eerie narrator (both work when intentional).
- Extra voices for dialogue lines: possible; one file per line, aligned the same way.

## Graphics
- ★ Small comic stickers on the words (`ZZZ`, `???`, speed lines, `"1 HOUR LATER"`): tested and seen.
- Text inside the world instead (signs, phone screens, a talking object): tested.
- No graphics, pure film look: possible.

## Light
- One mood per place, changed only on a story turn: day, golden hour, blue hour, night, warm interior, cold room, danger (`world_and_light.md`).

## Sound
- ★ Voice only in the file; the user adds music in the app: tested. Every hit has sound, so do not publish it silent.
- Music or room sound 8-12 dB under the voice plus effects on visible events: seen in the hits. Only sounds the user has the rights to; free open SFX libraries like `https://github.com/wyzowl/sfx-kit` are great for pops, whooshes, impacts, and comic accents.

## Length and format
- Length follows the story: 56-180 s in the hits, median ~100 s.
- Native **9:16, 1080 × 1920, 30 fps** works for TikTok, YouTube Shorts, and Instagram Reels.

## Numbers that move with the style
The checks in this skill (plan check, composition measure, quality report) use these defaults; adjust when the user picks another style:

| Value | Tested default | Measured in hits / note |
|---|---|---|
| Close-up and medium close-up share | 10-15 % | 7-15 % in everyday/comedy hits, ~33 % in drama hits |
| Two or more people in the picture | 40-60 % | 25-60 %; lonely/horror story may want fewer on purpose |
| Longest still picture | 3 s | hits rarely hold static longer; slow horror may hold on purpose |
| Close-ups in a row | none | deliberate reaction close-up rhythm is a style choice |
| Big shock faces | ~2 per video | more turns comic into grim |
| Field of view for close faces | 30-45 | wider distorts the face: fine when distortion is the joke |
| Narrator | 2.9-3.6 words/s, natural speed, slightly high-pitched cartoony (`+5Hz`) with crisp pauses | flat eerie narrator is slower and lower; never squeaky/babyish |
| Saturation inside a place | 0.45-0.75 | neon or washed-out world is a look of its own |

## The same in every style
Everything in `troubleshooting.md`: no half-transparent bodies, no depth of field/blur passes, proper `SRGBColorSpace` + `ACESFilmicToneMapping`,
camera never inside walls/props, faces readable, captions in sync with the voice, CC0/licensed assets only.
