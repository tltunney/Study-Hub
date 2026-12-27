"""Build the classroom and light it once, so phones only have to show the result.

  pip install bpy pillow numpy
  python3 classroom.py OUT_DIR [--size 2048] [--samples 256]

  python3 finish_light.py OUT_DIR                              light.npy -> light.webp (the light in the room)
  node shrink_room.mjs OUT_DIR/room_raw.glb OUT_DIR/room.glb   (npm: @gltf-transform/core extensions functions, sharp)
  then copy light.webp and room.glb into room/

The light (sun through the windows, ceiling panels, every bounce between walls, floor and desks) is traced with
Blender Cycles. About 30 minutes on 2 cores at the defaults; use --size 512 --samples 24 while changing things.
Units are metres, y up, the board on the wall at z = -1.5, students facing -z. Seats: see SEATS."""
import bpy, bmesh, math, os, random, sys
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image, ImageDraw, ImageFilter, ImageFont
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True)
arg = lambda k, d: int(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else d
SIZE, SAMPLES = arg('--size', 2048), arg('--samples', 256)
X, Z0, Z1, H = 4.2, -1.5, 6.6, 2.9
COLS, ROWS = [-2.25, -.75, .75, 2.25], [1.96, 3.41, 4.86]       # hips of a seated person; the desk is in front of them
rng = random.Random(4); nrg = np.random.default_rng(4)
bpy.ops.wm.read_factory_settings(use_empty=True); scn = bpy.context.scene

# ---------- small tiling textures ----------
def noise(n, sig, amp):
    a = nrg.normal(0, 1, (n, n)); f = np.fft.fft2(a); k = np.fft.fftfreq(n); kx, ky = np.meshgrid(k, k)
    s = sig if isinstance(sig, tuple) else (sig, sig)
    a = np.real(np.fft.ifft2(f * np.exp(-2 * (np.pi ** 2) * ((kx * s[0]) ** 2 + (ky * s[1]) ** 2)))); return a / a.std() * amp
def save(a, name): Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(f'{OUT}/{name}.png'); return f'{OUT}/{name}.png'
def wood(n, base, planks, name, grain=9, gap=True):
    a = np.ones((n, n, 3)) * np.array(base); w = n // planks
    g = noise(n, (70, 1.1), grain) + noise(n, (160, 5), grain * .8) + noise(n, 1.2, 2)
    a += g[..., None] * np.array([1, .86, .66])
    for i in range(planks):
        a[i * w:(i + 1) * w] += rng.uniform(-9, 9) * np.array([1, .9, .75])
        if gap:
            a[i * w:i * w + 2] *= .72
            for j in range(2): x = int((i * .37 + j * .5) % 1 * n); a[i * w:(i + 1) * w, x:x + 2] *= .74
    return save(a, name)
def flat(n, base, amp, name, sig=1.0): return save(np.ones((n, n, 3)) * np.array(base) + noise(n, sig, amp)[..., None], name)
def ceiling():
    a = np.ones((512, 512, 3)) * np.array([238, 237, 232]) + noise(512, 1.4, 5)[..., None]
    d = nrg.random((512, 512)) > .985; a[d] -= 34; a[:7] = [205, 205, 202]; a[:, :7] = [205, 205, 202]; a[7:9] *= .9; a[:, 7:9] *= .9; return save(a, 'ceil')
def outside():
    w, h = 1024, 512; y = np.linspace(0, 1, h)[:, None, None]
    a = np.ones((h, w, 3)) * (np.array([150, 196, 238]) * (1 - y) + np.array([232, 241, 247]) * y); im = Image.fromarray(a.astype(np.uint8)); d = ImageDraw.Draw(im)
    for i in range(16): x, yy = rng.randrange(w), rng.randrange(30, 170); d.ellipse([x, yy, x + rng.randrange(90, 240), yy + 34], fill=(250, 252, 254))
    for i in range(9): x = i * 125 + rng.randrange(-30, 30); d.rectangle([x, 250 + rng.randrange(40), x + 96, 400], fill=(196 + rng.randrange(20), 178 + rng.randrange(20), 160))
    for i in range(70): x, r = rng.randrange(-20, w), rng.randrange(26, 62); g = rng.randrange(88, 142); d.ellipse([x, 330 + rng.randrange(40) - r, x + 2 * r, 340 + r], fill=(g - 34, g + 14, g - 46))
    d.rectangle([0, 410, w, h], fill=(124, 158, 88)); im.filter(ImageFilter.GaussianBlur(7)).save(f'{OUT}/sky.png'); return f'{OUT}/sky.png'
def font(sz):
    for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'):
        if os.path.exists(f): return ImageFont.truetype(f, sz)
    return ImageFont.load_default(sz)
def posters():
    im = Image.new('RGB', (1024, 512), '#f7f3ea'); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 339, 511], fill='#17335c')
    for i, t in enumerate(['SHOW', 'YOUR', 'WORK']): d.text((34, 60 + i * 84), t, font=font(76), fill='#ffffff' if i < 2 else '#ffc14d')
    d.line([(36, 440), (120, 400), (190, 420), (300, 350)], fill='#8fc1ff', width=8)
    d.rectangle([341, 0, 681, 511], fill='#f7f3ea'); d.text((372, 40), 'Good', font=font(50), fill='#1f2937'); d.text((372, 98), 'questions', font=font(50), fill='#1f2937')
    for i, t in enumerate(['Why does that work?', 'What if it changes?', 'Where did that', 'number come from?', 'How do I know which', 'rule to use?']): d.text((372, 190 + i * 46), t, font=font(25), fill=['#1d4ed8', '#b45309', '#15803d', '#15803d', '#b42318', '#b42318'][i])
    d.rectangle([683, 0, 1023, 511], fill='#e6efe6'); d.line([(730, 440), (730, 70)], fill='#1f2937', width=6); d.line([(730, 440), (980, 440)], fill='#1f2937', width=6)
    P = [(730 + i * 6, 440 - 330 * (1 - math.exp(-i / 14))) for i in range(41)]; d.line(P, fill='#15803d', width=9); d.line([(730, 400), (976, 130)], fill='#c2410c', width=9)
    im.save(f'{OUT}/posters.png'); return f'{OUT}/posters.png'

