"""Shared helpers: load course.json, strip/escape text, resolve paths."""
import html, json, os, re, sys

SKILL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEMPLATES = os.path.join(SKILL, 'templates')
KIT = os.path.join(SKILL, 'scripts', 'video_kit')

def load(path):
    path = os.path.abspath(path)
    with open(path, encoding='utf8') as f:
        c = json.load(f)
    c['_dir'] = os.path.dirname(path)
    c.setdefault('parts', {})
    c.setdefault('links', {})
    c.setdefault('speak', {})
    for t in c['topics']:
        t.setdefault('figures', [])
        t.setdefault('links', {})
        t.setdefault('short', t['title'])
        t.setdefault('nav', t['short'])
    pe = c.setdefault('practice_exam', {}); pe.setdefault('questions', [])
    if not pe['questions'] and pe.get('file'):   # a long practice exam can live in its own file next to course.json
        with open(os.path.join(c['_dir'], pe['file']), encoding='utf8') as f: pe['questions'] = json.load(f)
    return c

def exam_items(c):
    """The combined test: every question on the practice exam, in its order. Without one, every topic question."""
    qs = c['practice_exam']['questions']
    return [(q['topic'], q, q.get('src') or f'Q{i + 1}') for i, q in enumerate(qs)] if qs else [(t['n'], q, '') for t in c['topics'] for q in t['quiz']]

def exam_name(c):
    return c['practice_exam'].get('name') or f"Full practice {c['exam'].get('name', 'exam').lower()}"

def strip(s):
    """Plain text from a field that may hold simple inline HTML."""
    s = re.sub(r'<sub>(.*?)</sub>', r'\1', str(s))
    s = re.sub(r'<sup>(.*?)</sup>', r'^\1', s)
    s = re.sub(r'<[^>]+>', '', s)
    return re.sub(r'\s+', ' ', html.unescape(s)).strip()

def esc(s):
    return html.escape(str(s), quote=True)

def part_name(c, t):
    p = str(t.get('part', ''))
    return c['parts'].get(p, '')

def part_label(c, t):
    p = str(t.get('part', ''))
    name = c['parts'].get(p)
    return f'Part {p} · {name}' if name else ''

def title_of(c):
    return c['exam'].get('title') or f"{c['course']['code']} {c['exam'].get('name', 'exam').lower()}"

def link(c, key):
    u = c['links'].get(key)
    return u if u and u.startswith('https://') else None

def topic_link(c, t, key, base_key):
    """A topic's own link (absolute, or '#fragment' appended to a course link)."""
    u = t['links'].get(key)
    base = link(c, base_key)
    if not u:
        return None
    if u.startswith('#'):
        return base + u if base else None
    return u if u.startswith('https://') else None

def fig_path(c, f):
    return os.path.join(c['_dir'], f['file'])

def json_for_script(obj):
    return json.dumps(obj, ensure_ascii=False).replace('</', '<\\/')

def die(msg):
    print('error:', msg, file=sys.stderr)
    sys.exit(1)
