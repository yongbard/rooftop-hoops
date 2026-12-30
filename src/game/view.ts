import * as T from 'three';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';
import { ARC, HOOP, W, linkWindow, type Ev, type Player, type Sim } from '../core/sim.ts';
import type { Char } from '../core/chars.ts';
import { BALLS, KITS } from '../core/goals.ts';
import { Doll, TEAM, kit, rim, toon } from './doll.ts';
import { POSES, type Pose, type PoseName } from './poses.ts';
import { Post } from './post.ts';
import { Rings, Sparks, Trail, motes } from './sparks.ts';
import { NOISE, SUN, city, flood, glows, pack, props, shader, shared, sky, weather } from './world.ts';

const flat = (color: number, o: T.MeshBasicMaterialParameters = {}) => { const m = new T.MeshBasicMaterial({ color, ...o }); m.userData.outlineParameters = { visible: false }; return m; };
function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }

/** 장소마다 다른 것. sky: 하늘과 도시에 섞는 색, sun·sunK: 해 빛깔과 세기, dusk: 시작과 끝의 어두운 정도, wet: 젖은 정도, court: 바닥(바깥, 안, 부채꼴 둘, 골밑, 줄), roof: 옥상 바닥 */
interface Place { sky: [number, number, number]; day: number; cloud: number; sun: [number, number, number]; sunK: number; dusk: [number, number]; wet: number; roof: number; court: string[]; fall?: 'rain' | 'snow' }
const PLACE: Place[] = [
  { sky: [1, 1, 1], day: 0, cloud: 0, sun: [1, 1, 1], sunK: 1, dusk: [0, .95], wet: 1, roof: 0x8a6f86, court: ['#3d5285', '#d8956a', '#ffd27a', '#a8432f', '#b34f45', '#fff3dc'] },
  { sky: [.62, .85, 1.25], day: 0, cloud: .9, sun: [.75, .88, 1.15], sunK: .8, dusk: [.72, .95], wet: 1.5, roof: 0x5d6280, court: ['#28406b', '#4d7f94', '#7fd0d6', '#24506e', '#2f5f86', '#eaf6ff'], fall: 'rain' },
  { sky: [.95, 1.05, 1.35], day: 0, cloud: .7, sun: [.95, .97, 1.08], sunK: .95, dusk: [.35, .9], wet: .25, roof: 0xdfe6f5, court: ['#7f93bd', '#c9d3ea', '#ffffff', '#9fb2dc', '#8296c8', '#ffffff'], fall: 'snow' },
  { sky: [1, 1, 1], day: 1, cloud: .1, sun: [1, 1.12, 1.35], sunK: 1.18, dusk: [0, .06], wet: .15, roof: 0xb7a99a, court: ['#3f8f6b', '#e0b271', '#fff0b8', '#c9874a', '#d0694a', '#fffdf2'] },
];
export class View {
  scene = new T.Scene(); cam = new T.PerspectiveCamera(42, 2, .1, 120); dolls: Doll[] = []; private r: T.WebGLRenderer; private fx: OutlineEffect; private ball: T.Mesh; private ballShadow: T.Mesh; private net: T.Mesh; private netT = 0; private look = new T.Vector3(0, 1.5, 4); private shake = 0; private v = new T.Vector3(); private seen = new T.Vector3(); private off = new T.Vector3(); private was = -1; private left = 1; private cutTo = false; private pan = 0; /** 단추가 덮는 구석: 안쪽 끝 x, 위쪽 끝 y (-1 ~ 1), 어느 쪽인지 */ cover = { x: 1, y: -1, s: 1 }; private pull = 1; private w = 0; private h = 0; private sun!: T.DirectionalLight; private level = 0; private sum = 0; private count = 0; private slow = 0; private floor = -.8; private bits: { m: T.Mesh; v: T.Vector3; t: number }[] = [];
  private post: Post; private hemi = new T.HemisphereLight(0xffd9c8, 0x7a6aa8, 1.5); private sparks = new Sparks(); private rings = new Rings(); private motes = motes(); private glow!: T.Points<T.BufferGeometry, T.ShaderMaterial>; private fans: T.Object3D[] = []; private trails: Trail[] = []; private ballTrail = new Trail(0xffa04a, .13, 20); private wet!: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>; private mirror = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType }); private mcam = new T.PerspectiveCamera(); private lamp = new T.PointLight(0xffffff, 0, 7, 1.4); private led!: T.MeshBasicMaterial; private ledT = 0; private rockets: { t: number; x: number; y: number; z: number; c: number }[] = []; private kick = 0; private steam = 0; private birds!: T.InstancedMesh; private was2: { y: number; k: string }[] = []; private hot = 0;
  /** 움직임을 줄여 달라고 한 기기에서는 흔들림과 번쩍임을 뺀다 */
  private calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  constructor(public el: HTMLCanvasElement) {
    this.r = new T.WebGLRenderer({ canvas: el, antialias: true }); this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFShadowMap; this.post = new Post(this.r); this.cam.layers.enable(1); this.fx = new OutlineEffect(this.r, { defaultThickness: .004, defaultColor: [.1, .06, .13] });
    this.scene.add(sky(), this.sparks.points, this.rings.group, this.motes.points, this.ballTrail.mesh, this.lamp);
    const sun = new T.DirectionalLight(0xffe2bd, 2.5); sun.position.set(-5, 11, 9); sun.target.position.set(0, 0, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 30 }); sun.shadow.bias = -.002; sun.shadow.normalBias = .02; this.sun = sun; this.scene.add(sun, sun.target, this.hemi);
    this.court(); this.surroundings(); const w = weather(); this.rain = w.rain; this.snow = w.snow; this.scene.add(w.rain, w.snow);
    this.ball = new T.Mesh(new T.SphereGeometry(.15, 28, 20), toon(0xffffff)); this.ball.castShadow = true; this.ballShadow = new T.Mesh(new T.CircleGeometry(.17, 14), flat(0x2b1430, { transparent: true, opacity: .4, depthWrite: false })); this.ballShadow.rotation.x = -Math.PI / 2; this.ballShadow.layers.set(1); this.scene.add(this.ball, this.ballShadow);
    this.net = new T.Mesh(new T.CylinderGeometry(.24, .14, .46, 24, 8, true), flat(0xffffff, { side: T.DoubleSide, alphaTest: .4, map: this.knot() })); this.net.position.set(HOOP.x, HOOP.y - .23, HOOP.z); this.scene.add(this.net);
    const bg = new T.TetrahedronGeometry(.07); for (let i = 0; i < 40; i++) { const m = new T.Mesh(bg, flat(0xffffff)); m.visible = false; this.scene.add(m); this.bits.push({ m, v: new T.Vector3(), t: 0 }); }
    this.dress(0, 0); this.size();
  }
  private rain: T.LineSegments; private snow: T.Points<T.BufferGeometry, T.ShaderMaterial>; private at = PLACE[0]; private floorMat!: T.MeshLambertMaterial; private roofMat!: T.MeshToonMaterial;
  /** 경기하는 곳을 바꾼다: 하늘, 날씨, 바닥 색 */
  place(i: number) {
    const p = PLACE[i] ?? PLACE[0]; if (p === this.at) return; this.at = p; shared.mood.value.setRGB(...p.sky); shared.day.value = p.day; shared.cloud.value = p.cloud; shared.dusk.value = p.dusk[0]; this.rain.visible = p.fall === 'rain'; this.snow.visible = p.fall === 'snow'; this.wet.material.uniforms.wetK.value = p.wet; this.roofMat.color.set(p.roof); this.floorMat.map!.dispose(); this.floorMat.map = this.paint(p.court); this.bulb.color.setRGB(3.4, 2.5, 1.3).multiplyScalar(p.day ? .45 : 1); this.glow.visible = !p.day; for (const f of this.beams) f.visible = !p.day;
  }
  /** 유니폼과 공 고르기 */
  dress(k: number, b: number) { if (kit.c !== KITS[k].c) { kit.c = KITS[k].c; for (const key of this.shots.keys()) if (key.split(',')[1] === '0') this.shots.delete(key); } const m = this.ball.material as T.MeshToonMaterial; if (this.skin !== b) { this.skin = b; m.map?.dispose(); m.map = this.leather(BALLS[b].c); m.needsUpdate = true; for (const key of this.shots.keys()) this.shots.delete(key); } }
  private skin = -1; private bulb!: T.MeshBasicMaterial; private beams: T.Object3D[] = [];
  private leather([base, line]: string[]) { return canvas(512, 256, g => { g.fillStyle = base; g.fillRect(0, 0, 512, 256); g.fillStyle = '#0002'; for (let y = 4; y < 256; y += 8) for (let x = y / 4 % 2 * 4; x < 512; x += 8) g.fillRect(x, y, 2, 2); g.strokeStyle = line; g.lineWidth = 9; for (const x of [0, 256, 512]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); } g.beginPath(); g.moveTo(0, 128); g.lineTo(512, 128); g.stroke(); for (const x of [128, 384]) { g.beginPath(); g.ellipse(x, 128, 62, 96, 0, 0, 7); g.stroke(); } }); }
  private knot() { const t = canvas(128, 128, g => { g.strokeStyle = '#fff'; g.lineWidth = 15; g.beginPath(); g.moveTo(0, 0); g.lineTo(128, 128); g.moveTo(128, 0); g.lineTo(0, 128); g.stroke(); }); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(9, 3); return t; }
  /** 조각을 흩뿌린다: 득점, 블록, 넘어짐 */
  burst(x: number, y: number, z: number, colors: number[], n: number, up = 2.5) { for (const b of this.bits) { if (b.t > 0) continue; if (n-- <= 0) return; const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 2.4; b.m.position.set(x, y, z); b.v.set(Math.cos(a) * s, up * (.4 + Math.random()), Math.sin(a) * s); b.t = .7 + Math.random() * .5; b.m.visible = true; (b.m.material as T.MeshBasicMaterial).color.set(colors[n % colors.length]); } }
  /** 느린 기기에서는 반사·먼 곳 흐림·햇살, 선명함, 덧입히는 효과 전체, 그림자 순으로 끈다 */
  pace(real: number) { this.sum += real; if (++this.count < 50) return; const slow = this.sum / this.count > 1 / 42; this.sum = this.count = 0; this.slow = slow ? this.slow + 1 : 0; if (this.slow < 2 || this.level > 3) return; this.slow = 0; this.level++; if (this.level === 4) this.sun.castShadow = false; this.w = 0; }
  /** 가벼운 화면: 덧입히는 효과를 쓰지 않는다 */
  lite(on: boolean) { const n = on ? 3 : 0; if (on ? this.level < 3 : this.easy) { this.level = n; this.sun.castShadow = true; this.w = 0; } this.easy = on; }
  private easy = false;
  /** 화면 크기는 그릴 때마다 본다. 폰을 돌리면 크기 알림이 옛 값으로 오는 일이 있다 */
  private size() { const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h || w === this.w && h === this.h) return; this.w = w; this.h = h; this.r.setPixelRatio(Math.min(devicePixelRatio, [1.75, 1.5, 1.15, 1, 1][this.level])); this.r.setSize(w, h, false); const D = this.r.getDrawingBufferSize(new T.Vector2()); this.post.size(D.x, D.y, this.level < 2 ? 4 : 2); this.mirror.setSize(D.x / 2 | 0, D.y / 2 | 0); this.cam.aspect = w / h; this.cam.fov = w / h < 1 ? Math.atan(.4 / (w / h)) * 360 / Math.PI : w / h < 1.6 ? 50 : 40; // 세로 화면은 좌우가 다 보이게 위아래를 넓힌다
     if (w / h < 1) this.cam.setViewOffset(w, h, 0, h * .13, w, h); else this.cam.clearViewOffset(); this.floor = w / h < 1 ? Math.min(-.3, 500 / h - 1) : -.8; this.cam.updateProjectionMatrix(); }
  private paint([out, inn, r1, r2, key, line]: string[]) {
    const S = 100; return canvas(15 * S, 12.6 * S, g => {
      g.fillStyle = out; g.fillRect(0, 0, 15 * S, 13 * S); const X = (x: number) => (x + W) * S, Z = (z: number) => z * S;
      g.fillStyle = inn; g.beginPath(); g.arc(X(0), Z(HOOP.z), ARC * S, 0, Math.PI * 2); g.fill(); g.save(); g.clip(); g.globalAlpha = .16; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.fillStyle = i % 2 ? r1 : r2; g.beginPath(); g.moveTo(X(0), Z(HOOP.z)); g.arc(X(0), Z(HOOP.z), ARC * S, a, a + Math.PI / 12); g.fill(); } g.restore(); g.fillStyle = key; g.fillRect(X(-2.4), 0, 4.8 * S, Z(5.8)); g.fillStyle = '#ffffff14'; for (let i = 0; i < 6; i++) g.fillRect(X(-2.4) + i * .8 * S, 0, .4 * S, Z(5.8));
      g.strokeStyle = line; g.lineWidth = 7; g.beginPath(); g.arc(X(0), Z(HOOP.z), ARC * S, 0, Math.PI * 2); g.stroke(); g.strokeRect(X(-2.4), 4, 4.8 * S, Z(5.8)); g.beginPath(); g.arc(X(0), Z(5.8), 1.8 * S, 0, Math.PI); g.stroke(); g.strokeRect(4, 4, 15 * S - 8, 12 * S);
      g.globalAlpha = .07; g.fillStyle = '#1c1030'; for (let i = 0; i < 500; i++) g.fillRect(Math.random() * 1500, Math.random() * 1260, 2 + Math.random() * 26, 2); g.globalAlpha = .035; for (let i = 0; i < 90; i++) { g.beginPath(); g.ellipse(Math.random() * 1500, Math.random() * 1260, 20 + Math.random() * 90, 14 + Math.random() * 50, Math.random() * 3, 0, 7); g.fill(); } g.globalAlpha = .28; g.strokeStyle = '#1c1030'; g.lineWidth = 1.5; for (let i = 0; i < 9; i++) { let x = Math.random() * 1500, y = Math.random() * 1260; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 9; j++) g.lineTo(x += Math.random() * 46 - 23, y += Math.random() * 40 - 12); g.stroke(); }
    });
  }
  private court() {
    const fm = this.floorMat = new T.MeshLambertMaterial({ map: this.paint(PLACE[0].court) }); fm.userData.outlineParameters = { visible: false }; const floor = new T.Mesh(new T.PlaneGeometry(15, 12.6), fm); floor.rotation.x = -Math.PI / 2; floor.position.z = 6.3; floor.receiveShadow = true;
    const roof = new T.Mesh(new T.BoxGeometry(20, 1, 20), this.roofMat = toon(0x8a6f86)); roof.position.set(0, -.52, 7.5); roof.receiveShadow = true; roof.layers.set(1); floor.layers.set(1); this.scene.add(roof, floor);
    // 비 온 뒤 젖은 바닥: 고인 물에 선수와 하늘이 비친다
    this.wet = new T.Mesh(new T.PlaneGeometry(20, 17), shader({ ...shared, t: { value: this.mirror.texture }, m: { value: new T.Matrix4() }, on: { value: 1 }, wetK: { value: 1 } }, 'uniform mat4 m; varying vec4 q; varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; q = m * p; gl_Position = projectionMatrix * viewMatrix * p; }', `varying vec4 q; varying vec3 w; uniform sampler2D t; uniform float time, on, dusk, wetK; ${NOISE} void main(){ float p = smoothstep(.47, .6, fbm(w.xz * .42 + 4.)), f = pow(max(0., 1. - normalize(cameraPosition - w).y), 2.); vec2 r = vec2(ns(w.xz * 7. + time * .5), ns(w.xz * 7. + 9. - time * .4)) - .5; vec2 u = q.xy / q.w * .5 + .5; float blur = mix(.012, .0015, p); vec3 c = vec3(0.); for (int i = 0; i < 5; i++) c += texture2D(t, u + r * .008 + vec2(0., (float(i) - 2.) * blur)).rgb; c = mix(mix(vec3(.75, .3, .28), vec3(.16, .12, .32), dusk), min(c / 5., vec3(3.)), on); gl_FragColor = vec4(c, mix(.1, .62, p) * (.3 + f * .85) * mix(.4, 1., on) * wetK);`, { transparent: true, depthWrite: false })); this.wet.rotation.x = -Math.PI / 2; this.wet.position.set(0, .006, 7.5); this.wet.layers.set(1); this.scene.add(this.wet);
    const steel = toon(0x3b3550), pole = new T.Mesh(new T.CylinderGeometry(.09, .12, 3.4, 10), steel); pole.position.set(0, 1.7, .1); const arm = new T.Mesh(new T.BoxGeometry(.12, .12, 1), steel); arm.position.set(0, 3.3, .6);
    const board = new T.Mesh(new T.BoxGeometry(1.8, 1.1, .06), toon(0xfff4e2)); board.castShadow = true; board.position.set(0, 3.5, 1.2); const mark = new T.Mesh(new T.BoxGeometry(.62, .46, .02), toon(0xe0573f)); mark.position.set(0, 3.33, 1.24); const inner = new T.Mesh(new T.BoxGeometry(.5, .34, .03), toon(0xfff4e2)); inner.position.set(0, 3.33, 1.245);
    const hoop = new T.Mesh(new T.TorusGeometry(.24, .025, 10, 36), toon(0xff5a2a)); hoop.rotation.x = Math.PI / 2; hoop.position.set(HOOP.x, HOOP.y, HOOP.z); this.led = flat(0xffffff); for (const [w, h, x, y] of [[1.86, .05, 0, 4.06], [1.86, .05, 0, 2.94], [.05, 1.16, -.92, 3.5], [.05, 1.16, .92, 3.5]]) { const e = new T.Mesh(new T.BoxGeometry(w, h, .1), this.led); e.position.set(x, y, 1.2); this.scene.add(e); } this.scene.add(pole, arm, board, mark, inner, hoop);
    const mesh = canvas(64, 64, g => { g.strokeStyle = '#5d4c70'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 64); g.moveTo(64, 0); g.lineTo(0, 64); g.stroke(); }); mesh.wrapS = mesh.wrapT = T.RepeatWrapping;
    const fence = (w: number, x: number, z: number, ry: number) => { const t = mesh.clone(); t.repeat.set(w * 2, 6); const m = new T.Mesh(new T.PlaneGeometry(w, 3), flat(0xffffff, { map: t, transparent: true, opacity: .75, side: T.DoubleSide, depthWrite: false })); m.position.set(x, 1.5, z); m.rotation.y = ry; this.scene.add(m); for (let i = 0; i <= 4; i++) { const p = new T.Mesh(new T.CylinderGeometry(.04, .04, 3.1, 6), steel); p.position.set(x + Math.cos(ry) * (i / 4 - .5) * w, 1.5, z - Math.sin(ry) * (i / 4 - .5) * w); this.scene.add(p); } };
    fence(16, 0, -.4, 0); fence(13, -8, 6.1, Math.PI / 2); fence(13, 8, 6.1, Math.PI / 2);
  }
  private surroundings() {
    const c = city(), o = props(); this.fans = o.fans; this.beams = [flood(-8.6, -1.2, -2.5, 6), flood(8.6, -1.2, 2.5, 6)].map(f => { this.scene.add(f); return f.children.at(-1)!; }); this.scene.add(c.group, o.group);
    const tank = new T.Group(), body = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 1.7, 24), toon(0x4f9ba0)), lid = new T.Mesh(new T.ConeGeometry(1.25, .6, 24), toon(0xe0573f)); body.position.y = 2.4; lid.position.y = 3.5; tank.add(body, lid); for (const y of [1.8, 2.4, 3]) { const h = new T.Mesh(new T.TorusGeometry(1.11, .03, 6, 32), toon(0x3b6f78)); h.rotation.x = Math.PI / 2; h.position.y = y; tank.add(h); } for (const [x, z] of [[-.7, -.7], [.7, -.7], [-.7, .7], [.7, .7]]) { const l = new T.Mesh(new T.CylinderGeometry(.07, .07, 1.7), toon(0x3b3550)); l.position.set(x, .8, z); tank.add(l); } pack(tank); tank.position.set(-6.4, 0, -1.9); this.scene.add(tank);
    // 전구 줄: 뒤와 양옆
    const lights: Parameters<typeof glows>[0] = c.tips.map(p => ({ p, c: 0xff3b30, s: 1.6, blink: 2.2 })), bulb = this.bulb = flat(0xffffff); bulb.color.setRGB(3.4, 2.5, 1.3); const bg = new T.SphereGeometry(.06, 8, 6), wire = flat(0x2a1c3c), spots: T.Vector3[] = [];
    for (const [a, b, n, sag] of [[[-8, 3.9, -.4], [8, 3.9, -.4], 17, .7], [[-8, 3.9, -.4], [-8, 3.9, 12.6], 13, .6], [[8, 3.9, -.4], [8, 3.9, 12.6], 13, .6]] as const) { const at = (u: number) => new T.Vector3(...a).lerp(new T.Vector3(...b), u).add(new T.Vector3(0, -Math.sin(u * Math.PI) * sag, 0)); this.scene.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => at(i / 8))), 24, .012, 4), wire)); for (let i = 0; i < n; i++) { const p = at(i / (n - 1)); p.y -= .07; spots.push(p); lights.push({ p, c: 0xffb45e, s: .95 }); } }
    const bulbs = new T.InstancedMesh(bg, bulb, spots.length); spots.forEach((p, i) => bulbs.setMatrixAt(i, new T.Matrix4().setPosition(p))); bulbs.frustumCulled = false; this.scene.add(bulbs);
    for (const x of [-8.6, 8.6]) lights.push({ p: new T.Vector3(x * .985, 5.85, -1), c: 0xffe2b0, s: 3.4 }); this.glow = glows(lights) as typeof this.glow; this.scene.add(this.glow);
    const wing = new T.BufferGeometry(); wing.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, -.32, .12, .08, -.1, 0, .14, 0, 0, 0, .1, 0, .14, .32, .12, .08], 3)); this.birds = new T.InstancedMesh(wing, flat(0x1d1430, { side: T.DoubleSide }), 9); this.birds.frustumCulled = false; this.scene.add(this.birds);
  }
  /** 선수를 치우고 그 선수만 쓰던 그림 자료를 비운다. 몸 모양은 모두 같이 쓰므로 남긴다 */
  private drop(d: Doll) { this.scene.remove(d.root, d.shadow, d.ring); for (const r of [d.root, d.shadow, d.ring]) r.traverse(o => { const m = o as T.SkinnedMesh; if (!m.isMesh) return; if (m.isSkinnedMesh) m.skeleton.dispose(); else if (!m.geometry.userData.keep) m.geometry.dispose(); const a = m.material as T.MeshBasicMaterial; if (!a.map?.userData.keep) a.map?.dispose(); a.dispose(); }); }
  players(sim: Sim, me: number) {
    for (const d of this.dolls) this.drop(d); this.dolls = sim.p.map(p => new Doll(p.c, p.team)); if (me >= 0) for (const d of this.dolls) d.mark(); for (const t of this.trails) { this.scene.remove(t.mesh); t.mesh.geometry.dispose(); t.mesh.material.dispose(); } this.trails = sim.p.map(p => new Trail(TEAM[p.team], .3)); this.scene.add(...this.trails.map(t => t.mesh)); this.was2 = sim.p.map(() => ({ y: 0, k: 'none' })); this.rockets = [];
    this.dolls.forEach((d, i) => { this.scene.add(d.root, d.shadow, d.ring); if (i === me) { d.ring.material.color.set(0xffe45c); d.ring.material.opacity = 1; } }); if (this.star) for (const d of this.dolls) d.root.visible = d.shadow.visible = d.ring.visible = false;
  }
  /** 로비와 선수 화면: 한 명만 세운다. happy 는 경기 뒤 기뻐하는 모습, turn 은 손가락으로 돌린 각도 */
  private star: Doll | null = null; private starT = 0; private happy = false; turn = 0;
  show(c: Char | null, team: 0 | 1 = 0, happy = false) { if (this.star) this.drop(this.star); this.star = c ? new Doll(c, team) : null; this.starT = this.turn = 0; this.happy = happy; if (this.star) { this.scene.add(this.star.root, this.star.shadow); const [a, b] = this.at.dusk; shared.dusk.value = a + (b - a) * (happy ? .84 : .32); } for (const d of this.dolls) d.root.visible = d.shadow.visible = d.ring.visible = !c; this.ball.visible = this.ballShadow.visible = !happy; }
  private showing(sim: Sim, dt: number) {
    const d = this.star!, tall = this.w < this.h, x = tall ? 0 : -this.cam.aspect * .305, p = { ...sim.p[0], team: d.team, x, y: 0, z: 7, vx: 0, vz: 0, hold: false, ultT: 0, act: { ...sim.p[0].act, k: 'none' as const }, c: d.c, face: .15 + this.turn + Math.sin((this.starT += dt) * .6) * .14 }; const rest = !this.happy && this.starT % 15 > 9; d.emote = this.happy ? 'Dance_Loop' : rest ? 'Idle_FoldArms_Loop' : null; // 로비에서는 공을 튀기다가 발 옆에 내려놓고 팔짱을 낀다
    const b = this.ball.position; if (rest) b.lerp(this.v.set(x - .5, .12, 7.15), 1 - Math.exp(-dt * 7));
    d.update(p, !this.happy && !rest, dt, { carrier: null, ball: { ...sim.ball, mode: 'held', x: b.x, y: b.y, z: b.z } } as unknown as Sim); if (!rest) { b.copy(d.ballAt); this.ball.rotation.x -= dt * 5; } this.ballShadow.position.set(b.x, .02, b.z); this.cam.position.set(0, 1.45, tall ? 11.2 : 9.95); this.cam.lookAt(0, tall ? .3 : 1.2, 7); this.cam.updateMatrixWorld();
    for (const t of this.trails) t.mesh.visible = false; this.ballTrail.mesh.visible = false; this.lamp.intensity = 0; this.air(dt); this.kick = 0; this.out(null);
  }
  private shots = new Map<string, string>(); private studio: T.Scene | null = null;
  /** 선수를 빈 배경에 찍어 그림 주소로 돌려준다. bust 는 허리 위만. 한 번 찍은 것은 다시 쓴다 */
  snap(c: Char, team: 0 | 1, name: PoseName, bust = false) {
    const key = [c.id, team, name, bust].join(), old = this.shots.get(key); if (old) return old;
    if (!this.studio) { const s = this.studio = new T.Scene(), l = new T.DirectionalLight(0xfff0dc, 2.7); l.position.set(-3, 4, 6); s.add(l, new T.HemisphereLight(0xffeee2, 0x8f86c4, 1.9)); }
    const o: Pose = POSES[name], S = this.studio, d = new Doll(c, team), H = c.height, W = bust ? 300 : 176, h = bust ? 340 : 176, face = o.face ?? 0, z = 50, run = o.run ?? 0, fx = Math.sin(face), fz = Math.cos(face), dur = o.k === 'shot' ? .85 : .5, at = { x: fx * .8, y: 1.2, z: z + fz * .8 };
    const act = { k: o.k ?? 'none', t: o.t ?? 0, dur, dx: o.k === 'cross' ? 1 : fx, dz: o.k === 'cross' ? 0 : fz, held: true, close: !!o.close, hook: !!o.hook, end: .62, switched: false, again: false, hit: false }, p = { i: 0, team, c, x: 0, z, y: o.y ?? 0, vx: fx * run, vz: fz * run, face, act, hold: !!o.hold, ultT: 0, balance: 100 } as unknown as Player;
    for (let i = 0; i < 24; i++) { if (o.cheer) d.cheer = .62; d.roar = !!o.roar; d.emote = o.emote ?? null; d.update(p, !!o.ball, .04, { carrier: null, ball: { mode: 'held', by: 0, to: 0, ...at } } as unknown as Sim); } S.add(d.root);
    const b = this.ball.clone(); b.visible = !!(o.ball || o.toss); b.position.copy(o.toss ? this.v.set(fx * .85, H * .74, z + fz * .85) : d.ballAt); S.add(b);
    const cam = new T.PerspectiveCamera(18, W / h, .1, 60), span = H * (bust ? .5 : 1.3), y = bust ? H * .87 : H * .56 + (o.y ?? 0); cam.position.set(0, y + .1, z + span / 2 / Math.tan(Math.PI / 20)); cam.lookAt(0, y, z);
    const r = this.r, a = r.getClearAlpha(), was = r.getClearColor(new T.Color()); r.setPixelRatio(1); r.setSize(W, h, false); r.setRenderTarget(null); r.setClearColor(0, 0); r.clear(); this.fx.render(S, cam); const url = this.el.toDataURL(); r.setClearColor(was, a); S.remove(b); this.drop(d); d.root.removeFromParent(); this.w = 0; // 다음 그리기에서 크기를 되돌린다
    this.shots.set(key, url); return url;
  }
  private bump(n: number) { if (!this.calm) this.shake = Math.max(this.shake, n); }
  /** 화면이 일렁이며 퍼지는 고리와 잔상. n 은 세기 */
  private hit(x: number, y: number, z: number, n: number) { if (this.calm) return; const u = this.post.u, v = this.v.set(x, y, z).project(this.cam); u.wave.value.set((v.x + 1) / 2, (v.y + 1) / 2); u.at.value.copy(u.wave.value); u.waveT.value = 1; u.punch.value = Math.max(u.punch.value, n); this.kick = Math.max(this.kick, n * .5); }
  private firework(n: number) { for (let i = 0; i < n; i++) this.rockets.push({ t: .15 + i * .32 + Math.random() * .2, x: Math.random() * 22 - 11, y: 1 + Math.random() * 3.4, z: -15 - Math.random() * 6, c: [0xff7a5c, 0xffd45c, 0x6fe3ff, 0xff7ad9, 0x9dff8a][Math.random() * 5 | 0] }); }
  /** 경기에서 일어난 일마다 보이는 효과 */
  event(e: Ev, sim: Sim) {
    if (e.k === 'start') this.cutTo = true; const s = this.sparks, by = 'by' in e ? sim.p[e.by] : null, col = by?.c.color ?? 0xffffff;
    switch (e.k) {
      case 'score': this.netT = .55; this.ledT = 1.4; this.burst(0, 2.7, 1.6, [0xffe45c, col, 0xfff6e6], e.pts === 3 ? 30 : 16); s.puff(HOOP.x, HOOP.y - .2, HOOP.z, 0xffc861, { n: e.pts === 3 ? 46 : 26, speed: 3.2, up: 2, size: .16, life: .9 }); s.puff(HOOP.x, HOOP.y, HOOP.z, col, { n: 16, speed: 2, up: 3, size: .22, life: .8 }); this.rings.add(HOOP.x, HOOP.z, col, 3.2, .8); this.hit(HOOP.x, HOOP.y, HOOP.z, e.pts === 3 ? .8 : .45); if (this.dunked) { this.bump(.9); this.hit(HOOP.x, HOOP.y, HOOP.z, 1.3); this.rings.add(HOOP.x, HOOP.z, 0xffffff, 5, .7); s.puff(HOOP.x, .1, HOOP.z, 0xd9b9a0, { n: 26, speed: 4, up: .6, size: .5, grow: 1.6, g: .2, drag: 3, add: 0, a: .38, life: .9 }); } if (e.pts === 3) this.firework(3); break;
      case 'over': for (const d of this.dolls) d.sad = sim.score[d.team] < sim.score[1 - d.team]; this.firework(12); break;
      case 'miss': s.puff(HOOP.x, HOOP.y, HOOP.z + .2, 0xffd9a0, { n: 7, speed: 1.6, size: .1, life: .4 }); break;
      case 'block': { const q = sim.p[e.on], n = e.second ? 1.3 : .8; this.bump(e.second ? 1 : .6); this.hit(q.x, 2.6, q.z, n); this.flash = this.calm ? 0 : .07 * n; s.puff(q.x, 2.6, q.z, 0xfff0c8, { n: 34, speed: 6, up: .5, size: .17, life: .45, drag: 4 }); s.puff(q.x, 2.6, q.z, col, { n: 18, speed: 3, size: .3, life: .5 }); s.puff(q.x, 2.6, q.z, 0xffffff, { size: 1.1, speed: 0, up: 0, g: 0, life: .14, hot: .9 }); this.rings.add(q.x, q.z, col, 3.4); this.burst(q.x, 2.7, q.z, [0xfff6e6, 0xffe45c], 10, 1); break; }
      case 'ankle': { const q = sim.p[e.on]; s.puff(q.x, .1, q.z, 0xe0c0a4, { n: e.fall ? 22 : 9, speed: 2.6, up: .8, size: .42, grow: 1.4, g: .2, drag: 3, add: 0, a: .42, life: .8 }); if (e.fall) { this.bump(.5); this.hit(q.x, .6, q.z, .9); this.rings.add(q.x, q.z, 0xffe0b0, 3); this.burst(q.x, .1, q.z, [0xe9c9a8, 0xfff6e6], 12, 1.4); } s.puff(by!.x, .15, by!.z, col, { n: 12, speed: 3, size: .16, life: .4 }); break; }
      case 'steal': if (!e.ok) break; // 뺏었을 때만 번쩍인다
      case 'intercept': s.puff(by!.x, 1.1, by!.z, 0xbff2ff, { n: 22, speed: 5, size: .14, life: .35, drag: 4 }); this.rings.add(by!.x, by!.z, 0x8fe6ff, 2.4, .45); this.hit(by!.x, 1.1, by!.z, .5); break;
      case 'ult': this.bump(.5); this.hit(by!.x, 1.1, by!.z, 1.5); this.focus = this.calm ? 0 : 1; this.post.u.tint.value.set(col); this.flash = this.calm ? 0 : .08; this.rings.add(by!.x, by!.z, col, 5.5, .9); this.rings.add(by!.x, by!.z, 0xffffff, 3.4, .6); s.puff(by!.x, .2, by!.z, col, { n: 46, speed: 2.6, up: 6, size: .13, life: 1, g: 1, spread: .7, hot: 1.2 }); break;
      case 'drive': case 'cross': s.puff(by!.x, .06, by!.z, 0xe0c8b4, { n: e.k === 'cross' ? 9 : 6, speed: 1.6, up: .5, size: .3, grow: 1.6, g: .1, drag: 3, add: 0, a: .3, life: .55 }); if (e.k === 'cross') s.puff(by!.x, .08, by!.z, 0xffc070, { n: 6, speed: 3, up: .8, size: .07, life: .3 }); break;
      case 'chain': s.puff(by!.x, .9, by!.z, col, { n: 14 + by!.chain * 8, speed: 3.4, size: .16, life: .5 }); this.rings.add(by!.x, by!.z, col, 1.6 + by!.chain * .5, .4); break;
      case 'release': this.dunked = this.dolls[e.by].dunk; if (e.q === 'good' || by!.act.ease) s.puff(sim.ball.x, sim.ball.y, sim.ball.z, 0xffe9a8, { n: 12, speed: 1.8, size: .13, life: .4 }); this.hot = e.q === 'good' ? 1 : .45; break;
      case 'pass': this.hot = .6; break;
      case 'bounce': s.puff(sim.ball.x, .05, sim.ball.z, 0xe0c8b4, { n: 4, speed: .9, up: .3, size: .22, grow: 1.5, g: .1, add: 0, a: .28, life: .4 }); break;
      case 'move': case 'trick': s.puff(by!.x, 1, by!.z, col, { n: 12, speed: 2, size: .15, life: .5 }); this.rings.add(by!.x, by!.z, col, 1.5, .4); break;
      case 'screen': this.rings.add(by!.x, by!.z, col, 1.9, .5); break;
      case 'rebound': s.puff(sim.ball.x, sim.ball.y, sim.ball.z, 0xffd9a0, { n: 8, speed: 2, size: .1, life: .3 }); break;
    }
  }
  private flash = 0; dunked = false; private focus = 0;
  /** 바람, 빛, 해 지는 정도처럼 경기와 상관없이 움직이는 것 */
  private air(dt: number) {
    const t = shared.time.value = (shared.time.value + dt) % 3600, k = shared.dusk.value, u = this.post.u, px = this.post.rt.height / (2 * Math.tan(this.cam.fov * Math.PI / 360)); this.sparks.px.value = this.motes.px.value = this.glow.material.uniforms.px.value = px; u.time.value = t; u.dusk.value = k;
    this.sun.color.setRGB(1, .8 - k * .22, .6 + k * .05); this.sun.intensity = (2.75 - k * .95) * this.at.sunK; const tint = this.at.sun; this.sun.color.r *= tint[0]; this.sun.color.g *= tint[1]; this.sun.color.b *= tint[2]; this.snow.material.uniforms.px.value = px; this.hemi.color.setRGB(1 - k * .38, .74 - k * .14, .66 + k * .3); this.hemi.color.r *= tint[0]; this.hemi.color.g *= tint[1]; this.hemi.color.b *= tint[2]; this.hemi.groundColor.setRGB(.24, .16, .42); this.hemi.intensity = 1.35 + k * .1; rim.value.setRGB(1.1 - k * .5, .5 + k * .05, .28 + k * .75); if (this.at.day) rim.value.setRGB(.55, .5, .42);
    for (const f of this.fans) f.rotation.z = t * 9; this.ledT = Math.max(0, this.ledT - dt); const on = this.ledT > 0 ? .7 + .5 * Math.sin(t * 26) : 0; this.led.color.setRGB(.9 + on * 4, .32 + on * 2.6, .2 + on * .6);
    if ((this.steam -= dt) < 0) { this.steam = .16; for (const [x, y, z] of [[2.6, 1.2, -1.6], [3.2, .95, -1.9]]) this.sparks.puff(x, y, z, 0xd8b8c8, { speed: .15, up: .9, size: .3, grow: 3, g: -.25, drag: .4, add: 0, a: .16, life: 2.6 }); }
    const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), X = (t * 1.1) % 60 - 30; for (let i = 0; i < 9; i++) { const f = Math.sin(t * 9 + i * 1.7); m.compose(this.v.set(X - Math.abs(i - 4) * .8, 3.2 + Math.sin(t * .6 + i) * .25, -17 - (i - 4) * .55), q.setFromEuler(e.set(0, Math.PI / 2, 0)), new T.Vector3(1, 1 + f * 2.2, 1)); this.birds.setMatrixAt(i, m); } this.birds.instanceMatrix.needsUpdate = true;
    for (const r of this.rockets) if ((r.t -= dt) <= 0) for (const [c, n, sp] of [[r.c, 34, 5.2], [0xfff0c0, 12, 2.4]]) this.sparks.puff(r.x, r.y, r.z, c, { n, speed: sp, up: .8, size: .3, life: 1.5, g: 1.5, drag: 1.4, hot: 1.7 }); this.rockets = this.rockets.filter(r => r.t > 0);
    this.sparks.step(dt); this.rings.step(dt); const fade = (v: number, s: number) => Math.max(0, v - dt * s); u.waveT.value = fade(u.waveT.value, 2.4); u.punch.value = fade(u.punch.value, 2.6); this.flash = fade(this.flash, 2.2); this.focus = fade(this.focus, 1.5); u.flash.value = this.flash; u.focus.value = this.focus; this.kick = fade(this.kick, 1.8);
  }
  /** 비친 모습, 본 화면, 덧입히기 순으로 그린다 */
  private out(at: { x: number; z: number } | null) {
    const c = this.cam, u = this.post.u, full = this.level === 0; if (at && this.focus > 0) { const v = this.v.set(at.x, 1, at.z).project(c); u.at.value.set((v.x + 1) / 2, (v.y + 1) / 2); }
    this.wet.material.uniforms.on.value = full ? 1 : 0;
    if (full) { const m = this.mcam, d = c.getWorldDirection(new T.Vector3()); m.up.set(0, 1, 0).applyQuaternion(c.quaternion); m.up.y *= -1; m.position.set(c.position.x, -c.position.y, c.position.z); m.lookAt(m.position.x + d.x, m.position.y - d.y, m.position.z + d.z); m.projectionMatrix.copy(c.projectionMatrix); m.projectionMatrixInverse.copy(c.projectionMatrixInverse); m.updateMatrixWorld(); this.wet.material.uniforms.m.value.multiplyMatrices(m.projectionMatrix, m.matrixWorldInverse); const auto = this.r.shadowMap.autoUpdate; this.r.shadowMap.autoUpdate = false; this.r.setRenderTarget(this.mirror); this.r.clear(); this.r.render(this.scene, m); this.r.setRenderTarget(null); this.r.shadowMap.autoUpdate = auto; }
    if (this.level > 2) { this.r.clear(); this.fx.render(this.scene, c); return; }
    const s = this.v.copy(SUN).project(c), inside = s.z < 1 ? Math.max(0, 1 - Math.max(0, Math.abs(s.x) - .9) * 2) * Math.max(0, 1 - Math.max(0, Math.abs(s.y) - 1) * 2.5) : 0; u.sun.value.set((s.x + 1) / 2, (s.y + 1) / 2); u.hq.value = full ? 1 : 0; u.rays.value = this.level < 2 ? inside * (1 - shared.dusk.value) * (1 - this.at.cloud) * .5 : 0; this.post.render(this.fx, this.scene, c);
  }
  draw(sim: Sim, me: number, dt: number) {
    this.size(); if (this.star) return this.showing(sim, dt);
    const b = sim.ball, c = sim.carrier, who = c ? c.i : -1; if (c && who !== this.was) this.dolls[who].take(this.seen); if (this.cutTo) for (const d of this.dolls) d.jump = true; sim.p.forEach((p, i) => this.dolls[i].update(p, c === p, dt, sim));
    const mine = this.dolls[me], p = sim.p[me]; if (mine) { const glow = p.c.id === 'mujin' && ['drive', 'cross', 'fake', 'stop'].includes(p.act.k) && p.act.dur - p.act.t < linkWindow(p) && (p.chain < 3 || p.ultT > 0); if (glow) mine.ring.scale.setScalar(1.35); mine.ring.material.color.set(glow ? 0xffffff : 0xffe45c); }
    // 손을 떠날 때 손의 자리와 계산한 출발점이 어긋난 만큼을 날아가는 동안 고르게 줄인다. 그래야 포물선이 꺾이지 않는다
    const at = c ? this.dolls[c.i].ballAt : this.v.set(b.x, b.y, b.z), fly = !c && (b.mode === 'shot' || b.mode === 'pass'), old = this.seen.clone();
    if (who !== this.was) { this.was = who; if (c) this.off.set(0, 0, 0); else { this.off.copy(this.seen); if (fly) this.off.sub(new T.Vector3(b.sx, b.sy, b.sz)); else this.off.sub(at); if (this.off.length() > 2) this.off.set(0, 0, 0); } this.left = 1; }
    if (fly) this.left = Math.max(0, 1 - b.t / b.T); else { this.off.multiplyScalar(this.left * Math.exp(-dt * 14)); this.left = 1; }
    this.seen.copy(at).addScaledVector(this.off, this.left); this.ball.position.copy(this.seen);
    // 던진 공은 뒤로, 구르는 공은 가는 쪽으로 돈다. 손에 쥔 공은 돌지 않는다
    const go = old.sub(this.seen).negate(), far = Math.hypot(go.x, go.z), hand = !!c && ['shot', 'fake'].includes(c.act.k); if (far > 1e-4 && !hand) this.ball.rotateOnWorldAxis(new T.Vector3(go.z / far, 0, -go.x / far), fly ? -13 * dt : Math.min(c ? 6 * dt : 1, far / .15)); this.ballShadow.position.set(this.seen.x, .02, this.seen.z);
    for (const q of this.bits) { if (q.t <= 0) continue; q.t -= dt; q.v.y -= 9 * dt; q.m.position.addScaledVector(q.v, dt); q.m.rotation.x += dt * 9; q.m.rotation.y += dt * 7; if (q.m.position.y < .05) { q.m.position.y = .05; q.v.multiplyScalar(.4); } q.m.scale.setScalar(Math.min(1, q.t * 3)); if (q.t <= 0) q.m.visible = false; }
    this.netT = Math.max(0, this.netT - dt); this.net.scale.set(1 + Math.sin(this.netT * 22) * this.netT * .5, 1 + Math.cos(this.netT * 22) * this.netT * .7, 1 + Math.sin(this.netT * 22) * this.netT * .5); this.net.position.y = HOOP.y - .23 * this.net.scale.y;
    this.live(sim, dt);
    const g = 1 - Math.exp(-dt * 3.2), fx = (c ?? b).x * .5 + (p?.x ?? 0) * .3, fz = Math.min(7.2, (c ?? b).z * .5 + (p?.z ?? 4) * .3); this.look.lerp(this.v.set(fx, 1.45 + Math.max(0, Math.min(2.2, b.y - 2.8)) * .45, fz), this.cutTo ? 1 : g); this.shake = Math.max(0, this.shake - dt * .7); const s = this.shake * .25, at0 = c ?? b;
    const aimCam = () => { this.cam.position.set(this.look.x * .8 + this.pan + (Math.random() - .5) * s, 4.5 + this.pull * .42 + (Math.random() - .5) * s, this.look.z + 8.1 + this.pull); this.cam.lookAt(this.look.x + this.pan, this.look.y, this.look.z); this.cam.updateMatrixWorld(); }; aimCam();
    if (this.cine) return this.orbit(sim, dt);
    if (this.hid) { this.hid = false; for (const d of this.dolls) d.root.visible = d.shadow.visible = d.ring.visible = true; }
    if (this.aim && p) { // 슛 대결: 선수 등 뒤에서 골대를 본다
      const dx = p.x - HOOP.x, dz = p.z - HOOP.z, d = Math.hypot(dx, dz), r = this.w < this.h ? 5.6 : 4.4; this.look.set(HOOP.x + dx * .45, 2.1, HOOP.z + dz * .45); this.cam.position.set(p.x + dx / d * r + (dx < 0 ? -1 : 1) * dz / d * .9, 3.1, p.z + dz / d * r - Math.abs(dx) / d * .9); this.cam.lookAt(this.look); this.cam.updateMatrixWorld(); this.air(dt); this.out(null); return;
    }
    // 내 선수의 발, 공, 백보드 위가 늘 화면 안에 들도록 카메라를 물린다
    const at2 = (x: number, y: number, z: number) => this.v.set(x, y, z).project(this.cam), fit = (dt: number) => {
      const hoop = at2(HOOP.x, 4.05, 1.2).y, c = this.cover; let over = hoop - .94, hid = -1; for (const q of p ? [p, at0] : [at0]) { const n = at2(q.x, 0, q.z + .3); over = Math.max(over, this.floor - n.y, Math.abs(n.x) - .88); if (q === p && n.y < c.y) hid = n.x * c.s - c.x * c.s + .07; if (q !== p && n.x * c.s < -.8) hid = -1; }
      this.pull = Math.max(0, Math.min(9, this.pull + (over > 0 ? Math.min(9, over * 30) : over < -.08 ? -1.2 : 0) * dt));
      const w = this.pan * c.s; this.pan = c.s * Math.max(0, Math.min(5, w + (hid > 0 ? Math.min(7, hid * 40) : hid < -.12 ? -1.6 : 0) * dt)); // 내 선수가 단추 밑에 들어가면 카메라를 옆으로 민다
    };
    if (this.cutTo) { this.cutTo = false; this.pull = this.pan = 0; for (let i = 0; i < 60; i++) { fit(.05); aimCam(); } } else fit(dt);
    this.air(dt); if (this.kick > 0) { this.cam.position.lerp(this.look, this.kick * .1); this.cam.updateMatrixWorld(); } this.out(sim.p.find(q => q.ultT > q.c.ultDur - 1) ?? p ?? null);
  }
  /** 선수와 공을 따라다니는 효과: 빛 띠, 착지 먼지, 궁극기 불티와 불빛 */
  private live(sim: Sim, dt: number) {
    const [d0, d1] = this.at.dusk, done = sim.rule?.target ? Math.max(...sim.score) / sim.rule.target : 1 - sim.time / (sim.seconds || 180), want = d0 + (d1 - d0) * (sim.phase === 'over' ? 1 : Math.min(1, Math.max(0, done))); shared.dusk.value += (want - shared.dusk.value) * (1 - Math.exp(-dt * .8)); const b = this.seen, s = this.sparks, fire = sim.carrier ? sim.carrier.ultT > 0 : sim.ball.by >= 0 && sim.p[sim.ball.by].ultT > 0; let light: Sim['p'][0] | null = null;
    sim.p.forEach((p, i) => { const v = Math.hypot(p.vx, p.vz), was = this.was2[i], k = p.act.k; this.trails[i].step(p.x, .75 * p.c.height / 1.8 + p.y, p.z, dt && (v > 6 || p.ultT > 0 && v > 3 || p.y > .5 && k === 'shot') ? .32 + (p.ultT > 0 ? .45 : 0) : 0, this.cam, dt); if (was.y > .12 && p.y < .02) { s.puff(p.x, .06, p.z, 0xe0c8b4, { n: 9, speed: 1.7, up: .4, size: .32, grow: 1.5, g: .1, drag: 3, add: 0, a: .32, life: .55 }); } was.y = p.y; was.k = k; if (p.ultT > 0) { light ??= p; if (Math.random() < dt * 34) s.puff(p.x, .15, p.z, p.c.color, { speed: .4, up: 3, size: .13, life: .8, g: -.5, spread: .5 }); } if (p.stamina < 30 && v > 2 && Math.random() < dt * 5) s.puff(p.x, 1.6 * p.c.height / 1.8, p.z, 0xcfe9ff, { speed: 1, up: 1, size: .06, life: .5, hot: 1.2 }); });
    this.hot = sim.ball.mode === 'shot' || sim.ball.mode === 'pass' ? this.hot : 0; this.ballTrail.mesh.material.uniforms.c.value.set(fire ? sim.p[sim.ball.by].c.color : 0xff9a3c); this.ballTrail.step(b.x, b.y, b.z, fire && !sim.carrier ? 1.3 : this.hot, this.cam, dt); if ((fire || this.hot > .9) && Math.random() < dt * 60) s.puff(b.x, b.y, b.z, fire ? sim.p[sim.ball.by].c.color : 0xffb45e, { speed: .5, up: .3, size: .15, life: .45, g: .5 });
    const l = light as Sim['p'][0] | null; this.lamp.intensity += ((l ? 5.5 + Math.sin(shared.time.value * 11) : 0) - this.lamp.intensity) * (1 - Math.exp(-dt * 8)); if (l) { this.lamp.color.set(l.c.color); this.lamp.position.set(l.x, 1.3 + l.y, l.z + .9); }
  }
  /** 다시 보기: 낮은 자리에서 주인공을 따라 천천히 돈다. n 은 주인공 */
  cine: { n: number; t: number } | null = null;
  aim = false; private hid = false;
  private orbit(sim: Sim, dt: number) {
    const q = sim.p[this.cine!.n], b = this.seen, a = -.75 + (this.cine!.t += dt) * .3, tall = this.w < this.h, r = tall ? 6.4 : 4.6, x = (q.x * 2 + b.x) / 3, z = (q.z * 2 + b.z) / 3, y = Math.max(1.3, (q.y + 1.2 + b.y) / 2); if (this.cine!.t <= dt * 1.5) this.look.set(x, y, z); else this.look.lerp(this.v.set(x, y, z), 1 - Math.exp(-dt * 6));
    this.cam.position.set(Math.max(-7.4, Math.min(7.4, this.look.x + Math.sin(a) * r)), 1.15, Math.max(1.5, this.look.z + Math.cos(a) * r)); this.cam.lookAt(this.look.x, this.look.y + .15, this.look.z); this.cam.updateMatrixWorld(); sim.p.forEach((o, i) => { const near = Math.hypot(o.x - this.cam.position.x, o.z - this.cam.position.z) < 2; for (const m of [this.dolls[i].root, this.dolls[i].shadow, this.dolls[i].ring]) m.visible = !near; this.hid ||= near; }); this.air(dt); this.out(q); // 카메라 바로 앞을 막는 선수는 감춘다
  }
  /** 튀기던 공이 방금 바닥에 닿았는지 */
  thump() { const d = this.dolls.filter(d => d.thump); for (const q of d) q.thump = false; return d.length > 0; }
  screen(x: number, y: number, z: number) { const v = this.v.set(x, y, z).project(this.cam); return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h }; }
}
