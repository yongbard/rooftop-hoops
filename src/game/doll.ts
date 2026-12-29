import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { Char } from '../core/chars.ts';
import { SHEET } from '../core/sheet.ts';
import { KITS } from '../core/goals.ts';
import { flame } from './sparks.ts';

/** 우리 팀 유니폼: 윗옷, 바지, 번호 */
export const kit = { c: KITS[0].c };
const css = (c: number) => '#' + c.toString(16).padStart(6, '0');
import { HOOP, clamp, dist, type Player, type Sim } from '../core/sim.ts';

/** 가장자리에 걸리는 뒤쪽 노을빛 */
export const rim = { value: new T.Color(1, .5, .3) };
const edge: T.Material['onBeforeCompile'] = s => { s.uniforms.rimC = rim; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 rimC;').replace('#include <opaque_fragment>', 'float rm = pow(1. - saturate(dot(normalize(vViewPosition), normal)), 2.6); outgoingLight += rimC * smoothstep(.22, .5, rm) * (.35 + .65 * saturate(normal.y + .35)) * (.25 + diffuseColor.rgb);\n#include <opaque_fragment>'); };
const ramp = new T.DataTexture(new Uint8Array([112, 150, 228, 255]), 4, 1, T.RedFormat); ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true;
export const toon = (color: number, outline = true) => { const m = new T.MeshToonMaterial({ color, gradientMap: ramp }); m.onBeforeCompile = edge; m.userData.outlineParameters = { visible: outline, thickness: .0035 }; return m; };
const mesh = (g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); return o; };

const LOOPS = ['Idle_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Crouch_Idle_Loop', 'Crouch_Fwd_Loop'] as const, POSES = ['shot', 'Jump_Loop', 'Hit_Knockback', 'LayToIdle', 'Hit_Chest'] as const, EMOTES = ['Idle_FoldArms_Loop', 'Dance_Loop'] as const;
export type Emote = typeof EMOTES[number];
type Name = typeof LOOPS[number] | typeof POSES[number] | Emote;
const body: Record<string, T.Object3D> = {}, clips = {} as Record<Name, T.AnimationClip>;
export async function loadDolls() {
  const l = new GLTFLoader(), base = import.meta.env.BASE_URL, [m, f, j] = await Promise.all([l.loadAsync(base + 'male.glb'), l.loadAsync(base + 'female.glb'), fetch(base + 'clips.json').then(r => r.json())]);
  body.m = m.scene; body.f = f.scene; const hip = m.scene.getObjectByName('pelvis')!.position.z;
  for (const c of j as { name: Name; dur: number; n: number; bones: string[]; q: string; y: number[] }[]) {
    if (![...LOOPS, ...POSES, ...EMOTES].includes(c.name as never)) continue;
    const raw = new Int16Array(Uint8Array.from(atob(c.q), x => x.charCodeAt(0)).buffer), t = Array.from({ length: c.n }, (_, i) => c.dur * i / (c.n - 1)), B = c.bones.length;
    clips[c.name] = new T.AnimationClip(c.name, c.dur, [new T.NumberKeyframeTrack('pelvis.position[z]', t, c.y.map(y => hip + y)),
      ...c.bones.map((b, k) => { const v = new Float32Array(c.n * 4); for (let i = 0; i < c.n; i++) for (let e = 0; e < 4; e++) v[i * 4 + e] = raw[(i * B + k) * 4 + e] / 32767; return new T.QuaternionKeyframeTrack(b + '.quaternion', t, v); })]);
  }
}
const V = () => new T.Vector3(), UP = new T.Vector3(0, 1, 0), a1 = V(), a2 = V(), a3 = V(), a4 = V(), a5 = V(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), q3 = new T.Quaternion();
/** 뼈를 월드 기준으로 더 돌린다 */
function turn(b: T.Object3D, q: T.Quaternion) { b.parent!.getWorldQuaternion(q2); b.quaternion.premultiply(q2.clone().invert().multiply(q).multiply(q2)); }
interface Arm { up: T.Object3D; lo: T.Object3D; hand: T.Object3D; s: number; w: number; t: T.Vector3 }

