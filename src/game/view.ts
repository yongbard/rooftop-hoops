import * as T from 'three';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';
import { ARC, HOOP, L, W, type Sim } from '../core/sim.ts';
import { Doll, toon } from './doll.ts';

const flat = (color: number, o: T.MeshBasicMaterialParameters = {}) => { const m = new T.MeshBasicMaterial({ color, ...o }); m.userData.outlineParameters = { visible: false }; return m; };
function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }

export class View {
  scene = new T.Scene(); cam = new T.PerspectiveCamera(42, 2, .1, 120); dolls: Doll[] = []; private r: T.WebGLRenderer; private fx: OutlineEffect; private ball: T.Mesh; private ballShadow: T.Mesh; private net: T.Mesh; private netT = 0; private look = new T.Vector3(0, 1.5, 4); private shake = 0; private v = new T.Vector3();
  constructor(public el: HTMLCanvasElement) {
    this.r = new T.WebGLRenderer({ canvas: el, antialias: true }); this.fx = new OutlineEffect(this.r, { defaultThickness: .004, defaultColor: [.1, .06, .13] });
    this.scene.background = canvas(4, 256, g => { const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#3d3b78'); q.addColorStop(.45, '#d8627c'); q.addColorStop(.75, '#ffb070'); q.addColorStop(1, '#ffd9a0'); g.fillStyle = q; g.fillRect(0, 0, 4, 256); });
    const sun = new T.DirectionalLight(0xffe2bd, 2.5); sun.position.set(-6, 9, 8); this.scene.add(sun, new T.HemisphereLight(0xffd9c8, 0x7a6aa8, 1.5));
    this.court(); this.city();
    this.ball = new T.Mesh(new T.SphereGeometry(.15, 16, 12), toon(0xf07a28)); this.ballShadow = new T.Mesh(new T.CircleGeometry(.17, 14), flat(0x2b1430, { transparent: true, opacity: .4, depthWrite: false })); this.ballShadow.rotation.x = -Math.PI / 2; this.scene.add(this.ball, this.ballShadow);
    this.net = new T.Mesh(new T.CylinderGeometry(.24, .15, .42, 12, 3, true), flat(0xffffff, { wireframe: true })); this.net.position.set(HOOP.x, HOOP.y - .21, HOOP.z); this.scene.add(this.net);
    addEventListener('resize', () => this.size()); this.size();
  }
  size() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(Math.min(devicePixelRatio, 1.75)); this.fx.setSize(w, h); this.cam.aspect = w / h; this.cam.fov = w / h < 1.6 ? 50 : 40; this.cam.updateProjectionMatrix(); }
  private court() {
    const S = 80, tex = canvas(15 * S, 12.6 * S, g => {
      g.fillStyle = '#2f7f86'; g.fillRect(0, 0, 15 * S, 13 * S); const X = (x: number) => (x + W) * S, Z = (z: number) => z * S;
      g.fillStyle = '#e07a56'; g.beginPath(); g.arc(X(0), Z(HOOP.z), ARC * S, 0, Math.PI * 2); g.fill(); g.fillStyle = '#f0b35a'; g.fillRect(X(-2.4), 0, 4.8 * S, Z(5.8));
      g.strokeStyle = '#fff3dc'; g.lineWidth = 6; g.beginPath(); g.arc(X(0), Z(HOOP.z), ARC * S, 0, Math.PI * 2); g.stroke(); g.strokeRect(X(-2.4), 4, 4.8 * S, Z(5.8)); g.beginPath(); g.arc(X(0), Z(5.8), 1.8 * S, 0, Math.PI); g.stroke(); g.strokeRect(4, 4, 15 * S - 8, 12 * S);
      g.globalAlpha = .07; g.fillStyle = '#1c1030'; for (let i = 0; i < 500; i++) g.fillRect(Math.random() * 1200, Math.random() * 1000, 2 + Math.random() * 26, 2);
    });
    const fm = new T.MeshLambertMaterial({ map: tex }); fm.userData.outlineParameters = { visible: false }; const floor = new T.Mesh(new T.PlaneGeometry(15, 12.6), fm); floor.rotation.x = -Math.PI / 2; floor.position.z = 6.3;
    const roof = new T.Mesh(new T.BoxGeometry(20, 1, 20), toon(0x8a6f86)); roof.position.set(0, -.52, 7.5); this.scene.add(roof, floor);
    const steel = toon(0x3b3550), pole = new T.Mesh(new T.CylinderGeometry(.09, .12, 3.4, 10), steel); pole.position.set(0, 1.7, .1); const arm = new T.Mesh(new T.BoxGeometry(.12, .12, 1), steel); arm.position.set(0, 3.3, .6);
    const board = new T.Mesh(new T.BoxGeometry(1.8, 1.1, .06), toon(0xfff4e2)); board.position.set(0, 3.5, 1.2); const mark = new T.Mesh(new T.BoxGeometry(.62, .46, .02), toon(0xe0573f)); mark.position.set(0, 3.33, 1.24); const inner = new T.Mesh(new T.BoxGeometry(.5, .34, .03), toon(0xfff4e2)); inner.position.set(0, 3.33, 1.245);
    const rim = new T.Mesh(new T.TorusGeometry(.24, .025, 8, 24), toon(0xff5a2a)); rim.rotation.x = Math.PI / 2; rim.position.set(HOOP.x, HOOP.y, HOOP.z); this.scene.add(pole, arm, board, mark, inner, rim);
    const mesh = canvas(64, 64, g => { g.strokeStyle = '#4a3f63'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 64); g.moveTo(64, 0); g.lineTo(0, 64); g.stroke(); }); mesh.wrapS = mesh.wrapT = T.RepeatWrapping;
    const fence = (w: number, x: number, z: number, ry: number) => { const t = mesh.clone(); t.repeat.set(w * 2, 6); const m = new T.Mesh(new T.PlaneGeometry(w, 3), flat(0xffffff, { map: t, transparent: true, opacity: .75, side: T.DoubleSide, depthWrite: false })); m.position.set(x, 1.5, z); m.rotation.y = ry; this.scene.add(m); for (let i = 0; i <= 4; i++) { const p = new T.Mesh(new T.CylinderGeometry(.04, .04, 3.1, 6), steel); p.position.set(x + Math.cos(ry) * (i / 4 - .5) * w, 1.5, z - Math.sin(ry) * (i / 4 - .5) * w); this.scene.add(p); } };
    fence(16, 0, -.4, 0); fence(13, -8, 6.1, Math.PI / 2); fence(13, 8, 6.1, Math.PI / 2);
  }
  private city() {
    let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647, win = canvas(64, 128, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 128); for (let y = 6; y < 124; y += 14) for (let x = 6; x < 60; x += 14) { g.fillStyle = r() < .4 ? '#ffe9a8' : '#8d86b5'; g.fillRect(x, y, 8, 8); } });
    for (let i = 0; i < 26; i++) { const w = 3 + r() * 4, h = 6 + r() * 15, m = flat([0x5a4a82, 0x74527f, 0x8f5f80][i % 3], { map: win }), b = new T.Mesh(new T.BoxGeometry(w, h, 4), m); b.position.set((i - 13) * 3.6 + r() * 2, h / 2 - 9, -14 - r() * 16); this.scene.add(b); }
    const tank = new T.Group(), body = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 1.7, 16), toon(0x4f9ba0)), lid = new T.Mesh(new T.ConeGeometry(1.25, .6, 16), toon(0xe0573f)); body.position.y = 2.4; lid.position.y = 3.5; tank.add(body, lid); for (const [x, z] of [[-.7, -.7], [.7, -.7], [-.7, .7], [.7, .7]]) { const l = new T.Mesh(new T.CylinderGeometry(.07, .07, 1.7), toon(0x3b3550)); l.position.set(x, .8, z); tank.add(l); } tank.position.set(-6.4, 0, -1.9); this.scene.add(tank);
    for (let i = 0; i < 15; i++) { const u = i / 14, b = new T.Mesh(new T.SphereGeometry(.07, 8, 6), flat(0xfff0b0)); b.position.set((u - .5) * 16, 3.9 - Math.sin(u * Math.PI) * .7, -.4); this.scene.add(b); }
  }
  players(sim: Sim, me: number) {
    for (const d of this.dolls) this.scene.remove(d.root, d.shadow, d.ring); this.dolls = sim.p.map(p => new Doll(p.c, p.team));
    this.dolls.forEach((d, i) => { this.scene.add(d.root, d.shadow, d.ring); if (i === me) { d.ring.material.color.set(0xffe45c); d.ring.material.opacity = 1; } });
  }
  swish() { this.netT = .4; } bump(n: number) { this.shake = n; }
  draw(sim: Sim, me: number, dt: number, time: number) {
    const b = sim.ball, c = sim.carrier; sim.p.forEach((p, i) => { this.dolls[i].update(p, c === p, dt, time); });
    const mine = this.dolls[me], p = sim.p[me]; if (mine) { const glow = p.c.id === 'mujin' && ['drive', 'cross', 'fake', 'stop'].includes(p.act.k) && p.act.dur - p.act.t < .19 - .03 * p.chain && p.chain < 3; mine.ring.scale.setScalar(glow ? 1.35 : 1); mine.ring.material.color.set(glow ? 0xffffff : 0xffe45c); }
    const dribble = c && !['shot', 'fake', 'throw'].includes(c.act.k); this.ball.position.set(b.x, dribble ? .16 + Math.abs(Math.cos(time * 5.5)) * .82 : b.y + (c ? .22 : 0), b.z); this.ball.rotation.x -= dt * 8; this.ballShadow.position.set(b.x, .02, b.z);
    this.netT = Math.max(0, this.netT - dt); this.net.scale.set(1 - this.netT * .5, 1 + this.netT * 1.1, 1 - this.netT * .5);
    const g = 1 - Math.exp(-dt * 3.2), fx = b.x * .55 + (p?.x ?? 0) * .2, fz = Math.min(7, b.z * .55 + (p?.z ?? 4) * .2 + .4); this.look.lerp(this.v.set(fx, 1.35, fz), g); this.shake = Math.max(0, this.shake - dt * .7); const s = this.shake * .25;
    this.cam.position.set(this.look.x * .8 + (Math.random() - .5) * s, 5.6 + (Math.random() - .5) * s, this.look.z + 10.2); this.cam.lookAt(this.look); this.fx.render(this.scene, this.cam);
  }
  screen(x: number, y: number, z: number) { const v = this.v.set(x, y, z).project(this.cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; }
}
