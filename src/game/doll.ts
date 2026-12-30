import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { Char } from '../core/chars.ts';
import { SHEET } from '../core/sheet.ts';
import { KITS } from '../core/goals.ts';
import { flame } from './sparks.ts';
import { Head, loadHeads } from './face.ts';
import { jersey, shoe, shorts } from './cloth.ts';

/** 우리 팀 유니폼: 윗옷, 바지, 번호 */
/** 발밑 고리와 테두리에 쓰는 팀 색 */
export const TEAM = [0x3fffe6, 0xff2545];
export const kit = { c: KITS[0].c };
import { HOOP, clamp, dist, type Player, type Sim } from '../core/sim.ts';

/** 가장자리에 걸리는 뒤쪽 노을빛 */
export const rim = { value: new T.Color(1, .5, .3) };
const edge = (m: T.Material): T.Material['onBeforeCompile'] => s => { s.uniforms.rimC = rim; const u = m.userData; if (u.wrap) { // 토시와 보호대: 몸의 그 자리를 칠하고 살짝 부풀린다
    s.uniforms.wA = { value: u.wrap.a }; s.uniforms.wB = { value: u.wrap.b }; s.uniforms.wC = { value: u.wrap.c }; const at = 'float wrapAt(vec3 p, int i) { vec3 d = wB[i].xyz - wA[i].xyz; float l = dot(d, d); if (l < 1e-6) return 0.; float t = dot(p - wA[i].xyz, d) / l; return t > 0. && t < 1. && length(p - wA[i].xyz - d * t) < .13 ? 1. : 0.; }';
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 wA[6], wB[6]; varying vec3 vRest;\n' + at).replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; for (int i = 0; i < 6; i++) if (wrapAt(position, i) > 0.) { transformed += normal * wA[i].w; break; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 wA[6], wB[6]; uniform vec3 wC; varying vec3 vRest;\n' + at).replace('#include <map_fragment>', 'for (int i = 0; i < 6; i++) if (wrapAt(vRest, i) > 0.) { diffuseColor.rgb = wC; break; }');
  } s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 rimC;').replace('#include <opaque_fragment>', `float rm = pow(1. - saturate(dot(normalize(vViewPosition), normal)), 2.6); outgoingLight += rimC * smoothstep(.22, .5, rm) * (.35 + .65 * saturate(normal.y + .35)) * (.25 + diffuseColor.rgb) * ${u.soft ? '.3' : '1.'};${u.hair ? ' float gl = smoothstep(.1, .02, abs(normal.y - .5 - (diffuseColor.g / max(.01, diffuse.g) - .8) * .35)); outgoingLight += gl * (diffuse * .5 + .1);' : ''}\n#include <opaque_fragment>`); };
const ramp = new T.DataTexture(new Uint8Array([112, 150, 228, 255]), 4, 1, T.RedFormat); ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true;
export const toon = (color: number, outline = true) => { const m = new T.MeshToonMaterial({ color, gradientMap: ramp }); m.onBeforeCompile = (s, r) => edge(m)(s, r); m.customProgramCacheKey = () => `toon${+!!m.userData.soft}${+!!m.userData.hair}${+!!m.userData.wrap}`; m.userData.outlineParameters = { visible: outline, thickness: .0035 }; return m; };
const mesh = (g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); return o; };

