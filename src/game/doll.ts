import * as T from 'three';
import type { Char } from '../core/chars.ts';
import type { Player } from '../core/sim.ts';

const ramp = new T.DataTexture(new Uint8Array([120, 255]), 2, 1, T.RedFormat); ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true;
export const toon = (color: number, outline = true) => { const m = new T.MeshToonMaterial({ color, gradientMap: ramp }); m.userData.outlineParameters = { visible: outline, thickness: .004 }; return m; };
const mesh = (g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); return o; };
interface Limb { a: T.Group; b: T.Group }
type Pose = { lean: number; roll: number; hip: number; ra: number; rs: number; re: number; la: number; ls: number; le: number; rl: number; rk: number; ll: number; lk: number; twist: number };

/** 1단계 인형: 색과 머리 모양, 덩치만으로 구별한다 */
export class Doll {
  root = new T.Group(); private body = new T.Group(); private torso = new T.Group(); private arm: Limb[] = []; private leg: Limb[] = []; private pose: Pose; private step = 0; private k: number;
  shadow: T.Mesh; ring: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>;
  constructor(c: Char, team: number) {
    const k = this.k = c.height / 1.9, w = .8 + c.power * .22, skin = toon(c.skin), top = toon(c.color), team2 = toon(team ? 0x2a2f45 : 0xf6f1e4), shoe = toon(team ? 0xf06a3c : 0x2fc4b2), hair = toon(c.hair);
    this.root.add(this.body); this.body.scale.setScalar(k); this.body.add(this.torso); this.torso.position.y = .92;
    this.torso.add(mesh(new T.CapsuleGeometry(.2 * w, .34, 4, 12), top, 0, .32), mesh(new T.CylinderGeometry(.205 * w, .24 * w, .2, 12), team2, 0, -.02), mesh(new T.CylinderGeometry(.07, .08, .14, 8), skin, 0, .7));
    const head = new T.Group(); head.position.y = .92; head.add(mesh(new T.SphereGeometry(.19, 16, 12), skin)); this.torso.add(head);
    const eye = toon(0x17131c, false); head.add(mesh(new T.SphereGeometry(.026, 8, 6), eye, .07, .01, .175), mesh(new T.SphereGeometry(.026, 8, 6), eye, -.07, .01, .175));
    const cap = mesh(new T.SphereGeometry(.205, 16, 10, 0, 7, 0, 1.45), hair, 0, .03, -.02); cap.rotation.x = -.35;
    if (c.id === 'seoyoon') head.add(cap, mesh(new T.CapsuleGeometry(.06, .3, 4, 8), hair, 0, -.08, -.23), mesh(new T.SphereGeometry(.075, 8, 8), top, 0, .12, -.2));
    else if (c.id === 'mujin') { head.add(cap); for (let i = 0; i < 5; i++) { const s = mesh(new T.ConeGeometry(.06, .2, 6), hair, (i - 2) * .075, .2 - Math.abs(i - 2) * .025, -.05); s.rotation.z = -(i - 2) * .3; head.add(s); } }
    else if (c.id === 'jio') head.add(cap, mesh(new T.TorusGeometry(.196, .028, 6, 20), team2, 0, .07)); 
    else if (c.id === 'ideun') for (let i = 0; i < 11; i++) { const a = i * 2.4, y = .06 + i * .014; head.add(mesh(new T.SphereGeometry(.075, 8, 6), hair, Math.cos(a) * (.17 - i * .01), y, Math.sin(a) * (.17 - i * .01) - .02)); }
    else if (c.id === 'ihyeon') head.add(cap, mesh(new T.SphereGeometry(.1, 10, 8), hair, .13, .19, -.04), mesh(new T.SphereGeometry(.1, 10, 8), hair, -.13, .19, -.04));
    else head.add(mesh(new T.SphereGeometry(.2, 14, 8, 0, 7, 0, .9), hair, 0, .02), mesh(new T.SphereGeometry(.11, 10, 8), hair, 0, -.13, .1));
    const make = (x: number, y: number, r: number, l1: number, l2: number, up: T.Material, lo: T.Material, parent: T.Object3D, foot: boolean): Limb => {
      const a = new T.Group(), b = new T.Group(); a.position.set(x, y, 0); b.position.y = -l1; a.add(mesh(new T.CapsuleGeometry(r, l1 - r, 3, 8), up, 0, -l1 / 2), b);
      b.add(mesh(new T.CapsuleGeometry(r * .82, l2 - r, 3, 8), lo, 0, -l2 / 2), foot ? mesh(new T.BoxGeometry(.15, .11, .31), shoe, 0, -l2 - .01, .06) : mesh(new T.SphereGeometry(.075, 8, 8), skin, 0, -l2 - .02)); parent.add(a); return { a, b };
    };
    this.arm = [make(-.27 * w, .52, .062, .29, .28, skin, skin, this.torso, false), make(.27 * w, .52, .062, .29, .28, skin, skin, this.torso, false)];
    this.leg = [make(-.12 * w, .9, .095, .42, .4, team2, skin, this.body, true), make(.12 * w, .9, .095, .42, .4, team2, skin, this.body, true)];
    this.shadow = mesh(new T.CircleGeometry(.42 * w, 20), new T.MeshBasicMaterial({ color: 0x2b1430, transparent: true, opacity: .34, depthWrite: false })); this.shadow.rotation.x = -Math.PI / 2;
    this.ring = new T.Mesh(new T.RingGeometry(.5, .6, 32), new T.MeshBasicMaterial({ color: team ? 0xff7a45 : 0x54e0cf, transparent: true, opacity: .55, depthWrite: false })); this.ring.rotation.x = -Math.PI / 2;
    for (const m of [this.shadow.material as T.Material, this.ring.material]) m.userData.outlineParameters = { visible: false };
    this.pose = this.want(null, false, 0, 0);
  }
  private want(p: Player | null, ball: boolean, sp: number, time: number): Pose {
    const s = Math.sin(this.step), run = Math.min(1, sp / 5), o: Pose = { lean: .08 + run * .2, roll: 0, hip: 0, ra: s * run * .9, rs: .12, re: -.3 - run * .9, la: -s * run * .9, ls: .12, le: -.3 - run * .9, rl: -s * run * .95, rk: .15 + Math.max(0, s) * run * 1.2, ll: s * run * .95, lk: .15 + Math.max(0, -s) * run * 1.2, twist: 0 };
    if (!p) return o; const a = p.act;
    if (ball) { o.ra = -.55 - Math.sin(time * 11) * .25; o.re = -.75; o.ls = .5; o.la = -.5; }
    if (p.hold) Object.assign(o, { lean: .28, hip: -.16, ra: -1, la: -1, rs: 1, ls: 1, re: -.4, le: -.4, rl: -.6, ll: -.6, rk: 1, lk: 1 });
    switch (a.k) {
      case 'shot': { const up = Math.min(1, a.t / .3), air = a.t > .28; Object.assign(o, { lean: air ? -.05 : .15, hip: air ? 0 : -.2 * up, ra: -1.2 - up * 1.5, re: a.hit ? -.1 : -1, rs: .1, la: a.hit ? -1.5 : -2.4, le: -.9, ls: .1, rl: air ? .15 : -.6 * up, rk: air ? .35 : 1.1 * up, ll: air ? (a.close ? -1 : .1) : -.6 * up, lk: air ? (a.close ? 1.3 : .3) : 1.1 * up }); if (a.switched) { o.ra = -1; o.la = -2.9; o.le = -.2; o.roll = .4; o.twist = -.6; } break; }
      case 'fake': { const u = Math.sin(Math.min(1, a.t / a.dur) * Math.PI); Object.assign(o, { hip: -.2 * u, ra: -1.2 - u * 1.4, re: -1, la: -1.2 - u * 1.2, le: -.9, rl: -.6 * u, rk: 1.1 * u, ll: -.6 * u, lk: 1.1 * u }); break; }
      case 'block': { const air = p.y > .03; Object.assign(o, { lean: air ? .02 : .25, ra: air ? -3 : -.6, re: -.1, la: air ? -2.3 : -.6, le: -.3, rl: air ? .2 : -.6, rk: air ? .7 : 1, ll: air ? -.2 : -.6, lk: air ? .5 : 1 }); break; }
      case 'steal': Object.assign(o, { lean: .5, ra: -1.6, re: -.05, twist: .5 }); break;
      case 'cross': o.roll = Math.sin(a.t * 9) * .3; o.lean = .4; o.hip = -.12; break;
      case 'drive': case 'power': o.lean = .48; o.hip = -.06; break;
      case 'spin': o.twist = a.t / a.dur * Math.PI * 2; break;
      case 'hes': case 'stop': Object.assign(o, { lean: -.1, hip: -.1, rl: -.5, rk: .8, ll: .2, lk: .5 }); break;
      case 'stepback': Object.assign(o, { lean: -.18, ll: -.7, lk: .4 }); break;
      case 'stumble': case 'flub': { const w = Math.sin(a.t * 18) * .5; Object.assign(o, { roll: w * .5, lean: -.25, ra: -1.3 + w, rs: 1.1, la: -1.3 - w, ls: 1.1, hip: -.1, rl: -.4, rk: .7, ll: .4, lk: .6 }); break; }
      case 'fall': { const u = Math.min(1, a.t / .3) * Math.min(1, (a.dur - a.t) / .35); Object.assign(o, { hip: -.68 * u, lean: -.55 * u, ra: .9 * u, la: .9 * u, re: 0, le: 0, rs: .4, ls: .4, rl: -1.45 * u, ll: -1.35 * u, rk: .4 * u, lk: .25 * u }); break; }
      case 'throw': Object.assign(o, { lean: .25, ra: -1.5, la: -1.5, re: -.05, le: -.05 }); break;
    }
    return o;
  }
  update(p: Player, ball: boolean, dt: number, time: number) {
    const sp = Math.hypot(p.vx, p.vz); this.step += sp * dt * 2.3;
    const w = this.want(p, ball, sp, time), g = 1 - Math.exp(-dt * 20), o = this.pose; for (const k in o) { const q = k as keyof Pose; o[q] += (w[q] - o[q]) * (q === 'twist' && p.act.k === 'spin' ? 1 : g); } if (p.act.k !== 'spin' && Math.abs(o.twist) > 3) o.twist = 0;
    this.root.position.set(p.x, p.y, p.z); this.root.rotation.y = p.face; this.body.rotation.set(0, o.twist, o.roll); this.body.position.y = o.hip * this.k; this.torso.rotation.x = o.lean;
    const [ra, la] = this.arm, [rl, ll] = this.leg; ra.a.rotation.set(o.ra, 0, -o.rs); la.a.rotation.set(o.la, 0, o.ls); ra.b.rotation.x = o.re; la.b.rotation.x = o.le; rl.a.rotation.x = o.rl; ll.a.rotation.x = o.ll; rl.b.rotation.x = o.rk; ll.b.rotation.x = o.lk;
    this.shadow.position.set(p.x, .012, p.z); this.shadow.scale.setScalar(1 - p.y * .3); this.ring.position.set(p.x, .016, p.z);
  }
}
