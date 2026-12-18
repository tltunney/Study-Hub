# Optional extras

Build these only when asked. Each becomes a link (`links.*`) or a download (`downloads`) on the hub.

## Practice exam, explained (Doc)

A Docs artifact: every practice-exam question with the answer, the idea it tests, and the working. A second tab,
"Every topic, taught", walks through each topic with a worked problem. Start from the key; verify every number in
Python. Put its URL in `links.doc`.

## Annotated practice exam (PDF)

The professor's practice-exam PDF with answers filled in and margin notes, like a marked-up copy:

1. Read the key. For each question: the answer letter, a 1–3 line note (idea + working), and any scratch math.
2. With PyMuPDF: open the PDF, widen each page (`show_pdf_page` onto a wider page) to make a margin, find each
   question by searching its number text, circle or highlight the right choice's line, and write the note in the
   margin with `insert_htmlbox` (a handwriting font such as Caveat for notes, a clean sans for headings).
3. `subset_fonts()` and save with `garbage=4, deflate=True` (an unsubset font can make it 60 MB).
4. Render every page with `pdftoppm` and look at them: notes must not cover the question text.

It contains the professor's pages: keep it in the person's private artifacts, never in a public repo. Add it to
`downloads` with `"file"`.

## PowerPoint

Use the pptx skill (structured deck: theme, layouts, sections). Two slides per topic: the concept (big idea in
italics, key rules, the topic's first figure as a PNG, formulas card) and the worked example (numbered steps,
answer card, second figure or traps card), then an exam-day checklist from `exam.facts`. Render the SVG figures
to PNG with `rsvg-convert -z 2`. Validate, render to images and look at every slide before sending. Upload the
.pptx to the hub with `upload_asset` and add it to `downloads` with its `/_blob/` url.

## Topic infographics (Design canvas)

One artboard per topic in a Design-type artifact: the big idea, rules, formulas, the graphs, the worked example,
traps and "on the exam". Measure each artboard's content height and size the frame to fit. Put the canvas URL in
`links.infographics` and each topic's `#artboard-<slug>` in its `links.infographic`; rebuild the study page and
hub so their links point at the right artboard.