M = {}
def mat(name, color=(200, 200, 200), img=None, tile=1.0, glow=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); lin = [((c / 255 + .055) / 1.055) ** 2.4 if c > 10 else c / 255 / 12.92 for c in color]
    if glow: b = nt.nodes.new('ShaderNodeEmission'); b.inputs['Strength'].default_value = glow; slot = b.inputs['Color']
    else: b = nt.nodes.new('ShaderNodeBsdfPrincipled'); b.inputs['Roughness'].default_value = .7; b.inputs['Specular IOR Level'].default_value = 0; slot = b.inputs['Base Color']
    slot.default_value = (*lin, 1)
    if img:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(img); uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'UVMap'
        nt.links.new(uv.outputs[0], t.inputs[0]); nt.links.new(t.outputs[0], slot)
    nt.links.new(b.outputs[0], out.inputs[0]); M[name] = (m, tile); return m
mat('floor', img=wood(1024, (176, 142, 104), 8, 'floor'), tile=1.6); mat('wall', img=flat(256, (232, 227, 216), 2.2, 'wall'), tile=1.2); mat('front', img=flat(256, (214, 221, 224), 2.0, 'front'), tile=1.2)
mat('ceil', img=ceiling(), tile=.6); mat('desk', img=wood(512, (214, 184, 142), 1, 'desk', 7, False), tile=.9); mat('door', img=wood(512, (150, 104, 66), 1, 'door', 10, False), tile=1.0)
mat('cork', img=flat(256, (190, 148, 98), 17, 'cork', .8), tile=.5); mat('sky', img=outside(), glow=1); mat('lamp', (255, 252, 244), glow=1); mat('posters', img=posters())
for n, c in dict(trim=(243, 241, 235), steel=(150, 156, 164), dark=(38, 41, 47), chair=(44, 92, 140), chair2=(58, 62, 70), paper=(250, 248, 242), leaf=(64, 122, 66), pot=(196, 108, 70), red=(178, 54, 46), blue=(38, 84, 168), gold=(222, 166, 48),
                 green=(48, 122, 84), plum=(112, 62, 128), rug=(98, 116, 134)).items(): mat(n, c)

