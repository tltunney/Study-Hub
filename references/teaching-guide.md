# Teaching guide: how a lesson gets the point across

Follow this when writing any explanation: video scripts, wrong-answer explainers, infographics. It turns findings
from research on instructional video and worked examples into rules you can check. Read it before the first script.

## The shape of a lesson

1. **Puzzle first.** Open with a question the viewer will probably get wrong, and let them guess (`"think": 5`).
2. **Name the parts.** Define the 2 or 3 words or symbols the lesson needs before using them in a rule.
3. **Concrete, then general.** One everyday example people can picture, then the rule it shows.
4. **Build the rule one line at a time.** Each step says what to do and why that step exists.
5. **"Your turn" on an easy one.** Ask, pause, then check it together.
6. **Worked example, exam style.** Top to bottom, one calculation per line. Stop before the step people miss and ask.
7. **See it.** One graph or model that shows why the answer had to come out that way.
8. **The traps.** The 2 or 3 mistakes tests are built on, each with the reason it is tempting.
9. **The viewer teaches it.** End by asking for the idea in one sentence (`"think": 10`), then a student answers.

## Rules, and why

| Do this | Why | In the kit |
|---|---|---|
| Say it aloud and show the picture, not the sentence | Spoken words with a graphic beat on-screen text (modality, d = 1.02) | The board holds keywords and math only; the checker flags a sentence that is also spoken |
| Leave captions off unless someone wants them | On-screen text that repeats the voice splits attention (redundancy, d = 0.80). Turn them on for second-language viewers or no sound | Captions button, off to start |
| Cut anything that isn't the point | Extra jokes, facts and music lower learning (coherence, d = 0.80) | No background music; one idea per topic; the graph replaces the board |
| Show it at the moment it's said | Words and pictures together (temporal contiguity, d = 1.31) | `b`, `ba`, `plot`, `bars` go on the exact line that talks about them |
| Teach the terms first | Names before the process (pre-training, d = 0.85) | Step 2 above |
| Break it into parts the viewer controls | Segmenting (d = 0.67) | Short lines, "Keep going" on every pause |
| Talk to a person | "You", "let's", contractions (personalization, d = 1.00) | The checker counts them |
| Use a human-sounding voice | People learn more from a human voice than a machine one (voice, d = 0.74) | Claude voices by default |
| Let the teacher point, gesture and look at the viewer | Embodiment helps (d = 0.53 to 0.76); a still photo of a face doesn't | Recorded human gestures and eye contact; the teacher stands beside the board |
| Make the viewer do something | Pausing to explain it in your own words (generative activity, d = 0.68) | At least 2 `think` pauses, the last one an explanation |

d is the median effect size: about 0.2 is small, 0.5 medium, 0.8 large.

## Explaining so it lands

- **Say why each step exists**, not only what to do: "it goes on the bottom because that's what we're comparing with."
- **Let a student be wrong the way real students are wrong**, notice it, and fix it out loud.
- **Let students ask what the viewer is thinking**: why, what if, how do I know, isn't that the same as. Answer first, then show.
- **One new thing at a time.** Three new ideas means three topics.
- **Same numbers all the way through** an example, so the viewer tracks the idea and not the arithmetic.
- **Words before symbols.** Say the idea in plain words, then show the formula.
- **Short sentences.** Most under 15 words, none over 26.
- **Show the wrong path once**, next to the right one, and say what gives it away.

## When to draw a graph

Draw one whenever the point is a shape, a change or a comparison. Words and arithmetic alone are for single steps.

- **A change over time or a rule with a bend** → a line graph. Draw the curve first, then add the point being talked about.
- **Two to five amounts to compare** → bars, with the unit under the title.
- **A limit, a peak or a tipping point** → a line graph with that point marked and named.
- Say what each axis is before talking about the line. Label the curve itself, not a legend. One idea per graph.
- Ask the viewer to read it before you do: "Where is it highest?" with a `think` pause.
- Then connect it back: which number in the working is this point?

## Before you build

`study_hub.py check` prints a `teaching:` warning when a script is too short or long, opens without a question, has
fewer than two "your turn" pauses or two graphs, doesn't end with a pause, has fewer than three student questions or no
raised hand, leaves the students silent, never says "you", uses very
long sentences, or copies speech onto the board. Fix every one, then read the script aloud once.

## Sources

- Mayer, R. E. (2021). Evidence-based principles for how to design effective instructional videos. *Journal of
  Applied Research in Memory and Cognition*, 10(2). The effect sizes above are the medians it reports.
- Mayer, R. E. Research-based principles for designing multimedia instruction. University of New Hampshire
  Teaching & Learning Resource Hub.
- Renkl, A. (2014). The worked examples principle in multimedia learning. *The Cambridge Handbook of Multimedia Learning*.
