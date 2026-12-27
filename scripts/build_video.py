"""Build the narrated, animated topic videos (one scene per topic).
Usage: python3 build_video.py course.json OUT_DIR [--style 3d|2d] [--silent] [--jobs N] [--only 3,7]

  --style    3d (default): a live 3D classroom drawn by the viewer's GPU; 2d: the flat cartoon theatre

  --silent   skip the recorded voices. The page still talks inside Claude (Claude voices, declare {"tts": {}});
             anywhere else it plays with captions. Also the fast way to check the visuals
  --jobs N   parallel voice jobs (default: number of CPU cores)
  --topics   build only these topics (e.g. --topics 5 for a one-topic preview)
  --only     re-record only these topics' voices even if cached (the rest come from the cache)

Voices are cached per scene in OUT_DIR/../<name>_work/tts_cache, keyed on the spoken text, so after
editing one topic only that topic is recorded again. Needs the voice engine once per machine:
bash scripts/video_kit/setup_tts.sh   (set TTS_DIR to choose where it lives; default ~/tts)
OUT_DIR ends up holding exactly the files to publish: index.html, audio/*.mp3, fig/*."""
import hashlib, html as H, json, os, re, shutil, subprocess, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import load, strip, esc, title_of, part_label, link, fig_path, KIT, die
from questions import ev
from graphs import resolve
import base64

RB = {'big': 'Big idea', 'rules': 'Key rules', 'ex': 'Worked example', 'trap': 'Exam traps'}
WHO = {'N': 'prof', 'A': 'maya', 'B': 'leo', 'C': 'sam'}
HOME = {'prof': [90, 1], 'maya': [540, -1], 'leo': [582, -1], 'sam': [622, -1]}
CAST = ("ANIM.cast({prof:{n:'Prof',h:0.95,w:1.05,g:'f',coat:'#2b4c7e',skin:'#e8c4a4',hair:'#9a9a9a',hs:'bun',x:['specs']},"
        "maya:{n:'Maya',h:0.84,w:1,g:'f',coat:'#d9590f',skin:'#b98466',hair:'#24170f',hs:'bun'},"
        "leo:{n:'Leo',h:0.9,w:1,g:'m',coat:'#15803d',leg:'#2e3a48',skin:'#f0c8a8',hair:'#5a3a1a',hs:'short',x:['notebook']},"
        "sam:{n:'Sam',h:0.9,w:1,g:'m',coat:'#475d7c',leg:'#2e3a48',skin:'#7a4f35',hair:'#1c1512',hs:'short'}});")
CLASSROOM = ('<rect width="640" height="280" fill="#e6e1d6"/><rect x="0" y="0" width="640" height="12" fill="#cbc3b3"/>'
             '<rect x="528" y="52" width="90" height="66" fill="#cfe3f0" stroke="#8a7f70" stroke-width="5"/><line x1="573" y1="52" x2="573" y2="118" stroke="#8a7f70" stroke-width="3"/>'
             '<circle cx="52" cy="76" r="18" fill="#fff" stroke="#5b5f66" stroke-width="3"/><line x1="52" y1="76" x2="52" y2="64" stroke="#333" stroke-width="2"/><line x1="52" y1="76" x2="61" y2="80" stroke="#333" stroke-width="2"/>'
             '<rect x="172" y="44" width="320" height="170" rx="4" fill="#fdfdfb" stroke="#8a8f98" stroke-width="5"/>'
             '<rect x="190" y="214" width="284" height="6" fill="#8a8f98"/><rect x="226" y="209" width="18" height="5" rx="2" fill="#1240e0"/>'
             '<rect x="250" y="209" width="18" height="5" rx="2" fill="#b42318"/><rect x="274" y="209" width="18" height="5" rx="2" fill="#15803d"/>'
             '<rect x="0" y="250" width="640" height="30" fill="#a08566"/><rect x="0" y="250" width="640" height="3" fill="#8a7050"/>')

def speak(c, t):
    for a, b in c['speak'].items():
        t = t.replace(a, b)
    for letter in 'eft':  # lone variable letters read better as capitals ("price plus T")
        t = re.sub(rf"(?<![\w'’]){letter}(?![\w'’])", letter.upper(), t)
    return t

