"""Expand every quiz question into its versions, and check each one.

A quiz item in course.json takes one of three forms:

1. Generated (number problems; preferred whenever the question has numbers):
   {"gen": {
      "q":      "A tank holds {a} liters and drains {b} liters a minute. How much is left after {p} minutes?",
      "params": [{"a": 120, "b": 2, "p": 40}, ... five sets ...],
      "calc":   {"q0": "a - b*p"},               # optional named values, usable below and in text
      "answer": "q0",                             # expression for the correct option
      "wrong":  ["a - p", "a + b*p", "b*p"],      # expressions for the wrong options (2–4)
      "opt":    "{} liters",                       # how an option is shown; {} is the number (default "{}")
      "dp":     0,                                # decimals shown in options (default: as needed, max 2)
      "why":    "Left = {a} − {b} × {p} = {ans}.",
      "check":  ["q0 > 0", "p < a/b"]             # must hold for every parameter set
   }}
   Every version's answer is computed, never typed, and every option set is checked.
   "formula": "left = start − rate × time"                                          # the blank equation, shown under the question
   "where": [["start", "liters at the beginning"], ["rate", "liters lost per minute"]]   # what to plug in
   "steps": [["{b} × {p} = {out}", "liters that drained"], ["{a} − {out} = {ans}", "take it from the start"]]
            # the wrong-answer explainer shows these as descending steps: [math, what this line does]
   "wrong_why": ["what the 1st wrong formula got wrong", ...]     # one note per entry in "wrong"
   "gen" may also be a LIST of forms, e.g. forward (find Q from P) and reverse (find P from Q, with
   "flip": true); their versions alternate, so retries switch between directions.

2. Hand-written versions (concept questions): {"v": [{"q", "o", "a", "why"}, ... up to 5]}
   Each version should be a different scenario with its own correct answer (not a reworded copy),
   Optional per version: "wrong_why": {"1": "why choice 1 is wrong", ...} (keys are option indexes) and
   "steps": [...] for the wrong-answer explainer.
   At least 2 of the 5 must ask the opposite side, marked "flip": true: "which fell by less?"
   instead of "which rose by more?", a decrease instead of an increase, "follows" instead of "violates".

3. A single question: {"q", "o", "a", "why"}: allowed, but it repeats on every retry.

Question types. Set "type" on a version (or a gen form); topic tests also rotate types on their own (rotate()):
   mc     one right choice (the default)            tf     true or false: {"q": "claim", "a": true}
   num    type the number (gen forms, or "ans": 12.5 on a written version, with "unit": "${}" or "{} units")
   multi  choose every right answer: "a": [0, 2]    order  put the steps in order: "o" listed in the right order, no "a"
"graph" (see graphs.py) goes on any version or gen form and is drawn above the question; "graph_why" replaces it in the
explanation. "og": [spec, spec, …] draws each choice as a graph ("which graph shows …?").
"""
import ast, math, operator, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from graphs import resolve, svg as graph_svg

TYPES = ('mc', 'tf', 'num', 'multi', 'order')

OPS = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv,
       ast.Pow: operator.pow, ast.FloorDiv: operator.floordiv, ast.Mod: operator.mod,
       ast.USub: operator.neg, ast.UAdd: operator.pos,
       ast.Lt: operator.lt, ast.LtE: operator.le, ast.Gt: operator.gt, ast.GtE: operator.ge, ast.Eq: operator.eq, ast.NotEq: operator.ne}
FUNCS = {'abs': abs, 'round': round, 'min': min, 'max': max, 'sqrt': math.sqrt, 'log': math.log, 'exp': math.exp}

