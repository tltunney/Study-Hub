"""Check a course.json before building. Usage: python3 validate.py course.json
Errors stop the build; warnings are things to fix if you can."""
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import load, strip, fig_path
from questions import expand

SAY_MAX = {'N': 18, 'A': 20, 'B': 20}
BOARD_LINES, BOARD_CHARS, BOARD_HARD = 7, 31, 36  # rough; qa_video.js measures the real pixels
OPTS = {'b', 'ba', 'say', 'emo', 'act', 'rb', 'card', 'cam', 'bars', 'big', 'plot', 'show', 'space'}
CAMS = {'wide', 'board', 'screen', 'props', 'plot', 'space', 'prof', 'maya', 'leo'}
import json as _json
MODELS = _json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'video_kit', 'assets', 'manifest.json')))
EMO = {'idea', '?', '!', 'sparkle', 'sweat'}
ACT = {'wave', 'point', 'jump', 'shake', 'bow', 'slump', 'puff'}
RB = {'big', 'rules', 'ex', 'trap'}
UNSPEAKABLE = re.compile(r'[−×÷→←≤≥ε½²³%$*/=<>|^~_#@&\\{}\[\]]')

def speak(c, text):
    for a, b in c['speak'].items():
        text = text.replace(a, b)
    return text

def main(path):
    c = load(path)
    err, warn = [], []
    E = lambda m: err.append(m)
    W = lambda m: warn.append(m)
    for k in ('code',):
        if not c.get('course', {}).get(k): E(f'course.{k} is missing')
    ex = c.get('exam', {})
    if not ex.get('title') and not ex.get('name'): E('exam.title is missing')
    if ex.get('start') and not re.match(r'^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?[+-]\d\d:\d\d$', ex['start']):
        E('exam.start must look like 2027-05-03T08:00:00-06:00 (with its UTC offset)')
    T = c.get('topics') or []
    if not T: E('no topics')
    ns = [t.get('n') for t in T]
    if ns != list(range(1, len(T) + 1)): E(f'topic numbers must run 1..{len(T)} in order (got {ns})')
    words = 0
    for t in T:
        n = t.get('n')
        P = f'topic {n}'
        for k in ('title', 'big', 'rules', 'quiz', 'cards'):
            if not t.get(k): E(f'{P}: {k} is missing')
        if c['parts'] and str(t.get('part')) not in c['parts']: E(f'{P}: part {t.get("part")} is not in parts')
        if len(t.get('short', '')) > 24: W(f'{P}: short "{t["short"]}" is long for a chip (24 chars max)')
        if len(t.get('nav', '')) > 26: W(f'{P}: nav "{t["nav"]}" is long for a video button')
        few = 0
        for i, q in enumerate(t.get('quiz', [])):
            vers, probs, notes = expand(q, f'{P} quiz {i+1}')
            for pr in probs: E(pr)
            for nt in notes: W(nt)
            if len(vers) < 5: few += 1
            if q.get('after') is not None and not (isinstance(q['after'], int) and 0 <= q['after'] < i):
                E(f'{P} quiz {i+1}: "after" must be the index of an EARLIER question in this topic (0-based), got {q.get("after")}')
            numeric = any(re.fullmatch(r'\s*[−\-]?\$?\d[\d,]*(\.\d+)?%?\s*', strip(o)) for v in vers for o in v['o'])
            if numeric and any(not v.get('formula') for v in vers) and 'gen' not in q:
                W(f'{P} quiz {i+1}: a number question without "formula" and "where" (shown under the question)')
        if few: W(f'{P}: {few} of {len(t.get("quiz", []))} questions have fewer than 5 versions, so a retry repeats them')
        if len(t.get('quiz', [])) < 4: W(f'{P}: only {len(t.get("quiz", []))} quiz questions (aim for 5)')
        for i, cd in enumerate(t.get('cards', [])):
            if not (isinstance(cd, list) and len(cd) == 2 and all(cd)): E(f'{P} card {i+1}: must be [front, back]')
        if len(t.get('cards', [])) < 4: W(f'{P}: only {len(t.get("cards", []))} flashcards (aim for 6)')
        for f in t.get('figures', []):
            if not os.path.exists(fig_path(c, f)): E(f'{P}: figure {f.get("file")} not found')
            elif not f['file'].endswith('.svg'): W(f'{P}: figure {f["file"]} is not an SVG (the slides need SVG or PNG)')
        if len(t.get('figures', [])) > 2: W(f'{P}: only the first two figures are used')
        if not t.get('figures') and not t.get('art_html'): W(f'{P}: no figure; the video and slides will show text only')
        v = t.get('video') or []
        if not v: W(f'{P}: no video script; this topic will have no video scene')
        seen_rb, seen_card, board, checked = set(), set(), [], set()
        for k, line in enumerate(v):
            L = f'{P} video line {k}'
            if not (isinstance(line, list) and len(line) in (2, 3)): E(f'{L}: must be [speaker, text] or [speaker, text, opts]'); continue
            spk, text = line[0], line[1]
            o = line[2] if len(line) == 3 else {}
            if spk not in SAY_MAX: E(f'{L}: speaker must be N, A or B'); continue
            words += len(text.split())
            bad = set(o) - OPTS
            if bad: E(f'{L}: unknown options {sorted(bad)}')
            if len(o.get('say', '')) > SAY_MAX[spk]: E(f'{L}: bubble "{o["say"]}" is over {SAY_MAX[spk]} characters')
            if o.get('emo') and o['emo'] not in EMO: E(f'{L}: emo must be one of {sorted(EMO)}')
            if o.get('act') and o['act'] not in ACT: E(f'{L}: act must be one of {sorted(ACT)}')
            if o.get('cam') and o['cam'] not in CAMS: E(f'{L}: cam must be one of {sorted(CAMS)}')
            if 'bars' in o and o['bars'] is not None:
                bs = o['bars']
                if not (isinstance(bs, list) and 1 <= len(bs) <= 5 and all(isinstance(x, list) and len(x) in (2, 3) and isinstance(x[1], (int, float)) for x in bs)):
                    E(f'{L}: bars must be 1–5 items of [label, number] or [label, number, "shown text"]')
            if o.get('plot'):
                pl = o['plot']
                if not (isinstance(pl.get('x'), list) and isinstance(pl.get('y'), list)): E(f'{L}: plot needs x and y as [min, max, label]')
                for cv in pl.get('curves', []):
                    if 'f' in cv:
                        try:
                            from questions import ev
                            ev(cv['f'], {'x': pl['x'][0], **pl.get('vars', {})})
                        except Exception as ex: E(f'{L}: plot curve f "{cv["f"]}": {ex}')
                    elif not cv.get('pts'): E(f'{L}: a plot curve needs f (a formula in x) or pts')
            for it in (o.get('show') or []):
                if it.get('m') not in MODELS: E(f'{L}: unknown model "{it.get("m")}" (models: {", ".join(sorted(MODELS))})')
            if o.get('big') and len(o['big']) > 18: E(f'{L}: big "{o["big"]}" is over 18 characters')
            if o.get('rb'):
                if o['rb'] not in RB: E(f'{L}: rb must be one of {sorted(RB)}')
                seen_rb.add(o['rb'])
            cards = o.get('card', [])
            seen_card.update([cards] if isinstance(cards, str) else cards)
            if 'b' in o or 'ba' in o:
                board = list(o['b']) if 'b' in o else board + list(o['ba'])
                if len(board) > BOARD_LINES: E(f'{L}: whiteboard would hold {len(board)} lines (max {BOARD_LINES})')
                for b in board:
                    shown = b[2:] if b[:2] in ('# ', '= ', '! ') else b
                    if shown in checked: continue
                    checked.add(shown)
                    if len(shown) > BOARD_HARD: E(f'{L}: whiteboard line too long ({len(shown)} chars): {shown}')
                    elif len(shown) > BOARD_CHARS: W(f'{L}: whiteboard line may be tight ({len(shown)} chars; qa_video.js will measure): {shown}')
            s = UNSPEAKABLE.findall(speak(c, text))
            if s: E(f'{L}: the voice can\'t say {"".join(sorted(set(s)))}; write it in words: {text[:70]}')
            if len(text) > 420: W(f'{L}: long line ({len(text)} chars); split it so captions stay readable')
        if v:
            for need in ('rules', 'ex', 'trap'):
                if need not in seen_rb: W(f'{P}: video never sets rb="{need}" (the ribbon and card timing use it)')
            if 'answer' not in seen_card: W(f'{P}: no video line has card="answer"; the answer card appears with the last line')
    for w in warn: print('warning:', w)
    for e in err: print('ERROR:', e)
    mins = words / 155
    print(f'{len(T)} topics · {sum(len(t.get("quiz", [])) for t in T)} questions · {sum(len(t.get("cards", [])) for t in T)} cards · '
          f'video ≈ {mins:.0f} min ({words} words) · {len(err)} errors, {len(warn)} warnings')
    return 1 if err else 0

if __name__ == '__main__':
    if len(sys.argv) != 2: sys.exit(__doc__)
    sys.exit(main(sys.argv[1]))