def board_svg(lines):
    o = []
    for i, L in enumerate(lines):
        col, wt, txt = '#1f2937', 600, L
        if L.startswith('# '): col, wt, txt = '#1240e0', 800, L[2:]
        elif L.startswith('= '): col, wt, txt = '#15803d', 800, L[2:]
        elif L.startswith('! '): col, wt, txt = '#b42318', 700, L[2:]
        mono = '  ' in txt
        fam = ' font-family="ui-monospace,Menlo,Consolas,monospace"' if mono else ''
        o.append(f'<text x="0" y="{i*17.5}" font-size="{12.5 if mono else 13.5}" font-weight="{wt}" fill="{col}"{fam} style="white-space:pre">{H.escape(txt, quote=False)}</text>')
    return ''.join(o)

def episode(c):
    js = [CAST, "ANIM.BG.classroom=function(){return " + json.dumps(CLASSROOM) + ";};"]
    S, LINES = [], []
    for t in [t for t in c['topics'] if t.get('video')]:
        n, sc = t['n'], [l if len(l) == 3 else [l[0], l[1], {}] for l in t['video']]
        board, beats, at = [], [], {'big': 0}
        for k, (spk, text, o) in enumerate(sc):
            b, actor = {}, WHO[spk]
            if k == 0:
                b['mv'] = {k: HOME[k] for k in ('maya', 'leo', 'sam')}
            if 'b' in o or 'ba' in o:
                board = list(o['b']) if 'b' in o else board + list(o['ba'])
                pid = f'b{n}_{k}'
                js.append(f"ANIM.P[{json.dumps(pid)}]=function(){{return {json.dumps(board_svg(board[:7]))}}};")
                b['fx'] = [[pid, 186, 70, 'board']]
            b['say'] = {actor: o.get('say', '')}
            emo = o.get('emo') or ('?' if spk != 'N' and text.rstrip().endswith('?') else None)
            if emo: b['emo'] = {actor: emo}
            act = o.get('act') or ('point' if actor == 'prof' and ('b' in o or 'ba' in o) else None)
            if act in ('point', 'wave'): b['act'] = {actor: act}      # the flat cast knows fewer gestures than the 3D one
            if o.get('rb'):
                b['rb'] = f"Topic {n} · {RB[o['rb']]}"
                at.setdefault(o['rb'], k)
            for cd in ([o['card']] if isinstance(o.get('card'), str) else o.get('card', [])):
                at[cd] = k
            beats.append([k, b])
        last = len(sc) - 1
        beats[-1][1].setdefault('act', {})
        if n == c['topics'][-1]['n']:
            beats[-1][1]['act'] = {'prof': 'wave', 'maya': 'wave', 'leo': 'wave'}
        fs = [strip(f) for f in t.get('formulas', []) if strip(f)]
        ex = t.get('example', {})
        ans = ex.get('answer_card') or strip(ex.get('answer', ''))
        cards = [{'at': 0, 'h': 'Big idea', 't': esc(strip(t['big']))},
                 {'at': at.get('rules', min(1, last)), 'h': 'Key formula' if fs else 'Key rule',
                  't': esc(' · '.join(fs) if fs else strip(t['rules'][0])), 'c': ''}]
        if ans: cards.append({'at': at.get('answer', last), 'h': 'Worked example', 't': esc(ans), 'c': 'sea'})
        if t.get('traps'): cards.append({'at': at.get('trap', last), 'h': 'Exam trap', 't': esc(strip(t['traps'][0])), 'c': 'brick'})
        art = t.get('art_html', '')
        for i, f in enumerate(t['figures'][:2]):
            alt = esc(strip(f.get('caption') or t['title']))
            cls = f' class="rv" data-at="{at.get("ex", last)}"' if i == 1 else ''
            art += f'<img{cls} src="fig/{os.path.basename(f["file"])}" alt="{alt}">'
        ch = ' · '.join(x for x in [f'Topic {n}', part_label(c, t), t.get('lecture', '')] if x)
        S.append({'tn': n, 'ch': ch, 'title': t['title'], 'nav': f"{n} · {t['nav']}", 'lines': [[s, x] for s, x, _ in sc],
                  'cards': cards, 'art': art,
                  'anim': {'bg': 'classroom', 'cast': {'prof': HOME['prof'], 'maya': [700, -1], 'leo': [760, -1], 'sam': [800, -1]}, 'beats': beats}})
        LINES.append([[s, speak(c, x)] + ([o['think']] if o.get('think') else []) for s, x, o in sc])
    js.append('var S=' + json.dumps(S, ensure_ascii=False) + ';')
    return '\n'.join(js) + '\n', S, LINES

