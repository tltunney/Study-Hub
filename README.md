# Study-Hub

Claude framework to turn a class zip file into a complete exam study hub: narrated 3D topic videos, practice
tests that change every retry, flashcards, and one hub page that ties it all together. Optional extras: an
explained practice exam, an annotated practice-exam PDF, a PowerPoint and topic infographics.

## Use it

1. Give Claude this kit, either way:
   - **as a skill**: add `study-hub.skill` (from a release, or zip this folder) to Claude, or
   - **as a repo**: start a Claude session with this repository attached.
2. Upload the course zip (slides, notes, syllabus, practice exams and keys) and say what to study for:
   > Build my study hub for the QAMO 2010 final. It's cumulative, Friday Dec 18 at 10:30am.
3. Claude reads the materials, writes the content into one `course.json`, then builds, checks and delivers
   everything into one artifacts folder, with the hub as the starting page.

## What you get

| Piece | What it is |
|---|---|
| **Study hub** | Countdown to the exam, a study plan, every tool, a topic index with links straight to each topic's video, downloads |
| **Topic videos** | One 4–6 minute lesson per topic in a live 3D classroom: a professor and two students, camera cuts, a whiteboard that fills in step by step, graphs on a wall screen, 3D bar charts. Narrated, with captions and answer cards |
| **Practice tests** | 5 questions per topic plus a mixed mock exam. **Every question has 5 versions**: retries bring new numbers, a new correct answer, and questions flipped to the opposite side ("which is inelastic?" vs "which is elastic?", solve for P vs solve for Q), with the choices reshuffled. Every version's answer is computed and checked at build time, then the page is clicked through to confirm it grades each one right |
| **Flashcards** | A deck per topic, "I know this" tracking, shuffle, "only unknown" |
| Extras (on request) | Practice exam explained (doc), annotated practice-exam PDF, PowerPoint, topic infographics |

## Layout

```
SKILL.md                  the workflow Claude follows
references/               course.json format, video-script rules, extras
scripts/
  validate.py             check course.json before building
  questions.py            expand + check the 5 versions of every question
  build_study.py          practice tests + flashcards page
  build_video.py          topic videos (3D by default, --style 2d for the flat cartoon)
  build_hub.py            the hub page
  qa_study.js             click through every question version in a real browser
  qa_video.js qa_page.js  page checks and screenshots
  video_kit/              3D engine (three.js), 2D engine, player page, voice renderer, voice setup
templates/                study and hub page templates
examples/qamo-2010-final/ a full worked example: 17 topics, figures, scripts, questions
```

## Run it by hand

```bash
python3 -I scripts/validate.py examples/qamo-2010-final/course.json
python3 -I scripts/build_study.py examples/qamo-2010-final/course.json build/study
node scripts/qa_study.js build/study/index.html
bash scripts/video_kit/setup_tts.sh                       # once: voice engine (~350 MB)
python3 -I scripts/build_video.py examples/qamo-2010-final/course.json build/video --topics 5
python3 -I scripts/build_hub.py examples/qamo-2010-final/course.json build/hub
```

Needs Python 3, ffmpeg, Node with Playwright for the checks, and `setup_tts.sh` for voices. Voice recording runs
on every CPU core at roughly 40 seconds per minute of audio per core, and is cached per topic, so editing one
topic only re-records that topic.

## Credits

3D rendering: [three.js](https://threejs.org) r149 (MIT, `scripts/video_kit/vendor/THREE_LICENSE.txt`).
Voices: [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) via kokoro-onnx.
Course materials (lecture slides, practice exams) are never stored here: they stay in your private artifacts.
