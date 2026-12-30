import * as T from 'three';
import { NOISE, quiet, shader, shared } from './world.ts';

interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; T: number; s: number; grow: number; g: number; drag: number; add: number; a: number; r: number; gr: number; b: number }
export interface Puff { n?: number; speed?: number; up?: number; size?: number; grow?: number; life?: number; g?: number; drag?: number; add?: number; a?: number; hot?: number; spread?: number }
const N = 520;
/** 빛 알갱이와 먼지. 한 번에 그린다. add 1 은 빛나는 것, 0 은 가리는 것 */
export class Sparks {
  private l: Bit[] = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, T: 1, s: 0, grow: 0, g: 0, drag: 0, add: 1, a: 1, r: 1, gr: 1, b: 1 })); private i = 0; private pos = new Float32Array(N * 3); private col = new Float32Array(N * 4); private ext = new Float32Array(N * 2); points: T.Points; px = { value: 1 }; private c = new T.Color();
  constructor() {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.pos, 3)); g.setAttribute('col', new T.BufferAttribute(this.col, 4)); g.setAttribute('ext', new T.BufferAttribute(this.ext, 2));
    // 색을 화면 밝기로 바꾼 뒤에 투명도를 곱한다. 순서가 바뀌면 덧입히는 효과를 끈 느린 기기에서 김이 하얗게 뜬다
    this.points = new T.Points(g, quiet(new T.ShaderMaterial({ uniforms: { px: this.px }, vertexShader: 'attribute vec4 col; attribute vec2 ext; uniform float px; varying vec4 c; varying float ad; void main(){ c = col; ad = ext.y; vec4 q = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * q; gl_PointSize = ext.x * px / -q.z; }', fragmentShader: 'varying vec4 c; varying float ad; void main(){ if (c.a <= 0.) discard; float r = length(gl_PointCoord - .5) * 2., a = (ad > .5 ? pow(max(0., 1. - r), 1.6) * 1.3 : smoothstep(1., .35, r)) * c.a; gl_FragColor = vec4(c.rgb, 1.);\n#include <colorspace_fragment>\ngl_FragColor = vec4(gl_FragColor.rgb * a, a * (1. - ad)); }', transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }))); this.points.frustumCulled = false; this.points.renderOrder = 5;
  }
  puff(x: number, y: number, z: number, color: number, o: Puff = {}) {
    const { n = 1, speed = 2, up = 1, size = .12, grow = 0, life = .7, g = 6, drag = 1.5, add = 1, a = .8, hot = 1.5, spread = 0 } = o; this.c.set(color); const k = add ? hot : 1;
    for (let j = 0; j < n; j++) { const q = this.l[this.i = (this.i + 1) % N], w = Math.random() * 6.283, e = Math.random() * 2 - 1, f = Math.sqrt(1 - e * e), v = speed * (.35 + Math.random() * .65); q.x = x + Math.cos(w) * spread; q.y = y; q.z = z + Math.sin(w) * spread; q.vx = Math.cos(w) * f * v; q.vz = Math.sin(w) * f * v; q.vy = up * (.3 + Math.random() * .7) + e * v * .6; q.T = q.t = life * (.6 + Math.random() * .6); q.s = size * (.6 + Math.random() * .8); q.grow = grow; q.g = g; q.drag = drag; q.add = add; q.a = a; q.r = this.c.r * k; q.gr = this.c.g * k; q.b = this.c.b * k; }
  }
  step(dt: number) {
    for (let i = 0; i < N; i++) { const q = this.l[i], a4 = i * 4; if (q.t <= 0) { this.col[a4 + 3] = 0; this.ext[i * 2] = 0; continue; } q.t -= dt; const e = Math.exp(-q.drag * dt); q.vx *= e; q.vz *= e; q.vy = q.vy * e - q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < .04 && q.g > 0 && q.z > -.5) { q.y = .04; q.vy *= -.35; } const u = Math.max(0, q.t / q.T);
      this.pos[i * 3] = q.x; this.pos[i * 3 + 1] = q.y; this.pos[i * 3 + 2] = q.z; this.col[a4] = q.r; this.col[a4 + 1] = q.gr; this.col[a4 + 2] = q.b; this.col[a4 + 3] = q.a * Math.min(1, u * 1.8); this.ext[i * 2] = q.s * (1 + q.grow * (1 - u)); this.ext[i * 2 + 1] = q.add; }
    for (const n of ['position', 'col', 'ext']) this.points.geometry.attributes[n].needsUpdate = true;
  }
}
/** 지나간 자리에 남는 빛 띠 */
export class Trail {
  private p: T.Vector3[] = []; private n: number; mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>; power = 0; private a = new T.Vector3(); private b = new T.Vector3(); private on = false;
  constructor(color: number, private wide: number, n = 16) {
    this.n = n; const g = new T.BufferGeometry(), idx: number[] = []; for (let i = 0; i < n - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(Array.from({ length: n }, (_, i) => [i / (n - 1), 0, i / (n - 1), 1]).flat(), 2)); g.setIndex(idx);
    this.mesh = new T.Mesh(g, shader({ c: { value: new T.Color(color) }, k: { value: 0 } }, 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', 'varying vec2 u; uniform vec3 c; uniform float k; void main(){ float a = pow(max(0., 1. - u.x), 1.5) * (1. - pow(abs(u.y * 2. - 1.), 2.)); gl_FragColor = vec4(c * a * k * 1.7, 1.);', { transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  /** power 0 이면 서서히 사라진다 */
  step(x: number, y: number, z: number, power: number, cam: T.Camera, dt: number) {
    this.power += (power - this.power) * (1 - Math.exp(-dt * (power > this.power ? 20 : 7))); const v = this.mesh.visible = this.power > .03; if (!v) { this.on = false; return; } if (dt <= 0) return;
    if (!this.on || this.p[0].distanceTo(this.a.set(x, y, z)) > 3) { this.p = Array.from({ length: this.n }, () => new T.Vector3(x, y, z)); this.on = true; } const last = this.p.pop()!; last.set(x, y, z); this.p.unshift(last); this.mesh.material.uniforms.k.value = this.power;
    const q = this.mesh.geometry.attributes.position as T.BufferAttribute; for (let i = 0; i < this.n; i++) { const c = this.p[i]; this.a.copy(this.p[Math.max(0, i - 1)]).sub(this.p[Math.min(this.n - 1, i + 1)]); this.b.copy(cam.position).sub(c).cross(this.a); const l = this.b.length(); if (l > 1e-5) this.b.multiplyScalar(this.wide * (1 - i / this.n) / l); q.setXYZ(i * 2, c.x + this.b.x, c.y + this.b.y, c.z + this.b.z); q.setXYZ(i * 2 + 1, c.x - this.b.x, c.y - this.b.y, c.z - this.b.z); } q.needsUpdate = true;
  }
}
/** 바닥에 퍼지는 고리 */
export class Rings {
  group = new T.Group(); private l: { m: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>; t: number; T: number; s: number }[] = [];
  constructor() { const g = new T.PlaneGeometry(2, 2); for (let i = 0; i < 6; i++) { const m = new T.Mesh(g, shader({ c: { value: new T.Color() }, u: { value: 0 } }, 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', 'varying vec2 p; uniform vec3 c; uniform float u; void main(){ float r = length(p), e = r - u * .95; gl_FragColor = vec4(c * (exp(-e * e * 1400.) * 1.3 + exp(-e * e * 60.) * step(e, 0.) * .16) * (1. - u), 1.);', { transparent: true, depthWrite: false, blending: T.AdditiveBlending })); m.rotation.x = -Math.PI / 2; m.visible = false; m.layers.set(1); this.group.add(m); this.l.push({ m, t: 0, T: 1, s: 1 }); } }
  add(x: number, z: number, color: number, size: number, life = .55, y = .03) { const q = this.l.reduce((a, b) => a.t < b.t ? a : b); q.t = q.T = life; q.s = size; q.m.position.set(x, y, z); q.m.material.uniforms.c.value.set(color); }
  step(dt: number) { for (const q of this.l) { q.t -= dt; q.m.visible = q.t > 0; if (q.t > 0) { const u = 1 - q.t / q.T; q.m.material.uniforms.u.value = 1 - (1 - u) ** 2; q.m.scale.setScalar(q.s); } } }
}
/** 궁극기 불길과 바닥 무늬 */
export function flame(color: number) {
  const g = new T.Group(), c = { value: new T.Color(color) }, f = new T.Mesh(new T.CylinderGeometry(.42, .56, 2.3, 24, 1, true).translate(0, 1.1, 0), shader({ ...shared, c }, 'varying vec2 u; varying vec3 n, v; void main(){ u = uv; vec4 q = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-q.xyz); gl_Position = projectionMatrix * q; }', `varying vec2 u; varying vec3 n, v; uniform vec3 c; uniform float time; ${NOISE} void main(){ float a = u.x * 6.283; float k = fbm(vec2(cos(a) * 2.2 + 5., u.y * 2.6 - time * 2.6) + sin(a) * 1.7); float b = smoothstep(u.y * .85 + .1, u.y * .85 + .42, k + .22) * (1. - u.y) * (.35 + .65 * pow(max(0., 1. - abs(dot(n, v))), 1.4)); gl_FragColor = vec4(mix(c, vec3(1., .95, .8), b * .3) * b * .85, 1.);`, { transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
  const d = new T.Mesh(new T.PlaneGeometry(2.6, 2.6), shader({ ...shared, c }, 'varying vec2 p; void main(){ p = position.xy / 1.3; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', 'varying vec2 p; uniform vec3 c; uniform float time; float ln(float d, float w){ return smoothstep(w, 0., abs(d)); } void main(){ float r = length(p), a = atan(p.y, p.x), s = a + time * 1.6, q = a - time * 1.1; float k = ln(r - .86, .035) + ln(r - .6, .025) * step(.25, fract(q * 1.91)) + ln(r - .73, .05) * step(.55, fract(s * 2.546)); k += exp(-r * 3.) * .5; gl_FragColor = vec4(c * k * 1.4 * step(r, .95), 1.);', { transparent: true, depthWrite: false, blending: T.AdditiveBlending })); d.rotation.x = -Math.PI / 2; d.position.y = .025; g.add(f, d); return g;
}
/** 떠다니는 먼지와 꽃잎 */
export function motes() {
  const n = 130, p = new Float32Array(n * 3), k = new Float32Array(n); for (let i = 0; i < n; i++) { p[i * 3] = Math.random() * 20 - 10; p[i * 3 + 1] = Math.random() * 6; p[i * 3 + 2] = Math.random() * 16 - 4; k[i] = Math.random(); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('k', new T.BufferAttribute(k, 1)); const px = { value: 1 }, o = new T.Points(g, quiet(shader({ ...shared, px }, 'attribute float k; uniform float time, px, dusk; varying float a; varying vec3 c; void main(){ vec3 p = position; p.x = mod(p.x + time * (.25 + k * .35) + 10., 20.) - 10.; p.y = mod(p.y - time * .1 * k + sin(time * .7 + k * 40.) * .35, 6.); p.z += sin(time * .4 + k * 30.) * .6; vec4 q = modelViewMatrix * vec4(p, 1.); a = (.35 + .65 * abs(sin(time * (.6 + k) + k * 20.))) * smoothstep(1.5, 4., -q.z); c = mix(vec3(1.5, .85, .45), vec3(.8, .8, 1.5), dusk * step(.5, k)); gl_Position = projectionMatrix * q; gl_PointSize = (.035 + k * .05) * px / -q.z; }', 'varying float a; varying vec3 c; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(c * a * smoothstep(1., .1, r) * .8, 1.);', { transparent: true, depthWrite: false, blending: T.AdditiveBlending }))); o.frustumCulled = false; return { points: o, px };
}