PEOPLE = {'cast': {k: {'js': f'people/{k}.js', 'moves': m} for k, m in
                   dict(prof='moves-f', maya='sit-f', leo='sit-m', sam='sit-m', d1='sit-f', d2='sit-m', d3='sit-f').items()},   # d1–d3: classmates
          'moves': {k: f'people/{k}.js' for k in ('moves-f', 'sit-f', 'sit-m')}}
ROOM = {'js': 'room/room.js', 'light': 'room/light.webp'}
FONT = [['vendor/marker.woff2', 'U+0000-00FF,U+2010-2027,U+2212'], ['vendor/marker-ext.woff2', 'U+0100-02FF,U+1E00-1EFF']]
CAMS = {'wide', 'class', 'board', 'graph', 'screen', 'props', 'plot', 'space', 'over', 'prof', 'maya', 'leo', 'sam'}

def glb_js(src, name):
    """A model as a .js file the page can load (artifacts don't serve .glb): textures it names are embedded first."""
    import struct
    b = open(src, 'rb').read()
    jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl]); rest = b[20 + jl:]
    binc = b''
    if len(rest) >= 8 and rest[4:8] == b'BIN\0': binc = rest[8:8 + struct.unpack('<I', rest[:4])[0]]
    for im in j.get('images', []):
        if im.get('uri') and not im['uri'].startswith('data:'):
            data = open(os.path.join(os.path.dirname(src), im['uri']), 'rb').read()
            binc += b'\0' * (-len(binc) % 4)
            j.setdefault('bufferViews', []).append({'buffer': 0, 'byteOffset': len(binc), 'byteLength': len(data)})
            binc += data
            im.clear(); im.update({'bufferView': len(j['bufferViews']) - 1, 'mimeType': 'image/png'})
    binc += b'\0' * (-len(binc) % 4)
    if j.get('buffers'): j['buffers'][0]['byteLength'] = len(binc)
    else: j['buffers'] = [{'byteLength': len(binc)}]
    js_ = json.dumps(j, separators=(',', ':')).encode(); js_ += b' ' * (-len(js_) % 4)
    glb = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js_) + 8 + len(binc)) + struct.pack('<I', len(js_)) + b'JSON' + js_ + struct.pack('<I', len(binc)) + b'BIN\0' + binc
    return f'(window.__GLB=window.__GLB||{{}})[{json.dumps(name)}]="{base64.b64encode(glb).decode()}";\n'

def plot_points(p):
    """Turn curve formulas into points (in x), so the page never evaluates code."""
    out = dict(p); X = p.get('x', [0, 1, '']); Y = p.get('y', [0, 1, ''])
    curves = []
    for cv in p.get('curves', []):
        cv = dict(cv)
        if 'f' in cv:
            lo, hi = cv.get('from', X[0]), cv.get('to', X[1]); pts = []
            for i in range(41):
                x = lo + (hi - lo) * i / 40
                y = ev(cv['f'], {'x': x, **p.get('vars', {})})
                if Y[0] - 1e-9 <= y <= Y[1] + 1e-9: pts.append([round(x, 4), round(y, 4)])
            cv['pts'] = pts; cv.pop('f')
        curves.append(cv)
    out['curves'] = curves; out.pop('vars', None)
    return out

def envelope(mp3):
    """Loudness 25 times a second (0–255) for lip-sync."""
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', mp3, '-f', 's16le', '-ac', '1', '-ar', '8000', '-'], capture_output=True, check=True).stdout
    import numpy as np
    a = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768
    n = len(a) // 320
    if not n: return ''
    rms = np.sqrt((a[:n * 320].reshape(n, 320) ** 2).mean(axis=1))
    v = np.clip(rms / (np.percentile(rms, 95) + 1e-6), 0, 1)
    return base64.b64encode((v * 255).astype(np.uint8).tobytes()).decode()

def board_graph(g):
    """A graph for the whiteboard: numbers worked out here, so the page only draws."""
    return resolve(g, {}) if g else None

