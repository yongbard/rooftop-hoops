# 얼굴(VRoid 공식 CC0 샘플)과 머리카락을 하나의 파일로 모은다: 얼굴 둘, 받은 머리 넷, 가닥을 심어 만든 머리들
# blender -b --factory-startup -P src/tools/heads.py -- {data/vroid} {출력.bin}
import bpy, bmesh, json, math, os, random, struct, sys
import numpy as np
src, out = sys.argv[sys.argv.index('--') + 1:]
CT = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; N = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4)
def load(f):
    b = open(os.path.join(src, f + '.vrm'), 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; return json.loads(b[20:20 + n]), b[20 + n + 8:]
def acc(j, B, i):
    a = j['accessors'][i]; k = N[a['type']]; d = np.dtype(CT[a['componentType']])
    if 'bufferView' not in a: r = np.zeros((a['count'], k), d)
    else:
        v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride', 0) or k * d.itemsize
        r = np.lib.stride_tricks.as_strided(np.frombuffer(B, 'u1', offset=o), (a['count'], k * d.itemsize), (s, 1)).copy().view(d).reshape(-1, k)
    if 'sparse' in a:
        q = a['sparse']; I, W = q['indices'], q['values']; r = r.copy(); vi, vw = j['bufferViews'][I['bufferView']], j['bufferViews'][W['bufferView']]
        ix = np.frombuffer(B, CT[I['componentType']], q['count'], vi.get('byteOffset', 0) + I.get('byteOffset', 0)); r[ix] = np.frombuffer(B, d, q['count'] * k, vw.get('byteOffset', 0) + W.get('byteOffset', 0)).reshape(-1, k)
    return r
def head(j):
    R = {}
    def walk(i, p):
        n = j['nodes'][i]; q = p + np.array(n.get('translation', [0, 0, 0])); R[n.get('name')] = q
        for c in n.get('children', []): walk(c, q)
    for r in j['scenes'][0]['nodes']: walk(r, np.zeros(3))
    return R['J_Bip_C_Head']
FLIP = np.array([-1, 1, -1]) # 앞이 +z 가 되게
def prims(j, B, want):
    H = head(j)
    for m in j['meshes']:
        for p in m['primitives']:
            n = j['materials'][p['material']]['name']
            if not want(m['name'], n): continue
            ix = acc(j, B, p['indices']).ravel().astype(int); u, inv = np.unique(ix, return_inverse=True); A = p['attributes']; names = (p.get('extras') or m.get('extras') or {}).get('targetNames', [])
            yield n, (acc(j, B, A['POSITION'])[u] - H) * FLIP, acc(j, B, A['NORMAL'])[u] * FLIP, acc(j, B, A['TEXCOORD_0'])[u], inv.reshape(-1, 3), lambda k, p=p, names=names, u=u: acc(j, B, p['targets'][next(i for i, x in enumerate(names) if x.lower().endswith(k.lower()))]['POSITION'])[u] * FLIP
unit = lambda v: v / np.maximum(1e-9, np.linalg.norm(v, axis=-1, keepdims=True))
def cat(parts):
    P, Nn, U, F, o = [], [], [], [], 0
    for p, n, u, f in parts: P.append(p); Nn.append(n); U.append(u); F.append(f + o); o += len(p)
    return np.concatenate(P), np.concatenate(Nn), np.concatenate(U), np.concatenate(F)
pieces = {}
# ---- 얼굴. 그림은 선수마다 한 장에 모아 그린다(face.ts 의 칸과 같아야 함): 너비 1024, 높이 1152
CELL = dict(Face_00_SKIN=(0, 0, 768, 768), FaceMouth=(768, 0, 256, 256), EyeWhite=(768, 256, 256, 128), EyeIris=(0, 768, 512, 256), FaceBrow=(512, 768, 512, 128), FaceEyelash=(512, 896, 512, 128), FaceEyeline=(0, 1024, 512, 128))
MORPH = {'blink': ['EYE_Close'], 'angry': ['BRW_Angry', 'EYE_Angry'], 'smile': ['MTH_Fun', 'BRW_Fun'], 'joy': ['ALL_Joy'], 'shout': ['MTH_A', 'BRW_Angry'], 'sad': ['ALL_Sorrow'], 'wow': ['ALL_Surprised'], 'calm': ['EYE_Sorrow']}
for key, f in (('m', 'base_male/Base_Male'), ('f', 'base_female/Base_Female')):
    j, B = load(f); got = {}
    for n, p, nn, u, t, tg in prims(j, B, lambda m, n: m.startswith('Face')):
        c = next((c for c in CELL if c in n), None)
        if c: x, y, w, h = CELL[c]; got.setdefault(c, []).append((p, nn, np.stack([(x + u[:, 0] * w) / 1024, (y + u[:, 1] * h) / 1152], 1), t, [sum(tg(k) for k in v) for v in MORPH.values()]))
    for name, cells in (('face', ('Face_00_SKIN', 'FaceMouth', 'EyeWhite')), ('eyes', ('EyeIris', 'FaceEyeline', 'FaceEyelash', 'FaceBrow'))):
        L = [q for c in cells for q in got[c]]; P, Nn, U, F = cat([q[:4] for q in L]); D = [np.concatenate([q[4][k] for q in L]) for k in range(len(MORPH))]
        ball = unit(P - np.array([0, .07, -.05])); Nn = unit(Nn * .35 + ball) if name == 'face' else ball # 만화 얼굴은 그림자가 단순해야 해서 공처럼 받게 한다
        pieces[f'{name}_{key}'] = (P, Nn, U, F, D)
# ---- 받은 머리카락
def slim(p, u, f, goal):
    if len(f) <= goal: return p, u, f
    me = bpy.data.meshes.new('h'); me.from_pydata(p.tolist(), [], f.tolist()); uv = me.uv_layers.new(); uv.data.foreach_set('uv', u[f.ravel()].ravel()); o = bpy.data.objects.new('h', me); bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; o.select_set(True); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = goal / len(f); m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
    me = o.data; q = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', q); q = q.reshape(-1, 3); w = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', w); w = w.reshape(-1, 2).round(4); li = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', li)
    K, inv = np.unique(np.concatenate([li[:, None], w], 1), axis=0, return_inverse=True); bpy.data.objects.remove(o); return q[K[:, 0].astype(int)], K[:, 1:], inv.reshape(-1, 3)
