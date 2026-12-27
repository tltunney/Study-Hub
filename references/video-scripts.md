# Writing the topic videos

Read `teaching-guide.md` first: it says how to explain. This file is the format.

Each topic is one scene: a professor (Prof, voice N) and two students (Maya, voice A; Leo, voice B) in a 3D
classroom with a whiteboard, a wall screen for the topic's graphs, and a stage for 3D bar charts. When the worked
example starts, the classroom dissolves into an open **void space** (a starfield grid) where the problem is worked
in 3D: the whiteboard becomes a floating slate, graphs draw themselves, models appear; at the exam traps it comes
back to the classroom. Aim for **4–6 minutes (600–850 words) per topic**: long enough to teach, not to lecture.

The cast are realistic people: they form mouth shapes from the words, look at whoever is talking (or at the
viewer), blink, smile, and use gestures recorded from real people. Prof explains; Maya and Leo ask, guess, get
things slightly wrong and get corrected. Keep lines short (under ~60 words); split long explanations across turns.

## A line

`["N" | "A" | "B", "spoken text", {options}]`. The options:

| key | what it does |
|---|---|
| `b` | replace the whiteboard: up to 7 lines, ≤ ~31 characters each. Start a line with `# ` for a blue heading, `= ` for a green answer, `! ` for a red warning |
| `ba` | add lines to the whiteboard |
| `rb` | section ribbon: `big`, `rules`, `ex`, `trap` (set each once; they also time the cards) |
| `card` | reveal a card on this line: `rules`, `answer`, `trap` |
| `bars` | 3D bar chart on the stage: `[["label", number, "shown text"], …]` (1–5 bars); `null` clears it. Cleared automatically when the board is replaced |
| `big` | a short number or phrase that pops up in 3D (≤ 18 chars): `"−$420"` |
| `plot` | a 3D graph that draws itself: `{"x": [0, 60, "swing (%)"], "y": [0, 100, "you pay ($)"], "curves": [{"label": "up, then down", "f": "80 - 0.008*x*x"}], "points": [{"x": 25, "y": 75, "label": "25%: $75"}], "areas": [{"pts": [[0,0],[25,0],[25,75],[0,75]], "label": "…"}]}`. `f` is a formula in `x`; points must lie on the curve (verify.py checks). Give the whole plot again on each line that changes it |
| `show` | models from the library (`scripts/video_kit/assets/manifest.json`): `[{"m": "coin", "n": 8, "layout": "stack"}]`, layouts `row`, `stack`, `grid`, `ring`; `null` clears |
| `space` | `true`/`false` to enter or leave the void space yourself (default: enter at `rb: "ex"`, leave at `rb: "trap"`; `"void": false` in course.json turns it off) |
| `cam` | force a shot: `wide`, `board`, `screen`, `props`, `plot`, `space`, `prof`, `maya`, `leo` |
| `think` | a **"your turn"** pause: seconds (2–30) to wait after this line, with a countdown and a "Keep going" button. Use it on a question, at least twice a lesson, never on the last line |
| `act` | gesture: `point` (at the board; automatic when Prof writes), `pointR`, `nod`, `no`, `think`, `shrug`, `wave` |
| `emo` | expression: `idea` or `sparkle` (smile), `?` or `!` (raised brows), `sweat` (worried). Students' questions get `?` automatically |
| `say` | a speech bubble in the 2D style only (≤ 18 chars for N, ≤ 20 for A/B) |

Shots are chosen for you when `cam` is absent: wide on the first line, the board when it changes, the stage when
there's a chart or a pop-up, the wall screen when the worked example starts (it switches to the second figure),
otherwise a close-up of whoever is talking, with a wide shot every few lines.

## Voices

**Claude voices (default).** Opened in Claude, the page reads the script live in Claude's own voices: nothing to
record, and the most natural option. Declare `{"tts": {}}` on the artifact. Under **Voices** on the page, the
viewer picks Buttery, Airy, Glassy or Rounded for each person and can hear a sample; the choice is remembered.

**Recorded backup.** For viewers outside Claude, or if Claude's voice needs a break, the page switches to a
recording made with Kokoro (free, runs on any computer). Defaults: Prof `af_heart`, Maya `af_bella`, Leo
`am_michael`. Pick others per course with `"voices": {"N": ["bf_emma", 0.97, "en-gb"]}` (name, speed, accent);
`python3 -I scripts/video_kit/voices.py` lists all 28 English voices. Build with `--silent` to skip recording:
outside Claude the page then plays with captions.

To sound human: contractions ("it's", "that's"), short turns, students who guess and get corrected, small
reactions ("Wait.", "Oh, so…"), and sentences you could say in one breath.

## Spoken text

The text is read aloud and shown as captions. Write it the way you'd say it:

- Numbers and math in words: "new minus old", "negative point two", "two thousand eighty dollars". Symbols (− × ÷ → ≤ ε % $ = /) are refused by the validator: they belong on the board.
- Spell out abbreviations the voice would garble (say "miles per hour"; `mph` is fine on the board).
- Course codes and odd names go in `speak` in course.json (`"ABCD 1010": "A B C D ten ten"`).

## Changing the cast

`scripts/video_kit/make_people.py` (needs `pip install bpy pillow`) converts any of the 115 people in Microsoft's
Rocketbox library (MIT), then `shrink_people.mjs` makes the file phone-sized. Save it as `people/prof.glb`,
`maya.glb` or `leo.glb`. A man in Prof's place needs `"moves": "m"` in `PEOPLE` in `build_video.py`.

## Checks

`validate.py` checks speakers, option names, board line counts and lengths, bubble lengths, chart shapes and
unsayable symbols. `qa_video.js` loads the built page, checks every whiteboard state fits, the topic links
(`#topic-5`) work and there are no page errors; with `--play` it also confirms the audio plays.
