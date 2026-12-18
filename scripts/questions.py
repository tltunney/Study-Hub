"""Expand every quiz question into its versions, and check each one.

A quiz item in course.json takes one of three forms:

1. Generated (number problems; preferred whenever the question has numbers):
   {"gen": {
      "q":      "Demand is Q = {a} − {b}P. At a price of ${p}, how many units are demanded?",
      "params": [{"a": 120, "b": 2, "p": 40}, ... five sets ...],
      "calc":   {"q0": "a - b*p"},               # optional named values, usable below and in text
      "answer": "q0",                             # expression for the correct option
      "wrong":  ["a - p", "a + b*p", "b*p"],      # expressions for the wrong options (2–4)
      "opt":    "{} units",                       # how an option is shown; {} is the number (default "{}")
      "dp":     0,                                # decimals shown in options (default: as needed, max 2)
      "why":    "Plug in P = {p}: Q = {a} − {b} × {p} = {ans}.",
      "check":  ["q0 > 0", "p < a/b"]             # must hold for every parameter set
   }}
   Every version's answer is computed, never typed, and every option set is checked.
   "gen" may also be a LIST of forms, e.g. forward (find Q from P) and reverse (find P from Q, with
   "flip": true); their versions alternate, so retries switch between directions.

2. Hand-written versions (concept questions): {"v": [{"q", "o", "a", "why"}, ... up to 5]}
   Each version should be a different scenario with its own correct answer (not a reworded copy),
   and at least 2 of the 5 must ask the opposite side, marked "flip": true: "which is inelastic?"
   instead of "which is elastic?", a price cut instead of a rise, "follows" instead of "violates".

3. A single question: {"q", "o", "a", "why"}: allowed, but it repeats on every retry.
"""
import ast, math, operator, re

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

def num(x, dp=None):
    if isinstance(x, bool): return str(x)
    if dp is not None: t = f'{x:,.{dp}f}'
    elif abs(x - round(x)) < 1e-9: t = f'{int(round(x)):,}'
    else: t = f'{x:,.2f}'.rstrip('0').rstrip('.')
    return '−' + t[1:] if t.startswith('-') else t   # a real minus sign

def fill(text, env, dp=None):
    def rep(m):
        k = m.group(1)
        if k not in env: raise ValueError(f'"{{{k}}}" has no value')
        v = env[k]
        return v if isinstance(v, str) else num(v, dp if k == 'ans' else None)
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
        return [{k: v[k] for k in ('q', 'o', 'a', 'why')} for v in vers], probs, notes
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
                vers.append({'q': fill(g['q'], env), 'o': o, 'a': order.index(0), 'why': fill(g['why'], env)})
            except Exception as e:
                probs.append(f'{W}: {e}')
        return vers, probs

def check_written(vers, where, probs, notes):
    for i, v in enumerate(vers):
        W = f'{where} version {i + 1}'
        o = v.get('o', [])
        if not 2 <= len(o) <= 5: probs.append(f'{W}: needs 2–5 options')
        if not isinstance(v.get('a'), int) or not 0 <= v['a'] < len(o): probs.append(f'{W}: answer index a={v.get("a")} out of range')
        if len(set(o)) != len(o): probs.append(f'{W}: duplicate options')
        if not v.get('why'): probs.append(f'{W}: why is missing')
    if len({v.get('q', '') + '|' + '|'.join(v.get('o', [])) for v in vers}) != len(vers): probs.append(f'{where}: two versions are identical')
    return [{'q': v['q'], 'o': v['o'], 'a': v['a'], 'why': v['why']} for v in vers], probs, notes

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