def episode3d(c):
    """Beats for the 3D stage: who speaks, the whiteboard and its graph, raised hands, camera, gestures, wall screen."""
    S, LINES = [], []
    for t in [t for t in c['topics'] if t.get('video')]:
        n, sc = t['n'], [l if len(l) == 3 else [l[0], l[1], {}] for l in t['video']]
        board, beats, at, recent, ex_seen, in_space, graph_on, plot_on = [], [], {'big': 0}, [], False, False, False, False
        nfig = len(t['figures'][:2])
        for k, (spk, text, o) in enumerate(sc):
            actor = WHO[spk]; b = {'sp': actor}
            changed = 'b' in o or 'ba' in o
            if changed:
                board = list(o['b']) if 'b' in o else board + list(o['ba'])
                b['board'] = board[:7]
            if o.get('rb'):
                b['rb'] = f"Topic {n} · {RB[o['rb']]}"
                at.setdefault(o['rb'], k)
            if o.get('rb') == 'rules' and nfig: b['screen'] = 0        # until then the wall screen shows the title, not the answer
            for cd in ([o['card']] if isinstance(o.get('card'), str) else o.get('card', [])): at[cd] = k
            first_ex = o.get('rb') == 'ex' and not ex_seen
            if first_ex:
                ex_seen = True
                if nfig > 1: b['screen'] = 1
            want = bool(o['space']) if 'space' in o else True if o.get('rb') == 'ex' and c.get('void') else False if o.get('rb') in ('trap', 'big', 'rules') else in_space
            if o.get('plot') and 'space' not in o: want = True      # a 3D graph opens the void space around it…
            elif in_space and 'plot' not in o and 'space' not in o and changed: want = False   # …and the next thing on the board closes it
            if want != in_space:
                b['space'] = want; in_space = want
                if not want:
                    for k_ in ('plot', 'show', 'bars'):
                        if k_ not in o: b[k_] = None
            if 'plot' in o: b['plot'] = plot_points(o['plot']) if o['plot'] else None
            if 'show' in o: b['show'] = o['show']
            g = {'bars': o['bars'], 'y': o.get('bars_y', '')} if o.get('bars') and not in_space else o.get('graph')
            if o.get('bars') and in_space: b['bars'] = o['bars']
            if g: b['graph'] = board_graph(g); graph_on = True
            elif graph_on and ('graph' in o or 'bars' in o or 'b' in o): b['graph'] = None; graph_on = False   # a fresh board clears the graph
            if o.get('hand'): b['hand'] = True if o['hand'] is True else [WHO.get(x, x) for x in o['hand']]
            if o.get('big'): b['big'] = o['big']
            plot_on = bool(o['plot']) if 'plot' in o else plot_on and in_space
            if o.get('cam') in CAMS: cam = o['cam']
            elif k == 0: cam = 'wide'
            elif o.get('plot') or in_space and plot_on: cam = 'plot'   # stay on the 3D graph while they talk about it
            elif g and not want: cam = 'graph'
            elif 'space' in b: cam = 'space' if want else 'wide'
            elif g: cam = 'graph'
            elif o.get('show'): cam = 'props'
            elif changed: cam = 'board'
            elif first_ex and nfig: cam = 'screen'
            elif o.get('hand') is True: cam = actor
            elif o.get('think'): cam = 'class'
            elif spk != 'N': cam = actor
            elif sc[k - 1][0] != 'N' and recent[-1:] != ['over'] and k % 2: cam = 'over'      # answering a student: over the shoulder
            elif len(recent) >= 3 and not {'wide', 'class'} & set(recent[-3:]): cam = 'wide' if k % 2 else 'class'
            else: cam = 'prof'
            recent.append(cam); b['cam'] = cam
            emo = o.get('emo') or ('?' if spk != 'N' and text.rstrip().endswith('?') else None)
            if emo: b['emo'] = {actor: emo}
            if o.get('act'): b['act'] = {actor: o['act']}
            beats.append([k, b])
        if n == c['topics'][-1]['n']: beats[-1][1].setdefault('act', {})['prof'] = 'wave'
        S.append({'tn': n, 'beats': beats, 'at': at, 'sc': sc, 't': t,
                  'screens': [f'fig/{os.path.basename(f["file"])}' for f in t['figures'][:2]]})
        LINES.append([[s, speak(c, x)] + ([o['think']] if o.get('think') else []) for s, x, o in sc])
    return S, LINES

