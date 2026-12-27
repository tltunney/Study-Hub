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
| **Topic videos** | One 4–6 minute lesson per topic in a live 3D classroom that dissolves into an open "void" space for the worked example: graphs that draw themselves in 3D, floating slates, 3D models, bar charts. A realistic professor and two students with recorded human gestures, eye contact and lip-sync, read by Claude voices you choose, with "your turn" pauses, optional captions and answer cards |
| **Practice tests** | 5 questions per topic plus a mixed mock exam. **Every question has 5 versions**: retries bring new numbers, a new correct answer, and questions flipped to the opposite side ("which rose by more?" vs "which fell by less?", find the new value vs find the old one), with the choices reshuffled. Every version's answer is computed and checked at build time, then the page is clicked through to confirm it grades each one right |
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
  qa_study.js             click through every question version in a real browser
  qa_video.js qa_page.js  page checks and screenshots
  video_kit/              3D engine, people/ (realistic cast), people.js (faces, gaze, gestures), 2D engine, player, voices, assets/
  video_kit/make_people.py  add or swap a person from Microsoft's free library of 115
templates/                study and hub page templates
starter/                  one finished sample lesson (percent change) that shows every feature: copy it, then replace it
```

## Run it by hand

```bash
python3 -I study_hub.py check starter/course.json            # validate + cross-check
bash scripts/video_kit/setup_tts.sh                                          # once: voice engine (~350 MB)
python3 -I study_hub.py build starter/course.json --silent      # everything, no recording (Claude voices still work)
python3 -I study_hub.py build starter/course.json               # everything, with backup recorded voices
```

Needs Python 3, ffmpeg, Node with Playwright for the checks, and `setup_tts.sh` for voices. Voice recording runs
on every CPU core at roughly 40 seconds per minute of audio per core, and is cached per topic, so editing one
topic only re-records that topic.

## Credits

3D rendering: [three.js](https://threejs.org) r149 (MIT, `scripts/video_kit/vendor/THREE_LICENSE.txt`).
People and gestures: [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) (MIT, `scripts/video_kit/people/LICENSE.txt`).
3D models: Kenney starter kits (CC0 models) and RobotExpressive (CC0): see `scripts/video_kit/assets/README.md`.
Voices: Claude voices inside Claude; recorded backup by [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) via kokoro-onnx.
Course materials (lecture slides, practice exams) are never stored here: they stay in your private artifacts.
