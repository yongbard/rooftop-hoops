import * as T from 'three';
import type { Char } from '../core/chars.ts';

/** 얼굴과 머리카락. 조각은 heads.bin(tools/heads.py), 그림은 face_m·face_f·hair.webp(tools/faces.py) */
const MOODS = ['blink', 'angry', 'smile', 'joy', 'shout', 'sad', 'wow', 'calm'] as const;
export type Mood = typeof MOODS[number];
type Rest = Partial<Record<Mood, number>>;
interface Look { hair: string[]; /** 머리색 어두운 쪽을 덜 어둡게 고른 색 */ tint: number; eye: number; brow: number; rest: Rest; ear?: boolean; paint?: 'tape' | 'scar' | 'old' | 'beard'; size?: number }
export const LOOK: Record<string, Look> = {
  seoyoon: { hair: ['cap_f', 'twin', 'pony_t'], tint: 0x6e2f55, eye: 0xff7a5a, brow: 1.2, rest: { angry: .45, smile: .7 } },
  mujin: { hair: ['cap_m', 'spike'], tint: 0xdcd8f2, eye: 0xa07cff, brow: 1.2, rest: { angry: .6 }, ear: true },
  jio: { hair: ['cap_m', 'messy'], tint: 0xc26a30, eye: 0x35d6bd, brow: 1.1, rest: { smile: .9 } },
  ideun: { hair: ['cap_m', 'curl'], tint: 0x34303c, eye: 0x55a4ff, brow: 1.5, rest: { smile: .5, angry: .15 }, ear: true },
  ihyeon: { hair: ['cap_m', 'sweep', 'tuft'], tint: 0x3f9a6c, eye: 0xffb02e, brow: 1.6, rest: { smile: 1 }, paint: 'tape' },
  geonwoo: { hair: ['cap_m'], tint: 0x2c2a33, eye: 0x9aa6bb, brow: 1.9, rest: { angry: .75 }, paint: 'beard' },
  haram: { hair: ['cap_f', 'twin', 'twin_l', 'twin_r'], tint: 0x9a4a35, eye: 0xff86a8, brow: 1, rest: { smile: 1 } },
  baroun: { hair: ['cap_m', 'fringe'], tint: 0x3a3848, eye: 0xb4e04a, brow: 1.1, rest: {} },
  taeo: { hair: ['cap_m', 'hawk'], tint: 0x9c5e34, eye: 0x4cd4ff, brow: 1.4, rest: { smile: .8, angry: .35 }, paint: 'scar', ear: true },
  doha: { hair: ['cap_m', 'under'], tint: 0x38405e, eye: 0xff9a4a, brow: 1.4, rest: { smile: .5, calm: .3 } },
  baeksan: { hair: ['cap_m', 'knot', 'beard'], tint: 0xe9e4d8, eye: 0xf2c04c, brow: 2.3, rest: { angry: .5 }, paint: 'old' },
  haeon: { hair: ['cap_f', 'bob'], tint: 0x35589c, eye: 0xa884ff, brow: 1, rest: { calm: .7 } },
};
const geo: Record<string, T.BufferGeometry> = {}, img: Record<string, HTMLImageElement> = {}; let strands: T.Texture;
export async function loadHeads() {
  const base = import.meta.env.BASE_URL, pic = (n: string) => new Promise<void>((ok, no) => { const i = new Image(); i.onload = () => { img[n] = i; ok(); }; i.onerror = no; i.src = `${base}${n}.webp`; });
  const [b] = await Promise.all([fetch(base + 'heads.bin').then(r => { if (!r.ok) throw Error('heads.bin'); return r.arrayBuffer(); }), pic('face_m'), pic('face_f'), pic('hair')]);
  strands = new T.Texture(img.hair); strands.wrapS = strands.wrapT = T.RepeatWrapping; strands.colorSpace = T.SRGBColorSpace; strands.flipY = false; strands.anisotropy = 4; strands.needsUpdate = true; strands.userData.keep = true;
  const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as { pieces: Record<string, Record<'p' | 'n' | 'u' | 'f', [number, number]> & { m: [number, number, number][] }> }, at = 4 + n;
  for (const [k, v] of Object.entries(h.pieces)) {
    const g = geo[k] = new T.BufferGeometry(); g.userData.keep = true; const f32 = (a: ArrayLike<number>, s: number) => Float32Array.from(a, x => x / s);
    g.setAttribute('position', new T.BufferAttribute(f32(new Int16Array(b, at + v.p[0], v.p[1]), 8000), 3)); g.setAttribute('normal', new T.BufferAttribute(f32(new Int8Array(b, at + v.n[0], v.n[1]), 127), 3)); g.setAttribute('uv', new T.BufferAttribute(f32(new Uint16Array(b, at + v.u[0], v.u[1]), 16384), 2)); g.setIndex(new T.BufferAttribute(new Uint16Array(b.slice(at + v.f[0], at + v.f[0] + v.f[1] * 2)), 1));
    if (v.m.length) { g.morphTargetsRelative = true; g.morphAttributes.position = v.m.map(([i, c, d]) => { const a = new Float32Array(v.p[1]), I = new Uint16Array(b, at + i, c), D = new Int16Array(b, at + d, c * 3); I.forEach((x, q) => { for (let e = 0; e < 3; e++) a[x * 3 + e] = D[q * 3 + e] / 8000; }); return new T.BufferAttribute(a, 3); }); }
  }
}
const css = (c: number, k = 1) => { const f = (s: number) => Math.min(255, (c >> s & 255) * k | 0); return `rgb(${f(16)},${f(8)},${f(0)})`; };
/** 얼굴 그림 한 장: 살색·눈 색·눈썹 색을 입힌다. 칸은 tools/heads.py 의 CELL 과 같다 */
function paint(c: Char, look: Look) {
  const k = .75, cv = document.createElement('canvas'), g = cv.getContext('2d')!, src = img[c.girl ? 'face_f' : 'face_m']; cv.width = 1024 * k; cv.height = 1152 * k; g.scale(k, k); g.drawImage(src, 0, 0);
  const cell = (x: number, y: number, w: number, h: number, f: () => void) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); f(); g.restore(); };
  cell(0, 0, 768, 768, () => { // 밑그림 살색이 (247,224,204) 이라 그만큼 나눈 색을 곱한다
    const f = (s: number, b: number) => Math.min(255, (c.skin >> s & 255) / b * 255 | 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${f(16, 247)},${f(8, 224)},${f(0, 204)})`; g.fillRect(0, 0, 768, 768); g.globalCompositeOperation = 'source-over';
    if (look.paint === 'tape') { g.translate(384, 480); g.rotate(-.05); g.fillStyle = '#fff3dc'; g.strokeStyle = '#c9a27c'; g.lineWidth = 3; g.beginPath(); g.roundRect(-58, -15, 116, 30, 12); g.fill(); g.stroke(); g.fillStyle = '#ecd2ac'; g.fillRect(-18, -13, 36, 26); }
    if (look.paint === 'beard') { g.fillStyle = 'rgba(34,26,32,.82)'; g.beginPath(); g.moveTo(150, 470); g.quadraticCurveTo(170, 600, 290, 640); g.quadraticCurveTo(320, 560, 384, 556); g.quadraticCurveTo(448, 560, 478, 640); g.quadraticCurveTo(598, 600, 618, 470); g.lineTo(660, 520); g.quadraticCurveTo(620, 740, 384, 740); g.quadraticCurveTo(148, 740, 108, 520); g.fill(); g.globalCompositeOperation = 'destination-over'; g.globalCompositeOperation = 'source-over'; }
    if (look.paint === 'old') { g.strokeStyle = 'rgba(110,60,40,.5)'; g.lineWidth = 3.5; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(384 + s * 46, 500); g.quadraticCurveTo(384 + s * 78, 530, 384 + s * 74, 580); g.stroke(); g.beginPath(); g.moveTo(384 + s * 168, 420); g.lineTo(384 + s * 196, 436); g.stroke(); } }
  });
  cell(0, 768, 512, 256, () => { g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 1; const t = document.createElement('canvas'), q = t.getContext('2d')!; t.width = 512; t.height = 256; q.drawImage(src, 0, 768, 512, 256, 0, 0, 512, 256); q.globalCompositeOperation = 'multiply'; q.fillStyle = css(look.eye, 1.12); q.fillRect(0, 0, 512, 256); q.globalCompositeOperation = 'destination-in'; q.drawImage(src, 0, 768, 512, 256, 0, 0, 512, 256); g.drawImage(t, 0, 768); g.globalCompositeOperation = 'source-over'; g.drawImage(src, 512, 1024, 512, 128, 0, 768, 512, 256); });
  cell(512, 768, 512, 128, () => { g.clearRect(512, 768, 512, 128); g.drawImage(src, 512, 768, 512, 128, 512, 768 + 70 * (1 - look.brow), 512, 128 * look.brow); g.globalCompositeOperation = 'source-atop'; g.fillStyle = css(look.tint, .62); g.fillRect(512, 768, 512, 128); if (look.paint === 'scar') { g.globalCompositeOperation = 'source-over'; g.clearRect(676, 768, 11, 128); } });
  for (const [x, y] of [[512, 896], [0, 1024]]) cell(x, y, 512, 128, () => { g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#24141c'; g.fillRect(x, y, 512, 128); });
  const t = new T.CanvasTexture(cv); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** 뒤로 늘어진 머리: 끝점이 용수철처럼 따라온다 */
interface Tail { g: T.Group; rest: T.Vector3; at: T.Vector3; v: T.Vector3; on: boolean }
const PIVOT: Record<string, [number, number, number]> = { pony_t: [0, .185, -.118], twin_l: [.112, .15, -.03], twin_r: [-.112, .15, -.03] }, END: Record<string, [number, number, number]> = { pony_t: [0, -.28, -.16], twin_l: [.05, -.25, -.02], twin_r: [-.05, -.25, -.02] };
const w1 = new T.Vector3(), w2 = new T.Vector3(), w3 = new T.Vector3(), r1 = new T.Quaternion(), r2 = new T.Quaternion();
export class Head {
  root = new T.Group(); hair: T.MeshToonMaterial; private skins: T.Mesh[] = []; private now = Object.fromEntries(MOODS.map(m => [m, 0])) as Record<Mood, number>; private tails: Tail[] = []; private blink = 1 + Math.random() * 3; private look: Look;
  constructor(c: Char, toon: (color: number, outline?: boolean) => T.MeshToonMaterial) {
    const look = this.look = LOOK[c.id], s = c.girl ? 'f' : 'm', map = paint(c, look), skin = toon(0xffffff), eyes = toon(0xffffff, false); skin.map = eyes.map = map; skin.userData.soft = eyes.userData.soft = true; eyes.transparent = true; eyes.depthWrite = false; eyes.polygonOffset = true; eyes.polygonOffsetFactor = -1;
    const put = (g: T.BufferGeometry, m: T.Material) => { const o = new T.Mesh(g, m); o.castShadow = m !== eyes; return o; };
    this.skins = [put(geo['face_' + s], skin), put(geo['eyes_' + s], eyes)]; this.root.add(...this.skins); const hm = this.hair = toon(look.tint); hm.userData.outlineParameters.thickness = .0022; hm.map = strands; hm.side = T.DoubleSide; hm.userData.hair = true;
    for (const n of look.hair) { const o = put(geo[n], hm), at = PIVOT[n]; if (!at) { this.root.add(o); continue; } const g = new T.Group(); g.position.set(...at); o.position.set(-at[0], -at[1], -at[2]); g.add(o); this.root.add(g); this.tails.push({ g, rest: new T.Vector3(...END[n]), at: new T.Vector3(), v: new T.Vector3(), on: false }); }
    if (look.ear) { const e = put(new T.TorusGeometry(.011, .0035, 6, 12), toon(0xffd76a)); e.position.set(.107, .032, -.002); e.rotation.y = 1.2; this.root.add(e); }
    this.set({}, 1);
  }
  /** 표정을 want 쪽으로 옮긴다. 비우면 평소 표정 */
  set(want: Rest, k: number) { const t = Object.keys(want).length ? want : this.look.rest; for (const m of MOODS) if (m !== 'blink') this.now[m] += ((t[m] ?? 0) - this.now[m]) * k; const f = MOODS.map(m => this.now[m]); for (const s of this.skins) s.morphTargetInfluences = f; }
  update(want: Rest, dt: number) {
    this.blink -= dt; if (this.blink < -.14) this.blink = 1.5 + Math.random() * 3.5; this.now.blink = this.blink < 0 && !want.joy && !want.wow ? Math.sin(Math.min(1, -this.blink / .14) * Math.PI) : 0; this.set(want, 1 - Math.exp(-dt * 14));
    for (const t of this.tails) {
      const p = t.g.parent!, at = w1.copy(t.g.position).applyMatrix4(p.matrixWorld); p.getWorldQuaternion(r1); const len = t.rest.length(), goal = w2.copy(t.rest).applyQuaternion(r1).add(at); if (!t.on || t.at.distanceTo(at) > 1.5) { t.at.copy(goal); t.v.set(0, 0, 0); t.on = true; }
      const h = Math.min(dt, .04); t.v.addScaledVector(w3.copy(goal).sub(t.at), 90 * h); t.v.y -= 2 * h; t.v.multiplyScalar(Math.exp(-7 * h)); t.at.addScaledVector(t.v, h); const d = w3.copy(t.at).sub(at).normalize(); t.at.copy(at).addScaledVector(d, len); d.applyQuaternion(r2.copy(r1).invert()); t.g.quaternion.setFromUnitVectors(w2.copy(t.rest).normalize(), d);
    }
  }
}