def scene_meta(c, t, sc, at, anim):
    last = len(sc) - 1
    n = t['n']
    fs = [strip(f) for f in t.get('formulas', []) if strip(f)]
    ex = t.get('example', {})
    ans = ex.get('answer_card') or strip(ex.get('answer', ''))
    cards = [{'at': 0, 'h': 'Big idea', 't': esc(strip(t['big']))},
             {'at': at.get('rules', min(1, last)), 'h': 'Key formula' if fs else 'Key rule',
              't': esc(' · '.join(fs) if fs else strip(t['rules'][0])), 'c': ''}]
    if ans: cards.append({'at': at.get('answer', last), 'h': 'Worked example', 't': esc(ans), 'c': 'sea'})
    if t.get('traps'): cards.append({'at': at.get('trap', last), 'h': 'Exam trap', 't': esc(strip(t['traps'][0])), 'c': 'brick'})
    art = t.get('art_html', '')
    for i, f in enumerate(t['figures'][:2]):
        alt = esc(strip(f.get('caption') or t['title']))
        cls = f' class="rv" data-at="{at.get("ex", last)}"' if i == 1 else ''
        art += f'<img{cls} src="fig/{os.path.basename(f["file"])}" alt="{alt}">'
    ch = ' · '.join(x for x in [f'Topic {n}', part_label(c, t), t.get('lecture', '')] if x)
    return {'tn': n, 'ch': ch, 'title': t['title'], 'nav': f"{n} · {t['nav']}", 'lines': [[s, x] for s, x, _ in sc],
            'cards': cards, 'art': art, 'anim': anim}

def voices(LINES, work, jobs, force, silent, vconf=None):
    cache = os.path.join(work, 'tts_cache'); os.makedirs(cache, exist_ok=True)
    if silent:
        cues = []
        for sc in LINES:   # estimated from the words, at an easy teaching pace
            t, cu = 0.4, []
            for ln in sc:
                d = len(ln[1].split()) * 0.36 + 0.3 * len(re.findall(r'[.!?]', ln[1])) + 0.15 * len(re.findall(r'[,;:]', ln[1]))
                cu.append([round(t, 2), round(t + d, 2)]); t += d + 0.3 + (ln[2] if len(ln) > 2 else 0)
            cues.append(cu)
        files = []
        for i, sc in enumerate(LINES):
            secs = round(cues[i][-1][1] + (sc[-1][2] if len(sc[-1]) > 2 else 0) + 1); f = os.path.join(work, f'silent{secs}.mp3')
            if not os.path.exists(f):
                subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=24000:cl=mono',
                                '-t', str(secs), '-b:a', '8k', f], check=True)
            files.append(f)
        return files, cues
    tag = json.dumps(vconf or {}, sort_keys=True) + '|v2'  # voices + audio finishing are part of the cache key
    keys = [hashlib.sha1((json.dumps(sc, ensure_ascii=False) + tag).encode()).hexdigest()[:16] for sc in LINES]
    todo = [i for i, k in enumerate(keys) if i in force or not (os.path.exists(f'{cache}/{k}.mp3') and os.path.exists(f'{cache}/{k}.json'))]
    tts = os.environ.get('TTS_DIR', os.path.expanduser('~/tts'))
    if todo and not os.path.exists(os.path.join(tts, 'kokoro-v1.0.onnx')):
        die(f'voice engine not found in {tts}: run  bash {KIT}/setup_tts.sh  first (or use --silent)')
    if todo:
        jobs = max(1, min(jobs, len(todo)))
        chunks = [todo[j::jobs] for j in range(jobs)]
        procs = []
        print(f'recording {len(todo)} scene(s) in {jobs} parallel job(s); {len(LINES) - len(todo)} from cache', flush=True)
        for j, ch in enumerate(chunks):
            d = os.path.join(work, f'job{j}'); shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
            json.dump([LINES[i] for i in ch], open(f'{d}/lines.json', 'w'), ensure_ascii=False)
            log = open(f'{d}/log.txt', 'w')
            envv = dict(os.environ, VOICES=json.dumps(vconf or {}))
            procs.append((subprocess.Popen([sys.executable, '-I', os.path.join(KIT, 'synth.py'), f'{d}/lines.json', f'{d}/audio', f'{d}/cues.json'],
                                           stdout=log, stderr=subprocess.STDOUT, env=envv), d, ch))
        t0 = time.time()
        for p, d, ch in procs:
            if p.wait() != 0: die(f'voice job failed; see {d}/log.txt')
            cues = json.load(open(f'{d}/cues.json'))
            for j, i in enumerate(ch):
                shutil.copy(f'{d}/audio/s{j}.mp3', f'{cache}/{keys[i]}.mp3')
                json.dump(cues[j], open(f'{cache}/{keys[i]}.json', 'w'))
            shutil.rmtree(d, ignore_errors=True)
        print(f'voices done in {time.time() - t0:.0f} s', flush=True)
    return [f'{cache}/{k}.mp3' for k in keys], [json.load(open(f'{cache}/{k}.json')) for k in keys]

