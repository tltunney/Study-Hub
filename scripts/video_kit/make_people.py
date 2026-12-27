"""Turn Microsoft Rocketbox people (MIT) into small GLB files for the 3D classroom.

  pip install bpy pillow
  python3 make_people.py person NAME_facial.fbx TEXTURE_DIR OUT.glb     one person: mesh, skin, 15 mouth shapes + blinks/brows/smile
  python3 make_people.py moves NAME_facial.fbx OUT.glb clip=file.fbx …  a gesture pack: skeleton only, works on any Rocketbox person

People:   github.com/microsoft/Microsoft-Rocketbox  Assets/Avatars/*/*/Export/*_facial.fbx + Textures/
Gestures: same repo, Assets/Animations/all_animations_max_motextr_static/{f,m}_*.fbx  (use f_ clips on women, m_ on men)"""
import bpy, glob, os, sys, tempfile
from mathutils import Quaternion, Matrix
from PIL import Image

KEEP = {'AA_VI_01_PP': 'PP', 'AA_VI_02_FF': 'FF', 'AA_VI_03_TH': 'TH', 'AA_VI_04_DD': 'DD', 'AA_VI_05_KK': 'KK', 'AA_VI_06_CH': 'CH',
        'AA_VI_07_SS': 'SS', 'AA_VI_08_nn': 'NN', 'AA_VI_09_RR': 'RR', 'AA_VI_10_aa': 'AA', 'AA_VI_11_E': 'E', 'AA_VI_12_I': 'I',
        'AA_VI_13_O': 'O', 'AA_VI_14_U': 'U', 'AU_45_Blink': 'blink', 'AU_02_OuterBrowRaiser': 'browUp', 'AU_04_BrowLowerer': 'browDown',
        'HB_07_MouthSmile': 'smile', 'AU_06_CheekRaiser': 'cheek'}
FACE = ('Eye', 'Jaw', 'Lip', 'Tongue', 'Mouth', 'Masseter', 'Caninus', 'Cheek', 'brow', 'Nose')
FPS = 15
HEAD = int(os.environ.get('HEAD_PX', 2048))   # face texture size: 2048 for people seen close up, 512 for the back row

def fresh(): bpy.ops.wm.read_factory_settings(use_empty=True)
def fbx(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=os.path.abspath(path))
    new = [o for o in bpy.data.objects if o not in before]
    return next(o for o in new if o.type == 'ARMATURE'), new
def is_face(b): return any(k in b for k in FACE)

def tex(folder, kind, part, size, tmp, mode='RGB'):
    f = glob.glob(os.path.join(folder, f'*_{part}_{kind}.tga'))
    if not f: return None
    im = Image.open(f[0]).convert(mode); im.thumbnail((size, size), Image.LANCZOS)
    p = os.path.join(tmp, f'{part}_{kind}.' + ('png' if mode == 'RGBA' else 'jpg'))
    im.save(p, **({} if mode == 'RGBA' else {'quality': 88})); return bpy.data.images.load(p)

def person(src, folder, out):
    fresh(); arm, _ = fbx(src); tmp = tempfile.mkdtemp()
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    arm.animation_data_clear()
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        o.animation_data_clear()
        if o.data.shape_keys:
            o.data.shape_keys.animation_data_clear()
            for k in list(o.data.shape_keys.key_blocks)[1:]:
                k.value = 0
                if k.name in KEEP: k.name = KEEP[k.name]
                else: o.shape_key_remove(k)
        for m in o.data.materials:
            part = m.name.split('_', 1)[1].split('.')[0]; m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
            bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); ou = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(bs.outputs[0], ou.inputs[0])
            bs.inputs['Metallic'].default_value = 0; bs.inputs['Roughness'].default_value = .55 if part == 'head' else .8
            see = part in ('opacity', 'glasses')
            col = tex(folder, 'color', part, HEAD if part == 'head' else 1024, tmp, 'RGBA' if see else 'RGB') or tex(folder, 'color', part + '_opacity', 256, tmp, 'RGBA')
            if col:
                n = nt.nodes.new('ShaderNodeTexImage'); n.image = col; nt.links.new(n.outputs[0], bs.inputs['Base Color'])
                if see: nt.links.new(n.outputs[1], bs.inputs['Alpha'])
            nor = None if see else tex(folder, 'normal', part, 1024 if part == 'head' else 512, tmp)
            if nor:
                nor.colorspace_settings.name = 'Non-Color'
                n = nt.nodes.new('ShaderNodeTexImage'); n.image = nor; nm = nt.nodes.new('ShaderNodeNormalMap')
                nt.links.new(n.outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], bs.inputs['Normal'])
            m.name = part
    bpy.ops.export_scene.gltf(filepath=os.path.abspath(out), export_format='GLB', export_animations=False, export_morph=True, export_morph_normal=False,
                              export_image_format='AUTO', export_tangents=False, export_yup=True)

