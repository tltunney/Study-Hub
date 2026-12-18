# Writing the topic videos

Each topic is one scene: a professor (Prof, voice N) and two students (Maya, voice A; Leo, voice B) in a 3D
classroom with a whiteboard, a wall screen for the topic's graphs, and a stage for 3D bar charts. Captions and
cards follow the audio. Aim for **4–6 minutes (600–850 words) per topic**: long enough to teach, not to lecture.

## Shape of a scene

1. **Hook** (1–2 lines): a puzzle or surprising fact the topic resolves. "A theater cuts its price and sells
   more tickets. Why does it make less money?"
2. **Intuition**: the idea in plain words, with an everyday example. Students ask the questions a real
   student would ask.
3. **Rule**: the formula or rule, built up on the whiteboard one line at a time.
4. **Worked example**: the practice-exam style problem, every step said and written. Students do some steps.
5. **Why it works**: one line connecting the answer back to the intuition.
6. **Exam traps**: the 2–3 mistakes the exam is built to catch, and the flipped versions of the question.
7. **Recap**: three lines, one from each speaker.

Prof explains; Maya and Leo ask, guess, get things slightly wrong and get corrected. Keep lines short
(under ~60 words); split long explanations across turns.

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
| `cam` | force a shot: `wide`, `board`, `screen`, `props`, `prof`, `maya`, `leo` |
| `act` | gesture: `wave`, `point`, `jump`, `shake`, `bow`, `slump`, `puff` |
| `emo` | pop-up over the speaker: `idea`, `?`, `!`, `sparkle`, `sweat` (questions get `?` automatically) |
| `say` | a speech bubble in the 2D style only (≤ 18 chars for N, ≤ 20 for A/B) |

Shots are chosen for you when `cam` is absent: wide on the first line, the board when it changes, the stage when
there's a chart or a pop-up, the wall screen when the worked example starts (it switches to the second figure),
otherwise a close-up of whoever is talking, with a wide shot every few lines.

## Spoken text

The text is read aloud and shown as captions. Write it the way you'd say it:

- Numbers and math in words: "Q equals three hundred minus five P", "negative point two", "two thousand eighty
  dollars". Symbols (− × ÷ → ≤ ε % $ = /) are refused by the validator: they belong on the board.
- Spell out abbreviations the voice would garble ("M R equals M C" is fine on the board as `MR = MC`).
- Course codes and odd names go in `speak` in course.json (`"QAMO 2010": "Q A M O twenty-ten"`).

## Checks

`validate.py` checks speakers, option names, board line counts and lengths, bubble lengths, chart shapes and
unsayable symbols. `qa_video.js` loads the built page, checks every whiteboard state fits, the topic links
(`#topic-5`) work and there are no page errors; with `--play` it also confirms the audio plays.
