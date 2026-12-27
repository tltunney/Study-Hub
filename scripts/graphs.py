"""Graphs for questions, explanations and PDFs: one small spec → a clean SVG that reads in light and dark.

  {"x": [0, 60, "swing (%)"], "y": [0, 100, "you pay ($)"],
   "curves": [{"f": "80 - 0.008*x*x", "label": "up, then down"}],     f is a formula in x (or "pts": [[x, y], …])
   "points": [{"x": 25, "y": 75, "label": "A"}],                        dashed lines drop to both axes ("drop": false: none)
   "areas":  [{"pts": [[0, 0], [25, 75], [25, 0]], "label": "…"}],
   "vlines": [{"x": 25, "label": "…"}]}
or bars: {"bars": [["Before", 80], ["After", 100, "$100"]], "y": "price ($)"}      (negative bars hang below the line)

In a "gen" question every number may be an expression over that version's parameters ("x": "r", "y": "a*(1 - r/100)"),
and labels may use {name}, so each version draws its own graph. Points are checked against single curves."""
import html, math, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
COL = ['#2f6df6', '#e07a1f', '#1f9d61', '#b4469c']
W, H, L, R, T, B = 480, 300, 62, 20, 26, 46

def nice(lo, hi, n=5):
    span = hi - lo or 1; raw = span / n; mag = 10 ** math.floor(math.log10(raw)); step = min((s * mag for s in (1, 2, 2.5, 5, 10)), key=lambda s: abs(s - raw))
    v = math.ceil(lo / step - 1e-9) * step; out = []
    while v <= hi + 1e-9: out.append(round(v, 10)); v += step
    return out
def fmt(v): t = f'{v:,.2f}'.rstrip('0').rstrip('.'); return '−' + t[1:] if t.startswith('-') else t

def dense(pts): return [[a[0] + (b[0] - a[0]) * k / 8, a[1] + (b[1] - a[1]) * k / 8] for a, b in zip(pts, pts[1:]) for k in range(9)]

def resolve(g, env, num=None):
    """Fill a spec with one version's numbers. Returns plain numbers and text."""
    from questions import ev, fill
    n = lambda v: v if isinstance(v, (int, float)) else ev(v, env)
    s = lambda t: fill(str(t), env) if t is not None else ''
    if g.get('bars'):
        rows = []
        for b in g['bars']: v = n(b[1]); rows.append([s(b[0]), v, s(b[2]) if len(b) > 2 and b[2] is not None else (fmt(v) if len(b) < 3 else '')])
        return {'bars': rows, 'y': s(g['y']) if isinstance(g.get('y'), str) else ''}
    X, Y = [n(g['x'][0]), n(g['x'][1]), s(g['x'][2]) if len(g['x']) > 2 else ''], [n(g['y'][0]), n(g['y'][1]), s(g['y'][2]) if len(g['y']) > 2 else '']
    out = {'x': X, 'y': Y, 'curves': [], 'points': [], 'areas': [], 'vlines': []}
    for c in g.get('curves', []):
        if 'pts' in c: pts = [[n(a), n(b)] for a, b in c['pts']]
        else:
            lo, hi = n(c.get('from', X[0])), n(c.get('to', X[1])); pts = []
            for i in range(61):
                x = lo + (hi - lo) * i / 60
                try: y = ev(c['f'], {**env, 'x': x})
                except ZeroDivisionError: continue
                if Y[0] - 1e-9 <= y <= Y[1] + 1e-9: pts.append([x, y])
        if len(pts) < 2: raise ValueError(f'graph curve {c.get("f", "")} never enters the graph')
        out['curves'].append({'pts': pts, 'label': s(c.get('label', '')), 'dash': c.get('dash')})
    for p in g.get('points', []):
        x, y = n(p['x']), n(p['y'])
        if not (X[0] <= x <= X[1] and Y[0] <= y <= Y[1]): raise ValueError(f'graph point ({fmt(x)}, {fmt(y)}) is outside the axes')
        fs = [c for c in g.get('curves', []) if 'f' in c]
        if len(fs) == 1 and not p.get('off') and abs(ev(fs[0]['f'], {**env, 'x': x}) - y) > (Y[1] - Y[0]) * .012: raise ValueError(f'graph point ({fmt(x)}, {fmt(y)}) is off the curve')
        out['points'].append({'x': x, 'y': y, 'label': s(p.get('label', '')), 'drop': p.get('drop', True)})
    for a in g.get('areas', []): out['areas'].append({'pts': [[n(q[0]), n(q[1])] for q in a['pts']], 'label': s(a.get('label', ''))})
    for v in g.get('vlines', []): out['vlines'].append({'x': n(v['x']), 'label': s(v.get('label', ''))})
    return out

