"""Check a course.json before building. Usage: python3 validate.py course.json
Errors stop the build; warnings are things to fix if you can."""
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import load, strip, fig_path
from questions import expand, rotate
from graphs import resolve

SAY_MAX = {'N': 18, 'A': 20, 'B': 20, 'C': 20}
BOARD_LINES, BOARD_CHARS, BOARD_HARD = 7, 31, 36  # rough; qa_video.js measures the real pixels
OPTS = {'b', 'ba', 'say', 'emo', 'act', 'rb', 'card', 'cam', 'bars', 'big', 'plot', 'show', 'space', 'think', 'graph', 'bars_y', 'hand'}
CAMS = {'wide', 'class', 'board', 'graph', 'screen', 'props', 'plot', 'space', 'over', 'prof', 'maya', 'leo', 'sam'}
import json as _json
MODELS = _json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'video_kit', 'assets', 'manifest.json')))
EMO = {'idea', '?', '!', 'sparkle', 'sweat'}
ACT = {'wave', 'nod', 'no', 'think', 'shrug', 'jump', 'shake', 'bow', 'slump', 'puff'}
RB = {'big', 'rules', 'ex', 'trap'}
UNSPEAKABLE = re.compile(r'[−×÷→←≤≥ε½²³%$*/=<>|^~_#@&\\{}\[\]]')

def speak(c, text):
    for a, b in c['speak'].items():
        text = text.replace(a, b)
    return text

