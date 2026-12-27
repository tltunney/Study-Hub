# Writing the topic videos

Read `teaching-guide.md` first: it says how to explain. This file is the format.

Each topic is one lesson in a realistic 3D classroom: a teacher at the whiteboard (Prof, voice N) and a class at their
desks. Three students talk: Maya (voice A), Leo (voice B) and Sam (voice C). The rest listen. A wall screen shows the
topic's figures. Aim for **4–6 minutes (600–850 words) per topic**: long enough to teach, not to lecture.

The people look at whoever is talking (or at the viewer), blink, smile, move their mouths with the words, and use
movement recorded from real people. The teacher explains; students raise a hand and ask, guess, get things slightly
wrong and get corrected. Keep lines short (under ~60 words); split long explanations across turns.

## Questions real students ask

At least 3 per lesson, on the line where the viewer would wonder the same thing. Put `"hand": true` on the line and the
student raises a hand first. The useful ones:

- **Why?** "Why do we divide by the old number and not the new one?"
- **What if?** "What if they take the same percent every year?"
- **How do I know?** "How do I know which formula the question wants?"
- **Isn't that the same as…?** The mix-up most students have, said out loud, then fixed.
- **Is that on the test?** Lets the teacher say how it shows up.
- **So is it like…?** A student offers a comparison; the teacher says where it works and where it breaks.

Answer the question that was asked, first, in one sentence. Then show it.

## A line

`["N" | "A" | "B" | "C", "spoken text", {options}]`. The options:

| key | what it does |
|---|---|
| `b` | replace the whiteboard: up to 7 lines, ≤ ~31 characters each. Start a line with `# ` for a blue heading, `= ` for a green answer, `! ` for a red warning |
| `ba` | add lines to the whiteboard |
| `rb` | section ribbon: `big`, `rules`, `ex`, `trap` (set each once; they also time the cards) |
| `card` | reveal a card on this line: `rules`, `answer`, `trap` |
| `hand` | `true`: this student raises a hand before talking, and the picture cuts to them as it goes up |
| `graph` | a line graph drawn on the right half of the board while the teacher talks: `{"x": [0, 10, "years"], "y": [0, 200, "birds left"], "curves": [{"f": "200*0.7**x", "label": "30% lost a year"}], "points": [{"x": 2, "y": 98, "label": "98 left"}]}`. A curve is a formula `f` in `x` or a list of `pts`. Give the whole graph again on a line that adds to it |
| `bars` | a bar chart on the board: `[["label", number, "shown text"], …]` (1–5 bars), with `"bars_y": "what the height means"`; `null` clears it. Cleared automatically when the board is replaced |
| `big` | a short phrase across the bottom of the picture (≤ 44 chars): `"70 ÷ yearly % = years to double"` |
| `plot` | a big 3D graph that draws itself in open space, away from the classroom, for the one picture that matters most: `{"x": [0, 60, "swing (%)"], "y": [0, 100, "you pay ($)"], "curves": [{"label": "up, then down", "f": "80 - 0.008*x*x"}], "points": [{"x": 25, "y": 75, "label": "25%: $75"}], "areas": [{"pts": [[0,0],[25,0],[25,75],[0,75]], "label": "…"}]}`. `f` is a formula in `x`; points must lie on the curve (verify.py checks). Give the whole plot again on each line that changes it |
| `show` | models from the library (`scripts/video_kit/assets/manifest.json`): `[{"m": "coin", "n": 8, "layout": "stack"}]`, layouts `row`, `stack`, `grid`, `ring`; `null` clears |
| `space` | `true`/`false` to enter or leave the open star space yourself. A `plot` opens it for that line only; `"void": true` in course.json works every example there |
| `cam` | force a shot: `wide`, `class` (the students' faces), `over` (over a student's shoulder), `board`, `graph`, `screen`, `props`, `plot`, `space`, `prof`, `maya`, `leo`, `sam` |
| `think` | a **"your turn"** pause: seconds (2–30) to wait after this line, with a countdown and a "Keep going" button. Use it on a question, at least twice a lesson, never on the last line |
| `act` | gesture: `point` (at the board; automatic when the teacher writes), `pointR`, `nod`, `no`, `think`, `shrug`, `wave` |
| `emo` | expression: `idea` or `sparkle` (smile), `?` or `!` (raised brows), `sweat` (worried). Students' questions get `?` automatically |
| `say` | a speech bubble in the 2D style only (≤ 18 chars for N, ≤ 20 for A/B) |

Shots are chosen for you when `cam` is absent: wide on the first line, the board when it changes, the graph when one is
drawn, otherwise whoever is talking, with the whole class every few lines. The camera eases between shots.

## Voices

**Claude voices (default).** Opened in Claude, the page reads the script live in Claude's own voices: nothing to
record, and the most natural option. Declare `{"tts": {}}` on the artifact. Under **Voices** on the page, the
viewer picks Buttery, Airy, Glassy or Rounded for the teacher and each student and can hear a sample; the choice is remembered.

**Recorded backup.** For viewers outside Claude, or if Claude's voice needs a break, the page switches to a
recording made with Kokoro (free, runs on any computer). Defaults: teacher `af_heart`, Maya `af_bella`, Leo
`am_michael`, Sam `am_puck`. Pick others per course with `"voices": {"N": ["bf_emma", 0.97, "en-gb"]}` (name, speed, accent);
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
Rocketbox library (MIT), then `shrink_people.mjs` makes the file phone-sized. Save it over the person you want to
replace in `people/` (its README lists who is who). A man in the teacher's place also needs a `moves-m.glb`. To change
the room itself, see `scripts/video_kit/classroom.py`.

## Checks

`validate.py` checks speakers, option names, board line counts and lengths, bubble lengths, chart shapes and
unsayable symbols. `qa_video.js` loads the built page, checks every whiteboard state fits, the topic links
(`#topic-5`) work and there are no page errors; with `--play` it also confirms the audio plays.

## Look before you publish

Take stills of a few lines (`qa_video.js build/video/index.html --shots build/shots`) and check: nobody floats, clips
through a chair or faces the wrong way; hands go up on the question lines; the board and graph text is readable at phone
size; nothing covers the graph while it's being explained; the teacher is beside the graph, not in front of it.