def svg(g, alt=None, small=False):
    e = lambda t: html.escape(str(t), quote=True)
    tx = lambda x, y, t, a='middle', c='gl', k='': f'<text x="{x:.1f}" y="{y:.1f}" text-anchor="{a}" class="{c}"{k}>{e(t)}</text>'
    o = []
    if g.get('bars'):
        rows = g['bars']; vals = [r[1] for r in rows]; hi, lo = max(vals + [0]), min(vals + [0]); span = (hi - lo) or 1; pw, ph = W - L - R, H - T - B
        Yp = lambda v: T + 6 + (hi - v) / span * (ph - 12); slot = pw / len(rows); bw = min(84, slot * .58)
        for v in nice(lo, hi, 4): o.append(f'<line x1="{L}" x2="{W - R}" y1="{Yp(v):.1f}" y2="{Yp(v):.1f}" class="gg"/>' + tx(L - 8, Yp(v) + 4, fmt(v), 'end', 'gt'))
        for i, (lab, v, shown) in enumerate(rows):
            x = L + slot * (i + .5) - bw / 2; y0, y1 = Yp(max(v, 0)), Yp(min(v, 0))
            o.append(f'<rect x="{x:.1f}" y="{y0:.1f}" width="{bw:.1f}" height="{max(y1 - y0, 1.5):.1f}" rx="4" fill="{COL[i % 4]}"/>')
            if shown: o.append(tx(x + bw / 2, y0 - 7 if v >= 0 else y1 + 17, shown, c='gb'))
            o.append(tx(x + bw / 2, H - B + 22, lab, c='gl'))
        o.append(f'<line x1="{L}" x2="{W - R}" y1="{Yp(0):.1f}" y2="{Yp(0):.1f}" class="ga"/>')
        if g.get('y'): o.append(tx(L - 44, 15, g['y'], 'start', 'gt'))
        what = 'Bar chart: ' + ', '.join(f'{r[0]} {r[2]}'.strip() for r in rows)
    else:
        X, Y = g['x'], g['y']; pw, ph = W - L - R, H - T - B
        px = lambda x: L + (x - X[0]) / ((X[1] - X[0]) or 1) * pw; py = lambda y: T + (Y[1] - y) / ((Y[1] - Y[0]) or 1) * ph
        for v in nice(Y[0], Y[1]): o.append(f'<line x1="{L}" x2="{W - R}" y1="{py(v):.1f}" y2="{py(v):.1f}" class="gg"/>' + tx(L - 8, py(v) + 4, fmt(v), 'end', 'gt'))
        for v in nice(X[0], X[1], 6): o.append(tx(px(v), H - B + 18, f'{v:g}' if 1500 <= X[0] and X[1] <= 2200 else fmt(v), c='gt'))   # years take no comma
        for i, a in enumerate(g['areas']):
            o.append('<polygon points="' + ' '.join(f'{px(x):.1f},{py(y):.1f}' for x, y in a['pts']) + f'" fill="{COL[(i + 2) % 4]}" opacity=".22"/>')
            if a['label']: o.append(tx(sum(px(q[0]) for q in a['pts']) / len(a['pts']), sum(py(q[1]) for q in a['pts']) / len(a['pts']) + 4, a['label'], c='gb'))
        for v in g['vlines']: o.append(f'<line x1="{px(v["x"]):.1f}" x2="{px(v["x"]):.1f}" y1="{T}" y2="{H - B}" class="gd"/>' + (tx(px(v['x']) + 6, T + 12, v['label'], 'start') if v['label'] else ''))
        o.append(f'<path d="M{L} {T - 6}V{H - B}H{W - R + 6}" class="ga"/>')
        taken = []
        for i, c in enumerate(g['curves']):
            o.append('<path d="M' + 'L'.join(f'{px(x):.1f} {py(y):.1f}' for x, y in c['pts']) + f'" fill="none" stroke="{COL[i % 4]}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"' + (' stroke-dasharray="7 6"' if c.get('dash') else '') + '/>')
            if c['label']:
                x, y = c['pts'][-1]; end = min(px(x), W - R); wide = len(c['label']) * 7.6
                under = [q for q in dense(c['pts']) if end - wide - 6 <= px(q[0]) <= end]                    # sit above the line along the whole label
                ly = min([py(q[1]) for q in under] + [py(y)]) - 9
                while any(abs(ly - t) < 16 for t in taken): ly += 17
                taken.append(ly); o.append(tx(min(px(x), W - R), max(ly, T + 8), c['label'], 'end', 'gb', f' style="fill:{COL[i % 4]}"'))
        for p in g['points']:
            x, y = px(p['x']), py(p['y'])
            if p['drop']: o.append(f'<path d="M{x:.1f} {y:.1f}V{H - B}M{x:.1f} {y:.1f}H{L}" class="gd"/>')
            o.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="6" class="gp"/>')
            if p['label']:
                wide = len(p['label']) * 7.8; right = x + 11 + wide < W - 4
                if right and x - 11 - wide > L and any(x + 9 <= px(q[0]) <= x + 13 + wide and y - 24 < py(q[1]) < y for c in g['curves'] for q in dense(c['pts'])): right = False   # keep the words off the line
                o.append(tx(x + (11 if right else -11), y - 10, p['label'], 'start' if right else 'end', 'gb'))
        if Y[2]: o.append(tx(L - 44, 13, Y[2], 'start', 'gt'))
        if X[2]: o.append(tx(W - R, H - 8, X[2], 'end', 'gt'))
        what = f'Graph of {Y[2] or "y"} against {X[2] or "x"}' + ''.join(f'; {c["label"]}' for c in g['curves'] if c['label']) + ''.join(f'; point {p["label"] or ""} at {fmt(p["x"])}, {fmt(p["y"])}' for p in g['points'])
    return f'<svg class="graph" viewBox="0 0 {W} {H}" role="img" aria-label="{e(alt or what)}">' + ''.join(o) + '</svg>'

CSS = ('.graph{display:block;width:100%;max-width:560px;height:auto;margin:0 0 14px}.graph text{font:500 13px system-ui,sans-serif;fill:currentColor}.graph .gt{opacity:.72;font-size:12px}'
       '.graph .gb{font-weight:700;font-size:14px;paint-order:stroke;stroke:var(--card,#fff);stroke-width:4px;stroke-linejoin:round}.graph .gg{stroke:currentColor;opacity:.13}.graph .ga{stroke:currentColor;stroke-width:2;fill:none;opacity:.8}'
       '.graph .gd{stroke:currentColor;stroke-dasharray:5 5;opacity:.5;fill:none}.graph .gp{fill:#f5b921;stroke:#1f2937;stroke-width:2}'
       '@media screen and (max-width:560px){.graph text,.graph .gt{font-size:17px}.graph .gb{font-size:18px}}')   # a phone shrinks the drawing, so the words start bigger
