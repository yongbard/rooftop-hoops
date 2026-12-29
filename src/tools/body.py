# 기본 몸(Quaternius, CC0)에 농구복을 입혀 GLB 로 낸다
# blender -b --factory-startup -P src/tools/body.py -- {base 폴더} {Male|Female} {출력.glb}
import bpy, sys, os, glob
from mathutils import Vector
root, sex, out = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glob.glob(os.path.join(glob.escape(root), 'Base Characters', 'Godot*', f'Superhero_{sex}_FullBody.gltf'))[0])
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
meshes = [o for o in bpy.data.objects if o.type == 'MESH' and o.parent == arm or o.type == 'MESH' and o.find_armature() == arm]
body = max(meshes, key=lambda o: len(o.data.vertices)); B = {b.name: arm.matrix_world @ b.head_local for b in arm.data.bones}
print('뼈', {k: tuple(round(x, 2) for x in B[k]) for k in ('pelvis', 'spine_01', 'spine_03', 'neck_01', 'Head', 'upperarm_l', 'lowerarm_l', 'hand_l', 'thigh_l', 'calf_l', 'foot_l', 'ball_l')}, [(o.name, len(o.data.vertices)) for o in meshes])
def mat(n, c):
    m = bpy.data.materials.new(n); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*c, 1); return m
M = {n: mat(n, c) for n, c in dict(skin=(.8, .55, .4), jersey=(.8, .1, .1), shorts=(.9, .9, .85), shoe=(.1, .7, .6), sock=(.95, .95, .95), eyes=(.05, .04, .06), hair=(.1, .08, .1)).items()}
bpy.context.view_layer.objects.active = body
def apply(o, kind, **kw):
    bpy.context.view_layer.objects.active = o; m = o.modifiers.new('m', kind); [setattr(m, k, v) for k, v in kw.items()]
    while o.modifiers[0] != m: bpy.ops.object.modifier_move_up(modifier='m')
    bpy.ops.object.modifier_apply(modifier='m')
apply(body, 'DECIMATE', ratio=.55)
gn = [g.name for g in body.vertex_groups]; mw = body.matrix_world
def dom(v):
    w = {}
    for g in v.groups: w[gn[g.group]] = g.weight
    return w
W = [dom(v) for v in body.data.vertices]; P = [mw @ v.co for v in body.data.vertices]
def s(i, *names): return sum(w for k, w in W[i].items() if any(k.startswith(n) for n in names))
neck, knee, hip, ank, waist = B['neck_01'].z, B['calf_l'].z, B['thigh_l'].z, B['foot_l'].z, B['spine_01'].z
jersey = {i for i in range(len(P)) if s(i, 'spine', 'clavicle', 'pelvis', 'thigh') > .5 and waist - .1 < P[i].z < neck + .045 and s(i, 'neck', 'Head') < .3 and abs(P[i].x) < abs(B['upperarm_l'].x) * .93 and (P[i].z < neck - .015 or abs(P[i].x) > .068) and (P[i].z < neck - .075 or abs(P[i].x) > .05 or P[i].y > .04)}
shorts = {i for i in range(len(P)) if s(i, 'pelvis', 'thigh', 'spine_01', 'calf') > .5 and knee + .03 < P[i].z < waist + .005}
shoe = {i for i in range(len(P)) if s(i, 'foot', 'ball', 'calf') > .5 and P[i].z < ank + .015}
sock = {i for i in range(len(P)) if s(i, 'calf', 'foot') > .5 and ank - .03 < P[i].z < ank + .13}
def piece(name, keep, push):
    o = body.copy(); o.data = body.data.copy(); o.name = name; bpy.context.collection.objects.link(o)
    import bmesh
    bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not all(v.index in keep for v in f.verts)], context='FACES'); 
    inv = mw.inverted(); nm = mw.to_3x3()
    for v in bm.verts: p = mw @ v.co; v.co = inv @ push(p, (nm @ v.normal).normalized())
    for _ in range(12): # 톱니 모양 가장자리를 고른다
        nb = {v: [e.other_vert(v).co for e in v.link_edges if e.is_boundary] for v in bm.verts if v.is_boundary}
        new = {v: v.co * .5 + sum(c, Vector()) / len(c) * .5 for v, c in nb.items() if len(c) == 2}
        for v, c in new.items():
            if name == 'shorts': c = inv @ Vector((*(mw @ v.co).xy, (mw @ c).z)) # 밑단이 오므라들지 않게 높이만
            v.co = c
    for _ in range(2): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(o.data); bm.free(); o.data.materials.clear(); o.data.materials.append(M[name])
    for p in o.data.polygons: p.material_index = 0; p.use_smooth = True
    return o
def leg(p, n):
    u = max(0, min(1, (hip - p.z) / (hip - knee))); sx = 1 if p.x > 0 else -1; ax = Vector((B['thigh_l'].x * sx, B['thigh_l'].y, p.z)); d = p - ax; d.z = 0
    q = p + n * (.034 - .018 * u) + d.normalized() * (.012 + .052 * u); 
    if u > .15 and q.x * sx < .012: q.x = .012 * sx
    return q
pieces = [piece('jersey', jersey, lambda p, n: p + Vector((n.x, n.y, n.z * .3)) * (.02 - .004 * max(0, min(1, (B['spine_03'].z - p.z) / .3)))), piece('shorts', shorts, leg),
          piece('shoe', shoe, lambda p, n: Vector((p.x + n.x * .018, p.y + n.y * .024, max(.0, p.z + n.z * .014) if p.z > .03 else 0))), piece('sock', sock, lambda p, n: p + n * .007)]
# 옷 안쪽 살은 지운다 (뚫고 나오지 않게)
import bmesh
def inner(i): return i in shoe and P[i].z < ank - .02 or i in jersey and waist - .15 < P[i].z < neck - .1 and abs(P[i].x) < abs(B['upperarm_l'].x) * .78 or i in shorts and P[i].z > knee + .1
bm = bmesh.new(); bm.from_mesh(body.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(inner(v.index) for v in f.verts)], context='FACES'); bm.to_mesh(body.data); bm.free()
body.name = 'body'; body.data.materials.clear(); body.data.materials.append(M['skin'])
for p in body.data.polygons: p.material_index = 0
for o in meshes:
    if o is body: continue
    n = o.data.materials[0].name if o.data.materials else ''; e = 'Eye' in n; o.name = 'eyes' if e else 'brows'
    if not e: o.data.materials.clear(); o.data.materials.append(M['hair'])
for f in glob.glob(os.path.join(glob.escape(root), 'Hairstyles', 'Rigged*', 'glTF*', '*.gltf')):
    n = os.path.basename(f)[:-5]
    if 'Eyebrows' in n: continue
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f); new = set(bpy.data.objects) - old
    for o in [o for o in new if o.type == 'MESH' and len(o.vertex_groups)]:
        w = o.matrix_world.copy(); o.parent = arm; o.matrix_world = w
        for m in o.modifiers:
            if m.type == 'ARMATURE': m.object = arm
        o.name = n; o.data.materials.clear(); o.data.materials.append(M['hair'])
        for p in o.data.polygons: p.material_index = 0
        if len(o.data.vertices) > 2500: apply(o, 'DECIMATE', ratio=2500 / len(o.data.vertices))
        new.discard(o)
    for o in new: bpy.data.objects.remove(o)
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.find_armature() != arm: bpy.data.objects.remove(o)
print('조각', [(o.name, len(o.data.polygons)) for o in bpy.data.objects if o.type == 'MESH'])
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=False, export_yup=True, export_texcoords=False, export_image_format='AUTO')
