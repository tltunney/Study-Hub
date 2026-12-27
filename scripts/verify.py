"""Cross-check everything a study hub says, before anything ships.
Usage: python3 verify.py course.json [BUILD_DIR]

1. Arithmetic: every "expression = number" written anywhere (rules, examples, cards, explanations, whiteboard
   lines, question versions) is recomputed. "½ × 20 × 10 = $100" passes; "= $200" fails.
2. Graphs: every labelled point on a 3D plot must sit on the curve it belongs to; bar labels must match values.
3. Agreement: the numbers on a topic's answer card and on its whiteboard answer lines must appear in its worked
   example or in the video; questions' explanations must contain their own right answer.
4. Built pages (with BUILD_DIR): the study page, videos and hub cover every topic in course.json.
Errors exit 1. Warnings are worth a look."""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import load, strip, fig_path
from questions import expand, ev

NUM = r'[−-]?\$?\d[\d,]*(?:\.\d+)?%?'
def tonum(t):
    t = t.strip().replace('−', '-').replace('$', '').replace(',', '')
    pct = t.endswith('%'); t = t.rstrip('%')
    try: v = float(t)
    except ValueError: return None
    return v / 100 if pct else v

def evaluate(expr):
    e = expr.strip()
    if not re.search(r'\d', e) or not re.search(r'[×÷*/+−\-½]', e.lstrip('−-')): return None   # one bare number: nothing to check
    if e.count('(') != e.count(')'): return None
    e = re.sub(r'(\d[\d,]*(?:\.\d+)?)%', r'(\1/100)', e)
    e = re.sub(r'(\d|\))\s*\(', r'\1*(', e)   # 2(4) means 2 × 4
    e = e.replace('½', '(1/2)').replace('×', '*').replace('÷', '/').replace('−', '-').replace('$', '').replace(',', '')
    if re.search(r'[A-Za-z]', e): return None
    try: return float(ev(e, {}))
    except Exception: return None

def claims(text):
    """Yield (expression, claimed value text) for each 'numeric expression = number' in a text."""
    t = strip(text).replace('≈', '=')
    parts = t.split('=')
    for left, right in zip(parts, parts[1:]):
        m = re.search(r'((?:[−\-]?\$?\d[\d,]*(?:\.\d+)?%?|½|[\s()×÷*/+−\-])+)$', left)
        n = re.match(r'\s*((?:[−\-]?\$?\d[\d,]*(?:\.\d+)?%?|½|[\s()×÷*/+−\-])+)', right)
        if m and n:
            expr = m.group(1).strip()
            while expr and expr[0] in ')×÷*/+': expr = expr[1:].strip()   # a cut that starts mid-expression
            rhs = n.group(1).strip().rstrip('+−-×÷*/( ').strip()
            if expr and rhs: yield expr, rhs

def close(val, shown):
    want = tonum(shown)
    if want is None: return True
    dec = len(shown.replace('%', '').split('.')[1]) if '.' in shown else 0
    if shown.endswith('%'): dec += 2
    tol = 0.5 * 10 ** (-dec) + 1e-9 + abs(want) * 0.002
    return abs(val - want) <= tol or abs(abs(val) - abs(want)) <= tol and shown.lstrip().startswith(('−', '-')) is False and False

def numbers(text):
    return {tonum(x) for x in re.findall(NUM, strip(text)) if tonum(x) is not None}

