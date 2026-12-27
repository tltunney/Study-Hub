"""Build the study hub: countdown, study plan, every tool, topic index, downloads, earlier prep.
Usage: python3 build_hub.py course.json OUT_DIR
Build it LAST, after the other artifacts exist and their URLs are in course.json "links".
Downloads: an entry with "file" (path relative to course.json; PDF or other servable type) is copied
into OUT_DIR/files/ and published with the page. A .pptx/.docx/.xlsx can't be served as a page file:
upload it with upload_asset after the first publish, put the returned /_blob/... url in the entry's
"url", rebuild and republish."""
import os, shutil, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import load, strip, esc, title_of, link, topic_link, part_name, json_for_script, exam_items, exam_name, TEMPLATES, die

def main(course_path, out_dir):
    c = load(course_path)
    T, ex = c['topics'], c['exam']
    exam = ex.get('name', 'exam')
    title = title_of(c)
    L = {k: link(c, k) for k in ('video', 'study', 'infographics', 'doc', 'sheets')}
    if not L['infographics'] and L['sheets']: L['infographics'] = L['sheets']   # the built topic sheets stand in for a design canvas
    words = sum(len(l[1].split()) for t in T for l in t.get('video', []))
    vmin = round(words / 150) if words else 0
    nq, nc = sum(len(t['quiz']) for t in T), sum(len(t['cards']) for t in T)
    mock, full = len(exam_items(c)), exam_name(c)
    os.makedirs(out_dir, exist_ok=True)
    # downloads
    dl_cards = []
    for d in c.get('downloads', []):
        src = d.get('url')
        if d.get('file'):
            p = os.path.join(c['_dir'], d['file'])
            if not os.path.exists(p):
                print(f'note: download file not found, left off the hub: {p}'); continue
            os.makedirs(os.path.join(out_dir, 'files'), exist_ok=True)
            shutil.copy(p, os.path.join(out_dir, 'files', os.path.basename(p)))
            src = 'files/' + os.path.basename(p)
        if not src:
            print(f'note: "{d["label"]}" has no file or url yet (upload it with upload_asset, add "url", rebuild); left off the hub')
            continue
        dl_cards.append(f'<div class="tool"><span class="kind">{esc(d.get("kind", "Download"))}</span><h3>{esc(d["label"])}</h3>'
                        f'<p>{esc(d.get("blurb", ""))}</p><button class="go dl" data-f="{esc(src)}" data-n="{esc(d.get("name") or os.path.basename(src))}">'
                        f'Download</button><span class="msg" aria-live="polite"></span></div>')
    def tool(kind, h, p, url, btn):
        return f'<div class="tool"><span class="kind">{esc(kind)}</span><h3>{esc(h)}</h3><p>{esc(p)}</p><a class="go" href="{esc(url)}">{esc(btn)}</a></div>'
    tools = []
    nv = sum(1 for t in T if t.get('video'))
    if L['video']: tools.append(tool(f'Video · {nv} scenes, about {vmin} min', 'Topic videos', 'A teacher works each topic on the whiteboard while students at their desks ask the questions you might have. Graphs, “your turn” pauses, optional captions.', L['video'], 'Watch the videos'))
    if L['study']: tools.append(tool(f'Interactive · {mock}-question {full.lower()}, {nq} topic questions, {nc} cards' if c['practice_exam']['questions'] else f'Interactive · {nq} questions, {nc} cards', 'Practice tests and flashcards', f'The {full.lower()} with every question ({mock}), plus a short test for each topic. Question types, numbers and graphs change every retry, and misses come back until you get them right.', L['study'], 'Start practicing'))
    if L['infographics']: tools.append(tool(f'Design · {len(T)} pages', 'Topic infographics', 'One page per topic: the big idea, rules, formulas, graphs, a worked example, traps and how it shows up on the exam.', L['infographics'], 'Open the infographics'))
    if L['doc']: tools.append(tool('Doc', 'Practice problems explained', c.get('doc_blurb') or 'The practice exam explained question by question, with every topic taught step by step.', L['doc'], 'Open the doc'))
    tools += dl_cards
    # printable PDFs from build_pdfs.py (sibling folder build/pdfs): one button each, plus "download all"
    pdf_dir = os.path.join(os.path.dirname(os.path.abspath(out_dir)), 'pdfs')
    PDFS = [('topic-sheets.pdf', 'Topic infographics', 'One page per topic, ready to print.'),
            ('flashcards.pdf', 'Flashcards', 'Eight cards a page, backs mirrored for double-sided printing; cut on the dashed lines.'),
            ('practice-test.pdf', 'Practice test (clean)', 'The full practice exam and every topic\'s questions, with an answer sheet.'),
            ('practice-test-annotated.pdf', 'Practice test (annotated)', 'The same test with answers, explanations and worked steps.')]
    prints = []
    for f, label, blurb in PDFS:
        if os.path.exists(os.path.join(pdf_dir, f)):
            os.makedirs(os.path.join(out_dir, 'files'), exist_ok=True); shutil.copy(os.path.join(pdf_dir, f), os.path.join(out_dir, 'files', f))
            nice = f'{title} {label}'.replace('(', '').replace(')', '').strip() + '.pdf'
            prints.append(f'<div class="tool"><span class="kind">PDF</span><h3>{esc(label)}</h3><p>{esc(blurb)}</p>'
                          f'<button class="go dl" data-f="files/{f}" data-n="{esc(nice)}">Download PDF</button><span class="msg" aria-live="polite"></span></div>')
    for x in c.get('extra_tools', []):
        tools.append(tool(x.get('kind', ''), x['title'], x.get('blurb', ''), x['url'], x.get('button', 'Open')))
    # plan
    steps = []
    if L['video']: steps.append((f'<a href="{esc(L["video"])}">Watch the videos</a>', 'Play them all at 1.15× speed, or only the topics you\'re shaky on. Each one ends on its exam trap.', f'About {round(vmin / 1.15)} minutes'))
    if L['study']: steps.append((f'<a href="{esc(L["study"])}#full">Take the {esc(full.lower())}</a>', f'All {mock} questions. Your weakest topics come out on top at the end.', f'About {round(mock * 1)} minutes'))
    if any('practice' in d['label'].lower() for d in c.get('downloads', [])) and dl_cards:
        steps.append(('Check the annotated practice exam', 'For every miss, read the worked notes on that question in the PDF (download below).', 'About 20 minutes'))
    if L['study']: steps.append((f'<a href="{esc(L["study"])}#cards">Clear the flashcards</a>', 'Turn on “only unknown” and repeat until the deck is empty.', 'About 20 minutes'))
    if L['infographics'] or L['video']:
        u = L['infographics'] or L['video']
        steps.append((f'<a href="{esc(u)}">Patch the gaps</a>', 'Revisit each topic still fuzzy and redo its worked example on paper.', 'About 20 minutes'))
    plan = ''
    if steps:
        cols = min(len(steps), 5)
        plan = ('<section>\n  <div class="wrap">\n    <h2>A study plan</h2>\n    '
                f'<ol class="plan" style="--cols:{cols}">' + ''.join(f'<li><h3>{h}</h3><p>{p}</p><span class="t">{m}</span></li>' for h, p, m in steps) + '</ol>\n  </div>\n</section>')
    # topic index
    groups, order = {}, []
    for t in T:
        key = str(t.get('part', ''))
        if key not in groups: groups[key] = []; order.append(key)
        links = []
        if L['video'] and t.get('video'): links.append(['Video', f'{L["video"]}#topic-{t["n"]}'])
        if L['study']: links.append(['Test', f'{L["study"]}#topic-{t["n"]}'])
        info = topic_link(c, t, 'infographic', 'infographics') or (f'{L["infographics"]}#topic-{t["n"]}' if L['infographics'] and L['infographics'] == link(c, 'sheets') else None)
        if info: links.append(['Infographic', info])
        groups[key].append({'n': t['n'], 'title': esc(t['title']), 'links': [[l, esc(u)] for l, u in links]})
    parts = [[esc(f'Part {k} · {c["parts"][k]}') if k in c['parts'] else '', groups[k]] for k in order]
    earlier = ''
    if c.get('earlier_prep'):
        earlier = ('<section style="padding-top:8px">\n  <div class="wrap">\n    <h2>Earlier exam prep</h2>\n    '
                   f'<p class="note">{esc(c.get("earlier_note", ""))}</p>\n    <ul class="older">'
                   + ''.join(f'<li><a href="{esc(x["url"])}">{esc(x["title"])}</a></li>' for x in c['earlier_prep'] if x.get('url', '').startswith('https://'))
                   + '</ul>\n  </div>\n</section>')
    when = ex.get('when', '')
    cfg = {'start': ex.get('start'), 'end': ex.get('end'), 'examName': exam, 'parts': parts,
           'until': f'Until the {exam.lower()}{", " + when if when else ""}{" (" + ex["tz_label"] + ")" if ex.get("tz_label") else ""}'}
    intro = c.get('hub_intro') or (f'Everything for the {exam.lower()} in one place. Start with the plan, then use the topic index for anything still fuzzy.')
    search = (f'Study hub for {c["course"].get("name") or c["course"]["code"]} {exam.lower()} review: one page that links every study tool, '
              'with a countdown to the exam, a short study plan, a topic index and downloads. Also called a study dashboard or exam prep home page.')
    rep = {'@@TITLE@@': esc(f'{title}: study hub'), '@@SEARCH@@': esc(search[:590]), '@@H1@@': esc(f'{title}: study hub'),
           '@@INTRO@@': esc(intro), '@@FACTS@@': ''.join(f'<li>{esc(f)}</li>' for f in ex.get('facts', [])),
           '@@CLOCKHIDE@@': '' if ex.get('start') else ' hidden', '@@WHEN@@': esc(when or exam), '@@CLOCKSUB@@': esc('Cumulative: all topics' if ex.get('cumulative') else f'{len(T)} topics'),
           '@@PLAN@@': plan, '@@TOOLS@@': ''.join(tools), '@@EARLIER@@': earlier,
           '@@TIP@@': esc(ex.get('tip') or 'Good luck. Read every question twice.'), '@@CFG@@': json_for_script(cfg)}
    with open(os.path.join(TEMPLATES, 'hub.html'), encoding='utf8') as f:
        html = f.read()
    if prints:
        sec = ('<section style="padding-top:8px">\n  <div class="wrap">\n    <h2>Print and download</h2>\n'
               '    <p class="note">PDFs to print or keep. <button class="go" id="dlall" style="margin-left:8px">Download all</button> <span class="msg" id="dlallmsg" aria-live="polite"></span></p>\n'
               f'    <div class="tools">{"".join(prints)}</div>\n  </div>\n</section>\n')
        html = html.replace('@@EARLIER@@', sec + '@@EARLIER@@')
    for k, v in rep.items():
        if k not in html: die(f'hub template lost {k}')
        html = html.replace(k, v)
    with open(os.path.join(out_dir, 'index.html'), 'w', encoding='utf8') as f:
        f.write(html)
    files = sorted(os.path.relpath(os.path.join(r, f), out_dir) for r, _, fs in os.walk(out_dir) for f in fs)
    print(f'hub page: {out_dir}/index.html · {len(tools)} tools · {len(steps)} plan steps · files: {files}')
    print('publish with capabilities {"downloads": {}, "assets": {}} so its download buttons work')

if __name__ == '__main__':
    if len(sys.argv) != 3: sys.exit(__doc__)
    main(*sys.argv[1:])
