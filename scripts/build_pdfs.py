"""Printable PDFs: topic sheets, flashcards (double-sided), a clean practice test and an annotated one.
Usage: python3 build_pdfs.py course.json BUILD_DIR [--forms N]
Needs BUILD_DIR/sheets (build_sheets.py first) and Chrome via Playwright (node).
--forms N: put the first N versions of every question in the tests (Form A, B, ...); default 1."""
import json, os, random, re, subprocess, sys, tempfile, html as H
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import load, strip, esc, title_of, exam_name, die
from questions import expand, rotate
from graphs import CSS as GRAPH_CSS

PRINT_CSS = """@page{size:letter;margin:.55in .6in}body{font:11pt/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#111;margin:0}
h1{font-size:20pt;margin:0 0 4pt}h2{font-size:13.5pt;margin:16pt 0 6pt;color:#1240e0;break-after:avoid}.sub{color:#555;margin:0 0 12pt}
.q{break-inside:avoid;margin:0 0 11pt}.qt{font-weight:600;margin:0 0 3pt}.fx{margin:2pt 0 4pt;padding:4pt 8pt;background:#eef2ff;border-radius:5pt;font-size:10pt}
.fx b{font-size:11pt}.o{margin:1pt 0 0 14pt}.o.r{font-weight:700;color:#15803d}.o.r::after{content:"  ✓"}.why{margin:3pt 0 0 14pt;font-size:10pt;color:#333}
.st{margin:3pt 0 0 14pt;font:10pt/1.5 ui-monospace,Menlo,Consolas,monospace}.st div span{color:#666;font-family:system-ui,sans-serif}
.key{columns:4;font-size:10pt}.cl{margin:2pt 0 4pt;padding:3pt 8pt;border-left:3pt solid #1240e0;font-weight:600}.qt i{font-weight:400;color:#555}.ogs{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6pt}.blank{display:inline-block;width:42pt;border-bottom:1px solid #999}""" + GRAPH_CSS + ".graph{max-width:3.4in;margin:2pt 0 5pt}.ogs .graph{max-width:100%}"

def chrome_pdf(html_path, pdf_path):
    js = f"""const {{chromium}}=require('playwright');const fs=require('fs');
(async()=>{{const exe=['/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>fs.existsSync(p));
const b=await chromium.launch(exe?{{executablePath:exe}}:{{}});const p=await b.newPage();
await p.goto('file://{html_path}',{{waitUntil:'load'}});await p.waitForTimeout(700);
await p.evaluate(()=>window.__fitAll&&window.__fitAll());
await p.pdf({{path:'{pdf_path}',format:'Letter',printBackground:true,preferCSSPageSize:true}});await b.close()}})();"""
    r = subprocess.run(['node', '-e', js], capture_output=True, text=True)
    if r.returncode or not os.path.exists(pdf_path): die('PDF render failed: ' + r.stderr[-600:])

def write(path, title, body, css=PRINT_CSS):
    with open(path, 'w', encoding='utf8') as f:
        f.write(f'<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>{esc(title)}</title><style>{css}</style><body>{body}</body></html>')

def flashcards_html(c):
    cards = [(t['n'], t.get('short', t['title']), cd) for t in c['topics'] for cd in t['cards']]
    css = """@page{size:letter;margin:.4in}body{margin:0;font:12pt/1.35 system-ui,sans-serif}
.pg{display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:2.45in;gap:0;break-after:page}
.c{border:1px dashed #999;padding:.18in .22in;display:flex;flex-direction:column;justify-content:center;text-align:center;overflow:hidden}
.c .t{font-size:8.5pt;color:#1240e0;font-weight:700;margin-bottom:6pt}.f{font-size:15pt;font-weight:700}.b{font-size:11.5pt}"""
    out = []
    for i in range(0, len(cards), 8):
        page = cards[i:i + 8]
        out.append('<div class="pg">' + ''.join(f'<div class="c"><div class="t">Topic {n} · {esc(s)}</div><div class="f">{cd[0]}</div></div>' for n, s, cd in page) + '</div>')
        backs = []   # mirrored left↔right so each back prints behind its front (flip on the long edge)
        for r in range(0, len(page), 2):
            pair = page[r:r + 2] + [None] * (2 - len(page[r:r + 2]))
            backs += [pair[1], pair[0]]
        out.append('<div class="pg">' + ''.join(f'<div class="c"><div class="t">Topic {x[0]} · answer</div><div class="b">{x[2][1]}</div></div>' if x else '<div class="c"></div>' for x in backs) + '</div>')
    return ''.join(out), css, len(cards)

