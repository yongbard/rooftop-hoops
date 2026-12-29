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
M = {n: mat(n, c) for n, c in dict(skin=(.8, .55, .4), jersey=(.8, .1, .1), shorts=(.9, .9, .85), shoe=(.1, .7, .6), trim=(.1, .1, .1), hem=(.1, .1, .1), sock=(.95, .95, .95)).items()}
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
jersey = {i for i in range(len(P)) if s(i, 'spine', 'clavicle', 'pelvis', 'thigh') > .5 and waist - .05 < P[i].z < neck + .045 and s(i, 'neck', 'Head') < .3 and abs(P[i].x) < abs(B['upperarm_l'].x) * .93 and (P[i].z < neck - .015 or abs(P[i].x) > .068) and (P[i].z < neck - .075 or abs(P[i].x) > .05 or P[i].y > .04)}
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
def band(name, of, wide, push, ok=lambda p: True):
    # 옷 가장자리를 따라 도는 테두리
    import bmesh
    o = of.copy(); o.data = of.data.copy(); o.name = name; bpy.context.collection.objects.link(o); bm = bmesh.new(); bm.from_mesh(o.data); dl = bm.verts.layers.deform.verify(); inv = mw.inverted(); nm = mw.to_3x3(); old = list(bm.verts); keep = []; pair = {}
    bm.normal_update()
    for v in old:
        if not v.is_boundary or not ok(mw @ v.co): continue
        q = [e.other_vert(v) for e in v.link_edges if not e.is_boundary]; d = sum((x.co - v.co for x in q), Vector()); n = (nm @ v.normal).normalized(); d = nm @ d
        if name == 'hem': d = Vector((0, 0, 1))
        d -= n * d.dot(n); d = d.normalized() if d.length > 1e-6 else Vector((0, 0, -1)); p = mw @ v.co; pair[v] = []
        for a, b in ((-.004, push), (wide, push)):
            w = bm.verts.new(inv @ (p + d * a + n * b)); 
            for g, x in v[dl].items(): w[dl][g] = x
            pair[v].append(w)
    for e in [e for e in bm.edges if e.is_boundary and e.verts[0] in pair and e.verts[1] in pair]: a, b = e.verts; keep.append(bm.faces.new((pair[a][0], pair[b][0], pair[b][1], pair[a][1])))
    bmesh.ops.delete(bm, geom=old, context='VERTS'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); o.data.materials.clear(); o.data.materials.append(M[name])
    for p in o.data.polygons: p.material_index = 0; p.use_smooth = True
    return o
def paint(o, kind):
    # 그림 자리: 윗옷과 바지는 왼쪽 반이 앞, 오른쪽 반이 뒤. 신발은 옆에서 본 모양
    me = o.data; Q = [mw @ v.co for v in me.vertices]; uv = me.uv_layers[0] if me.uv_layers else me.uv_layers.new(); nm = mw.to_3x3(); wide = max(abs(q.x) for q in Q); lo, hi = min(q.z for q in Q), max(q.z for q in Q); y0, y1 = min(q.y for q in Q), max(q.y for q in Q)
    for f in me.polygons:
        front = (nm @ f.normal).y < 0
        for l in f.loop_indices:
            q = Q[me.loops[l].vertex_index]; uv.data[l].uv = ((q.y - y0) / (y1 - y0), (q.z - lo) / (hi - lo)) if kind == 'shoe' else ((.25 + q.x / wide * .245) if front else (.75 - q.x / wide * .245), (q.z - lo) / (hi - lo))
def leg(p, n):
    u = max(0, min(1, (hip - p.z) / (hip - knee))); sx = 1 if p.x > 0 else -1; ax = Vector((B['thigh_l'].x * sx, B['thigh_l'].y, p.z)); d = p - ax; d.z = 0
    q = p + n * (.034 - .018 * u) + d.normalized() * (.012 + .052 * u); 
    if u > .15 and q.x * sx < .012: q.x = .012 * sx
    return q
pieces = [piece('jersey', jersey, lambda p, n: p + Vector((n.x, n.y, n.z * .3)) * (.004 if p.z < waist + .012 else .017)), piece('shorts', shorts, leg),
          piece('shoe', shoe, lambda p, n: Vector((p.x + n.x * .018, p.y + n.y * .024, max(.0, p.z + n.z * .014) if p.z > .03 else 0))), piece('sock', sock, lambda p, n: p + n * .007)]
for o, k in zip(pieces, ('jersey', 'shorts', 'shoe')): paint(o, k)
arm_z = B['upperarm_l'].z; band('trim', pieces[0], .017, .004, lambda p: p.z > waist + .12); band('hem', pieces[1], .02, .004, lambda p: p.z < knee + .16)
# 머리는 따로 만든 것(heads.py)을 쓰므로 지우고 목만 남긴다
skull = {i for i in range(len(P)) if s(i, 'Head') > .5 and (P[i].z > B['Head'].z + .035 or P[i].y < B['Head'].y - .045)}
# 옷 안쪽 살은 지운다 (뚫고 나오지 않게)
import bmesh
def inner(i): return i in jersey | shorts and waist - .16 < P[i].z < waist + .07 or i in shoe and P[i].z < ank - .02 or i in jersey and waist - .15 < P[i].z < neck - .1 and abs(P[i].x) < abs(B['upperarm_l'].x) * .78 or i in shorts and P[i].z > knee + .1
bm = bmesh.new(); bm.from_mesh(body.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(inner(v.index) for v in f.verts) or all(v.index in skull for v in f.verts)], context='FACES'); bm.to_mesh(body.data); bm.free()
body.name = 'body'; body.data.materials.clear(); body.data.materials.append(M['skin'])
for p in body.data.polygons: p.material_index = 0
for o in meshes:
    if o is not body: bpy.data.objects.remove(o)
for o in list(bpy.data.objects):
    if o.type == 'MESH' and o.find_armature() != arm: bpy.data.objects.remove(o)
print('조각', [(o.name, len(o.data.polygons)) for o in bpy.data.objects if o.type == 'MESH'])
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=False, export_yup=True, export_texcoords=True, export_image_format='AUTO')
