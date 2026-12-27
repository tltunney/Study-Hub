"""Build the practice tests + flashcards page.
Usage: python3 build_study.py course.json OUT_DIR
Writes OUT_DIR/index.html (one self-contained page). Rebuild after links change so the
"learn it" links point at the videos or infographics."""
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import base64
from common import load, strip, esc, title_of, topic_link, link, fig_path, json_for_script, exam_items, exam_name, TEMPLATES, die
from questions import expand, rotate
from graphs import CSS as GRAPH_CSS

def main(course_path, out_dir):
    c = load(course_path)
    T = c['topics']
    exam = c['exam'].get('name', 'exam').lower()
    video = link(c, 'video')
    data = []
    problems, nver = [], []
    for t in T:
        quiz = []
        for k, item in enumerate(t['quiz']):
            vers, probs, _ = expand(item, f'topic {t["n"]} question {k + 1}')
            problems += probs; nver.append(len(vers))
            if item.get('types', True): vers = rotate(vers, k)   # each retry: new numbers and another type of question
            if vers: quiz.append({'v': vers, 'after': item.get('after')} if item.get('after') is not None else {'v': vers})
        learn = None
        info = topic_link(c, t, 'infographic', 'infographics')
        if info:
            learn = {'url': info, 'label': f'Open the topic {t["n"]} infographic page', 'short': f'Topic {t["n"]} infographic'}
        elif video and t.get('video'):
            learn = {'url': f'{video}#topic-{t["n"]}', 'label': f'Watch the topic {t["n"]} video', 'short': f'Topic {t["n"]} video'}
        figs = []  # the topic's graphs, embedded so the wrong-answer explainer can show them
        for f in t.get('figures', [])[:3]:
            fp = fig_path(c, f)
            if os.path.exists(fp) and os.path.getsize(fp) < 400_000:
                mime = 'image/svg+xml' if fp.endswith('.svg') else 'image/png' if fp.endswith('.png') else 'image/jpeg'
                figs.append({'src': f'data:{mime};base64,' + base64.b64encode(open(fp, 'rb').read()).decode(), 'cap': f.get('caption', '')})
        data.append({'n': t['n'], 'part': t.get('part'), 'title': t['title'], 'short': t['short'], 'big': t['big'], 'figs': figs, 'traps': t.get('traps', [])[:3],
                     'rules': t['rules'], 'learn': learn,
                     'quiz': quiz,
                     'cards': [list(cd) for cd in t['cards']]})
    if problems:
        die('practice questions failed their checks:\n  ' + '\n  '.join(problems))
    # the combined test: every question on the practice exam, in the exam's own order and wording first; retakes bring new versions
    pe, ex_items = c['practice_exam'], []
    for i, (tn, item, src) in enumerate(exam_items(c)):
        vers, probs, _ = expand(item, f'practice exam question {i + 1}')
        if tn not in {t['n'] for t in T}: problems.append(f'practice exam question {i + 1}: topic {tn} does not exist')
        problems += [p for p in probs if 'versions (5 wanted' not in p]
        ex_items.append({'t': tn, 'v': vers, 'src': src, **({'after': item['after']} if item.get('after') is not None and pe['questions'] else {})})
    if pe.get('count') and pe['questions'] and pe['count'] != len(pe['questions']): problems.append(f"the practice exam has {pe['count']} questions but the combined test has {len(pe['questions'])}: add the missing ones")
    if problems: die('practice questions failed their checks:\n  ' + '\n  '.join(problems))
    mock = len(ex_items)
    nq, nc = sum(len(t['quiz']) for t in T), sum(len(t['cards']) for t in T)
    store = c.get('store_key') or re.sub(r'[^a-z0-9]+', '-', f"{c['course']['code']} {c['exam'].get('name', '')} study".lower()).strip('-')  # keep an existing page's saved progress
    cfg = {'exam': exam, 'mock': mock, 'full': exam_name(c), 'minutes': pe.get('minutes') or max(10, round(mock * 1.5)), 'store': store}
    title = title_of(c)
    search = (f'Interactive study tool for {c["course"].get("name") or c["course"]["code"]}: a short practice test for each of '
              f'{len(T)} topics with changing question types and graphs that explains the idea when you miss one, a full {mock}-question practice {exam}, and flashcards. '
              'Also called a quiz app, practice exam or flashcard trainer.')
    rep = {'@@TITLE@@': esc(f'{c["course"]["code"]} practice tests and flashcards'), '@@SEARCH@@': esc(search[:590]),
           '@@H1@@': esc(f'{title}: practice tests & flashcards'),
           '@@SUB@@': esc(f'{len(T)} topics · a full {mock}-question practice {exam} · {nq} topic questions that change type and numbers every retry · {nc} flashcards'),
           '@@NT@@': str(len(T)), '@@EXAM@@': esc(exam), '@@CFG@@': json_for_script(cfg), '@@DATA@@': json_for_script(data), '@@EXAMQ@@': json_for_script(ex_items), '/*@@GRAPHCSS@@*/': GRAPH_CSS}
    with open(os.path.join(TEMPLATES, 'study.html'), encoding='utf8') as f:
        html = f.read()
    for k, v in rep.items():
        if k not in html: die(f'template lost {k}')
        html = html.replace(k, v)
    note = c.get('source_note') or 'Questions are practice items written from your course materials.'
    html = html.replace('<div class="wrap">Keys: A–G or T/F answer · Enter next · Space flips a flashcard · ← → move between cards. '
                        'Questions are new practice items built from your lectures and the Exam 1–3 and final practice keys.</div>',
                        f'<div class="wrap">Keys: A–G or T/F answer · Enter next · Space flips a flashcard · ← → move between cards. {esc(note)}</div>')
    os.makedirs(out_dir, exist_ok=True)
    out = os.path.join(out_dir, 'index.html')
    with open(out, 'w', encoding='utf8') as f:
        f.write(html)
    five = sum(1 for n in nver if n >= 5)
    print(f'study page: {out} · {nq} questions ({five} with 5+ versions, {sum(nver)} versions in all, every one checked), full practice exam {mock} questions, {nc} cards, {len(html)//1024} KB')

if __name__ == '__main__':
    if len(sys.argv) != 3: sys.exit(__doc__)
    main(*sys.argv[1:])