# ---------- geometry (three.js axes: x right, y up, z towards the back) ----------
parts = []
def V(x, y, z): return Vector((x, -z, y))
def add(bm, m, uv=None, rot=None, at=None):
    if rot or at: bm.transform((Matrix.Translation(V(*at)) if at else Matrix()) @ (Matrix.Rotation(rot, 4, 'Z') if rot else Matrix()))
    me = bpy.data.meshes.new(m); L = bm.loops.layers.uv.new('UVMap'); t = M[m][1]; bm.normal_update()
    for f in bm.faces:
        n = f.normal; ax = max(range(3), key=lambda i: abs(n[i]))
        for l in f.loops:
            c = l.vert.co; l[L].uv = uv(c) if uv else ((c.x / t, c.y / t) if ax == 2 else (c.x / t, c.z / t) if ax == 1 else (c.y / t, c.z / t))
    bm.to_mesh(me); bm.free(); me.materials.append(M[m][0]); o = bpy.data.objects.new(m, me); scn.collection.objects.link(o); parts.append(o); return o
def box(m, x, y, z, w, h, d, bev=.006, rot=0, tilt=0, **k):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bm.transform(Matrix.Diagonal((w, d, h, 1)))
    if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bev, .45 * min(w, h, d)), segments=2, affect='EDGES', profile=.5)
    if tilt: bm.transform(Matrix.Rotation(tilt, 4, 'X'))
    return add(bm, m, rot=rot, at=(x, y, z), **k)
def cyl(m, x, y, z, r, h, r2=None, seg=20, axis='y', **k):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    if axis == 'x': bm.transform(Matrix.Rotation(math.pi / 2, 4, 'Y'))
    if axis == 'z': bm.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
    return add(bm, m, at=(x, y, z), **k)
def quad(m, p, uv=None):
    bm = bmesh.new(); vs = [bm.verts.new(V(*q)) for q in p]; bm.faces.new(vs)
    if not uv: return add(bm, m)
    me = {tuple(round(c, 4) for c in v.co): u for v, u in zip(vs, uv)}; return add(bm, m, uv=lambda c: me[tuple(round(a, 4) for a in c)])