def normals(p, f, mid, soft=.55):
    K, inv = np.unique(p.round(5), axis=0, return_inverse=True); inv = inv.ravel(); n = np.zeros_like(K); c = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
    for i in range(3): np.add.at(n, inv[f[:, i]], c)
    return unit(unit(n)[inv] * (1 - soft) + unit(p - mid) * soft)
MID = np.array([0, .09, -.01])
def hair(name, f, goal, skip=lambda c: False, tail=None):
    j, B = load(f); main, tails = [], {}
    for n, p, nn, u, t, _ in prims(j, B, lambda m, n: m.startswith('Hair')):
        if n.endswith('HAIR_02') and 'Fumiriya' not in f and 'Sample_F' not in f or n.endswith('HAIR_03'): continue # 머리핀, 귀
        c = p.mean(0)
        if skip(c): continue
        k = tail(p, c) if tail else None; (tails.setdefault(k, []) if k else main).append((p, nn, u, t))
    total = sum(len(q[3]) for L in [main, *tails.values()] for q in L)
    for k, L in [('', main), *tails.items()]:
        P, _, U, F = cat(L); P, U, F = slim(P, U, F, int(goal * len(F) / total)); pieces[name + (k and '_' + k)] = (P, normals(P, F, MID if not k else P.mean(0)), U, F, [])
hair('messy', 'gh/Sakurada_Fumiriya', 5200)
hair('fringe', 'gh/HairSample_Male', 5200)
hair('bob', 'gh/Sendagaya_Shibu', 5200)
hair('twin', 'gh/HairSample_Female', 5600, skip=lambda c: c[1] > .165 and abs(c[0]) > .06, tail=lambda p, c: ('l' if c[0] > 0 else 'r') if abs(c[0]) > .1 and p[:, 1].min() < -.03 else None)
for key, f in (('cap_m', 'base_male/Base_Male'), ('cap_f', 'base_female/Base_Female')):
    j, B = load(f); P, Nn, U, F = cat([q[1:5] for q in prims(j, B, lambda m, n: 'HairBack' in n)]); pieces[key] = (P, unit(Nn * .5 + unit(P - MID)), U, F, [])
# ---- 가닥을 심어 만드는 머리카락
C, R = np.array([0, .088, -.006]), np.array([.098, .118, .112])
rnd = random.Random(7)
def on(yaw, up): # 머리 겉면. yaw 0 이 앞, up 90 이 정수리
    a, b = math.radians(yaw), math.radians(up); return C + R * np.array([math.sin(a) * math.cos(b), math.sin(b), math.cos(a) * math.cos(b)])