export class Doll {
  root = new T.Group(); shadow: T.Mesh; ring: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>; ballAt = V(); dunk = false; cheer = 0; emote: Emote | null = null;
  private mix: T.AnimationMixer; private act = {} as Record<Name, T.AnimationAction>; private bone: Record<string, T.Object3D> = {}; private arms: Arm[]; private k: number; private mats: Record<string, T.Material> = {}; private glow = 0; private aura = new T.Group();
  private side = -1; private raw: [T.Object3D, T.Quaternion][] = []; private lastCross = -1; private ph = 0; private lean = 0; private roll = 0; private hipYaw = 0;
  constructor(public c: Char, public team: 0 | 1) {
    const girl = !!c.girl, m = clone(body[girl ? 'f' : 'm']); this.root.add(m); const k = this.k = c.height / (girl ? 1.72 : 1.84), wide = .9 + c.power * .1; m.scale.set(k * wide, k, k * wide);
    const col: Record<string, number> = { skin: c.skin, jersey: team ? 0x33364f : kit.c[0], shorts: team ? 0xf0683a : kit.c[1], shoe: c.color, sock: team ? 0x33364f : 0xffffff, hair: c.hair, eyes: 0x1b1420 };
    const hair = { seoyoon: ['Hair_SimpleParted'], mujin: ['Hair_Buzzed'], jio: ['Hair_SimpleParted'], ideun: ['Hair_Buzzed'], ihyeon: ['Hair_Buzzed'], geonwoo: ['Hair_Buzzed', 'Hair_Beard'], haram: ['Hair_SimpleParted'], baroun: ['Hair_SimpleParted'], taeo: ['Hair_Buzzed'], doha: ['Hair_Buzzed'], baeksan: ['Hair_Buzzed', 'Hair_Beard'], haeon: ['Hair_Long'] }[c.id] ?? [], mats = this.mats;
    m.traverse(o => { this.bone[o.name] = o; const s = o as T.SkinnedMesh; if (!s.isMesh) return; if (o.name.startsWith('Hair_')) o.visible = hair.includes(o.name); const n = (s.material as T.Material).name; s.material = mats[n] ??= Object.assign(toon(col[n] ?? c.hair, n !== 'eyes'), { side: n === 'shorts' || n === 'jersey' ? T.DoubleSide : T.FrontSide }); s.castShadow = true; s.frustumCulled = false; });
    const head = this.bone.Head, H = new T.Group(); head.add(H); m.updateWorldMatrix(true, true); head.getWorldQuaternion(q1); H.quaternion.copy(q1.invert()); head.scale.setScalar(1.14); // 머리를 조금 크게
    const hm = mats.hair, cm = toon(c.color); // 머리뼈는 목 끝에 있어서 위로 0.12 가 얼굴 가운데
    if (c.id === 'seoyoon') { const t = mesh(new T.CapsuleGeometry(.045, .24, 4, 8), hm, 0, .1, -.17); t.rotation.x = .35; H.add(t, mesh(new T.TorusGeometry(.045, .018, 6, 12), cm, 0, .2, -.13)); }
    if (c.id === 'mujin') for (let i = 0; i < 9; i++) { const s = mesh(new T.ConeGeometry(.045, .15, 5), hm, ((i % 3) - 1) * .06, .27 - Math.abs((i % 3) - 1) * .02 - (i / 3 | 0) * .025, .06 - (i / 3 | 0) * .075); s.rotation.set(-.5 - (i / 3 | 0) * .35, 0, -((i % 3) - 1) * .4); H.add(s); }
    if (c.id === 'ideun') for (let i = 0; i < 22; i++) { const y = i / 21, r = Math.sqrt(1 - y * y), a = i * 2.4, z = Math.sin(a) * r; if (z > .35 && y < .6) continue; H.add(mesh(new T.IcosahedronGeometry(.045, 1), hm, Math.cos(a) * r * .1, .15 + y * .12, z * .12 - .01)); }
    if (c.id === 'ihyeon') for (const s of [-1, 1]) H.add(mesh(new T.IcosahedronGeometry(.058, 2), hm, s * .075, .235, -.03), mesh(new T.TorusGeometry(.034, .012, 6, 12), cm, s * .06, .2, -.02));
    if (c.id === 'haram') for (const s of [-1, 1]) { const t = mesh(new T.CapsuleGeometry(.036, .15, 4, 8), hm, s * .115, .03, -.05); t.rotation.z = s * .25; H.add(t, mesh(new T.TorusGeometry(.036, .014, 6, 12), cm, s * .1, .12, -.05)); }
    if (c.id === 'baroun') for (const s of [-1, 1]) { const g = mesh(new T.TorusGeometry(.036, .009, 6, 16), cm, s * .046, .125, .125); H.add(g); }
    if (c.id === 'taeo') for (let i = 0; i < 6; i++) { const a = -.5 + i * .5, s = mesh(new T.IcosahedronGeometry(.05, 1), hm, 0, .15 + Math.cos(a) * .125, -Math.sin(a) * .135); s.scale.set(.75, 1.25, 1.1); H.add(s); }
    if (c.id === 'doha') { const b = mesh(new T.SphereGeometry(.122, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), cm, 0, .165, -.005); b.scale.set(.92, .95, 1.12); const r = mesh(new T.TorusGeometry(.112, .02, 6, 24), cm, 0, .17, -.005); r.scale.set(.92, 1.12, 1); r.rotation.x = Math.PI / 2; H.add(b, r); }
    if (c.id === 'baeksan') H.add(mesh(new T.IcosahedronGeometry(.055, 2), hm, 0, .236, -.05), mesh(new T.TorusGeometry(.034, .012, 6, 12), toon(0x46546e), 0, .205, -.04));
    if (c.id === 'jio' || c.id === 'geonwoo') { const b = mesh(new T.TorusGeometry(.088, .012, 6, 24), cm, 0, .152, .012); b.scale.set(1, 1.2, 1.8); b.rotation.x = Math.PI / 2 - .12; H.add(b); }
    // 보호대·토시·등번호: 가만히 선 자세에서 뼈에 붙인다
    const S = SHEET[c.id], at = (n: string) => this.bone[n].getWorldPosition(V()), band = (a: string, b: string, from: number, to: number, r: number) => { const A = at(a), B = at(b), L = A.distanceTo(B), g = new T.Mesh(new T.CylinderGeometry(r * .92 * k, r * k, L * (to - from), 12, 1, true), cm); g.position.copy(A).lerp(B, (from + to) / 2); g.quaternion.setFromUnitVectors(UP, A.clone().sub(B).normalize()); g.castShadow = true; this.root.add(g); g.updateMatrixWorld(true); this.bone[a].attach(g); };
    const has = (g: string, s: string) => S.gear.includes(g + s as never) || S.gear.includes(g + 's' as never); this.root.updateWorldMatrix(true, true);
    for (const [s, e] of [['L', '_l'], ['R', '_r']]) { const thin = girl ? .85 : 1; if (has('sleeve', s)) { band('lowerarm' + e, 'hand' + e, .02, .9, .056 * thin); band('upperarm' + e, 'lowerarm' + e, .6, 1, .066 * thin); } if (has('wrist', '')) band('lowerarm' + e, 'hand' + e, .78, .95, .046 * thin); if (has('elbow', '')) band('lowerarm' + e, 'hand' + e, -.06, .2, .064 * thin); if (has('knee', s)) band('calf' + e, 'foot' + e, -.09, .14, .084 * thin); if (has('sock', '')) band('calf' + e, 'foot' + e, .14, .88, .076 * thin); }
    const no = document.createElement('canvas'), ng = no.getContext('2d')!; no.width = no.height = 128; ng.font = '900 92px system-ui,sans-serif'; ng.textAlign = 'center'; ng.textBaseline = 'middle'; ng.lineWidth = 12; ng.strokeStyle = team ? '#33364f' : css(kit.c[0]); ng.fillStyle = team ? '#ff9a70' : css(kit.c[2]); ng.strokeText(String(S.num), 64, 68); ng.fillText(String(S.num), 64, 68);
    const nt = new T.CanvasTexture(no); nt.colorSpace = T.SRGBColorSpace; const nm = new T.MeshBasicMaterial({ map: nt, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }); nm.userData.outlineParameters = { visible: false }; const back = mesh(new T.PlaneGeometry(.25 * k, .25 * k), nm); back.position.copy(at('spine_03')); back.position.y += .02 * k; back.position.z -= (girl ? .14 : .19) * k; back.rotation.y = Math.PI; this.root.add(back); back.updateMatrixWorld(true); this.bone.spine_03.attach(back);
    H.traverse(o => o.castShadow = true); for (const s of ['hand_l', 'hand_r']) this.bone[s].scale.setScalar(1.12);
    this.arms = [-1, 1].map(s => { const e = s < 0 ? '_r' : '_l'; return { up: this.bone['upperarm' + e], lo: this.bone['lowerarm' + e], hand: this.bone['hand' + e], s, w: 0, t: V() }; });
    this.mix = new T.AnimationMixer(m); for (const n of [...LOOPS, ...POSES, ...EMOTES]) { const a = this.act[n] = this.mix.clipAction(clips[n]); a.play(); a.weight = n === 'Idle_Loop' ? 1 : 0; if (POSES.includes(n as never)) a.timeScale = 0; else a.time = Math.random() * a.getClip().duration; }
    this.raw = ['pelvis', 'spine_01', 'spine_03', 'neck_01', 'upperarm_l', 'lowerarm_l', 'upperarm_r', 'lowerarm_r'].map(n => [this.bone[n], this.bone[n].quaternion.clone()]);
    const flat = (color: number, opacity: number) => { const f = new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }); f.userData.outlineParameters = { visible: false }; return f; };
    const am = flat(c.color, .85), ag = new T.ConeGeometry(.055, .42, 4); for (let i = 0; i < 9; i++) { const t = i / 9 * Math.PI * 2, f = mesh(ag, am, Math.sin(t) * .52, .2, Math.cos(t) * .52); f.scale.y = i % 2 ? .6 : 1; f.rotation.order = 'YXZ'; f.rotation.set(.35, t, 0); this.aura.add(f); } this.aura.add(flame(c.color)); this.aura.visible = false; this.root.add(this.aura);
    this.shadow = mesh(new T.CircleGeometry(.34, 20), flat(0x2b1430, .22)); this.ring = new T.Mesh(new T.RingGeometry(.44, .52, 36), flat(team ? 0xff7a45 : 0x54e0cf, .4)); this.shadow.rotation.x = this.ring.rotation.x = -Math.PI / 2; this.shadow.layers.set(1); this.ring.layers.set(1);
  }
  private ik(a: Arm, target: T.Vector3 | null, dt: number, fast = 16) {
    if (target) { if (a.w < .05) a.t.copy(target); else a.t.lerp(target, 1 - Math.exp(-dt * 38)); } a.w += ((target ? 1 : 0) - a.w) * (1 - Math.exp(-dt * fast)); if (a.w < .02) return;
    const S = a.up.getWorldPosition(a1), E = a.lo.getWorldPosition(a2), W = a.hand.getWorldPosition(a3), l1 = S.distanceTo(E), l2 = E.distanceTo(W), goal = a4.copy(W).lerp(a.t, a.w), d = goal.clone().sub(S), n = clamp(d.length(), .12, l1 + l2 - .01); d.normalize();
    const pole = a5.set(a.s * .7, -.75, -.45).applyAxisAngle(UP, this.root.rotation.y); pole.addScaledVector(d, -pole.dot(d)).normalize();
    const c = clamp((l1 * l1 + n * n - l2 * l2) / (2 * l1 * n), -1, 1), el = S.clone().addScaledVector(d, l1 * c).addScaledVector(pole, l1 * Math.sqrt(1 - c * c)), end = S.clone().addScaledVector(d, n);
    turn(a.up, q3.setFromUnitVectors(E.clone().sub(S).normalize(), el.clone().sub(S).normalize())); a.up.updateWorldMatrix(false, true);
    a.lo.getWorldPosition(a2); a.hand.getWorldPosition(a3); turn(a.lo, q3.setFromUnitVectors(a3.clone().sub(a2).normalize(), end.sub(a2).normalize())); a.lo.updateWorldMatrix(false, true);
  }
  update(p: Player, ball: boolean, dt: number, sim: Sim) {
    const a = p.act, k = a.k, sp = Math.hypot(p.vx, p.vz), rootY = p.face, L = (x: number, y: number, z: number) => V().set(x, y, z).applyAxisAngle(UP, rootY).add(this.root.position);
    this.cheer = k === 'none' ? Math.max(0, this.cheer - dt) : 0; this.root.position.set(p.x, p.y + Math.abs(Math.sin(this.cheer * 7)) * .16 * Math.min(1, this.cheer * 3), p.z); this.root.rotation.y = rootY; if (!ball || k !== 'shot') this.dunk = false;
    const g0 = p.ultT > 0 ? .28 + Math.sin(p.ultT * 9) * .12 : 0; if (g0 !== this.glow) { this.glow = g0; for (const n in this.mats) if (n === 'hair' || n === 'shoe') (this.mats[n] as T.MeshToonMaterial).emissive.set(p.c.color).multiplyScalar(g0); } this.aura.visible = g0 > 0; if (g0) { this.aura.rotation.y += dt * 3; this.aura.scale.set(1, .8 + g0 * 1.2, 1); } this.ring.scale.setScalar(g0 ? 1.15 + g0 * .5 : 1);
    // 몸 전체 동작 고르기
    const w: Partial<Record<Name, number>> = {}, foe = sim.carrier && sim.carrier.team !== p.team && dist(p, sim.carrier) < 3.2 && k === 'none', hold = p.hold || k === 'screen', low = hold || foe, run = clamp((sp - .5) / 2, 0, 1), fast = clamp((sp - 5) / 1.8, 0, 1); let time = -1, pose: Name | null = null;
    if (k === 'shot' && !a.close || k === 'fake') { pose = 'shot'; time = k === 'fake' ? Math.sin(Math.min(1, a.t / a.dur) * Math.PI) * .27 : a.t < .28 ? a.t : Math.min(1.09, .28 + (a.t - .28) / (a.dur - .28) * .64); }
    else if (k === 'shot' && a.t < .24) { pose = 'shot'; time = a.t; } else if (p.y > .04) { pose = 'Jump_Loop'; time = .1; }
    else if (k === 'fall') { if (a.t < .55) { pose = 'Hit_Knockback'; time = a.t / .55 * .8; } else { pose = 'LayToIdle'; time = clamp((a.t - .7) / (a.dur - .7), 0, 1) * 1.5; } }
    else if (k === 'stumble' || k === 'flub') { pose = 'Hit_Chest'; time = Math.min(.32, a.t * .5); }
    if (pose) { w[pose] = 1; this.act[pose].time = time; } else if (this.emote && !ball) w[this.emote] = 1; else if (low) { w.Crouch_Idle_Loop = 1 - run; w.Crouch_Fwd_Loop = run; } else { w.Idle_Loop = 1 - run; w.Jog_Fwd_Loop = run * (1 - fast); w.Sprint_Loop = run * fast; }
    const g = 1 - Math.exp(-dt * (pose ? 22 : 13)); for (const n in this.act) { const x = this.act[n as Name]; x.weight += ((w[n as Name] ?? 0) - x.weight) * g; }
    // 옆걸음·뒷걸음: 다리를 가는 쪽으로 돌리고 뒤로 갈 때는 거꾸로 돌린다
    let rel = sp > .5 ? Math.atan2(p.vx, p.vz) - rootY : 0; rel = Math.atan2(Math.sin(rel), Math.cos(rel)); const back = Math.abs(rel) > 1.75; if (back) rel -= Math.sign(rel) * Math.PI;
    this.hipYaw += ((pose ? 0 : clamp(rel, -1.2, 1.2)) - this.hipYaw) * (1 - Math.exp(-dt * 12)); const dir = back ? -1 : 1, legs = 1 / this.k;
    this.act.Jog_Fwd_Loop.timeScale = dir * clamp(sp / 3.6, .5, 1.5) * legs; this.act.Sprint_Loop.timeScale = dir * clamp(sp / 6, .7, 1.4) * legs; this.act.Crouch_Fwd_Loop.timeScale = dir * clamp(sp / 1.7, .6, 2.6) * legs; for (const [b, q] of this.raw) b.quaternion.copy(q); this.mix.update(dt); for (const [b, q] of this.raw) q.copy(b.quaternion); // 믹서는 값이 안 바뀐 뼈를 다시 쓰지 않아서, 아래에서 더 돌린 것을 먼저 되돌린다
    // 기울기: 돌파는 앞으로, 방향 전환은 옆으로
    const drive = ['drive', 'power', 'cross', 'seal', 'dash', 'euro'].includes(k), wantLean = drive ? .38 : k === 'hes' || k === 'stop' ? -.12 : k === 'stepback' || k === 'slide' || k === 'shot' && a.back ? -.2 : k === 'steal' ? .4 : ball && k === 'none' ? .16 : low ? .12 : 0, side = k === 'cross' || k === 'slide' || k === 'euro' && a.t < .2 ? Math.sin(Math.atan2(a.dx, a.dz) - rootY) * .42 : k === 'stumble' || k === 'flub' ? Math.sin(a.t * 14) * .3 : 0; this.lean += (wantLean - this.lean) * (1 - Math.exp(-dt * 12)); this.roll += (side - this.roll) * (1 - Math.exp(-dt * 14));
    this.root.updateWorldMatrix(true, true); const fw = L(0, 0, 1).sub(this.root.position), rt = L(1, 0, 0).sub(this.root.position), spinA = k === 'spin' ? a.t / a.dur * Math.PI * 2 : k === 'seal' ? Math.PI * Math.min(1, a.t * 6, (a.dur - a.t) * 6) : 0;
    if (spinA) { this.root.rotation.y = rootY + spinA; this.root.updateWorldMatrix(true, true); }
    turn(this.bone.pelvis, q1.setFromAxisAngle(UP, this.hipYaw)); turn(this.bone.pelvis, q1.setFromAxisAngle(fw, -this.roll)); this.bone.pelvis.updateWorldMatrix(false, true);
    turn(this.bone.spine_01, q1.setFromAxisAngle(UP, -this.hipYaw * .6)); turn(this.bone.spine_01, q1.setFromAxisAngle(rt, this.lean)); this.bone.spine_01.updateWorldMatrix(false, true); turn(this.bone.spine_03, q1.setFromAxisAngle(UP, -this.hipYaw * .4)); turn(this.bone.neck_01, q1.setFromAxisAngle(rt, -this.lean * .6)); this.bone.spine_03.updateWorldMatrix(false, true);
    // 손과 공
    const [R, Lf] = this.arms, K = this.k; let r: T.Vector3 | null = null, l: T.Vector3 | null = null;
    if (ball) {
      if (k === 'shot' || k === 'fake') {
        if (k === 'shot' && a.close && a.t > .2) {
          const u = clamp((a.t - .2) / (a.end - .2), 0, 1), near = dist(p, HOOP) < 1.5, hand = a.switched ? 1 : -1; this.dunk ||= near && p.c.height > 1.88 && !a.hook; const top = this.dunk ? 3.18 : p.y + p.c.height * 1.2, b = L(hand * (a.hook ? .5 : .16) * (1 - u * .5), p.c.height * .72 + (top - p.y - p.c.height * .72) * Math.min(1, u * 1.35), .3 - (a.hook ? .25 : 0));
          if (this.dunk && u > .55) b.lerp(V().set(HOOP.x, 3.2, HOOP.z), (u - .55) / .45); this.ballAt.lerp(b, 1 - Math.exp(-dt * 30)); const h = this.ballAt.clone().addScaledVector(fw, -.08); h.y -= .08; if (a.switched) l = h; else { r = h; if (u < .5) l = this.ballAt.clone().addScaledVector(rt, .12); }
        } else { const m = R.hand.getWorldPosition(V()).add(Lf.hand.getWorldPosition(V())).multiplyScalar(.5).addScaledVector(fw, .1); m.y += .07; this.ballAt.lerp(m, 1 - Math.exp(-dt * 32)); r = this.ballAt.clone().addScaledVector(rt, -.11).addScaledVector(fw, -.05); l = this.ballAt.clone().addScaledVector(rt, .13); }
      } else {
        if (k === 'cross' && a.t < .1 && this.lastCross < 0) { this.side *= -1; this.ph = 0; this.lastCross = 1; } if (k !== 'cross' || a.t > .15) this.lastCross = -1;
        this.ph = (this.ph + dt * (k === 'cross' ? 2.6 : 1.75 + sp * .1)) % 1; const f = this.ph, top = (low ? .7 : k === 'cross' ? .72 : drive ? .82 : .95) * K, s = this.side; // 0 ~ .28 내려감, ~ .56 올라옴, 그 뒤 손에 붙음
        const y = f < .28 ? top + (.13 - top) * (f / .28) ** 1.3 : f < .56 ? .13 + (top - .13) * Math.sin((f - .28) / .28 * Math.PI / 2) : top + Math.sin((f - .56) / .44 * Math.PI) * .09, sweep = k === 'cross' ? clamp(a.t / .24, 0, 1) * 2 - 1 : 1, wide = this.root.position, b = L(s * sweep * .36 * K, y - p.y, (.36 + sp * .028) * K); void wide;
        this.ballAt.lerp(b, 1 - Math.exp(-dt * 45)); const h = L(s * (k === 'cross' ? Math.max(-.2, sweep) : 1) * .36 * K, Math.max(this.ballAt.y + .12, top * .86) - p.y, (.33 + sp * .028) * K); if (s < 0) r = h; else l = h;
        if (k === 'cross') { const o = L(-s * .34 * K, .8 * K, .3); if (s < 0) l = o; else r = o; }
      }
    } else {
      this.ballAt.set(sim.ball.x, sim.ball.y, sim.ball.z);
      if (k === 'block' && a.t < .72) { const u = clamp(a.t / .2, 0, 1), y = p.c.height * (.75 + .52 * u); r = L(-.13, y, .3); l = L(.17, y - .06, .26); }
      else if (this.cheer > 0) { r = L(-.32 * K, 2.02 * K + Math.sin(this.cheer * 14) * .06, .08); if (p.c.power > .97) l = L(.32 * K, 2.02 * K + Math.sin(this.cheer * 14 + 1) * .06, .08); }
      else if (k === 'steal') r = V().set(sim.ball.x, 1, sim.ball.z);
      else if (k === 'throw') { r = L(-.14, 1.3 * K, .62 * K); l = L(.14, 1.3 * K, .62 * K); }
      else if (k === 'shot' && a.close) { r = L(-.14, p.c.height * 1.1, .36); }
      else if (low) { const o = hold ? .72 : .5; r = L(-o * K, (hold ? 1.05 : .92) * K, .34 * K); l = L(o * K, (hold ? 1.3 : 1.05) * K, .38 * K); }
      else if (sim.ball.mode === 'pass' && sim.ball.to === p.i || sim.ball.mode === 'loose' && dist(p, sim.ball) < 1.5) { r = L(-.12, 1.25 * K, .42 * K); l = L(.12, 1.25 * K, .42 * K); }
    }
    this.ik(R, r, dt, ball || k === 'block' ? 26 : 12); this.ik(Lf, l, dt, ball || k === 'block' ? 26 : 12);
    this.shadow.position.set(p.x, .012, p.z); this.shadow.scale.setScalar(1 - p.y * .35); this.ring.position.set(p.x, .016, p.z);
  }
}