def ev(expr, env):
    """Evaluate arithmetic only: numbers, names from env, + − × ÷ ** // %, comparisons, and/or, a few functions."""
    def go(n):
        if isinstance(n, ast.Expression): return go(n.body)
        if isinstance(n, ast.Constant) and isinstance(n.value, (int, float)): return n.value
        if isinstance(n, ast.Name):
            if n.id in env: return env[n.id]
            raise ValueError(f'unknown name "{n.id}"')
        if isinstance(n, ast.BinOp) and type(n.op) in OPS: return OPS[type(n.op)](go(n.left), go(n.right))
        if isinstance(n, ast.UnaryOp) and type(n.op) in OPS: return OPS[type(n.op)](go(n.operand))
        if isinstance(n, ast.Compare):
            left, ok = go(n.left), True
            for op, r in zip(n.ops, n.comparators):
                right = go(r); ok = ok and OPS[type(op)](left, right); left = right
            return ok
        if isinstance(n, ast.BoolOp):
            vals = [go(v) for v in n.values]
            return all(vals) if isinstance(n.op, ast.And) else any(vals)
        if isinstance(n, ast.Call) and isinstance(n.func, ast.Name) and n.func.id in FUNCS:
            return FUNCS[n.func.id](*[go(a) for a in n.args])
        raise ValueError(f'not allowed in an expression: {ast.dump(n)[:60]}')
    return go(ast.parse(str(expr), mode='eval'))

def num(x, dp=None, fine=False):
    if isinstance(x, bool): return str(x)
    if dp is not None: t = f'{x:,.{dp}f}'
    elif abs(x - round(x)) < 1e-9: t = f'{int(round(x)):,}'
    else: t = f'{x:,.{4 if fine else 2}f}'.rstrip('0').rstrip('.')   # working steps keep their precision
    return '−' + t[1:] if t.startswith('-') else t   # a real minus sign

def fill(text, env, dp=None):
    def rep(m):
        k = m.group(1)
        if k not in env: raise ValueError(f'"{{{k}}}" has no value')
        v = env[k]
        return v if isinstance(v, str) else num(v, dp if k == 'ans' else None, fine=k != 'ans')
    return re.sub(r'\{([A-Za-z_]\w*)\}', rep, text)

def expand(item, where='question'):
    """Return (versions, problems). versions = [{q, o, a, why}] with a = index of the right option."""
    probs, notes = [], []
    if 'gen' in item:
        specs = item['gen'] if isinstance(item['gen'], list) else [item['gen']]
        groups = []
        for si, g in enumerate(specs):
            gv, gp = gen_versions(g, f'{where}{" form " + str(si + 1) if len(specs) > 1 else ""}')
            for v in gv: v['flip'] = bool(g.get('flip'))
            groups.append(gv); probs += gp
        vers = [v for row in __import__('itertools').zip_longest(*groups) for v in row if v]  # alternate forms
        if len(vers) < 5: probs.append(f'{where}: {len(vers)} versions (5 wanted: add parameter sets)')
        if len(specs) == 1: notes.append(f'{where}: number question has no reverse form (e.g. solve for P given Q)')
        keys = [v['q'] + '|' + '|'.join(v['o']) for v in vers]
        if len(set(keys)) != len(keys): probs.append(f'{where}: two versions are identical')
        if any(not v.get('steps') for v in vers): notes.append(f'{where}: no "steps" (the wrong-answer explainer will show only the explanation)')
        if any(not any(v.get('notes', [])) for v in vers): notes.append(f'{where}: no "wrong_why" (the explainer can\'t say what each wrong choice got wrong)')
        if any(not v.get('formula') for v in vers): notes.append(f'{where}: no "formula" (the blank equation shown under the question)')
        elif any(not v.get('where') for v in vers): notes.append(f'{where}: no "where" (what each symbol in the formula means)')
        return [{k: v[k] for k in ('q', 'o', 'a', 'why', 'notes', 'steps', 'formula', 'where', 'type', 'ans', 'near', 'unit', 'graph', 'graph_why') if k in v} for v in vers], probs, notes
    vers = item['v'] if 'v' in item else [item]
    if len(vers) > 1 and sum(1 for v in vers if v.get('flip')) < 2:
        notes.append(f'{where}: fewer than 2 versions ask the opposite side ("flip": true)')
    return check_written(vers, where, probs, notes)