const LOOPS = ['Idle_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Crouch_Idle_Loop'] as const, POSES = ['shot', 'Jump_Loop', 'Hit_Knockback', 'LayToIdle', 'Hit_Chest'] as const, EMOTES = ['Idle_FoldArms_Loop', 'Dance_Loop'] as const;
export type Emote = typeof EMOTES[number];
type Name = typeof LOOPS[number] | typeof POSES[number] | Emote;
const body: Record<string, T.Object3D> = {}, clips = {} as Record<Name, T.AnimationClip>;
export async function loadDolls() {
  const l = new GLTFLoader(), base = import.meta.env.BASE_URL, [m, f, j] = await Promise.all([l.loadAsync(base + 'male.glb'), l.loadAsync(base + 'female.glb'), fetch(base + 'clips.json').then(r => r.json()), loadHeads()]);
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
interface Arm { up: T.Object3D; lo: T.Object3D; hand: T.Object3D; s: number; w: number; t: T.Vector3; /** 손이 지난 칸에 있던 자리 */ g: T.Vector3 }

export class Doll {
  root = new T.Group(); shadow: T.Mesh; ring: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>; ballAt = V(); dunk = false; cheer = 0; roar = false; /** 공이 바닥에 닿은 순간 */ thump = false; private got = 0; private rel = 0; private flick = 0; private knee = 0; private wasAt = V(); private moved = V(); emote: Emote | null = null;
  private mix: T.AnimationMixer; private act = {} as Record<Name, T.AnimationAction>; private bone: Record<string, T.Object3D> = {}; private arms: Arm[]; private k: number; private mats: Record<string, T.MeshToonMaterial> = {}; face: Head; sad = false; private glow = 0; private aura = new T.Group();
  private side = -1; private raw: [T.Object3D, T.Quaternion][] = []; private lastCross = -1; private ph = 0; private lean = 0; private roll = 0; private hipYaw = 0;
  constructor(public c: Char, public team: 0 | 1) {
    const girl = !!c.girl, m = clone(body[girl ? 'f' : 'm']); this.root.add(m); const k = this.k = c.height / (girl ? 1.72 : 1.84), wide = .9 + c.power * .1; m.scale.set(k * wide, k, k * wide);
    const S = SHEET[c.id], A = team ? 0x1f1c2e : kit.c[0], B = team ? 0xff3b4e : kit.c[1], I = team ? 0xffe3e0 : kit.c[2], mats = this.mats, cloth: Record<string, () => T.Texture> = { jersey: () => jersey(A, B, I, team ? '골목' : '옥상', S.num), shorts: () => shorts(A, B, I), shoe: () => shoe(c.color) }, col: Record<string, number> = { skin: c.skin, trim: B, hem: B, sock: 0xffffff };
    m.traverse(o => { this.bone[o.name] = o; const s = o as T.SkinnedMesh; if (!s.isMesh) return; const n = (s.material as T.Material).name; if (!mats[n]) { const t = mats[n] = toon(col[n] ?? 0xffffff, n !== 'trim' && n !== 'hem'); t.side = n === 'skin' || n === 'shoe' || n === 'sock' ? T.FrontSide : T.DoubleSide; if (cloth[n]) t.map = cloth[n](); } s.material = mats[n]; s.castShadow = true; s.frustumCulled = false; });
    const head = this.bone.Head, H = new T.Group(); head.add(H); m.updateWorldMatrix(true, true); head.getWorldQuaternion(q1); H.quaternion.copy(q1.invert()); head.scale.setScalar(1.26); H.quaternion.multiply(q2.setFromAxisAngle(a1.set(1, 0, 0), -.13)); H.scale.set(1 / Math.sqrt(wide), 1, 1 / Math.sqrt(wide)); // 머리를 조금 크게
    this.face = new Head(c, toon); mats.hair = this.face.hair; H.add(this.face.root); const cm = toon(c.color), tie = (x: number, y: number, z: number, r: number, a = 0, b = 0) => { const t = mesh(new T.TorusGeometry(r, r * .42, 6, 14), cm, x, y, z); t.rotation.set(a, b, 0); H.add(t); };
    if (c.id === 'seoyoon') tie(0, .187, -.124, .021, .5);
    if (c.id === 'haram') for (const s of [-1, 1]) tie(s * .112, .152, -.03, .019, 0, s * 1.2);
    if (c.id === 'baroun') { for (const s of [-1, 1]) { H.add(mesh(new T.TorusGeometry(.029, .0032, 6, 24), cm, s * .036, .066, .116)); const a = mesh(new T.CylinderGeometry(.0025, .0025, .1, 5), cm, s * .083, .07, .066); a.rotation.set(Math.PI / 2, 0, s * -.36); H.add(a); } const b = mesh(new T.CylinderGeometry(.0028, .0028, .016, 5), cm, 0, .07, .118); b.rotation.z = Math.PI / 2; H.add(b); }
    if (c.id === 'doha') { const b = mesh(new T.SphereGeometry(.127, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), cm, 0, .13, -.012); b.scale.set(.93, .98, 1.02); b.rotation.x = -.16; const r = mesh(new T.CylinderGeometry(.124, .121, .042, 24, 1, true), toon(0xb84a30), 0, .138, -.012); r.scale.set(.95, 1, 1.03); r.rotation.x = -.16; r.material.side = T.DoubleSide; H.add(b, r); }
    if (c.id === 'jio' || c.id === 'geonwoo') { const R = c.id === 'jio' ? .121 : .108, b = mesh(new T.CylinderGeometry(R, R - .001, .026, 28, 1, true), cm, 0, .128, -.006); b.scale.set(.96, 1, 1.09); b.rotation.x = -.12; cm.side = T.DoubleSide; H.add(b); }
    // 보호대·토시·등번호: 가만히 선 자세에서 뼈에 붙인다
    const at = (n: string) => m.worldToLocal(this.bone[n].getWorldPosition(V())), wraps: T.Vector4[] = [], ends: T.Vector4[] = [], band = (a: string, b: string, from: number, to: number, fat = .004) => { const A = at(a), B = at(b), d = B.clone().sub(A); wraps.push(new T.Vector4(...A.clone().addScaledVector(d, from).toArray(), fat)); ends.push(new T.Vector4(...A.addScaledVector(d, to).toArray(), 0)); };
    const has = (g: string, s: string) => S.gear.includes(g + s as never) || S.gear.includes(g + 's' as never); this.root.updateWorldMatrix(true, true);
    for (const [s, e] of [['L', '_l'], ['R', '_r']]) { if (has('sleeve', s)) { band('lowerarm' + e, 'hand' + e, 0, .93); band('upperarm' + e, 'lowerarm' + e, .5, 1.02); } if (has('wrist', '')) band('lowerarm' + e, 'hand' + e, .76, .95, .007); if (has('elbow', '')) band('lowerarm' + e, 'hand' + e, -.14, .2, .009); if (has('knee', s)) { band('calf' + e, 'foot' + e, 0, .17, .012); band('thigh' + e, 'calf' + e, .86, 1.01, .012); } if (has('sock', '')) band('calf' + e, 'foot' + e, .14, .95, .006); }
    while (wraps.length < 6) { wraps.push(new T.Vector4()); ends.push(new T.Vector4()); } mats.skin.userData.wrap = { a: wraps, b: ends, c: new T.Color(c.color) };
    H.traverse(o => { o.castShadow = !(o as T.Mesh<T.BufferGeometry, T.Material>).material?.transparent; }); for (const s of ['hand_l', 'hand_r']) this.bone[s].scale.setScalar(1.12);
    this.arms = [-1, 1].map(s => { const e = s < 0 ? '_r' : '_l'; return { up: this.bone['upperarm' + e], lo: this.bone['lowerarm' + e], hand: this.bone['hand' + e], s, w: 0, t: V(), g: V() }; });
    this.mix = new T.AnimationMixer(m); for (const n of [...LOOPS, ...POSES, ...EMOTES]) { const a = this.act[n] = this.mix.clipAction(clips[n]); a.play(); a.weight = n === 'Idle_Loop' ? 1 : 0; if (POSES.includes(n as never)) a.timeScale = 0; else a.time = Math.random() * a.getClip().duration; }
    this.raw = ['pelvis', 'spine_01', 'spine_03', 'neck_01', 'upperarm_l', 'lowerarm_l', 'upperarm_r', 'lowerarm_r', 'thigh_l', 'calf_l', 'thigh_r', 'calf_r'].map(n => [this.bone[n], this.bone[n].quaternion.clone()]);
    const flat = (color: number, opacity: number) => { const f = new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }); f.userData.outlineParameters = { visible: false }; return f; };
    const am = flat(c.color, .85), ag = new T.ConeGeometry(.055, .42, 4); for (let i = 0; i < 9; i++) { const t = i / 9 * Math.PI * 2, f = mesh(ag, am, Math.sin(t) * .52, .2, Math.cos(t) * .52); f.scale.y = i % 2 ? .6 : 1; f.rotation.order = 'YXZ'; f.rotation.set(.35, t, 0); this.aura.add(f); } this.aura.add(flame(c.color)); this.aura.visible = false; this.root.add(this.aura);
    this.shadow = mesh(new T.CircleGeometry(.34, 20), flat(0x2b1430, .22)); this.ring = new T.Mesh(new T.RingGeometry(.4, .54, 36), flat(TEAM[team], .95)); this.shadow.rotation.x = this.ring.rotation.x = -Math.PI / 2; this.shadow.layers.set(1); this.ring.layers.set(1);
  }
  /** 손이 한 칸에 갈 수 있는 거리를 막는다. 머리 위에서 허리로 한 번에 튀지 않게 */
  private reach(a: Arm, to: T.Vector3, dt: number) { a.g.add(this.moved); const d = to.clone().sub(a.g); if (d.length() < 1.6) d.clampLength(0, 15 * dt); return to.copy(a.g.add(d)); }
  private ik(a: Arm, target: T.Vector3 | null, dt: number, fast = 16) {
    if (target) { if (a.w < .05) a.t.copy(target); else a.t.lerp(target, 1 - Math.exp(-dt * 38)); } a.w += ((target ? 1 : 0) - a.w) * (1 - Math.exp(-dt * fast)); if (a.w < .02) { a.hand.getWorldPosition(a.g); return; }
    const S = a.up.getWorldPosition(a1), E = a.lo.getWorldPosition(a2), W = a.hand.getWorldPosition(a3), l1 = S.distanceTo(E), l2 = E.distanceTo(W), goal = this.reach(a, a4.copy(W).lerp(a.t, a.w), dt), d = goal.clone().sub(S), n = clamp(d.length(), .12, l1 + l2 - .01); d.normalize();
    const pole = a5.set(a.s * .7, -.75, -.45).applyAxisAngle(UP, this.root.rotation.y); pole.addScaledVector(d, -pole.dot(d)).normalize();
    const c = clamp((l1 * l1 + n * n - l2 * l2) / (2 * l1 * n), -1, 1), el = S.clone().addScaledVector(d, l1 * c).addScaledVector(pole, l1 * Math.sqrt(1 - c * c)), end = S.clone().addScaledVector(d, n);
    turn(a.up, q3.setFromUnitVectors(E.clone().sub(S).normalize(), el.clone().sub(S).normalize())); a.up.updateWorldMatrix(false, true);
    a.lo.getWorldPosition(a2); a.hand.getWorldPosition(a3); turn(a.lo, q3.setFromUnitVectors(a3.clone().sub(a2).normalize(), end.sub(a2).normalize())); a.lo.updateWorldMatrix(false, true);
  }
  /** 손에 든 공을 b 로 옮긴다. 한 번에 튀지 않게 빠르기를 막는다 */
  jump = false;
  private carry(b: T.Vector3, rate: number, dt: number, sp: number) { if (this.jump) { this.jump = false; this.ballAt.copy(b); return; } const d = b.clone().sub(this.ballAt).multiplyScalar(1 - Math.exp(-dt * rate)); this.ballAt.add(d.clampLength(0, (11 + sp) * dt)); if (this.ballAt.y > 2.8 && Math.abs(this.ballAt.x) < 1.05) this.ballAt.z = Math.max(this.ballAt.z, 1.36); } // 백보드를 뚫지 않는다
  /** 경기장에서는 옷 테두리를 팀 색으로 두른다 */
  mark() { const c = new T.Color(TEAM[this.team]).multiplyScalar(this.team ? .8 : .55); for (const n of ['jersey', 'shorts', 'shoe', 'sock']) { const o = this.mats[n]?.userData.outlineParameters; if (o?.visible) { o.color = c.toArray(); o.thickness = .0052; } } }
  /** 날아온 공을 지금 있는 자리에서 받아 두 손으로 끌어안는다 */
  take(at: T.Vector3) { if (at.distanceTo(this.root.position) > 3.2) { this.jump = true; return; } this.ballAt.copy(at); this.got = .24; this.ph = .6; }
  update(p: Player, ball: boolean, dt: number, sim: Sim) {
    const a = p.act, k = a.k, sp = Math.hypot(p.vx, p.vz), rootY = p.face, L = (x: number, y: number, z: number) => V().set(x, y, z).applyAxisAngle(UP, rootY).add(this.root.position);
    if (!ball) this.jump = false; this.cheer = k === 'none' ? Math.max(0, this.cheer - dt) : 0; this.root.position.set(p.x, p.y + Math.abs(Math.sin(this.cheer * 7)) * .16 * Math.min(1, this.cheer * 3), p.z); this.root.rotation.y = rootY; const step = this.moved.copy(this.root.position).sub(this.wasAt).clone(); this.wasAt.copy(this.root.position); if (ball && k === 'shot' && !a.hit) { this.rel = a.t; this.flick = 0; } else if (k === 'shot' && a.hit && a.t - this.rel < .1 && !a.close) this.flick = .45; else this.flick = k === 'shot' || k === 'none' ? Math.max(0, this.flick - dt) : 0; if (!ball || k !== 'shot') this.dunk = false;
    const g0 = p.ultT > 0 ? .28 + Math.sin(p.ultT * 9) * .12 : 0; if (g0 !== this.glow) { this.glow = g0; for (const n in this.mats) if (n === 'hair' || n === 'shoe') this.mats[n].emissive.set(p.c.color).multiplyScalar(g0); } this.aura.visible = g0 > 0; if (g0) { this.aura.rotation.y += dt * 3; this.aura.scale.set(1, .8 + g0 * 1.2, 1); } this.ring.scale.setScalar(g0 ? 1.15 + g0 * .5 : 1);
    // 몸 전체 동작 고르기
    const w: Partial<Record<Name, number>> = {}, foe = sim.carrier && sim.carrier.team !== p.team && dist(p, sim.carrier) < 3.2 && k === 'none', hold = p.hold || k === 'screen', low = hold || foe, fast = clamp((sp - 5) / 1.8, 0, 1), beat = (.8 + sp * .06) * (1 - fast) + fast, stride = sp < .3 ? 0 : clamp(sp / ((6.2 + 3.2 * fast) * this.k * beat), .12, 1); // 동작의 원래 빠르기는 6.2 와 9.4 m/s. 모자라는 만큼은 보폭을 줄여 발이 미끄러지지 않게 한다
     let time = -1, pose: Name | null = null;
    if (k === 'shot' && !a.close || k === 'fake') { pose = 'shot'; const out = a.t - this.rel; time = k === 'fake' ? Math.sin(Math.min(1, a.t / a.dur) * Math.PI) * .2 : !a.hit ? a.t < .28 ? a.t * .72 : Math.min(.31, .2 + (a.t - .28) * .8) : Math.min(.92, .31 + Math.min(out, .1) + Math.max(0, out - .1) * 1.6); } // 뜰 때까지 무릎을 굽혔다 펴고, 놓을 때까지 머리 위에서 기다린다
    else if (k === 'shot' && a.t < .26) { if (sp < 1.2) { pose = 'shot'; time = a.t * .75; } } else if (p.y > .04) { pose = 'Jump_Loop'; time = .1; }
    else if (k === 'fall') { if (a.t < .55) { pose = 'Hit_Knockback'; time = a.t / .55 * .8; } else { pose = 'LayToIdle'; time = clamp((a.t - .7) / (a.dur - .7), 0, 1) * 1.5; } }
    else if (k === 'stumble' || k === 'flub') { pose = 'Hit_Chest'; time = Math.min(.32, a.t * .5); }
    if (pose) { w[pose] = 1; this.act[pose].time = time; } else if (this.emote && !ball) w[this.emote] = 1; else { w[low ? 'Crouch_Idle_Loop' : 'Idle_Loop'] = 1 - stride; w.Jog_Fwd_Loop = stride * (1 - fast); w.Sprint_Loop = stride * fast; }
    const g = 1 - Math.exp(-dt * (pose ? 17 : 11)); for (const n in this.act) { const x = this.act[n as Name]; x.weight += clamp(((w[n as Name] ?? 0) - x.weight) * g, -7 * dt, 7 * dt); }
    // 옆걸음·뒷걸음: 다리를 가는 쪽으로 돌리고 뒤로 갈 때는 거꾸로 돌린다
    let rel = sp > .5 ? Math.atan2(p.vx, p.vz) - rootY : 0; rel = Math.atan2(Math.sin(rel), Math.cos(rel)); const back = Math.abs(rel) > 1.75; if (back) rel -= Math.sign(rel) * Math.PI;
    this.hipYaw += ((pose ? 0 : clamp(rel, -1.2, 1.2)) - this.hipYaw) * (1 - Math.exp(-dt * 12)); const dir = back ? -1 : 1, J = this.act.Jog_Fwd_Loop, Z = this.act.Sprint_Loop, tj = J.getClip().duration, tz = Z.getClip().duration, rate = dir * beat * ((1 - fast) / tj + fast / tz);
    J.timeScale = rate * tj; Z.timeScale = rate * tz; Z.time = J.time / tj * tz; // 두 달리기의 발을 맞춘다
    for (const [b, q] of this.raw) b.quaternion.copy(q); this.mix.update(dt); for (const [b, q] of this.raw) q.copy(b.quaternion); // 믹서는 값이 안 바뀐 뼈를 다시 쓰지 않아서, 아래에서 더 돌린 것을 먼저 되돌린다
    // 기울기: 돌파는 앞으로, 방향 전환은 옆으로
    const drive = ['drive', 'power', 'cross', 'seal', 'dash', 'euro'].includes(k), wantLean = drive ? .38 : k === 'hes' || k === 'stop' ? -.12 : k === 'stepback' || k === 'slide' || k === 'shot' && a.back ? -.2 : k === 'steal' ? .4 : ball && k === 'none' ? .16 : low ? .12 : 0, side = k === 'cross' || k === 'slide' || k === 'euro' && a.t < .2 ? Math.sin(Math.atan2(a.dx, a.dz) - rootY) * .42 : k === 'stumble' || k === 'flub' ? Math.sin(a.t * 14) * .3 : 0; this.lean += (wantLean - this.lean) * (1 - Math.exp(-dt * 12)); this.roll += (side - this.roll) * (1 - Math.exp(-dt * 10));
    this.root.updateWorldMatrix(true, true); const fw = L(0, 0, 1).sub(this.root.position), rt = L(1, 0, 0).sub(this.root.position), spinA = k === 'spin' ? a.t / a.dur * Math.PI * 2 : k === 'seal' ? Math.PI * Math.min(1, a.t * 6, (a.dur - a.t) * 6) : 0;
    if (spinA) { this.root.rotation.y = rootY + spinA; this.root.updateWorldMatrix(true, true); }
    turn(this.bone.pelvis, q1.setFromAxisAngle(UP, this.hipYaw)); turn(this.bone.pelvis, q1.setFromAxisAngle(fw, -this.roll)); this.bone.pelvis.updateWorldMatrix(false, true);
    turn(this.bone.spine_01, q1.setFromAxisAngle(UP, -this.hipYaw * .6)); turn(this.bone.spine_01, q1.setFromAxisAngle(rt, this.lean)); this.bone.spine_01.updateWorldMatrix(false, true); turn(this.bone.spine_03, q1.setFromAxisAngle(UP, -this.hipYaw * .4)); turn(this.bone.neck_01, q1.setFromAxisAngle(rt, -this.lean * .6)); this.bone.spine_03.updateWorldMatrix(false, true);
    // 골밑으로 뛰어오를 때 공 든 쪽 무릎을 올린다
    this.knee += ((k === 'shot' && a.close && a.t > .24 && a.t < a.end + .1 ? 1 : 0) - this.knee) * (1 - Math.exp(-dt * 13)); if (this.knee > .02) { const e = a.switched ? '_l' : '_r', o = a.switched ? '_r' : '_l'; for (const [b, n] of [['thigh' + e, -1.25], ['calf' + e, 1.45], ['thigh' + o, .22], ['calf' + o, .1]] as const) { turn(this.bone[b], q1.setFromAxisAngle(rt, n * this.knee)); this.bone[b].updateWorldMatrix(false, true); } }
    // 손과 공
    const [R, Lf] = this.arms, K = this.k; let r: T.Vector3 | null = null, l: T.Vector3 | null = null;
    if (ball) {
      if (k === 'shot' || k === 'fake') {
        if (k === 'shot' && a.close && a.t > .2) {
          const u = clamp((a.t - .2) / (a.end - .2), 0, 1), near = dist(p, HOOP) < 1.5, hand = a.switched ? 1 : -1; this.dunk ||= near && p.c.height > 1.88 && !a.hook; const top = this.dunk ? 3.18 : p.y + p.c.height * 1.2, b = L(hand * (a.hook ? .5 : .16) * (1 - u * .5), p.c.height * .72 + (top - p.y - p.c.height * .72) * Math.min(1, u * 1.35), .3 - (a.hook ? .25 : 0));
          if (this.dunk && u > .55) b.lerp(V().set(HOOP.x, 3.2, HOOP.z), (u - .55) / .45); this.carry(b, 30, dt, sp); const h = this.ballAt.clone().addScaledVector(fw, -.08); h.y -= .08; if (a.switched) l = h; else { r = h; if (u < .5) l = this.ballAt.clone().addScaledVector(rt, .12); }
        } else { // 가슴으로 모았다가 이마 위로 올린다
          const q = k === 'fake' ? Math.sin(Math.min(1, a.t / a.dur) * Math.PI) * .32 : a.t, e = clamp((q - .1) / .3, 0, 1), up = e * e * (3 - 2 * e); this.ballAt.add(step); this.carry(L(-.06 * up * K, (1.14 + .82 * up) * K, (.38 - .16 * up) * K), a.t < .12 ? 20 : 36, dt, 0);
          r = this.ballAt.clone().addScaledVector(rt, -.09 + .05 * up).addScaledVector(fw, -.05 - .06 * up); r.y -= .05 + .06 * up; l = this.ballAt.clone().addScaledVector(rt, .14); l.y -= .03; }
      } else {
        if (k === 'cross' && a.t < .1 && this.lastCross < 0) { this.side *= -1; this.ph = 0; this.lastCross = 1; } if (k !== 'cross' || a.t > .15) this.lastCross = -1;
        const was = this.ph; this.got = Math.max(0, this.got - dt); if (!this.got) this.ph = (this.ph + dt * (k === 'cross' ? 2.6 : 1.75 + sp * .1)) % 1; const f = this.ph; if (was < .28 && f >= .28) this.thump = true; const top = (low ? .7 : k === 'cross' ? .72 : drive ? .82 : .95) * K, s = this.side; // 0 ~ .28 내려감, ~ .56 올라옴, 그 뒤 손에 붙음
        const y = f < .28 ? top + (.13 - top) * (f / .28) ** 1.3 : f < .56 ? .13 + (top - .13) * Math.sin((f - .28) / .28 * Math.PI / 2) : top + Math.sin((f - .56) / .44 * Math.PI) * .09, sweep = k === 'cross' ? clamp(a.t / .24, 0, 1) * 2 - 1 : 1, wide = this.root.position, b = L(s * sweep * .36 * K, y - p.y, (.36 + sp * .028) * K); void wide;
        this.carry(b, 45 - this.got * 145, dt, sp); if (this.got && this.ballAt.distanceTo(b) > .25) this.got = Math.max(this.got, .03); const h = L(s * (k === 'cross' ? Math.max(-.2, sweep) : 1) * .36 * K, Math.max(this.ballAt.y + .12, top * .86) - p.y, (.33 + sp * .028) * K); if (s < 0) r = h; else l = h; if (this.got) { r = this.ballAt.clone().addScaledVector(rt, -.13); l = this.ballAt.clone().addScaledVector(rt, .13); }
        if (k === 'cross') { const o = L(-s * .34 * K, .8 * K, .3); if (s < 0) l = o; else r = o; }
      }
    } else {
      this.ballAt.set(sim.ball.x, sim.ball.y, sim.ball.z);
      if (this.flick) { r = L(-.1 * K, 2.12 * K, .4 * K); if (this.flick > .3) l = L(.2 * K, 1.85 * K, .28 * K); } // 놓은 손을 뻗은 채 잠깐 둔다
      else if (k === 'block' && a.t < .72) { const u = clamp(a.t / .2, 0, 1), y = p.c.height * (.75 + .52 * u); r = L(-.13, y, .3); l = L(.17, y - .06, .26); }
      else if (this.cheer > 0) { r = L(-.32 * K, 2.02 * K + Math.sin(this.cheer * 14) * .06, .08); if (p.c.power > .97) l = L(.32 * K, 2.02 * K + Math.sin(this.cheer * 14 + 1) * .06, .08); }
      else if (k === 'steal') r = V().set(sim.ball.x, 1, sim.ball.z);
      else if (k === 'throw') { r = L(-.14, 1.3 * K, .62 * K); l = L(.14, 1.3 * K, .62 * K); }
      else if (k === 'shot' && a.close) { r = L(-.14, p.c.height * 1.1, .36); }
      else if (low) { const o = hold ? .72 : .5; r = L(-o * K, (hold ? 1.05 : .92) * K, .34 * K); l = L(o * K, (hold ? 1.3 : 1.05) * K, .38 * K); }
      else if (sim.phase === 'live' && sim.ball.mode === 'loose' && dist(p, sim.ball) < 1.3 && sim.ball.y > .6 && sim.ball.y < p.c.height + 1) { r = this.ballAt.clone().addScaledVector(rt, -.13); l = this.ballAt.clone().addScaledVector(rt, .13); }
      else if (sim.ball.mode === 'pass' && sim.ball.to === p.i || sim.phase === 'live' && sim.ball.mode === 'loose' && dist(p, sim.ball) < 1.5) { r = L(-.12, 1.25 * K, .42 * K); l = L(.12, 1.25 * K, .42 * K); }
    }
    this.ik(R, r, dt, ball || k === 'block' ? 26 : 12); this.ik(Lf, l, dt, ball || k === 'block' ? 26 : 12);
    if (ball && k === 'shot' && a.close && a.t > .35) { const h = this.arms[a.switched ? 1 : 0].hand.getWorldPosition(V()), d = this.ballAt.clone().sub(h); if (d.length() > .24) this.ballAt.copy(h).add(d.setLength(.24)); } // 팔이 닿는 데까지만
    this.root.updateWorldMatrix(true, true); this.face.update(k === 'fall' || k === 'stumble' || k === 'flub' ? { wow: 1 } : this.cheer > 0 ? { joy: 1 } : this.sad ? { sad: 1 } : this.roar || this.dunk || k === 'block' || k === 'power' || p.ultT > p.c.ultDur - 1.2 ? { shout: .8, angry: .6 } : k !== 'none' || sp > 6 ? { angry: .7 } : {}, dt);
    this.shadow.position.set(p.x, .012, p.z); this.shadow.scale.setScalar(1 - p.y * .35); this.ring.position.set(p.x, .016, p.z);
  }
}
