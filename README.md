# Study-Hub

Claude framework to turn a class zip file into a complete exam study hub: narrated 3D topic videos, practice
tests that change every retry, flashcards, and one hub page that ties it all together. Optional extras: an
explained practice exam, an annotated practice-exam PDF, a PowerPoint and topic infographics.

## Use it

1. Give Claude this kit, either way:
   - **as a skill**: add `study-hub.skill` (from a release, or zip this folder) to Claude, or
   - **as a repo**: start a Claude session with this repository attached.
2. Upload the course zip (slides, notes, syllabus, practice exams and keys) and say what to study for:
   > Build my study hub for the midterm. It covers chapters 1 to 6, on the date in the syllabus.
3. Claude reads the materials, writes the content into one `course.json`, then builds, checks and delivers
   everything into one artifacts folder, with the hub as the starting page.

## What you get

| Piece | What it is |
|---|---|
| **Study hub** | Countdown to the exam, a study plan, every tool, a topic index with links straight to each topic's video, downloads |
| **Topic videos** | One 4–6 minute lesson per topic in a realistic 3D classroom. A teacher writes on the whiteboard while students at their desks raise their hands and ask the questions real students ask. Graphs and bar charts draw themselves on the board. Lifelike people with recorded human movement, eye contact and lip-sync, read by Claude voices you choose, with "your turn" pauses, optional captions and answer cards |
| **Full practice exam** | Every question on your practice exam, in order, with an optional clock, a question map, flags, and a score by topic. Retakes bring new numbers |
| **Topic tests** | 5 questions per topic that **rotate type, numbers and answers** on every retry: multiple choice, true or false, choose all, type the number, put in order, and read the graph. Some flip to the opposite side ("which rose by more?" vs "which fell by less?"). Misses go into a pile that comes back until you get them right twice. Every version's answer is computed and checked at build time, then the page is clicked through to confirm it grades each one right |
| **Wrong-answer explainers** | Miss an equation question and an animated whiteboard works it out in descending steps with that version's numbers, one part of the equation per line, saying what each line does (spoken aloud on request). Miss a concept question and it explains why that choice is wrong. Every equation question shows the blank formula and what each symbol means before you answer |
| **Flashcards** | A deck per topic, "I know this" tracking, shuffle, "only unknown" |
| **Topic infographics** | One page per topic, centred and filling the screen, Next/Previous buttons, "read more" on every section |
| **PDFs to print** | Topic sheets, flashcards (double-sided, cut lines), a clean practice test and an annotated one, each downloadable from the hub, or all at once |
| **Cross-checking** | Every "x = y" claim, graph point and chart label is recomputed before anything is built; the built pages are checked against the data |
| Extras (on request) | Practice exam explained (doc), annotated practice-exam PDF, PowerPoint, topic infographics |

## Layout

```
SKILL.md                  the workflow Claude follows
study_hub.py              one command: check or build everything
references/               teaching guide, course.json format, video-script rules, extras
scripts/
  validate.py             check course.json before building
  questions.py            expand + check the 5 versions of every question
  build_study.py          practice tests + flashcards page
  build_video.py          topic videos (3D by default, --style 2d for the flat cartoon)
  build_sheets.py         topic infographics page   build_pdfs.py   printable PDFs
  build_hub.py            the hub page              verify.py       cross-check every number
  graphs.py               draw the graphs in questions   qa_study.js   click through every version in a real browser
  qa_video.js qa_page.js  page checks and screenshots
  video_kit/              3D engine, room/ (the classroom), people/ (the cast), people.js (faces, gaze, gestures), player, voices
  video_kit/classroom.py  build and light the classroom (Blender, free)
  video_kit/make_people.py  add or swap a person from Microsoft's free library of 115
templates/                study and hub page templates
sample/                   a finished 4-topic hub on the kākāpō, an endangered parrot: read it to see every feature
starter/                  one short lesson (percent change): copy it, then replace it
```

## Run it by hand

```bash
python3 -I study_hub.py check starter/course.json            # validate + cross-check
bash scripts/video_kit/setup_tts.sh                                          # once: voice engine (~350 MB)
python3 -I study_hub.py build sample/course.json --silent       # the full sample, no recording (Claude voices still work)
python3 -I study_hub.py build starter/course.json               # everything, with backup recorded voices
```

Everything is free: no paid video service, no account besides Claude. Needs Python 3, ffmpeg, Node with Playwright for
the checks, and `setup_tts.sh` for recorded voices. Voice recording runs
on every CPU core at roughly 40 seconds per minute of audio per core, and is cached per topic, so editing one
topic only re-records that topic.

## Credits

3D rendering: [three.js](https://threejs.org) r149 (MIT, `scripts/video_kit/vendor/THREE_LICENSE.txt`).
People and gestures: [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) (MIT, `scripts/video_kit/people/LICENSE.txt`).
3D models: Kenney starter kits (CC0 models) and RobotExpressive (CC0): see `scripts/video_kit/assets/README.md`.
Classroom: made for this kit in Blender. Whiteboard handwriting: Patrick Hand (OFL, `scripts/video_kit/vendor/MARKER_LICENSE.txt`).
Ideas for camera easing, eyes leading the head and the visual checklist came from
[ai-3d-animator-skill](https://github.com/matinsizen/ai-3d-animator-skill) (MIT); no code was copied.
Voices: Claude voices inside Claude; recorded backup by [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) via kokoro-onnx.
Course materials (lecture slides, practice exams) are never stored here: they stay in your private artifacts.