def test_html(c, annotated, forms):
    """The full practice exam (every question on it), then each topic's questions. Later forms use the next versions."""
    L = 'ABCDEFG'
    body = [f'<h1>{esc(title_of(c))}: practice test{" — annotated" if annotated else ""}</h1>',
            f'<p class="sub">{"Answers, explanations and worked steps." if annotated else "Show your work. The answer sheet is at the end."}'
            f'{" Forms: " + ", ".join(L[:forms]) + " (same questions, new numbers)." if forms > 1 else ""}</p>']
    key, num = [], 0
    def put(item, f, slot, spin):
        nonlocal num
        vers = expand(item)[0]; vers = rotate(vers, slot) if spin else vers
        v = vers[f % len(vers)]; ty = v.get('type', 'mc'); num += 1; o, a = v['o'], v['a']
        order = list(range(len(o)))
        if ty in ('mc', 'multi', 'order'): random.Random(num * 31 + f * 7 + len(v['q'])).shuffle(order)
        o = [o[k] for k in order]; back = lambda k: order.index(k)
        ans = {'mc': lambda: L[back(a)], 'tf': lambda: 'True' if a == 0 else 'False', 'multi': lambda: ', '.join(sorted(L[back(k)] for k in a)),
               'num': lambda: v['o'][0], 'order': lambda: ', '.join(L[back(k)] for k in a)}[ty]()
        fx = f'<div class="fx"><b>{v["formula"]}</b>' + (''.join(f'<br>{sym}: {m}' for sym, m in v.get('where') or [])) + '</div>' if v.get('formula') else ''
        hit = set() if not annotated else {back(a)} if ty == 'mc' else {back(k) for k in a} if ty == 'multi' else set()
        ask = {'tf': 'True or false?', 'multi': 'Choose every right answer.', 'num': 'Write the number.', 'order': 'Put these in order.'}.get(ty, '')
        g = v.get('graph') or ''
        opts = '<div class="o">True &nbsp; / &nbsp; False</div>' if ty == 'tf' else '' if ty == 'num' else '<div class="ogs">' + ''.join(f'<div class="o{" r" if k in hit else ""}">{L[k]}. {x}{v["og"][order[k]] if v.get("og") else ""}</div>' for k, x in enumerate(o)) + '</div>' if v.get('og') else ''.join(f'<div class="o{" r" if k in hit else ""}">{L[k]}. {x}</div>' for k, x in enumerate(o))
        extra = ''
        if annotated:
            extra = (f'<div class="o r">{ans}</div>' if ty in ('tf', 'num', 'order') else '') + (v.get('graph_why') or '') + f'<div class="why">{v["why"]}</div>'
            if v.get('steps'): extra += '<div class="st">' + ''.join(f'<div>{x[0]} <span>— {x[1]}</span></div>' if isinstance(x, list) else f'<div>{x}</div>' for x in v['steps']) + '</div>'
        body.append(f'<div class="q"><p class="qt">{num}. {v["q"]}{" <i>" + ask + "</i>" if ask else ""}</p>{"<p class=cl>Claim: " + v["claim"] + "</p>" if v.get("claim") else ""}{g}{fx}{opts}{extra}</div>')
        key.append(f'{L[f] if forms > 1 else ""}{num}. {ans}' if annotated else f'{num}. <span class="blank"></span>')
    for f in range(forms):
        if forms > 1: body.append(f'<h2 style="font-size:16pt;color:#111">Form {L[f]}</h2>')
        num = 0
        if c['practice_exam']['questions']:
            body.append(f'<h2>{esc(exam_name(c))}: all {len(c["practice_exam"]["questions"])} questions</h2>')
            for item in c['practice_exam']['questions']: put(item, f, 0, False)
        for t in c['topics']:
            body.append(f'<h2>Topic {t["n"]}: {t["title"]}</h2>')
            for k, item in enumerate(t['quiz']): put(item, f, k, item.get('types', True))
    body.append('<h2>Answer key</h2>' if annotated else '<h2>Answer sheet</h2>')
    body.append('<div class="key">' + '<br>'.join(key) + '</div>')
    return ''.join(body)

def main():
    a = sys.argv[1:]
    forms = int(a[a.index('--forms') + 1]) if '--forms' in a else 1
    pos = [x for i, x in enumerate(a) if not x.startswith('--') and (i == 0 or a[i - 1] != '--forms')]
    if len(pos) != 2: sys.exit(__doc__)
    c, build = load(pos[0]), os.path.abspath(pos[1])
    out = os.path.join(build, 'pdfs'); os.makedirs(out, exist_ok=True)
    slug = re.sub(r'[^A-Za-z0-9]+', ' ', title_of(c)).strip()
    made = []
    sheets = os.path.join(build, 'sheets', 'index.html')
    if os.path.exists(sheets):
        chrome_pdf(sheets, f'{out}/topic-sheets.pdf'); made.append('topic-sheets.pdf')
    else: print('note: no build/sheets yet; run build_sheets.py first for the topic-sheets PDF')
    tmp = tempfile.mkdtemp(dir=build)
    body, css, n = flashcards_html(c); write(f'{tmp}/cards.html', 'Flashcards', body, css)
    chrome_pdf(f'{tmp}/cards.html', f'{out}/flashcards.pdf'); made.append('flashcards.pdf')
    for ann, name in ((False, 'practice-test.pdf'), (True, 'practice-test-annotated.pdf')):
        write(f'{tmp}/t.html', name, test_html(c, ann, forms)); chrome_pdf(f'{tmp}/t.html', f'{out}/{name}'); made.append(name)
    import shutil; shutil.rmtree(tmp, ignore_errors=True)
    json.dump({'title': slug, 'files': made}, open(f'{out}/manifest.json', 'w'))
    print('pdfs:', ', '.join(f'{m} ({os.path.getsize(os.path.join(out, m)) // 1024} KB)' for m in made), f'· {n} flashcards')

if __name__ == '__main__':
    main()