def main():
    a = sys.argv[1:]
    flags = {x for x in a if x.startswith('--')}
    silent = '--silent' in a
    jobs = int(a[a.index('--jobs') + 1]) if '--jobs' in a else (os.cpu_count() or 2)
    only = [int(x) for x in a[a.index('--only') + 1].split(',')] if '--only' in a else []
    pos = [x for i, x in enumerate(a) if not x.startswith('--') and (i == 0 or a[i - 1] not in ('--jobs', '--only', '--style', '--topics'))]
    if len(pos) != 2: sys.exit(__doc__)
    style = a[a.index('--style') + 1] if '--style' in a else '3d'
    if style not in ('2d', '3d'): die('--style must be 2d or 3d')
    c, out = load(pos[0]), os.path.abspath(pos[1])
    if '--topics' in a:
        keep = {int(x) for x in a[a.index('--topics') + 1].split(',')}
        c['topics'] = [t for t in c['topics'] if t['n'] in keep]
    work = out.rstrip('/') + '_work'; os.makedirs(work, exist_ok=True)
    if style == '3d':
        S3, LINES = episode3d(c)
        MAN = json.load(open(os.path.join(KIT, 'assets', 'manifest.json')))
        used = sorted({it['m'] for x in S3 for _, bt in x['beats'] for it in (bt.get('show') or [])})
        for m in used:
            if m not in MAN: die(f'unknown model "{m}" (see scripts/video_kit/assets/manifest.json)')
        S = [scene_meta(c, x['t'], x['sc'], x['at'], {'screens': x['screens'], 'title': x['t']['title'], 'beats': x['beats'], 'assets': 'assets/',
                                                       'models': {m: dict(MAN[m], js=f'assets/{m}.js') for m in used}, 'people': PEOPLE, 'room': ROOM, 'font': FONT}) for x in S3]
        ep = None  # written after the voices, with lip-sync data
    else:
        ep, S, LINES = episode(c)
    if not S: die('no topic has a video script')
    for i, sc_ in enumerate(S):   # what the voice says where it differs from the caption, and the "your turn" pauses
        say = {k: ln[1] for k, ln in enumerate(LINES[i]) if ln[1] != sc_['lines'][k][1]}
        think = {k: ln[2] for k, ln in enumerate(LINES[i]) if len(ln) > 2}
        if say: sc_['say'] = say
        if think: sc_['think'] = think
    if ep is not None: ep = re.sub(r'var S=.*;\n$', lambda m: 'var S=' + json.dumps(S, ensure_ascii=False) + ';\n', ep, flags=re.S)
    if ep is not None:
        with open(f'{work}/EPISODE.js', 'w', encoding='utf8') as f: f.write(ep)
    if style == '2d':
        r = subprocess.run(['node', os.path.join(KIT, 'check.js'), f'{work}/EPISODE.js'], capture_output=True, text=True)
        if r.returncode != 0 or not re.search(r'errors 0\b', r.stdout):
            die('episode check failed:\n' + r.stdout + r.stderr)
    force = {i for i, s in enumerate(S) if s['tn'] in only}
    audio, cues = voices(LINES, work, jobs, force, silent, c.get('voices'))
    if style == '3d':
        for i, sc_ in enumerate(S):
            if not silent:
                ef = audio[i][:-4] + '.env'
                if not os.path.exists(ef): open(ef, 'w').write(envelope(audio[i]))
                sc_['anim']['env'] = open(ef).read()
        ep = 'var S=' + json.dumps(S, ensure_ascii=False) + ';\n'
    # assemble
    shutil.rmtree(out, ignore_errors=True); os.makedirs(f'{out}/audio'); os.makedirs(f'{out}/fig')
    tpl = open(os.path.join(KIT, 'player.html'), encoding='utf8').read()
    eng = open(os.path.join(KIT, 'engine3d.js' if style == '3d' else 'engine.js'), encoding='utf8').read()
    if style == '3d':
        eng = open(os.path.join(KIT, 'people.js'), encoding='utf8').read() + '\n' + eng
        i = tpl.rfind('<script>', 0, tpl.index('@@ANIM@@'))
        tpl = tpl[:i] + '<script src="vendor/three.min.js"></script>\n<script src="vendor/gltf-loader.js"></script>\n' + tpl[i:]
        if 'vendor/three.min.js' not in tpl: die('could not add three.js to the player')
    names = {'hub': 'Study hub', 'study': 'Practice tests &amp; flashcards', 'infographics': 'Topic infographics', 'doc': 'Practice problems explained'}
    links = ''.join(f'<a href="{esc(link(c, k))}">{v}</a>' for k, v in names.items() if link(c, k))
    title = title_of(c)
    mins = round(sum(sc[-1][1] for sc in cues) / 60)
    search = (f'A narrated, animated video player for {c["course"].get("name") or c["course"]["code"]} exam review: {len(S)} narrated 3D lessons, '
              'one per topic, where a teacher answers a class of students at their desks and works examples and graphs on a whiteboard, with captions and study cards. '
              'Also called an explainer video series or animated study podcast.')
    rep = {'@@TITLE@@': esc(f'{title}: topic videos'), '@@SEARCH@@': esc(search[:590]),
           '@@SUB@@': esc(f'{len(S)} topic{"" if len(S) == 1 else "s"} · about {mins} minutes · 3D lessons'),
           '@@LINKS@@': links, '@@ANIM@@': eng, '@@EPISODE@@': ep, '@@CUES@@': json.dumps(cues), '@@AUDIODIR@@': 'audio', '@@SILENT@@': 'true' if silent else 'false'}
    for k, v in rep.items():
        if k not in tpl: die(f'player template lost {k}')
        tpl = tpl.replace(k, v)
    tpl = tpl.replace('@@H1@@', esc(f'{title}: the videos'))
    with open(f'{out}/index.html', 'w', encoding='utf8') as f: f.write(tpl)
    for i, src in enumerate(audio): shutil.copy(src, f'{out}/audio/s{i}.mp3')
    if style == '3d':
        os.makedirs(f'{out}/vendor')
        os.makedirs(f'{out}/people')
        for f in list(PEOPLE['cast']) + list(PEOPLE['moves']):
            open(f'{out}/people/{f}.js', 'w').write(glb_js(os.path.join(KIT, 'people', f'{f}.glb'), f))
        os.makedirs(f'{out}/room'); open(f'{out}/room/room.js', 'w').write(glb_js(os.path.join(KIT, 'room', 'room.glb'), 'room')); shutil.copy(os.path.join(KIT, 'room', 'light.webp'), f'{out}/room/light.webp')
        for f in ('three.min.js', 'gltf-loader.js', 'marker.woff2', 'marker-ext.woff2'): shutil.copy(os.path.join(KIT, 'vendor', f), f'{out}/vendor/{f}')
        for sc_ in S:
            for m, spec in sc_['anim'].get('models', {}).items():
                os.makedirs(f'{out}/assets', exist_ok=True)
                if not os.path.exists(f'{out}/assets/{m}.js'):
                    open(f'{out}/assets/{m}.js', 'w').write(glb_js(os.path.join(KIT, 'assets', spec['file']), m))
    for t in c['topics']:
        for f in t['figures'][:2]:
            shutil.copy(fig_path(c, f), f'{out}/fig/{os.path.basename(f["file"])}')
    files = [{'as': os.path.relpath(os.path.join(r_, f), out), 'path': os.path.join(r_, f)} for r_, _, fs in os.walk(out) for f in sorted(fs)]
    json.dump(files, open(f'{work}/publish_files.json', 'w'), indent=0)
    print(f'video page ({style}): {out}/index.html · {len(S)} scenes · {mins} min{" (silent preview)" if silent else ""} · '
          f'{len(files)} files to publish (list in {work}/publish_files.json)')

if __name__ == '__main__':
    main()