def tube(m, pts, r=.011, seg=8):
    for a, b in zip(pts, pts[1:]):
        A, B = V(*a), V(*b); d = B - A; bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=d.length + r)
        bm.transform(Matrix.Translation((A + B) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()); add(bm, m)
def shell(m, prof, w, x, z, face=1, thick=.012, bend=.05):
    """A moulded seat or back: a profile in (z, y) swept across x with a slight bowl."""
    n = 10; bm = bmesh.new(); g = []
    for i in range(n + 1):
        u = i / n * 2 - 1; row = []
        for j, (pz, py) in enumerate(prof): row.append(bm.verts.new(V(x + u * w / 2 * (1 - .06 * abs(j / (len(prof) - 1) * 2 - 1) ** 4), py + bend * .5 * u ** 4, z + face * (pz - (bend * u * u if py > .5 else 0)))))
        g.append(row)
    for i in range(n):
        for j in range(len(prof) - 1): bm.faces.new([g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick); o = add(bm, m)
    for p in o.data.polygons: p.use_smooth = True

# shell of the room, with real window openings in the left wall
quad('floor', [(-X, 0, Z1), (X, 0, Z1), (X, 0, Z0), (-X, 0, Z0)]); quad('ceil', [(-X, H, Z0), (X, H, Z0), (X, H, Z1), (-X, H, Z1)])
quad('front', [(-X, 0, Z0), (X, 0, Z0), (X, H, Z0), (-X, H, Z0)]); quad('wall', [(X, 0, Z1), (-X, 0, Z1), (-X, H, Z1), (X, H, Z1)]); quad('wall', [(X, 0, Z0), (X, 0, Z1), (X, H, Z1), (X, H, Z0)])
WY0, WY1, WIN = .95, 2.45, [(-.35, 1.35), (1.75, 3.45), (3.85, 5.55)]
wl = lambda y0, y1, z0, z1: quad('wall', [(-X, y0, z1), (-X, y0, z0), (-X, y1, z0), (-X, y1, z1)])
wl(0, WY0, Z0, Z1); wl(WY1, H, Z0, Z1); e = [Z0] + [v for w in WIN for v in w] + [Z1]
for a, b in zip(e[::2], e[1::2]): wl(WY0, WY1, a, b)
for a, b in WIN:
    for y in (WY0, WY1): box('trim', -X - .06, y, (a + b) / 2, .16, .05, b - a + .1)
    for z in (a, b, (a + b) / 2): box('trim', -X - .07, (WY0 + WY1) / 2, z, .07, WY1 - WY0, .05)
    box('trim', -X + .05, WY0 - .01, (a + b) / 2, .2, .035, b - a + .16)
    for i in range(7): box('trim', -X + .035, WY1 - .05 - i * .045, (a + b) / 2, .05, .004, b - a - .02, bev=0, tilt=0)
quad('sky', [(-X - 1.6, -.2, 8.5), (-X - 1.6, -.2, -3.5), (-X - 1.6, 3.6, -3.5), (-X - 1.6, 3.6, 8.5)], [(0, 0), (1, 0), (1, 1), (0, 1)])
for z, w in ((Z0 + .008, 2 * X), (Z1 - .008, 2 * X)): box('trim', 0, .05, z, w, .1, .016, bev=.003)
for x in (-X + .008, X - .008): box('trim', x, .05, (Z0 + Z1) / 2, .016, .1, Z1 - Z0, bev=.003)
LAMPS = [(x, z) for x in (-2.1, .0, 2.1) for z in (.3, 2.7, 5.1)]
for x, z in LAMPS: box('trim', x, H - .012, z, .66, .024, 1.26); quad('lamp', [(x - .29, H - .026, z - .59), (x + .29, H - .026, z - .59), (x + .29, H - .026, z + .59), (x - .29, H - .026, z + .59)])
# front wall: whiteboard frame and tray, TV, clock. (The board and screen surfaces are drawn live.)
bx, by, bw, bh = -.55, 1.72, 3.2, 1.64
for y, h in ((by + bh / 2 + .02, .04), (by - bh / 2 - .02, .04)): box('steel', bx, y, Z0 + .02, bw + .08, h, .04)
for x in (bx - bw / 2 - .02, bx + bw / 2 + .02): box('steel', x, by, Z0 + .02, .04, bh + .08, .04)
box('steel', bx, by - bh / 2 - .05, Z0 + .055, 1.5, .018, .09)
for i, c in enumerate(['blue', 'red', 'green', 'dark']): cyl(c, bx - .5 + i * .17, by - bh / 2 - .03, Z0 + .06, .009, .13, axis='x', seg=12)
box('dark', bx + .45, by - bh / 2 - .02, Z0 + .06, .14, .04, .05)
box('dark', 2.55, 1.85, Z0 + .03, 1.98, 1.32, .05, bev=.012)
cyl('dark', -3.3, 2.35, Z0 + .02, .17, .035, axis='z', seg=40); cyl('paper', -3.3, 2.35, Z0 + .03, .152, .03, axis='z', seg=40)
box('dark', -3.3, 2.39, Z0 + .048, .012, .09, .004, bev=0); box('dark', -3.26, 2.35, Z0 + .048, .085, .01, .004, bev=0)
# teacher's desk (front right) with laptop, books, mug
tx, tz = 2.75, -.35
box('desk', tx, .735, tz, 1.5, .03, .7, bev=.008); box('desk', tx, .42, tz - .28, 1.36, .5, .02)
for sx in (-1, 1): box('dark', tx + sx * .68, .36, tz, .04, .72, .6, bev=.004)
def laptop(x, y, z, rot=0): box('steel', x, y + .008, z, .32, .014, .22, rot=rot); box('dark', x + math.sin(rot) * .13, y + .115, z + math.cos(rot) * .13, .32, .21, .01, rot=rot, tilt=math.radians(12))
laptop(tx - .2, .75, tz - .02)
for i, c in enumerate(['green', 'plum', 'gold']): box(c, tx + .42, .768 + i * .036, tz + .05, .24, .034, .17, rot=rng.uniform(-.2, .2))
cyl('red', tx + .1, .8, tz + .22, .04, .095, .042)
# student desks, chairs, and what's on them
def desk(x, zp, k):
    z = zp - .41; box('desk', x, .725, z, .78, .024, .5, bev=.008); box('steel', x, .695, z, .7, .03, .42, bev=.004)
    for s in (-1, 1): tube('steel', [(x + s * .33, .69, z + .16), (x + s * .35, .02, z + .2), (x + s * .35, .02, z - .22), (x + s * .33, .69, z - .16)], .014)
    c = 'chair' if (k % 3) else 'chair2'
    shell(c, [(.24, .435), (.2, .452), (.08, .452), (-.06, .446), (-.16, .455)], .43, x, zp - .06, bend=.02)
    shell(c, [(.0, .56), (.015, .64), (.028, .74), (.05, .84), (.075, .9)], .42, x, zp + .17, bend=.05)
    for s in (-1, 1): tube('steel', [(x + s * .19, .44, zp + .12), (x + s * .2, .01, zp + .2)]); tube('steel', [(x + s * .19, .44, zp - .2), (x + s * .2, .01, zp - .26)]); tube('steel', [(x + s * .17, .44, zp + .1), (x + s * .17, .6, zp + .2), (x + s * .16, .72, zp + .215)])
    box('paper', x - .19, .742, z - .07, .21, .01, .28, rot=.12, bev=.002); cyl('gold', x - .06, .745, z - .08, .0042, .17, axis='x', seg=8)
    if k % 2: box(['blue', 'red', 'green', 'plum'][k % 4], x + .22, .752, z - .1, .19, .03, .25, rot=-.15)
    else: cyl(['steel', 'blue', 'green'][k % 3], x + .28, .84, z - .14, .033, .2, .031); cyl('dark', x + .28, .95, z - .14, .024, .03)
k = 0
for zp in ROWS:
    for x in COLS: desk(x, zp, k); k += 1
# right wall: door, cork board; back wall: shelves, posters; plant by the window
box('trim', X - .02, 1.05, -.55, .06, 2.14, 1.06); box('door', X - .045, 1.03, -.55, .045, 2.04, .92); cyl('steel', X - .1, 1.02, -.18, .012, .12, axis='z', seg=10)
box('desk', X - .02, 1.6, 2.2, .04, 1.1, 1.9); box('cork', X - .045, 1.6, 2.2, .012, 1.0, 1.8, bev=0)
for i in range(11): box(['paper', 'gold', 'paper', 'blue', 'paper', 'red'][i % 6], X - .054, 1.28 + .32 * (i % 3) + rng.uniform(-.03, .03), 1.5 + (i // 3) * .42 + rng.uniform(-.05, .05), .003, .24, .19, bev=0)
def poster(i, a, b, c, d): u0, u1 = i / 3 + .002, (i + 1) / 3 - .002; quad('posters', [a, b, c, d], [(u0, 0), (u1, 0), (u1, 1), (u0, 1)])
poster(2, (X - .012, 1.0, 4.0), (X - .012, 1.0, 4.75), (X - .012, 2.12, 4.75), (X - .012, 2.12, 4.0))
poster(0, (-1.0, 1.2, Z1 - .012), (-1.72, 1.2, Z1 - .012), (-1.72, 2.28, Z1 - .012), (-1.0, 2.28, Z1 - .012)); poster(1, (-2.1, 1.2, Z1 - .012), (-2.82, 1.2, Z1 - .012), (-2.82, 2.28, Z1 - .012), (-2.1, 2.28, Z1 - .012))
for sx in (.6, 2.2):
    box('desk', sx, .02, Z1 - .19, 1.5, .04, .36)
    for x in (-.74, 0, .74): box('desk', sx + x, .9, Z1 - .19, .025, 1.76, .34)
    for y in (.45, .9, 1.35, 1.78): box('desk', sx, y, Z1 - .19, 1.5, .025, .36)
    box('desk', sx, .9, Z1 - .02, 1.5, 1.76, .015)
    for y in (.06, .475, .925, 1.375):
        x = sx - .7
        while x < sx + .66:
            w = rng.uniform(.022, .05); h = rng.uniform(.2, .3)
            if rng.random() < .12 or abs(x - sx) < .03: x += .09; continue
            box(rng.choice(['red', 'blue', 'gold', 'green', 'plum', 'dark', 'paper', 'chair']), x + w / 2, y + h / 2, Z1 - .2, w * .94, h, rng.uniform(.17, .23), bev=.003); x += w
def plant(x, z, s):
    cyl('pot', x, .17 * s, z, .14 * s, .34 * s, .19 * s, 28)
    for i in range(26):
        a, t = i * 2.4, .35 + .5 * (i % 7) / 7; bm = bmesh.new(); L = .62 * s; n = 6; rows = []
        for j in range(n + 1):
            q = j / n; w = .055 * s * math.sin(math.pi * min(1, q * .92 + .08)); r = L * q * math.sin(t); y = .34 * s + L * q * math.cos(t) * (1.25 - .55 * q); c = V(x + math.cos(a) * r, y, z + math.sin(a) * r); side = Vector((-math.sin(a), -math.cos(a), 0)); rows.append((bm.verts.new(c - side * w), bm.verts.new(c + side * w)))
        for p, q in zip(rows, rows[1:]): bm.faces.new([p[0], p[1], q[1], q[0]])
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.003); o = add(bm, 'leaf')
        for p in o.data.polygons: p.use_smooth = True
plant(-3.75, -.95, 1.25); plant(3.75, 5.9, 1.0)

# ---------- one mesh, a second set of UVs for the light, then trace it ----------
bpy.ops.object.select_all(action='DESELECT')
for o in parts: o.select_set(True)
room = parts[0]; bpy.context.view_layer.objects.active = room; bpy.ops.object.join(); room.name = 'classroom'
tris = sum(len(p.vertices) - 2 for p in room.data.polygons); print('triangles', tris, 'materials', len(room.data.materials), flush=True)
lm = room.data.uv_layers.new(name='Light'); room.data.uv_layers.active = lm; lm.active_render = False
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.0012, area_weight=0, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
def light(kind, name, at, energy, color, size=None, look=None, **k):
    d = bpy.data.lights.new(name, kind); d.energy = energy; d.color = color; o = bpy.data.objects.new(name, d); scn.collection.objects.link(o); o.location = V(*at)
    if size: d.shape = 'RECTANGLE'; d.size, d.size_y = size
    if look: o.rotation_euler = (V(*look) - V(*at)).to_track_quat('-Z', 'Y').to_euler()
    for a, b in k.items(): setattr(d, a, b)
light('SUN', 'sun', (-8, 6, 1), 9.0, (1, .9, .74), look=(-3.2, .0, 3.0), angle=math.radians(1.2))
for a, b in WIN: light('AREA', 'sky', (-X - .02, (WY0 + WY1) / 2, (a + b) / 2), 105, (.8, .9, 1), (b - a, WY1 - WY0), (0, 1.2, (a + b) / 2))
for x, z in LAMPS: light('AREA', 'lamp', (x, H - .035, z), 24, (1, .955, .88), (.56, 1.16), (x, 0, z))
im = bpy.data.images.new('light', SIZE, SIZE, float_buffer=True, alpha=False)
for m in room.data.materials:
    n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; m.node_tree.nodes.active = n
scn.render.engine = 'CYCLES'; scn.cycles.device = 'CPU'; scn.cycles.samples = SAMPLES; scn.cycles.max_bounces = 7; scn.cycles.diffuse_bounces = 6; scn.cycles.use_denoising = True; scn.cycles.sample_clamp_indirect = 6
scn.world = bpy.data.worlds.new('w'); scn.render.bake.margin = 6; scn.render.bake.use_pass_direct = True; scn.render.bake.use_pass_indirect = True; scn.render.bake.use_pass_color = False
bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=6)
a = np.empty(SIZE * SIZE * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(SIZE, SIZE, 4)[::-1, :, :3]; np.save(f'{OUT}/light.npy', a.astype(np.float16))
print('light: median', np.round(np.median(a[a.sum(2) > .01], 0), 3), 'p99', np.round(np.percentile(a, 99), 3), flush=True)
bpy.ops.object.select_all(action='DESELECT'); room.select_set(True)
for m in room.data.materials:
    for n in list(m.node_tree.nodes):
        if n.type == 'TEX_IMAGE' and n.image == im: m.node_tree.nodes.remove(n)
bpy.ops.export_scene.gltf(filepath=f'{OUT}/room_raw.glb', export_format='GLB', use_selection=True, export_animations=False, export_yup=True, export_image_format='AUTO', export_normals=False)
print('done', flush=True)