def teach(P, v, W):
    """Teaching checks on one video script (the reasons are in references/teaching-guide.md)."""
    rows = [(l[0], l[1], l[2] if len(l) > 2 else {}) for l in v if isinstance(l, list) and len(l) > 1]
    said = ' '.join(r[1] for r in rows); n = len(said.split())
    if n < 550: W(f'{P} teaching: {n} words is short for a full lesson (aim for 600 to 850)')
    if n > 950: W(f'{P} teaching: {n} words is long; split the topic in two so each lesson has one idea')
    if not any('?' in r[1] for r in rows[:2]): W(f'{P} teaching: open with a question or puzzle the lesson will answer')
    turns = [k for k, r in enumerate(rows) if r[2].get('think')]
    if len(turns) < 2: W(f'{P} teaching: {len(turns)} "your turn" pause(s); add "think" to at least 2 questions so the viewer works it out first')
    if turns and turns[-1] < len(rows) * .75: W(f'{P} teaching: end with a "your turn" that asks the viewer to explain the idea in their own words')
    share = sum(len(r[1].split()) for r in rows if r[0] != 'N') / max(n, 1)
    if share < .12: W(f'{P} teaching: the students say {share:.0%} of the words; let them guess, get one wrong and sum up')
    if len(re.findall(r"\b(you|your|you're|you'll|we|we're|let's|our)\b", said, re.I)) < 8: W(f'{P} teaching: talk to the viewer ("you", "let\'s", "your turn")')
    sents = [x for x in re.split(r'(?<=[.!?])\s+', said) if x]
    asks = [r for r in rows if r[0] != 'N' and r[1].rstrip().endswith('?')]
    if len(asks) < 3: W(f'{P} teaching: students ask {len(asks)} question(s); have them ask at least 3 that real students ask ("why does that work?", "what if …?", "how do I know which rule to use?")')
    if not any(r[2].get('hand') for r in rows): W(f'{P} teaching: nobody raises a hand; add "hand": true to the lines where a student asks')
    draws = sum(1 for r in rows if r[2].get('graph') or r[2].get('plot') or r[2].get('bars'))
    if draws < 2: W(f'{P} teaching: {draws} graph(s) drawn; show at least 2 (line graph, bars or a 3D plot) where a picture makes the point faster than words')
    long_ = [x for x in sents if len(x.split()) > 26]
    if long_: W(f'{P} teaching: {len(long_)} sentence(s) over 26 words; split them, e.g. "{long_[0][:60]}…"')
    for k, r in enumerate(rows):
        for b in r[2].get('b', []) + r[2].get('ba', []):
            t = re.findall(r'[a-z]+', b.lower())
            if len(t) >= 6 and ' '.join(t) in ' '.join(re.findall(r'[a-z]+', r[1].lower())): W(f'{P} teaching: line {k} writes the spoken sentence on the board; put the keyword or the math there instead')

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
            isnum = lambda v: v.get('type') == 'num' or v.get('type', 'mc') == 'mc' and isinstance(v['a'], int) and all(re.fullmatch(r'\s*[−\-]?\$?\d[\d,]*(\.\d+)?%?\s*', strip(o)) for o in v['o'])
            if 'gen' not in q and any(isnum(v) and not v.get('formula') for v in vers): W(f'{P} quiz {i+1}: a number question without "formula" and "where" (shown under the question)')
        kinds = [rotate(expand(q)[0], i) for i, q in enumerate(t.get('quiz', [])) if expand(q)[0]]
        thin = [a + 1 for a in range(5) if len({v[a % len(v)].get('type', 'mc') for v in kinds}) < min(3, len(kinds))]
        if thin: W(f'{P}: attempt {", ".join(map(str, thin))} has fewer than 3 types of question (add "type": "order", "multi" or "num" to a version)')
        if not any(v.get('graph') or v.get('og') for q in kinds for v in q): W(f'{P}: no question uses a graph (add "graph" to one: see scripts/graphs.py)')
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
            if spk not in SAY_MAX: E(f'{L}: speaker must be N, A, B or C'); continue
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
            if o.get('graph'):
                try: resolve(o['graph'], {})
                except Exception as ex: E(f'{L}: graph: {ex}')
            if o.get('hand') and o['hand'] is not True and not all(x in ('A', 'B', 'C', 'd1', 'd2', 'd3') for x in o['hand']): E(f'{L}: hand must be true or a list of students (A, B, C, d1, d2, d3)')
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
            if o.get('big') and len(o['big']) > 44: E(f'{L}: big "{o["big"]}" is over 44 characters')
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
            if 'think' in o and not (isinstance(o['think'], (int, float)) and 2 <= o['think'] <= 30): E(f'{L}: think must be 2 to 30 seconds')
            if o.get('think') and k == len(v) - 1: E(f'{L}: the last line can\'t be a "your turn" pause; answer it first')
            if len(text) > 420: W(f'{L}: long line ({len(text)} chars); split it so captions stay readable')
        if v:
            teach(P, v, W)
            for need in ('rules', 'ex', 'trap'):
                if need not in seen_rb: W(f'{P}: video never sets rb="{need}" (the ribbon and card timing use it)')
            if 'answer' not in seen_card: W(f'{P}: no video line has card="answer"; the answer card appears with the last line')
    pe = c['practice_exam']; qs = pe['questions']
    if not qs: W('no practice_exam.questions: the combined test will only repeat the topic questions. Put every question on the practice exam there')
    elif pe.get('count') and pe['count'] != len(qs): E(f'practice_exam: the exam has {pe["count"]} questions but {len(qs)} are entered; the combined test must hold every one')
    elif not pe.get('count'): W('practice_exam.count is missing: set it to the number of questions on the real practice exam, so none can be left out')
    for i, q in enumerate(qs):
        vers, probs, _ = expand(q, f'practice exam question {i + 1}')
        for pr in probs:
            if 'versions (5 wanted' not in pr: E(pr)
        if q.get('topic') not in ns: E(f'practice exam question {i + 1}: "topic" must be one of the topic numbers')
    for t in T:
        if qs and not any(q.get('topic') == t.get('n') for q in qs): W(f'topic {t.get("n")}: no practice-exam question belongs to it')
    for w in warn: print('warning:', w)
    for e in err: print('ERROR:', e)
    mins = words / 155
    print(f'{len(T)} topics · {sum(len(t.get("quiz", [])) for t in T)} questions · {sum(len(t.get("cards", [])) for t in T)} cards · '
          f'video ≈ {mins:.0f} min ({words} words) · {len(err)} errors, {len(warn)} warnings')
    return 1 if err else 0

if __name__ == '__main__':
    if len(sys.argv) != 2: sys.exit(__doc__)
    sys.exit(main(sys.argv[1]))