def gen_versions(g, where):
    probs = []
    if True:
        vers = []
        for i, P in enumerate(g.get('params', [])):
            W = f'{where} version {i + 1}'
            try:
                env = dict(P)
                for k, e in g.get('calc', {}).items(): env[k] = ev(e, env)
                for chk in g.get('check', []):
                    if not ev(chk, env): probs.append(f'{W}: check failed: {chk} (with {P})')
                ans = ev(g['answer'], env)
                wrong = [ev(w, env) for w in g['wrong']]
                dp = g.get('dp')
                money = lambda v: num(v, 2 if dp is None and abs(v - round(v)) > 1e-9 else dp)  # $37.50, not $37.5
                show = lambda v: g.get('opt', '{}').replace('{}', money(v) if '$' in g.get('opt', '') else num(v, dp))
                opts = [show(ans)] + [show(w) for w in wrong]
                if len(set(opts)) != len(opts):
                    probs.append(f'{W}: two options read the same ({opts}); change these numbers or the wrong-answer formulas')
                env['ans'] = show(ans)
                order = sorted(range(len(opts)), key=lambda k: (wrong + [ans])[k - 1] if k else ans)  # numeric order
                o = [opts[k] for k in order]
                ww = g.get('wrong_why', [])
                notes_all = [''] + [fill(ww[i], env) if i < len(ww) else '' for i in range(len(wrong))]
                v = {'q': fill(g['q'], env), 'o': o, 'a': order.index(0), 'why': fill(g['why'], env),
                     'notes': [notes_all[k] for k in order]}
                if g.get('steps'): v['steps'] = [[fill(x[0], env), fill(x[1], env)] if isinstance(x, list) else fill(x, env) for x in g['steps']]
                if g.get('formula'): v['formula'] = g['formula']   # the blank equation, shown before answering
                if g.get('where'): v['where'] = g['where']       # what each symbol means: [["rate", "liters lost per minute"], ...]
                v['ans'] = ans; v['unit'] = g.get('opt', '{}'); v['near'] = [[w, notes_all[i + 1]] for i, w in enumerate(wrong)]   # so a typed answer can be told what went wrong
                if g.get('type'): v['type'] = g['type']
                for key in ('graph', 'graph_why'):
                    if g.get(key): v[key] = graph_svg(resolve(g[key], env))
                vers.append(v)
            except Exception as e:
                probs.append(f'{W}: {e}')
        return vers, probs

