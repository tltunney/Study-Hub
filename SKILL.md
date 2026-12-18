---
name: study-hub
description: Turn a course zip (slides, notes, syllabus, practice exams and keys) into a complete exam study hub - narrated 3D topic videos, practice tests with 5 checked versions per question, flashcards and a hub page, plus optional slides, annotated practice exam and infographics. Use when someone uploads course materials and asks to study for, prep for or build a study hub for an exam.
---

# Study Hub

One data file per exam (`course.json`) drives every output. You write the content; the scripts build, check and
package it. This semester's full worked example is `examples/qamo-2010-final/course.json`: read one topic of it
before writing your own.

What gets built (core, always): **practice tests + flashcards** page, **topic videos** (3D classroom, narrated),
**study hub** page. Optional extras (only if asked): explained practice-exam doc, annotated practice-exam PDF,
PowerPoint, topic infographics. See `references/extras.md`.

## 0. Ask only what the files can't tell you

If the person hasn't said, ask once (one AskUserQuestion, up to 3 questions): which exam and what it covers
(e.g. "final, cumulative" or "Exam 2: lectures 2.1–2.8"), when and where it is (optional: it powers the
countdown), and which extras they want. Don't ask about anything the syllabus already answers.

## 1. Unpack and read

- Unzip into its own folder; list everything. Extract text: `pdftotext -layout`, the pptx skill's
  `slide_text.py` for decks, python-docx for .docx.
- Read in this order: syllabus (exam scope, format, date), practice exams and keys (question style and what's
  tested), then the lectures in scope. The practice keys are the best evidence of what matters.

## 2. Plan the topics

8–20 topics that cover the exam scope, each tied to its lectures, grouped into parts (usually the course's
units). Weight by what the practice exams test. Keep `n` numbered 1..N in teaching order.

## 3. Write course.json, topic by topic

Format: `references/course-format.md`. Per topic:

- `big`, `rules`, `formulas`, `example` (setup, steps, answer), `traps`, `on_the_exam`: the teaching content.
  Work every number in Python before you write it down.
- `quiz`: 5 questions, each with **5 versions** so every retry shows new numbers or the opposite question:
  - number questions → `gen` templates: the answer and wrong choices are formulas, computed and checked for each
    of 5 parameter sets. Give a forward form and a reverse form (`"flip": true`, e.g. find P from Q).
  - concept questions → `v`: 5 hand-written versions, different scenarios, **at least 2 flipped** to the
    opposite side (elastic ↔ inelastic, rise ↔ cut, substitute ↔ complement, violates ↔ follows).
  - wrong choices are real mistakes students make (slope instead of elasticity, sign errors, wrong point).
- `cards`: 6 flashcards `[front, back]`.
- `video`: a 4–6 minute script. Rules and shot language: `references/video-scripts.md`.
- `figures`: 1–2 SVG graphs per topic (draw them with Python; white background, labels in place, no legend).

Write topics in batches and validate as you go:

```bash
python3 -I scripts/validate.py course.json          # errors stop the build; fix warnings where you can
python3 -I scripts/questions.py course.json 5       # print every version of topic 5's questions
```

## 4. Build, check, publish (in this order)

Keep build outputs under the working directory (publishing can't attach files from /tmp). After each artifact
exists, put its URL in `course.json` → `links`, then rebuild what links to it.

1. **Practice tests + flashcards**
   `python3 -I scripts/build_study.py course.json build/study` → `node scripts/qa_study.js build/study/index.html`
   (clicks through every version of every question and confirms the page grades it right) → publish the page →
   `links.study`.
2. **Videos** (the long step: start it early, in the background)
   - once per machine: `bash scripts/video_kit/setup_tts.sh`
   - preview fast: `python3 -I scripts/build_video.py course.json build/video --silent` then
     `node scripts/qa_video.js build/video/index.html` (serve it over http to see the 3D stage; see below)
   - real voices: `python3 -I scripts/build_video.py course.json build/video` (uses every core; about 40 s of
     compute per minute of audio per core; cached per scene, so edits only re-record the changed topics).
     One topic only: `--topics 5`. Flat cartoon instead of 3D: `--style 2d`.
   - publish every file listed in `build/video_work/publish_files.json` → `links.video`
3. Rebuild and republish the study page (its "learn it" links now point to the videos).
4. **Extras**, if asked (`references/extras.md`) → their links, or `downloads` entries for files.
5. **Hub** (last): `python3 -I scripts/build_hub.py course.json build/hub` → `node scripts/qa_page.js
   build/hub/index.html build/shots` → publish with capabilities `{"downloads": {}, "assets": {}}`.
   A .pptx/.docx can't be a page file: `upload_asset` it, put the returned `/_blob/...` url in its `downloads`
   entry, rebuild, and update the hub.
6. Make one artifacts folder named for the course and exam (e.g. "QAMO 2010 final") and move everything in.

Checking the 3D stage locally: headless Chrome needs software WebGL and an http origin:
`python3 -m http.server 8765 --bind 127.0.0.1` in `build/`, then open
`http://127.0.0.1:8765/video/index.html#topic-5` with `--use-angle=swiftshader --enable-unsafe-swiftshader`.

## 5. Deliver

One short message: the hub link first, what's in it, and anything that's missing. While the videos record,
send the study page as soon as it's ready so they can start.

## Notes

- Everything here is private until the person shares it. Course PDFs (the professor's practice exams) belong in
  the person's private artifacts, never in a public repository.
- Time: a typical exam (15 topics, 5-minute videos) is ~75 minutes of audio: ~40 minutes of voice recording on a
  2-core machine. Writing the content is the bigger job; do it topic by topic and keep validating.
- The video player, study page and hub all read the same `course.json`; fix content there, never in built HTML.
