// 동작 묶음 만들기: Universal Animation Library(CC0) 와 카네기멜런 농구 모션 캡처의 슛을 같은 뼈대로 옮겨 src/public/clips.json 으로 낸다
// node src/tools/clips.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { CM, readBvh } from './bvh.mjs';
const Q = '../party_rpg_261116/data/quaternius/', U1 = Q + 'ual/Universal Animation Library[Standard]/Unreal-Godot/UAL1_Standard.glb', U2 = Q + 'ual2/Universal Animation Library 2[Standard]/Unreal-Godot/UAL2_Standard.glb', FPS = 30;
function glb(f) { const b = readFileSync(f), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
  const acc = i => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], c = { SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type], o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return Float32Array.from({ length: a.count * c }, (_, k) => bin.readFloatLE(o + k * 4)); };
  const par = {}; j.nodes.forEach((x, i) => (x.children ?? []).forEach(c => par[c] = i)); return { j, acc, par, id: Object.fromEntries(j.nodes.map((x, i) => [x.name, i])) }; }
const world = (g, loc) => { const m = {}; const f = i => m[i] ??= (() => { const n = g.j.nodes[i], t = loc?.[i] ?? {}, q = t.q ?? new Quaternion(...(n.rotation ?? [0, 0, 0, 1])), p = t.p ?? new Vector3(...(n.translation ?? [0, 0, 0])); if (g.par[i] === undefined) return { q: q.clone(), p: p.clone() }; const a = f(g.par[i]); return { q: a.q.clone().multiply(q), p: p.clone().applyQuaternion(a.q).add(a.p) }; })(); g.j.nodes.forEach((_, i) => f(i)); return m; };
const T = glb('data/gen/Male.glb'), rest = world(T), BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', ...['l', 'r'].flatMap(s => ['clavicle', 'upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot', 'ball'].map(b => `${b}_${s}`))];
const FING = Object.keys(T.id).filter(n => /^(index|middle|ring|pinky|thumb)_0[123]_[lr]$/.test(n));
const pack = (name, dur, frames, y, bones = BONES) => ({ name, dur, n: frames.length, bones, q: Buffer.from(Int16Array.from(frames.flat(2), v => Math.round(v * 32767)).buffer).toString('base64'), y: y.map(v => +v.toFixed(4)) });
/** 월드 회전 묶음 → 이 뼈대의 부모 기준 회전 */
function local(w) { return Object.keys(w).map(b => { const i = T.id[b], pn = T.j.nodes[T.par[i]].name, pq = w[pn] ?? rest[T.par[i]].q; return pq.clone().invert().multiply(w[b]).toArray(); }); }
const out = [], hipY = rest[T.id.pelvis].p.y;
for (const [f, names] of [[U1, ['Idle_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Crouch_Idle_Loop', 'Crouch_Fwd_Loop', 'Jump_Start', 'Jump_Loop', 'Jump_Land', 'Death01', 'Hit_Chest', 'Walk_Loop', 'Dance_Loop']], [U2, ['Hit_Knockback', 'LayToIdle', 'OverhandThrow', 'Yes', 'Idle_FoldArms_Loop']]]) {
  const g = glb(f), r0 = world(g);
  for (const name of names) {
    const a = g.j.animations.find(x => x.name === name), tr = a.channels.map(c => ({ n: c.target.node, p: c.target.path, t: g.acc(a.samplers[c.sampler].input), v: g.acc(a.samplers[c.sampler].output) })), dur = Math.max(...tr.map(x => x.t.at(-1))), N = Math.max(2, Math.round(dur * FPS) + 1), fr = [], ys = [], bones = name === 'Idle_Loop' ? [...BONES, ...FING] : BONES;
    for (let k = 0; k < N; k++) { const t = dur * k / (N - 1), loc = {};
      for (const x of tr) { let i = 0; while (i < x.t.length - 2 && x.t[i + 1] < t) i++; const u = x.t.length < 2 ? 0 : Math.max(0, Math.min(1, (t - x.t[i]) / (x.t[i + 1] - x.t[i] || 1))), e = Math.min(i + 1, x.t.length - 1); loc[x.n] ??= {};
        if (x.p === 'rotation') loc[x.n].q = new Quaternion().fromArray(x.v, i * 4).slerp(new Quaternion().fromArray(x.v, e * 4), u); if (x.p === 'translation') loc[x.n].p = new Vector3().fromArray(x.v, i * 3).lerp(new Vector3().fromArray(x.v, e * 3), u); }
      const w = world(g, loc), o = {}; for (const b of bones) o[b] = w[g.id[b]].q.clone().multiply(r0[g.id[b]].q.clone().invert()).multiply(rest[T.id[b]].q); fr.push(local(o)); ys.push(w[g.id.pelvis].p.y - r0[g.id.pelvis].p.y); }
    out.push(pack(name, dur, fr, ys, bones));
  }
}
// 슛: 06_15 의 2.3 ~ 3.35초. 게임의 0.28초(발이 뜸)와 0.92초(착지)에 맞춰 시간을 늘이고 줄인다
const b = readBvh('data/mocap/06_15.bvh'), r = b.pose(0), MAP = { pelvis: 'Hips', spine_01: 'LowerBack', spine_02: 'Spine', spine_03: 'Spine1', neck_01: 'Neck', Head: 'Head' };
for (const [s, S] of [['l', 'Left'], ['r', 'Right']]) Object.assign(MAP, { ['clavicle_' + s]: S + 'Shoulder', ['upperarm_' + s]: S + 'Arm', ['lowerarm_' + s]: S + 'ForeArm', ['hand_' + s]: S + 'Hand', ['thigh_' + s]: S + 'UpLeg', ['calf_' + s]: S + 'Leg', ['foot_' + s]: S + 'Foot', ['ball_' + s]: S + 'ToeBase' });
{ const fr = [], ys = [], N = 34, up = new Vector3(0, 1, 0), yaw = new Quaternion().setFromAxisAngle(up, 125 * Math.PI / 180), h0 = b.pose(1)[0].p.y;
  for (let k = 0; k < N; k++) { const t = k / (N - 1) * 1.1, src = t < .28 ? 2.3 + t / .28 * .42 : t < .92 ? 2.72 + (t - .28) / .64 * .44 : 3.16 + (t - .92) * 1.1, p = b.pose(Math.min(b.n - 1, Math.round(src / b.dt))), o = {};
    for (const n of BONES) o[n] = yaw.clone().multiply(p[b.idx[MAP[n]]].q).multiply(r[b.idx[MAP[n]]].q.clone().invert()).multiply(rest[T.id[n]].q); fr.push(local(o));
    const foot = Math.min(p[b.idx.LeftFoot].p.y, p[b.idx.RightFoot].p.y) * CM - .085; ys.push((p[0].p.y - h0) * CM - Math.max(0, foot)); } // 뛴 높이는 게임이 정하므로 뺀다
  out.push(pack('shot', 1.1, fr, ys)); }
mkdirSync('src/public', { recursive: true }); writeFileSync('src/public/clips.json', JSON.stringify(out));
console.log(out.map(c => `${c.name} ${c.dur.toFixed(2)}s 골반 ${Math.min(...c.y).toFixed(2)}~${Math.max(...c.y).toFixed(2)}`).join('\n'), (JSON.stringify(out).length / 1024).toFixed(0) + 'KB', '골반 높이', hipY.toFixed(3));