def lock(p, d, L, w, bend=(0, -1, 0), g=.5, thick=.42, seg=7, curl=0., hug=True, tip=1.3, spin=0.):
    p, d, bend = np.array(p, float), unit(np.array(d, float)), np.array(bend, float); ring, uv = [], []; a = rnd.random() * .5; s = L / seg
    for i in range(seg + 1):
        t = i / seg; o = unit((p - C) / R); side = unit(np.cross(d, o)); top = unit(np.cross(side, d)); q = p + o * .004
        if hug: # 머리 속으로 들어가지 않게
            e = np.linalg.norm((q - C) / R)
            if e < 1.03: q = C + (q - C) * 1.03 / e; p = q.copy()
        r = w * (.62 + .38 * math.sin(min(1, t * 2.2) * math.pi / 2)) * max(0, 1 - t ** tip * 1.0) + 1e-5
        ring += [q - side * r, q + top * r * thick, q + side * r, q - top * r * thick * .6]; uv += [[a, 1 - t], [a + .11, 1 - t], [a + .22, 1 - t], [a + .11, 1 - t]]
        d = unit(d + bend * g / seg + side * (curl * math.sin(t * 5 + spin)) / seg); p = p + d * s
    F = []
    for i in range(seg):
        for k in range(4): x, y = i * 4 + k, i * 4 + (k + 1) % 4; F += [[x, y, x + 4], [y, y + 4, x + 4]]
    return np.array(ring), np.zeros((len(ring), 3)), np.array(uv), np.array(F)
def grow(name, locks, mid=MID, soft=.5): P, _, U, F = cat(locks); pieces[name] = (P, normals(P, F, mid, soft), U, F, [])
j2 = lambda v: rnd.uniform(-v, v)
# 뾰족하게 세워 넘긴 머리: 모두 위쪽 뒤로 뻗는 곧고 긴 가닥
L = []
for up, n, wide, ln, w in ((36, 7, 56, .15, .030), (50, 7, 66, .18, .033), (64, 6, 78, .19, .034), (78, 5, 100, .18, .034), (100, 4, 60, .17, .034), (122, 4, 50, .16, .034), (142, 5, 62, .14, .034)):
    for i in range(n):
        y = -wide + 2 * wide * i / (n - 1) + j2(5); p = on(y, up + j2(3)) if up <= 90 else on(180 - y, 180 - up); o = unit((p - C) / R); d = np.array([o[0] * .95, .95 + o[1] * .1, -.35 + o[2] * .3 - max(0, up - 90) * .012])
        L.append(lock(p - o * .02, d, ln * .76 * rnd.uniform(.8, 1.15), w, (o[0] * .3, .1, -.9), .35, .5, 7, tip=1.15))
for i in range(9):
    y = 78 + 204 * i / 8; p = on(y, 26 + j2(4)); o = unit((p - C) / R); L.append(lock(p - o * .012, o * .35 + np.array([0, .1, -.9]), .11 * rnd.uniform(.85, 1.15), .036, (0, -.6, -1), .5, .4, 6, tip=1.5))
L += [lock(on(-28, 50), (-.5, .45, 1), .15, .016, (0, -1, 0), 2.1, .5, 9, tip=1.6), lock(on(-16, 52), (-.15, .5, 1), .12, .012, (0, -1, 0), 2.1, .5, 9, tip=1.6)]
grow('spike', L, soft=.3)
# 옆은 짧고 가운데만 길러 이마 위로 세워 뒤로 넘긴 머리
L = []
for up, ln, lift in ((40, .23, 1.15), (56, .22, .9), (74, .2, .6), (95, .17, .35), (118, .15, .1)):
    for k in (-2, -1, 0, 1, 2):
        q = on(k * 13 / max(.35, math.cos(math.radians(min(up, 80)))), up) if up <= 90 else on(180 - k * 16, 180 - up); o = unit((q - C) / R)
        L.append(lock(q - o * .014, np.array([k * .1 + j2(.06), lift, .25 if up < 50 else -.35]), ln * rnd.uniform(.88, 1.1) * (1 - abs(k) * .07), .024, (k * .04, -.55, -1), 1.75, .5, 10, tip=2.2))
grow('hawk', L, soft=.35)
# 촘촘한 곱슬: 둥글게 말린 덩어리를 빽빽하게
L = []; G = 120
for i in range(G):
    y = 1 - i / (G - 1) * 1.2; r = math.sqrt(max(0, 1 - y * y)); a = i * 2.39996; o = np.array([math.sin(a) * r, y, math.cos(a) * r])
    if o[2] > .3 and y < .66 or abs(o[0]) > .7 and y < .12 and o[2] > -.15: continue
    n = unit(o / R); side = unit(np.cross(n, [rnd.random() - .5, rnd.random() - .5, rnd.random() - .5])); m = 8
    for k in range(2): # 고리처럼 감긴 굵은 가닥
        c = C + R * o + n * (.012 + .01 * k); L.append(lock(c + side * .015 * (1 - 2 * k), np.cross(n, side) * (1 - 2 * k) + n * .5, .075, .017, -side * (1 - 2 * k) - n * .4, 4.2, .9, m, hug=False, tip=5))
grow('curl', L, soft=.45)
# 뒤로 빗어 묶은 머리(넓은 가닥)와 이마 위로 떨어진 두 가닥
L = []
for i in range(11):
    y = -100 + 20 * i; p = on(y, 36 - abs(y) * .2); o = unit((p - C) / R); L.append(lock(p - o * .004, np.array([-o[0] * .15, .8, -.8]), .225, .036, (-o[0] * .9, -.3, -.6), 1.3, .3, 11, tip=5))
