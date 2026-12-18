# course.json

One file per exam. Paths (figures, downloads) are relative to the file. Fields marked * are required.
Text fields may hold simple inline HTML (`<b>`, `<i>`, `<sub>`, `<sup>`); the videos strip it.
Full example: `examples/qamo-2010-final/course.json`.

```jsonc
{
  "course": {"code": "QAMO 2010"*, "name": "Intro business economics", "school": "…", "term": "Fall 2026"},
  "exam": {
    "name": "Final"*, "title": "QAMO 2010 final",           // title is used in every page heading
    "start": "2026-12-18T10:30:00-07:00",                   // with its UTC offset; powers the countdown
    "end":   "2026-12-18T12:30:00-07:00", "tz_label": "Mountain time",
    "when": "Fri Dec 18, 10:30am–12:30pm", "cumulative": true,
    "facts": ["Fri Dec 18, 10:30am–12:30pm", "Room …", "60 questions", "120 minutes"],   // chips on the hub
    "tip": "Read every question twice."                     // hub footer
  },
  "parts": {"1": "Foundations", "2": "Firms & strategy"},   // topic groups (optional)
  "speak": {"QAMO 2010": "Q A M O twenty-ten"},             // how the voice should say names/codes
  "source_note": "Questions are practice items written from your lectures and practice keys.",
  "links": {"study": "", "video": "", "sheets": "", "infographics": "", "doc": "", "hub": ""},   // fill as artifacts get made
  "voices": {"N": ["af_heart", 0.96, "en-us"]},             // optional: narration voices (see video-scripts.md)
  "void": true,                                             // optional: false keeps the videos in the classroom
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
  "n": 5*, "part": 1, "lecture": "Lecture 1.6",
  "title": "Elasticity and total revenue"*,                  // full name
  "short": "Elasticity",                                     // ≤ 24 chars: practice-test chip
  "nav": "Elasticity",                                       // ≤ 26 chars: video topic button
  "big": "One or two sentences: the idea in plain words."*,
  "rules": ["3–5 rules, one line each"]*,
  "formulas": ["ε = %ΔQ ÷ %ΔP", "…"],
  "example": {"title": "…", "short_title": "≤ 45 chars for a slide title", "setup": "…",
              "steps": ["each step, with the arithmetic shown"], "answer": "…",
              "answer_card": "One-line result for the video's answer card"},
  "traps": ["The mistakes the exam is built to catch"],
  "on_the_exam": ["How this shows up: T/F on …, a calculation of …"],
  "figures": [{"file": "figures/fig05.svg", "caption": "…"},       // first: concept graph
              {"file": "figures/fig05b.svg", "caption": "…"}],     // second: shown from the worked example on
  "art_html": "",            // optional: a small inline-styled table/diagram instead of, or before, figures
  "links": {"infographic": "#artboard-T05-elasticity"},            // '#…' is added to links.infographics
  "quiz": [ /* 5 questions, each with 5 versions: see below */ ]*,
  "cards": [["front", "back"], "… 6 of them"]*,
  "video": [ /* script lines: references/video-scripts.md */ ]
}
```

## Quiz questions: 5 versions each

Every retry of a topic's test shows the next version, with the choices reshuffled. So a retry tests the method,
not memory. Three forms (details and the expression rules are in `scripts/questions.py`):

**Number questions: `gen`.** You write formulas; the builder computes every version's answer and wrong choices,
and refuses the build if a check fails or two choices come out the same.

```json
{"gen": [
  {"q": "Demand: Q = {a} − {b}P. Elasticity at P = ${p} is:",
   "params": [{"a": 2000, "b": 50, "p": 30}, {"a": 300, "b": 5, "p": 20}, {"a": 1000, "b": 10, "p": 60}],
   "calc": {"q0": "a - b*p"},
   "answer": "-b*p/q0",
   "wrong": ["-b", "-b*p/a", "-q0/(b*p)"],
   "why": "Q = {a} − {b} × {p} = {q0}. ε = −{b} × {p}/{q0} = {ans}.",
   "formula": "ε = (ΔQ ÷ ΔP) × P ÷ Q",
   "where": [["ε", "price elasticity of demand"], ["ΔQ ÷ ΔP", "the slope: −b"], ["P, Q", "price and quantity at this point"]],
   "steps": [["Q = {a} − {b} × {p} = {q0}", "quantity at P = ${p}"], ["ΔQ ÷ ΔP = −{b}", "the slope"],
             ["ε = −{b} × {p}/{q0} = {ans}", "multiply the slope by P/Q"]],
   "wrong_why": ["That is the slope alone: multiply by P/Q.", "That divides by {a}, not by Q at this price.", "That flips the ratio."],
   "check": ["q0 > 0"]},
  {"flip": true,
   "q": "Demand: Q = {a} − {b}P. At what price is demand unit elastic (ε = −1)?",
   "params": [{"a": 2000, "b": 50}, {"a": 600, "b": 4}],
   "answer": "a/(2*b)", "wrong": ["a/b", "a/(4*b)", "a/(3*b)"], "opt": "${}",
   "why": "Unit elastic at the midpoint: P = {a}/(2 × {b}) = {ans}."}
]}
```

- `{name}` in `q`/`why` is a parameter or `calc` value; `{ans}` is the formatted right answer.
- Every question with numbers needs `formula` + `where` (also on `v` versions and single questions); they show under the question before it's answered, so the student knows what goes where.
- `steps` drive the wrong-answer explainer: descending lines, one part of the equation each, equals signs lined
  up, each with what it does underneath; `wrong_why` opens it by naming the mistake behind the choice picked.
  Working values keep 4 decimals so every line's arithmetic checks out (verify.py recomputes them).
- `opt` shapes how a choice reads (`"${}"`, `"{} units"`); `dp` fixes decimals; dollar choices show cents.
- Wrong-choice formulas should be real mistakes (slope alone, sign error, wrong point, inverted ratio).
- Give 5 parameter sets in total; with two forms they alternate (forward, reverse, forward, …).

**Concept questions: `v`.** Five hand-written versions; mark the ones that ask the opposite side `"flip": true`
(at least 2). Each version is a new scenario with its own right answer, not a rewording.

```json
{"v": [
  {"q": "Elasticity for gasoline this week is −0.3. Raising the price will:", "o": ["…", "…", "…", "…"], "a": 0, "why": "…"},
  {"q": "Elasticity for one brand of cereal is −3. Raising the price will:", "o": ["…"], "a": 1, "why": "…", "flip": true}
]}
```

**Two-part questions**: give the second part `"after": k` (the 0-based index of the earlier question in the same topic). It always comes later in the test, also in the mixed mock, and shows the earlier question in a "From question k" box.

**Single question**: `{"q", "o", "a", "why"}`. Allowed, but it repeats on every retry (the validator warns).

`a` is the index of the right choice in `o` (0-based). The page shuffles choices itself; don't pre-shuffle.
