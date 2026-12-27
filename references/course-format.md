# course.json

One file per exam. Paths (figures, downloads) are relative to the file. Fields marked * are required.
Text fields may hold simple inline HTML (`<b>`, `<i>`, `<sub>`, `<sup>`); the videos strip it.
A finished 4-topic example: `sample/course.json`. One short lesson to copy: `starter/course.json`.

```jsonc
{
  "course": {"code": "ABCD 1010"*, "name": "Course name", "school": "…", "term": "…"},
  "exam": {
    "name": "Final"*, "title": "ABCD 1010 final",           // title is used in every page heading
    "start": "2027-05-03T10:30:00-06:00",                   // with its UTC offset; powers the countdown
    "end":   "2027-05-03T12:30:00-06:00", "tz_label": "Mountain time",
    "when": "Mon May 3, 10:30am–12:30pm", "cumulative": true,
    "facts": ["Mon May 3, 10:30am–12:30pm", "Room …", "60 questions", "120 minutes"],   // chips on the hub
    "tip": "Read every question twice."                     // hub footer
  },
  "parts": {"1": "Foundations", "2": "Applications"},   // topic groups (optional)
  "speak": {"ABCD 1010": "A B C D ten ten"},               // how the voice should say names/codes
  "source_note": "Questions are practice items written from your lectures and practice keys.",
  "links": {"study": "", "video": "", "sheets": "", "infographics": "", "doc": "", "hub": ""},   // fill as artifacts get made
  "voices": {"N": ["af_heart", 0.96, "en-us"]},             // optional: the recorded backup voices (see video-scripts.md)
  "void": false,                                            // optional: true works every example in the open star space
  "practice_exam": { /* every question on the practice exam: see below */ },
  "downloads": [{"label": "Annotated practice exam", "kind": "PDF · 13 pages", "file": "files/x.pdf",
                 "name": "Final Practice Annotated.pdf", "blurb": "…"},
                {"label": "Review slides", "kind": "PowerPoint", "url": "/_blob/…", "name": "Review.pptx", "blurb": "…"}],
  "earlier_prep": [{"title": "Exam 2 Prep", "url": "https://claude.ai/artifact/…"}],    // optional
  "earlier_note": "The final is cumulative, so these still count.",
  "topics": [ /* see below */ ]*
}
```

## A topic

```jsonc
{
  "n": 5*, "part": 1, "lecture": "Lecture 5",
  "title": "Percent change and growth"*,                     // full name
  "short": "Percent change",                                 // ≤ 24 chars: practice-test chip
  "nav": "Percent change",                                   // ≤ 26 chars: video topic button
  "big": "One or two sentences: the idea in plain words."*,
  "rules": ["3–5 rules, one line each"]*,
  "formulas": ["% change = (new − old) ÷ old × 100", "…"],
  "example": {"title": "…", "short_title": "≤ 45 chars for a slide title", "setup": "…",
              "steps": ["each step, with the arithmetic shown"], "answer": "…",
              "answer_card": "One-line result for the video's answer card"},
  "traps": ["The mistakes the exam is built to catch"],
  "on_the_exam": ["How this shows up: T/F on …, a calculation of …"],
  "figures": [{"file": "figures/fig05.svg", "caption": "…"},       // first: concept graph
              {"file": "figures/fig05b.svg", "caption": "…"}],     // second: shown from the worked example on
  "art_html": "",            // optional: a small inline-styled table/diagram instead of, or before, figures
  "links": {"infographic": "#artboard-T05"},            // '#…' is added to links.infographics
  "quiz": [ /* 5 questions, each with 5 versions: see below */ ]*,
  "cards": [["front", "back"], "… 6 of them"]*,
  "video": [ /* script lines: references/video-scripts.md */ ]
}
```

## Quiz questions: 5 versions each

Every retry of a topic's test shows the next version, with the choices reshuffled, and rotates the type: the same slot
may be multiple choice, then true or false, then type the number. So a retry tests the method, not memory. Three forms (details and the expression rules are in `scripts/questions.py`):

**Number questions: `gen`.** You write formulas; the builder computes every version's answer and wrong choices,
and refuses the build if a check fails or two choices come out the same.