def moves(src, out, clips):
    fresh(); arm, new = fbx(src)
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    for o in new:
        if o is not arm: bpy.data.objects.remove(o)
    arm.animation_data_clear(); scn = bpy.context.scene; ad = arm.animation_data_create(); bones = [b for b in arm.pose.bones if not is_face(b.name)]
    for b in arm.pose.bones: b.rotation_mode = 'QUATERNION'
    for spec in clips:
        name, path = spec.split('=', 1); lim = None
        if '@' in name: name, lim = name.split('@'); lim = float(lim)
        s, snew = fbx(path); rate = scn.render.fps; f0, f1 = s.animation_data.action.frame_range
        if lim: f1 = min(f1, f0 + lim * rate)
        n = max(2, int((f1 - f0) / rate * FPS)); act = bpy.data.actions.new(name); ad.action = act
        if hasattr(ad, 'action_slot') and not ad.action_slot:
            ad.action_slot = act.slots.new(id_type='OBJECT', name='arm')
        last = {}; keep = []; home = arm.matrix_world.inverted()
        for i in range(n + 1):
            scn.frame_set(int(f0 + (f1 - f0) * i / n)); bpy.context.view_layer.update()
            keep.append({b.name: home @ s.matrix_world @ s.pose.bones[b.name].matrix for b in bones if b.name in s.pose.bones})
        for i, M in enumerate(keep):
            t = 1 + i * rate / FPS
            for b in bones:
                if b.name not in M: continue
                q = M[b.name].to_quaternion(); par = b.parent
                loc = M[par.name].to_quaternion().inverted() @ q if par and par.name in M else q
                rest = (par.bone.matrix_local.to_quaternion().inverted() if par else Quaternion()) @ b.bone.matrix_local.to_quaternion()
                r = rest.inverted() @ loc
                if b.name in last and r.dot(last[b.name]) < 0: r.negate()
                last[b.name] = r.copy(); b.rotation_quaternion = r; b.keyframe_insert('rotation_quaternion', frame=t)
                if not par:   # hips: where they really are, so sitting people sit
                    d = M[b.name].translation - b.bone.matrix_local.translation
                    b.location = b.bone.matrix_local.to_quaternion().inverted() @ d; b.keyframe_insert('location', frame=t)
        tr = ad.nla_tracks.new(); tr.name = name; tr.strips.new(name, 1, act); ad.action = None
        for o in snew: bpy.data.objects.remove(o)
        for b in arm.pose.bones: b.rotation_quaternion = Quaternion(); b.location = (0, 0, 0)
        print('clip', name, n + 1, 'frames', round((f1 - f0) / rate, 1), 's', flush=True)
    scn.render.fps = 30
    bpy.ops.export_scene.gltf(filepath=os.path.abspath(out), export_format='GLB', export_animations=True, export_animation_mode='NLA_TRACKS',
                              export_force_sampling=True, export_frame_step=2, export_yup=True, export_optimize_animation_size=True)

if __name__ == '__main__':
    a = sys.argv[1:]
    if a[:1] == ['person'] and len(a) == 4: person(*a[1:])
    elif a[:1] == ['moves'] and len(a) > 3: moves(a[1], a[2], a[3:])
    else: sys.exit(__doc__)