def check_written(vers, where, probs, notes):
    for i, v in enumerate(vers):
        W = f'{where} version {i + 1}'
        o = v.get('o', []); ty = v.get('type', 'mc')
        if ty not in TYPES: probs.append(f'{W}: type must be one of {", ".join(TYPES)}'); continue
        if not v.get('why'): probs.append(f'{W}: why is missing')
        if ty == 'tf':
            if not isinstance(v.get('a'), bool): probs.append(f'{W}: a true/false answer must be true or false')
            continue
        if ty == 'num':
            if not isinstance(v.get('ans'), (int, float)): probs.append(f'{W}: "ans" must be the number')
            continue
        if ty == 'order':
            if not 3 <= len(o) <= 7 or len(set(o)) != len(o): probs.append(f'{W}: needs 3–7 different steps, in the right order')
            continue
        if ty == 'multi':
            if not (isinstance(v.get('a'), list) and v['a'] and len(v['a']) < len(o) and all(isinstance(x, int) and 0 <= x < len(o) for x in v['a'])): probs.append(f'{W}: "a" must list every right choice (and leave at least one wrong)')
            if len(set(o)) != len(o): probs.append(f'{W}: duplicate options')
            continue
        if v.get('og') and len(v['og']) != len(o): probs.append(f'{W}: "og" needs one graph per choice')
        if not 2 <= len(o) <= 5: probs.append(f'{W}: needs 2–5 options')
        if not isinstance(v.get('a'), int) or not 0 <= v['a'] < len(o): probs.append(f'{W}: answer index a={v.get("a")} out of range')
        if len(set(o)) != len(o): probs.append(f'{W}: duplicate options')
    if len({v.get('q', '') + '|' + '|'.join(v.get('o', [])) + str(v.get('ans', '')) + str(v.get('graph', '')) for v in vers}) != len(vers): probs.append(f'{where}: two versions are identical')
    out = []
    for v in vers:
        ww = v.get('wrong_why') or {}
        if isinstance(ww, list): ww = {str(i): x for i, x in enumerate(ww) if x}
        ty = v.get('type', 'mc'); o = v.get('o', []); a = v.get('a')
        if ty == 'tf': o, a = ['True', 'False'], 0 if a is True else 1
        if ty == 'order': a = list(range(len(o)))
        d = {'q': v.get('q', ''), 'o': o, 'a': a, 'why': v.get('why', ''), 'notes': [ww.get(str(i), '') for i in range(len(o))]}
        if ty != 'mc': d['type'] = ty
        if ty == 'num': d['ans'] = v.get('ans'); d['unit'] = v.get('unit', '{}'); d['near'] = v.get('near', []); d['a'] = 0; d['o'] = [d['unit'].replace('{}', num(v.get('ans') or 0, 2 if '$' in d['unit'] and abs((v.get('ans') or 0) % 1) > 1e-9 else None))]
        try:
            for key in ('graph', 'graph_why'):
                if v.get(key): d[key] = graph_svg(resolve(v[key], {}))
            if v.get('og'): d['og'] = [graph_svg(resolve(g, {})) for g in v['og']]
        except Exception as e: probs.append(f'{where}: graph: {e}')
        if v.get('steps'): d['steps'] = v['steps']
        if v.get('formula'): d['formula'] = v['formula']
        if v.get('where'): d['where'] = v['where']
        out.append(d)
    return out, probs, notes

def as_tf(v, seed):
    """The same question as a true/false claim: the right answer, or one of the real mistakes."""
    wrong = [i for i in range(len(v['o'])) if i != v['a']]
    true = seed % 2 == 0; j = v['a'] if true else (sorted(wrong, key=lambda i: not v['notes'][i])[seed // 2 % max(1, sum(1 for i in wrong if v['notes'][i]) or len(wrong))])
    d = {k: x for k, x in v.items() if k not in ('ans', 'near', 'unit', 'og')}
    d.update(type='tf', claim=v['o'][j], right=v['o'][v['a']], o=['True', 'False'], a=0 if true else 1,
             notes=['' if true else v['notes'][j], f'The claim is right: the answer is {v["o"][v["a"]]}.' if true else ''])
    return d

def rotate(vers, slot):
    """Topic tests change type as well as numbers: on attempt i, question k is (k + i) steps along its cycle."""
    out = []
    for i, v in enumerate(vers):
        turn = (slot + i) % 3
        if v.get('type') or v.get('og') or turn == 0: out.append(v)
        elif 'ans' in v and turn == 1: out.append(dict(v, type='num'))
        elif turn == 2 or 'ans' not in v and turn == 1 and slot % 2: out.append(as_tf(v, slot * 3 + i))
        else: out.append(v)
    return out

if __name__ == '__main__':
    import json, sys
    sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
    from common import load
    c = load(sys.argv[1])
    for t in c['topics']:
        for k, item in enumerate(t['quiz']):
            vers, probs, notes = expand(item, f'topic {t["n"]} question {k + 1}')
            if len(sys.argv) > 2 and str(t['n']) == sys.argv[2]:
                for v in vers: print(json.dumps(v, ensure_ascii=False))
            for p in probs: print('PROBLEM:', p)
            for p in notes: print('note:', p)