```json
{"gen": [
  {"q": "A bill goes from ${a} to ${b}. What is the percent change?",
   "params": [{"a": 80, "b": 120}, {"a": 50, "b": 45}, {"a": 40, "b": 70}],
   "calc": {"d": "b - a", "r": "(b - a)/a", "pc": "(b - a)/a*100"},
   "answer": "(b - a)/a*100",
   "wrong": ["(b - a)/b*100", "b - a", "-(b - a)/a*100"], "opt": "{}%",
   "why": "The move is {b} − {a} = {d}. Compared with the start: {d} ÷ {a} = {r}, which is {ans}.",
   "formula": "% change = (new − old) ÷ old × 100",
   "where": [["old", "the value you start with"], ["new", "the value you end with"]],
   "steps": [["{b} − {a} = {d}", "the move: new minus old"], ["{d} ÷ {a} = {r}", "compare it with the start"],
             ["{r} × 100 = {pc}", "read it as a percent"]],
   "wrong_why": ["That divides by the new value.", "That is the move, not a percent.", "The direction is backwards."],
   "check": ["a != b"]},
  {"flip": true,
   "q": "After a {r}% increase, a bill is ${b}. What was it before?",
   "params": [{"r": 25, "b": 150}, {"r": 60, "b": 80}], "calc": {"m": "1 + r/100"},
   "answer": "b/(1 + r/100)", "wrong": ["b*(1 - r/100)", "b*(1 + r/100)", "b - r"], "opt": "${}",
   "why": "New = old × {m}, so old = {b} ÷ {m} = {ans}."}
]}
```

- `{name}` in `q`/`why` is a parameter or `calc` value; `{ans}` is the formatted right answer.
- Every question with numbers needs `formula` + `where` (also on `v` versions and single questions); they show under the question before it's answered, so the student knows what goes where.
- `steps` drive the wrong-answer explainer: descending lines, one part of the equation each, equals signs lined
  up, each with what it does underneath; `wrong_why` opens it by naming the mistake behind the choice picked.
  Working values keep 4 decimals so every line's arithmetic checks out (verify.py recomputes them).
- `opt` shapes how a choice reads (`"${}"`, `"{} units"`); `dp` fixes decimals; dollar choices show cents.
- Wrong-choice formulas should be real mistakes (wrong bottom number, sign error, a skipped step, inverted ratio).
- Give 5 parameter sets in total; with two forms they alternate (forward, reverse, forward, …).

**Concept questions: `v`.** Five hand-written versions; mark the ones that ask the opposite side `"flip": true`
(at least 2). Each version is a new scenario with its own right answer, not a rewording.

```json
{"v": [
  {"q": "Rent goes from $500 to $550. A ticket goes from $20 to $30. Which rose by the larger percent?", "o": ["Rent", "The ticket", "Same", "Can't tell"], "a": 1, "why": "…"},
  {"q": "A phone drops from $400 to $300. A case drops from $20 to $10. Which fell by the smaller percent?", "o": ["The phone", "…"], "a": 0, "why": "…", "flip": true}
]}
```

**Types.** Leave `type` out for multiple choice. Any version (or a `gen` form) can set it:

| `type` | write | notes |
|---|---|---|
| `mc` | `o`, `a` (index) | number questions made by `gen` also turn into `num` and `tf` by rotation |
| `tf` | `a`: true or false | `why` must say what's true |
| `num` | `ans`, `unit` (`"{} birds"`), `near`: `[[25, "why that's wrong"]]` | typed by the student; small rounding is accepted |
| `multi` | `o`, `a`: `[0, 2]` | choose every right answer |
| `order` | `o` in the right order | tap them in order |

`"types": false` on a question stops it from rotating.

**Graphs.** `graph` draws one above the question, `graph_why` draws one in the explanation, and `og` (a list as long as `o`)
makes every choice a graph. Inside `gen`, any text or number can use the parameters.

```json
{"graph": {"x": [0, 6, "years"], "y": [0, "n", "birds left"], "curves": [{"f": "n*(1 - d/100)**x", "label": "{d}% lost a year"}],
           "points": [{"x": 3, "y": "n*(1 - d/100)**3", "label": "year 3"}]}}
{"graph": {"bars": [["needed", 10], ["2026", 55, "about 55"]], "y": "% of tips with fruit"}}
```

A curve is a formula `f` in `x` (with optional `from`, `to`) or a list of `pts`. `areas` and `vlines` work too. Points must lie on a
curve; `verify.py` checks.

**Two-part questions**: give the second part `"after": k` (the 0-based index of the earlier question in the same topic). It always comes later in the test, also in the full practice exam, and shows the earlier question in a "From question k" box.

**Single question**: `{"q", "o", "a", "why"}`. Allowed, but it repeats on every retry (the validator warns).

`a` is the index of the right choice in `o` (0-based). The page shuffles choices itself; don't pre-shuffle.

## The practice exam

Every question on the real practice exam, in its order. Questions use the same forms as `quiz`; each needs a `topic`.

```json
{"practice_exam": {"name": "Full practice final", "count": 20, "minutes": 30, "questions": [
  {"topic": 1, "src": "Q1", "v": [{"q": "…", "o": ["…"], "a": 2, "why": "…"}, {"q": "the same idea, new case", "…": "…"}]},
  {"topic": 2, "src": "Q2", "gen": [{"…": "…"}]}
]}}
```

- `count` is the number of questions on the real exam. The check fails when any are missing, so none get dropped quietly.
- Version 1 follows the exam's own question; versions 2 and 3 are for retakes.
- Without `practice_exam`, the page builds a mixed test from the topics instead, and the check says so.
