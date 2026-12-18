---
name: study-hub
description: Turn a course zip (slides, notes, syllabus, practice exams and keys) into a complete exam study hub - narrated 3D topic videos, practice tests with 5 checked versions per question and step-by-step wrong-answer explainers, flashcards, printable infographics and PDFs, and a hub page. Use when someone uploads course materials and asks to study for, prep for or build a study hub for an exam.
---

# Study Hub

One data file per exam (`course.json`) drives every output; one command builds and checks all of it.
You write the content; the scripts build, cross-check and test it. The full worked example is
`examples/qamo-2010-final/course.json` (topics 3 and 5 show every feature): read one topic before writing.

**What gets built:** practice tests + flashcards page · topic videos (3D classroom → void space) · topic
sheets (the infographics: one page per topic, read-more on every section) · PDFs (topic sheets, flashcards,
clean test, annotated test) · the study hub that links and downloads everything. Optional extras on request:
explained practice-exam doc, annotated practice-exam PDF, PowerPoint (`references/extras.md`).

## 0. Ask only what the files can't tell you

If the person hasn't said: which exam and what it covers, when and where it is (powers the countdown), and
which extras they want. One AskUserQuestion, at most 3 questions. Never ask what the syllabus answers.

## 1. Unpack and read

Unzip into its own folder. Extract text (`pdftotext -layout`; the pptx skill's `slide_text.py`; python-docx).
Read the syllabus (scope, format, date), then the practice exams and keys (question style, what's tested), then
the lectures in scope. The keys are the best evidence of what matters.

## 2. Plan the topics

8–20 topics covering the scope, in teaching order, grouped into parts, weighted by what the practice exams test.

## 3. Write course.json, topic by topic

Format and examples: `references/course-format.md`. Each topic needs:

- teaching content: `big`, `rules`, `formulas`, `example` (setup, steps, answer, answer_card), `traps`, `on_the_exam`
- `quiz`: 5 questions, **each with 5 versions** (a retry always brings new numbers or the flipped question):
  - number questions → `gen` formula templates, with a forward and a reverse form (`"flip": true`); give
    `formula` (the blank equation shown under the question), `where` (what every symbol means), `steps`
    (`[math, what this line does]`, one part of the equation per line, for the wrong-answer explainer) and
    `wrong_why` (the mistake behind each wrong choice: slope alone, wrong point, sign error…)
  - concept questions → `v`: 5 different scenarios, at least 2 flipped to the opposite side, with `wrong_why`
- `cards`: 6 flashcards · `figures`: 1–2 SVG graphs drawn with Python (white background, labels in place)
- `video`: a 4–6 minute script (`references/video-scripts.md`): hook → intuition → rule → worked example in the
  void space with a 3D `plot` → traps → recap. Write it as people talk: contractions, short turns, real questions.

Check as you go; `check` is fast:

```bash
python3 -I study_hub.py check course.json       # validate + recompute every "x = y" claim, graph point and chart label
python3 -I scripts/questions.py course.json 5   # print every version of topic 5's questions
```

## 4. Build, test, publish

```bash
bash scripts/video_kit/setup_tts.sh                                  # once per machine: the voice engine
python3 -I study_hub.py build course.json --silent --skip-video      # fast first pass: everything but the videos
python3 -I study_hub.py build course.json                            # full build with voices (run in background)
```

`build` writes `build/study`, `build/sheets`, `build/pdfs`, `build/video`, `build/hub`, re-verifies the built
pages against course.json, clicks through every question version in a real browser, and checks the video and
hub pages. Voices take ~40 s of compute per minute of audio per core and are cached per topic. Then:

1. Create one artifact per folder: study (declare `{"tts": {}}` after the first publish, for the spoken
   explainers), video (the files in `build/video_work/publish_files.json`), sheets, hub (create it with
   `{"downloads": {}, "assets": {}}`). Keep build outputs under the working folder (publishing can't attach /tmp).
2. Put their URLs in `course.json` → `links`; run `build` again (fast: voices cached) and update each artifact.
3. Extras if asked (`references/extras.md`); a .pptx goes to the hub with `upload_asset` (`downloads[].url`).
4. Make one artifacts folder named for the course and exam and move everything in.

## 5. Deliver

One short message: the hub link first, what's inside, anything missing. Send the study page as soon as it exists
so they can start while the videos record.

## Rules that keep it right

- Never hand-type a computed number when a formula can produce it: use `gen`, `calc` and `steps`.
- `verify.py` errors are real until proven otherwise; fix the content, not the checker.
- Course PDFs (the professor's exams) live only in the person's private artifacts, never in a public repo.
- Fix content in course.json and rebuild; never edit built HTML.
