import * as T from 'three';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';
import { ARC, HOOP, L, W, linkWindow, type Sim } from '../core/sim.ts';
import { Doll, toon } from './doll.ts';

const flat = (color: number, o: T.MeshBasicMaterialParameters = {}) => { const m = new T.MeshBasicMaterial({ color, ...o }); m.userData.outlineParameters = { visible: false }; return m; };
function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }

export class View {
  scene = new T.Scene(); cam = new T.PerspectiveCamera(42, 2, .1, 120); dolls: Doll[] = []; private r: T.WebGLRenderer; private fx: OutlineEffect; private ball: T.Mesh; private ballShadow: T.Mesh; private net: T.Mesh; private netT = 0; private look = new T.Vector3(0, 1.5, 4); private shake = 0; private v = new T.Vector3(); private seen = new T.Vector3(); private off = new T.Vector3(); private was = -1; private pull = 1; private w = 0; private h = 0; private sun!: T.DirectionalLight; private level = 0; private sum = 0; private count = 0; private slow = 0; private floor = -.8; private bits: { m: T.Mesh; v: T.Vector3; t: number }[] = [];
  constructor(public el: HTMLCanvasElement) {
    this.r = new T.WebGLRenderer({ canvas: el, antialias: true }); this.r.shadowMap.enabled = true; this.fx = new OutlineEffect(this.r, { defaultThickness: .004, defaultColor: [.1, .06, .13] });
    this.scene.background = canvas(4, 256, g => { const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#3d3b78'); q.addColorStop(.45, '#d8627c'); q.addColorStop(.75, '#ffb070'); q.addColorStop(1, '#ffd9a0'); g.fillStyle = q; g.fillRect(0, 0, 4, 256); });
    const sun = new T.DirectionalLight(0xffe2bd, 2.5); sun.position.set(-5, 11, 9); sun.target.position.set(0, 0, 5); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 30 }); sun.shadow.bias = -.002; sun.shadow.normalBias = .02; this.sun = sun; this.scene.add(sun, sun.target, new T.HemisphereLight(0xffd9c8, 0x7a6aa8, 1.5));
    this.court(); this.city();
    this.ball = new T.Mesh(new T.SphereGeometry(.15, 16, 12), toon(0xf07a28)); this.ball.castShadow = true; this.ballShadow = new T.Mesh(new T.CircleGeometry(.17, 14), flat(0x2b1430, { transparent: true, opacity: .4, depthWrite: false })); this.ballShadow.rotation.x = -Math.PI / 2; this.scene.add(this.ball, this.ballShadow);
    this.net = new T.Mesh(new T.CylinderGeometry(.24, .15, .42, 12, 3, true), flat(0xffffff, { wireframe: true })); this.net.position.set(HOOP.x, HOOP.y - .21, HOOP.z); this.scene.add(this.net);
    const bg = new T.TetrahedronGeometry(.07); for (let i = 0; i < 40; i++) { const m = new T.Mesh(bg, flat(0xffffff)); m.visible = false; this.scene.add(m); this.bits.push({ m, v: new T.Vector3(), t: 0 }); }
    this.size();
  }
  /** 조각을 흩뿌린다: 득점, 블록, 넘어짐 */
  burst(x: number, y: number, z: number, colors: number[], n: number, up = 2.5) { for (const b of this.bits) { if (b.t > 0) continue; if (n-- <= 0) return; const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 2.4; b.m.position.set(x, y, z); b.v.set(Math.cos(a) * s, up * (.4 + Math.random()), Math.sin(a) * s); b.t = .7 + Math.random() * .5; b.m.visible = true; (b.m.material as T.MeshBasicMaterial).color.set(colors[n % colors.length]); } }
  /** 느린 기기에서는 선명함부터, 그다음 그림자를 줄인다 */
  pace(real: number) { this.sum += real; if (++this.count < 90) return; const slow = this.sum / this.count > 1 / 42; this.sum = this.count = 0; this.slow = slow ? this.slow + 1 : 0; if (this.slow < 2 || this.level > 2) return; this.slow = 0; this.level++; if (this.level === 3) this.sun.castShadow = false; this.w = 0; }
  /** 화면 크기는 그릴 때마다 본다. 폰을 돌리면 크기 알림이 옛 값으로 오는 일이 있다 */
  private size() { const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h || w === this.w && h === this.h) return; this.w = w; this.h = h; this.r.setPixelRatio(Math.min(devicePixelRatio, [1.75, 1.3, 1, 1][this.level])); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w / h < 1 ? Math.atan(.4 / (w / h)) * 360 / Math.PI : w / h < 1.6 ? 50 : 40; // 세로 화면은 좌우가 다 보이게 위아래를 넓힌다
     if (w / h < 1) this.cam.setViewOffset(w, h, 0, h * .13, w, h); else this.cam.clearViewOffset(); this.floor = w / h < 1 ? Math.min(-.3, 500 / h - 1) : -.8; this.cam.updateProjectionMatrix(); }
  private court() {
    const S = 80, tex = canvas(15 * S, 12.6 * S, g => {
      g.fillStyle = '#46587f'; g.fillRect(0, 0, 15 * S, 13 * S); const X = (x: number) => (x + W) * S, Z = (z: number) => z * S;
      g.fillStyle = '#d8956a'; g.beginPath(); g.arc(X(0), Z(HOOP.z), ARC * S, 0, Math.PI * 2); g.fill(); g.fillStyle = '#b9634f'; g.fillRect(X(-2.4), 0, 4.8 * S, Z(5.8));
      g.strokeStyle = '#fff3dc'; g.lineWidth = 6; g.beginPath(); g.arc(X(0), Z(HOOP.z), ARC * S, 0, Math.PI * 2); g.stroke(); g.strokeRect(X(-2.4), 4, 4.8 * S, Z(5.8)); g.beginPath(); g.arc(X(0), Z(5.8), 1.8 * S, 0, Math.PI); g.stroke(); g.strokeRect(4, 4, 15 * S - 8, 12 * S);
      g.globalAlpha = .07; g.fillStyle = '#1c1030'; for (let i = 0; i < 500; i++) g.fillRect(Math.random() * 1200, Math.random() * 1000, 2 + Math.random() * 26, 2);
    });
    const fm = new T.MeshLambertMaterial({ map: tex }); fm.userData.outlineParameters = { visible: false }; const floor = new T.Mesh(new T.PlaneGeometry(15, 12.6), fm); floor.rotation.x = -Math.PI / 2; floor.position.z = 6.3; floor.receiveShadow = true;
    const roof = new T.Mesh(new T.BoxGeometry(20, 1, 20), toon(0x8a6f86)); roof.position.set(0, -.52, 7.5); this.scene.add(roof, floor);
    const steel = toon(0x3b3550), pole = new T.Mesh(new T.CylinderGeometry(.09, .12, 3.4, 10), steel); pole.position.set(0, 1.7, .1); const arm = new T.Mesh(new T.BoxGeometry(.12, .12, 1), steel); arm.position.set(0, 3.3, .6);
    const board = new T.Mesh(new T.BoxGeometry(1.8, 1.1, .06), toon(0xfff4e2)); board.position.set(0, 3.5, 1.2); const mark = new T.Mesh(new T.BoxGeometry(.62, .46, .02), toon(0xe0573f)); mark.position.set(0, 3.33, 1.24); const inner = new T.Mesh(new T.BoxGeometry(.5, .34, .03), toon(0xfff4e2)); inner.position.set(0, 3.33, 1.245);
    const rim = new T.Mesh(new T.TorusGeometry(.24, .025, 8, 24), toon(0xff5a2a)); rim.rotation.x = Math.PI / 2; rim.position.set(HOOP.x, HOOP.y, HOOP.z); this.scene.add(pole, arm, board, mark, inner, rim);
    const mesh = canvas(64, 64, g => { g.strokeStyle = '#5d4c70'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 64); g.moveTo(64, 0); g.lineTo(0, 64); g.stroke(); }); mesh.wrapS = mesh.wrapT = T.RepeatWrapping;
    const fence = (w: number, x: number, z: number, ry: number) => { const t = mesh.clone(); t.repeat.set(w * 2, 6); const m = new T.Mesh(new T.PlaneGeometry(w, 3), flat(0xffffff, { map: t, transparent: true, opacity: .75, side: T.DoubleSide, depthWrite: false })); m.position.set(x, 1.5, z); m.rotation.y = ry; this.scene.add(m); for (let i = 0; i <= 4; i++) { const p = new T.Mesh(new T.CylinderGeometry(.04, .04, 3.1, 6), steel); p.position.set(x + Math.cos(ry) * (i / 4 - .5) * w, 1.5, z - Math.sin(ry) * (i / 4 - .5) * w); this.scene.add(p); } };
    fence(16, 0, -.4, 0); fence(13, -8, 6.1, Math.PI / 2); fence(13, 8, 6.1, Math.PI / 2);
  }
  private city() {
    let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647, win = canvas(64, 128, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 128); for (let y = 6; y < 124; y += 14) for (let x = 6; x < 60; x += 14) { g.fillStyle = r() < .4 ? '#ffe2b0' : '#d9cde0'; g.fillRect(x, y, 8, 8); } });
    for (let i = 0; i < 26; i++) { const w = 3 + r() * 4, h = 6 + r() * 15, m = flat([0x8b6590, 0xa06c8c, 0xb87a86][i % 3], { map: win }), b = new T.Mesh(new T.BoxGeometry(w, h, 4), m); b.position.set((i - 13) * 3.6 + r() * 2, h / 2 - 9, -14 - r() * 16); this.scene.add(b); }
    const tank = new T.Group(), body = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 1.7, 16), toon(0x4f9ba0)), lid = new T.Mesh(new T.ConeGeometry(1.25, .6, 16), toon(0xe0573f)); body.position.y = 2.4; lid.position.y = 3.5; tank.add(body, lid); for (const [x, z] of [[-.7, -.7], [.7, -.7], [-.7, .7], [.7, .7]]) { const l = new T.Mesh(new T.CylinderGeometry(.07, .07, 1.7), toon(0x3b3550)); l.position.set(x, .8, z); tank.add(l); } tank.position.set(-6.4, 0, -1.9); this.scene.add(tank);
    for (let i = 0; i < 15; i++) { const u = i / 14, b = new T.Mesh(new T.SphereGeometry(.07, 8, 6), flat(0xfff0b0)); b.position.set((u - .5) * 16, 3.9 - Math.sin(u * Math.PI) * .7, -.4); this.scene.add(b); }
  }
  players(sim: Sim, me: number) {
    for (const d of this.dolls) this.scene.remove(d.root, d.shadow, d.ring); this.dolls = sim.p.map(p => new Doll(p.c, p.team));
    this.dolls.forEach((d, i) => { this.scene.add(d.root, d.shadow, d.ring); if (i === me) { d.ring.material.color.set(0xffe45c); d.ring.material.opacity = 1; } }); if (this.star) for (const d of this.dolls) d.root.visible = d.shadow.visible = d.ring.visible = false;
  }
  /** 선수 보기: 한 명만 세우고 천천히 돌린다 */
  private star: Doll | null = null; private starT = 0;
  show(c: Sim['p'][0]['c'] | null) { if (this.star) this.scene.remove(this.star.root, this.star.shadow); this.star = c ? new Doll(c, 0) : null; this.starT = 0; if (this.star) this.scene.add(this.star.root, this.star.shadow); for (const d of this.dolls) d.root.visible = d.shadow.visible = d.ring.visible = !c; this.ball.visible = this.ballShadow.visible = !c; }
  private showing(sim: Sim, dt: number) { const p = { ...sim.p[0], x: 0, y: 0, z: 7, vx: 0, vz: 0, hold: false, ultT: 0, act: { ...sim.p[0].act, k: 'none' as const }, c: this.star!.c, face: .4 + (this.starT += dt) * .8 }; this.star!.update(p, false, dt, { carrier: null, ball: { ...sim.ball, mode: 'held', x: 99 } } as unknown as Sim); const tall = this.w < this.h; this.cam.position.set(tall ? 0 : 1.6, 1.4, tall ? 10.4 : 11.1); this.cam.lookAt(tall ? 0 : 1.6, tall ? .15 : 1.02, 7); this.r.clear(); this.fx.render(this.scene, this.cam); }
  swish() { this.netT = .4; } bump(n: number) { this.shake = n; }
  draw(sim: Sim, me: number, dt: number) {
    this.size(); if (this.star) return this.showing(sim, dt);
    const b = sim.ball, c = sim.carrier; sim.p.forEach((p, i) => this.dolls[i].update(p, c === p, dt, sim));
    const mine = this.dolls[me], p = sim.p[me]; if (mine) { const glow = p.c.id === 'mujin' && ['drive', 'cross', 'fake', 'stop'].includes(p.act.k) && p.act.dur - p.act.t < linkWindow(p) && (p.chain < 3 || p.ultT > 0); if (glow) mine.ring.scale.setScalar(1.35); mine.ring.material.color.set(glow ? 0xffffff : 0xffe45c); }
    // 손에서 떠나거나 손으로 들어올 때 공이 튀지 않게 어긋난 만큼을 짧게 줄여 간다
    const at = c ? this.dolls[c.i].ballAt : this.v.set(b.x, b.y, b.z), who = c ? c.i : -1; if (who !== this.was) { this.off.copy(this.seen).sub(at); if (this.off.length() > 2) this.off.set(0, 0, 0); this.was = who; } this.off.multiplyScalar(Math.exp(-dt * 14));
    this.seen.copy(at).add(this.off); this.ball.position.copy(this.seen); this.ball.rotation.x -= dt * 8; this.ballShadow.position.set(this.seen.x, .02, this.seen.z);
    for (const q of this.bits) { if (q.t <= 0) continue; q.t -= dt; q.v.y -= 9 * dt; q.m.position.addScaledVector(q.v, dt); q.m.rotation.x += dt * 9; q.m.rotation.y += dt * 7; if (q.m.position.y < .05) { q.m.position.y = .05; q.v.multiplyScalar(.4); } q.m.scale.setScalar(Math.min(1, q.t * 3)); if (q.t <= 0) q.m.visible = false; }
    this.netT = Math.max(0, this.netT - dt); this.net.scale.set(1 - this.netT * .5, 1 + this.netT * 1.1, 1 - this.netT * .5);
    const g = 1 - Math.exp(-dt * 3.2), fx = b.x * .5 + (p?.x ?? 0) * .3, fz = Math.min(7.2, b.z * .5 + (p?.z ?? 4) * .3); this.look.lerp(this.v.set(fx, 1.45 + Math.max(0, Math.min(2.2, b.y - 2.8)) * .45, fz), g); this.shake = Math.max(0, this.shake - dt * .7); const s = this.shake * .25;
    this.cam.position.set(this.look.x * .8 + (Math.random() - .5) * s, 4.5 + this.pull * .42 + (Math.random() - .5) * s, this.look.z + 8.1 + this.pull); this.cam.lookAt(this.look); this.cam.updateMatrixWorld();
    // 내 선수의 발, 공, 백보드 위가 늘 화면 안에 들도록 카메라를 물린다
    const at2 = (x: number, y: number, z: number) => this.v.set(x, y, z).project(this.cam), hoop = at2(HOOP.x, 4.05, 1.2).y; let over = hoop - .94; for (const q of p ? [p, b] : [b]) { const n = at2(q.x, 0, q.z + .3); over = Math.max(over, this.floor - n.y, Math.abs(n.x) - .88); }
    this.pull = Math.max(0, Math.min(9, this.pull + (over > 0 ? Math.min(9, over * 30) : over < -.08 ? -1.2 : 0) * dt)); this.r.clear(); this.fx.render(this.scene, this.cam);
  }
  screen(x: number, y: number, z: number) { const v = this.v.set(x, y, z).project(this.cam); return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h }; }
}
