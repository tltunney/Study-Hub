"""Build the topic sheets (the digital infographics): one letter-size page per topic, shown one at a time,
centred and scaled to fill the screen, with Previous / Next buttons and "read more" on every section.
Usage: python3 build_sheets.py course.json OUT_DIR
The same page prints one sheet per page; build_pdfs.py uses it for the printable PDF."""
import os, shutil, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import load, strip, esc, title_of, part_label, link, fig_path, json_for_script, TEMPLATES, die
from questions import expand

def main(course_path, out_dir):
    c = load(course_path)
    os.makedirs(os.path.join(out_dir, 'fig'), exist_ok=True)
    data = []
    for t in c['topics']:
        figs = []
        for f in t['figures'][:2]:
            shutil.copy(fig_path(c, f), os.path.join(out_dir, 'fig', os.path.basename(f['file'])))
            figs.append({'src': 'fig/' + os.path.basename(f['file']), 'alt': esc(strip(f.get('caption') or t['title'])), 'caption': f.get('caption', '')})
        where, seen = [], set()
        for item in t['quiz']:   # symbol meanings from the topic's own equation questions
            vers, _, _ = expand(item)
            for v in vers:
                for sym, m in v.get('where') or []:
                    if sym not in seen: seen.add(sym); where.append([sym, m])
        ex = t.get('example') or {}
        data.append({'n': t['n'], 'title': t['title'], 'plain': strip(t['title']),
                     'kicker': ' · '.join(x for x in [f'Topic {t["n"]}', part_label(c, t), t.get('lecture', '')] if x),
                     'big': t['big'], 'rules': t['rules'], 'formulas': t.get('formulas', []), 'where': where,
                     'ex': {'title': ex.get('title', ''), 'setup': ex.get('setup', ''), 'steps': ex.get('steps', []), 'answer': ex.get('answer', '')} if ex else None,
                     'traps': t.get('traps', []), 'exam': t.get('on_the_exam', []), 'cards': t.get('cards', []), 'figures': figs})
    cfg = {'video': link(c, 'video'), 'study': link(c, 'study')}
    title = title_of(c)
    search = (f'Printable topic infographics for {c["course"].get("name") or c["course"]["code"]}: one letter-size sheet per topic with the big idea, '
              'rules, formulas, graphs, a worked example and exam traps, shown one page at a time with next and previous buttons and '
              '"read more" on every section. Also called study sheets, a cheat-sheet deck or revision posters.')
    html = open(os.path.join(TEMPLATES, 'sheets.html'), encoding='utf8').read()
    for k, v in {'@@TITLE@@': esc(f'{title}: topic infographics'), '@@SEARCH@@': esc(search[:590]),
                 '@@DATA@@': json_for_script(data), '@@CFG@@': json_for_script(cfg)}.items():
        if k not in html: die(f'sheets template lost {k}')
        html = html.replace(k, v)
    with open(os.path.join(out_dir, 'index.html'), 'w', encoding='utf8') as f: f.write(html)
    print(f'topic sheets: {out_dir}/index.html · {len(data)} sheets')

if __name__ == '__main__':
    if len(sys.argv) != 3: sys.exit(__doc__)
    main(*sys.argv[1:])
