# Study-Hub kit

This repository is a kit for turning course materials into an exam study hub. When the user asks to build a
study hub, study materials, practice tests or topic videos from course files, read `SKILL.md` and follow it.
Read `references/teaching-guide.md` before writing any lesson.
Run the scripts with `python3 -I` from the repository root, write outputs under `build/`, and keep course
materials (lecture slides, practice exams) out of the repository: they go in the user's private artifacts.
When you change a script, run it on `starter/course.json` before committing.
Keep the repository generic: a real class's `course.json`, figures and materials never go in here.