grow('sweep', L + [lock(on(s * 16, 47), (s * .6, .35, 1), .15, .014, (s * .15, -1, -.1), 2.2, .5, 9, tip=1.8) for s in (-1, 1)], soft=.4)
def knot(name, at, r, n=11): # 틀어 올린 머리
    L = []; at = np.array(at)
    for i in range(n): a = i / n * math.tau; o = np.array([math.cos(a), 0, math.sin(a)]); L.append(lock(at + o * r * .5 - np.array([0, r * .8, 0]), o + np.array([0, .7, 0]), r * 3.1, r * .55, -o * 1.2 + np.array([0, .2, 0]), 2.9, .55, 8, hug=False, tip=3))
    grow(name, L, at, .7)
knot('knot', (0, .226, -.055), .044); knot('bun', (0, .185, -.122), .032)
grow('tuft', [lock(np.array([0, .185, -.12]), (j2(.8), .5 + j2(.5), -1), .11 * rnd.uniform(.7, 1.1), .02, (0, -.6, -.4), .9, .5, 6, hug=False) for _ in range(12)], np.array([0, .18, -.12]))
# 높이 묶은 긴 꼬리머리. 꼬리는 흔들리게 따로
L = []
for i in range(17): a = i / 17 * math.tau; o = np.array([math.cos(a), math.sin(a) * .8, 0]); L.append(lock(np.array([0, .185, -.118]) + o * .014, o * .32 + np.array([0, .45, -1]), rnd.uniform(.3, .42), .024, (0, -1, .1), 2.1, .55, 11, curl=.35, hug=False, tip=2.6, spin=i))
grow('pony_t', L, np.array([0, .1, -.2]), .3)
# 비니 아래로 나온 앞머리와 옆머리
L = []
for i in range(8): y = -64 + 18.3 * i + j2(3); p = on(y, 33 + j2(2)); o = unit((p - C) / R); L.append(lock(p, o * .8 + np.array([j2(.3), -.1, 0]), .1 * rnd.uniform(.8, 1.15), .034, (0, -1, .1), 1.7, .4, 8, tip=2))
for i in range(9): y = 78 + 204 * i / 8; p = on(y, 8); o = unit((p - C) / R); L.append(lock(p, o * .5 + np.array([0, -1, 0]), .1, .038, (o[0] * .4, -1, o[2] * .4), .6, .5, 6))
grow('under', L, soft=.35)
# 턱수염: 턱선을 따라 넓은 가닥을 두 겹
J = lambda a, k: np.array([math.sin(a) * (.078 - .012 * k), -.026 - .006 * k + (1 - math.cos(a)) * .075, .006 + math.cos(a) * (.086 - .012 * k)]); L = []
for k in (1, 0):
    for i in range(11): a = -1.25 + .25 * i; L.append(lock(J(a, k), (math.sin(a) * .35, -1, math.cos(a) * .35), (.075 + .03 * k) * (1 - abs(a) * .42), .021, (-math.sin(a) * .5, -1, .1), .9, .35, 7, hug=False, tip=2.2))
L += [lock(np.array([s * .002, .017, .106]), (s, -.05, -.05), .055, .009, (0, -1, -.6), 1.5, .5, 7, hug=False, tip=2) for s in (-1, 1)]
grow('beard', L, np.array([0, .02, 0]), .5)
# ---- 저장: 자리는 int16(1/8000), 법선 int8, 그림 자리 uint16(1/16384), 표정은 움직이는 점만
info, blob = {}, bytearray()
def put(a, d):
    a = np.asarray(a).astype(d); 
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return [o, int(a.size)]
for k, (P, Nn, U, F, D) in pieces.items():
    info[k] = dict(p=put((P * 8000).round(), '<i2'), n=put((np.clip(Nn, -1, 1) * 127).round(), 'i1'), u=put((np.clip(U, -1, 2.9) * 16384 % 65536).round() if U.max() > 3.9 else (np.clip(U + 1 if False else U, 0, 3.9) * 16384).round(), '<u2'), f=put(F, '<u2'), m=[])
    for d in D: i = np.where(np.abs(d).max(1) > 4e-5)[0]; info[k]['m'].append([*put(i, '<u2'), put((d[i] * 8000).round(), '<i2')[0]])
    print('조각', k, len(P), len(F), P.min(0).round(3), P.max(0).round(3))
h = json.dumps(dict(morph=list(MORPH), pieces=info)).encode(); h += b' ' * (-len(h) % 4); open(out, 'wb').write(struct.pack('<I', len(h)) + h + blob); print('크기', len(h) + len(blob))