def main(path, build=None):
    c = load(path)
    E, W = [], []
    def check_text(where, text):
        for expr, shown in claims(text):
            val = evaluate(expr)
            if val is None: continue
            rv = evaluate(shown)   # the right side can be an expression too: "= 4/2 = 2"
            if rv is not None:
                if abs(val - rv) > max(abs(rv) * 0.005, 0.006): E.append(f'{where}: "{expr} = {shown}" but {expr} = {round(val, 4)} and {shown} = {round(rv, 4)}')
            elif re.fullmatch(NUM, shown) and not close(val, shown):
                E.append(f'{where}: "{expr} = {shown}" but {expr} = {round(val, 4)}')
    for t in c['topics']:
        P = f'topic {t["n"]}'
        for k in ('big',): check_text(f'{P} {k}', t.get(k, ''))
        for i, r in enumerate(t.get('rules', [])): check_text(f'{P} rule {i+1}', r)
        ex = t.get('example', {})
        for k in ('setup', 'answer', 'answer_card'): check_text(f'{P} example {k}', ex.get(k, ''))
        for i, s in enumerate(ex.get('steps', [])): check_text(f'{P} example step {i+1}', s)
        for i, s in enumerate(t.get('traps', [])): check_text(f'{P} trap {i+1}', s)
        for i, cd in enumerate(t.get('cards', [])):
            for side in cd: check_text(f'{P} card {i+1}', side)
        for i, item in enumerate(t.get('quiz', [])):
            vers, probs, _ = expand(item, f'{P} question {i+1}')
            E.extend(probs)
            for j, v in enumerate(vers):
                W_ = f'{P} question {i+1} version {j+1}'
                check_text(W_ + ' explanation', v['why'])
                for s in v.get('steps', []): check_text(W_ + ' step', s[0] if isinstance(s, list) else s)
                right = numbers(v['o'][v['a']]) if isinstance(v['a'], int) and re.fullmatch(r'\s*' + NUM + r'(\s*\w+)?\s*', strip(v['o'][v['a']])) else set()
                if right and not (right & numbers(v['why'])) and not any(right & numbers(s) for s in v.get('steps', [])):
                    W.append(f'{W_}: the explanation never states the right answer ({strip(v["o"][v["a"]])})')
        if t is c['topics'][-1]:
            for i, q in enumerate(c['practice_exam']['questions']):
                for j, v in enumerate(expand(q)[0]):
                    check_text(f'practice exam question {i+1} version {j+1}', v['why'])
                    for s in v.get('steps', []): check_text(f'practice exam question {i+1} version {j+1} step', s[0] if isinstance(s, list) else s)
        # video: whiteboard lines, bars, plots, answer agreement
        board, video_nums = [], set()
        for k, line in enumerate(t.get('video', [])):
            o = line[2] if len(line) > 2 else {}
            L = f'{P} video line {k}'
            for b in o.get('b', []) + o.get('ba', []):
                check_text(L + ' board', b); video_nums |= numbers(b)
            for bar in o.get('bars') or []:
                if len(bar) > 2 and numbers(bar[2]) and abs(bar[1]) not in {abs(x) for x in numbers(bar[2])}:
                    E.append(f'{L}: bar "{bar[0]}" has value {bar[1]} but is labelled "{bar[2]}"')
            pl = o.get('plot')
            if pl:
                for cv in pl.get('curves', []):
                    if 'f' not in cv: continue
                    for pt in pl.get('points', []):
                        try: y = ev(cv['f'], {'x': pt['x'], **pl.get('vars', {})})
                        except Exception: continue
                        span = abs(pl['y'][1] - pl['y'][0]) or 1
                        if abs(y - pt['y']) > span * 0.01 and len(pl.get('curves', [])) == 1:
                            E.append(f'{L}: plot point ({pt["x"]}, {pt["y"]}) "{pt.get("label", "")}" is off the curve {cv["f"]} (y there is {round(y, 3)})')
        ex_nums = set().union(*[numbers(x) for x in [ex.get('setup', ''), ex.get('answer', '')] + ex.get('steps', [])]) if ex else set()
        for x in numbers(ex.get('answer_card', '')):
            if x not in ex_nums and x not in video_nums and abs(x) not in {abs(y) for y in ex_nums | video_nums}:
                W.append(f'{P}: answer card number {x:g} appears in neither the worked example nor the whiteboard')
        for f in t.get('figures', []):
            if not os.path.exists(fig_path(c, f)): E.append(f'{P}: figure {f["file"]} missing')
    # built outputs
    if build:
        n_t, n_v = len(c['topics']), sum(1 for t in c['topics'] if t.get('video'))
        sp = os.path.join(build, 'study', 'index.html')
        if os.path.exists(sp):
            h = open(sp, encoding='utf8').read(); m = re.search(r'const DATA = (.*);\n', h)
            d = json.loads(m.group(1)) if m else []
            if [x['n'] for x in d] != [t['n'] for t in c['topics']]: E.append('study page: topics differ from course.json (rebuild it)')
            elif any(len(x['quiz']) != len(t['quiz']) for x, t in zip(d, c['topics'])): E.append('study page: question counts differ from course.json (rebuild it)')
        vp = os.path.join(build, 'video', 'index.html')
        if os.path.exists(vp):
            h = open(vp, encoding='utf8').read(); m = re.search(r'var S=(\[.*?\]);\n', h, re.S)
            try: S = json.loads(m.group(1)) if m else None
            except Exception: S = None
            if S is not None:
                have = {x.get('tn', i + 1) for i, x in enumerate(S)}
                want = {t['n'] for t in c['topics'] if t.get('video')}
                if have - want: E.append(f'videos: scenes for topics {sorted(have - want)} that course.json has no script for (rebuild them)')
                elif want - have: W.append(f'videos cover {len(have)} of {len(want)} topics (a --topics preview?); missing: {sorted(want - have)}')
            for i in range(len(S or [])):
                if not os.path.exists(os.path.join(build, 'video', 'audio', f's{i}.mp3')): E.append(f'videos: audio/s{i}.mp3 missing')
        hp = os.path.join(build, 'hub', 'index.html')
        if os.path.exists(hp):
            h = open(hp, encoding='utf8').read()
            for t in c['topics']:
                if json.dumps(t['title'], ensure_ascii=False)[1:-1].replace('&', '&amp;').replace("'", '&#x27;') not in h and strip(t['title']) not in h:
                    E.append(f'hub: topic {t["n"]} missing from the topic index (rebuild it)')
    for w in W: print('warning:', w)
    for e in E: print('ERROR:', e)
    print(f'verify: {len(E)} errors, {len(W)} warnings')
    return 1 if E else 0

if __name__ == '__main__':
    if len(sys.argv) not in (2, 3): sys.exit(__doc__)
    sys.exit(main(*sys.argv[1:]))
