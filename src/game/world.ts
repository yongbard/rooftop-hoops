import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { toon } from './doll.ts';

export const NOISE = /* glsl */`float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + 1.), f.x), f.y); } float fbm(vec2 p){ return ns(p) * .5 + ns(p * 2.1 + 7.) * .27 + ns(p * 4.3 + 3.) * .15 + ns(p * 8.7) * .08; }`;
export const quiet = <M extends T.Material>(m: M) => { m.userData.outlineParameters = { visible: false }; return m; };
export const shader = (uniforms: Record<string, T.IUniform>, vertexShader: string, body: string, o: T.ShaderMaterialParameters = {}) => quiet(new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader: body + '\n#include <colorspace_fragment>\n}', ...o }));
/** 모든 장면이 같이 쓰는 값: 흐른 시간, 해가 진 정도(0 노을, 1 밤), 하늘과 도시에 섞는 색, 낮인 정도, 구름이 덮은 정도 */
export const shared = { time: { value: 0 }, dusk: { value: 0 }, mood: { value: new T.Color(1, 1, 1) }, day: { value: 0 }, cloud: { value: 0 } };
export const SUN = new T.Vector3(11, 1.2, -46);

/** 안 움직이는 물건을 색마다 하나로 묶는다. keep 은 그대로 둔다 */
export function pack(root: T.Object3D, keep: T.Object3D[] = []) {
  root.updateMatrixWorld(true); const by = new Map<string, T.Mesh[]>(); root.traverse(o => { const m = o as T.Mesh<T.BufferGeometry, T.MeshToonMaterial>; if (!m.isMesh || !m.material.isMeshToonMaterial || m.children.length || keep.includes(m)) return; const k = m.material.color.getHex() + '/' + m.castShadow + (m.material.map?.uuid ?? ''); by.set(k, [...by.get(k) ?? [], m]); });
  for (const l of by.values()) { if (l.length < 2) continue; const g = mergeGeometries(l.map(m => { const q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); return q.applyMatrix4(m.matrixWorld); })), o = new T.Mesh(g, l[0].material); o.castShadow = l[0].castShadow; o.receiveShadow = l[0].receiveShadow; for (const m of l) { m.removeFromParent(); m.geometry.dispose(); } root.add(o); }
}
const seeded = (s: number) => () => (s = s * 16807 % 2147483647) / 2147483647;

export function sky() {
  const m = shader({ ...shared, sun: { value: SUN.clone().sub(new T.Vector3(0, 5, 12)).normalize() } }, 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', /* glsl */`
    varying vec3 d; uniform float time, dusk, day, cloud; uniform vec3 sun, mood; ${NOISE}
    void main(){ vec3 n = normalize(d); float y = n.y + .2; vec3 a = mix(vec3(1.1, .5, .2), vec3(.5, .2, .34), dusk), b = mix(vec3(.75, .2, .27), vec3(.17, .1, .3), dusk), c = mix(vec3(.1, .08, .3), vec3(.018, .022, .09), dusk);
      vec3 col = mix(a, b, smoothstep(.0, .16, y)); col = mix(col, c, smoothstep(.1, .42, y));
      float s = max(0., dot(n, sun)); float up = 1. - dusk * .85; col += vec3(1., .42, .14) * (pow(s, 60.) * .8 + pow(s, 9.) * .28) * up; 
      vec2 q = vec2(atan(n.x, -n.z) * 3.2, y * 11.); float cl = smoothstep(.46 - cloud * .3, .78 - cloud * .3, fbm(q * vec2(1., 1.5) + vec2(time * .012, 0.))); vec3 lit = mix(vec3(1.5, .62, .4), vec3(.3, .2, .44), dusk) * (.65 + pow(s, 5.) * 1.1 * up); col = mix(col, lit, cl * .75 * smoothstep(.02, .12, y));
      col += vec3(3.4, 2.1, 1.) * smoothstep(.9990, .9994, s) * up * (1. - cl * .5);
      vec2 g = floor(vec2(atan(n.x, -n.z), n.y) * 95.); float st = h1(g); col += vec3(1.6, 1.7, 2.) * step(.985, st) * smoothstep(.12, .4, y + dusk * .12) * (.25 + dusk) * (.6 + .4 * sin(time * 2. + st * 900.)) * (1. - cl) * smoothstep(.45, .1, length(fract(vec2(atan(n.x, -n.z), n.y) * 95.) - .5));
      vec3 noon = mix(vec3(.95, .82, .72), vec3(.13, .38, .72), smoothstep(-.05, .5, y)); noon = mix(noon, vec3(1.), cl * .7 * smoothstep(.02, .15, y)) + vec3(1., .8, .5) * pow(s, 24.) * .5; col = mix(col * mood, noon, day);
      gl_FragColor = vec4(col, 1.);`, { side: T.BackSide, depthWrite: false });
  const o = new T.Mesh(new T.SphereGeometry(100, 32, 20), m); o.renderOrder = -10; o.frustumCulled = false; return o;
}

export function city() {
  const g = new T.Group(), r = seeded(11), N = 74, box = new T.BoxGeometry(1, 1, 1), m = shader(shared, /* glsl */`
    varying vec3 p, s, nn, w; varying float id, dep; void main(){ p = position + .5; s = vec3(length(instanceMatrix[0]), length(instanceMatrix[1]), length(instanceMatrix[2])); nn = normal; id = float(gl_InstanceID); vec4 q = modelMatrix * instanceMatrix * vec4(position, 1.); w = q.xyz; q = viewMatrix * q; dep = -q.z; gl_Position = projectionMatrix * q; }`, /* glsl */`
    varying vec3 p, s, nn, w; varying float id, dep; uniform float time, dusk, day; uniform vec3 mood; ${NOISE}
    void main(){ vec3 base = mix(vec3(.3, .13, .27), vec3(.42, .17, .22), h1(vec2(id, 3.))); base = mix(base, vec3(.055, .045, .13), dusk * .82); float side = abs(nn.x);
      vec3 col = base * (nn.y > .5 ? 1.5 : side > .5 ? (nn.x > 0. ? 1.25 : .62) : .86); 
      if (nn.y < .5) { vec2 c = (side > .5 ? p.zy * s.zy : p.xy * s.xy) * vec2(1.35, 1.1), i = floor(c), f = fract(c); float k = h1(i + id * 7.3), on = step(1. - mix(.24, .62, dusk), k), wx = step(.22, f.x) * step(f.x, .8) * step(.24, f.y) * step(f.y, .78); vec3 lamp = mix(vec3(1.5, .82, .34), vec3(.75, 1.05, 1.35), step(.8, h1(i + id))) * (k > .985 ? .7 + .3 * sin(time * 9. + id) : 1.);
        col = mix(col, on > .5 ? lamp * (.42 + dusk * .3) * (.65 + .5 * f.y) : col * .55 + vec3(.1, .05, .06) * (1. - dusk), wx); col *= .75 + .25 * step(.04, f.y); }
      float hz = smoothstep(20., 62., dep) * .62 + (1. - smoothstep(-9., 1., w.y)) * .42; col = mix(col, mix(vec3(.95, .36, .24), vec3(.2, .11, .27), dusk), clamp(hz, 0., .86)) * mood; vec3 wall = mix(vec3(.62, .5, .46), vec3(.5, .58, .68), h1(vec2(id, 5.))) * (nn.y > .5 ? 1.15 : side > .5 ? (nn.x > 0. ? 1.1 : .72) : .88); if (nn.y < .5) { vec2 c = (side > .5 ? p.zy * s.zy : p.xy * s.xy) * vec2(1.35, 1.1), f = fract(c); wall = mix(wall, vec3(.24, .36, .5), step(.22, f.x) * step(f.x, .8) * step(.24, f.y) * step(f.y, .78) * .8); } col = mix(col, mix(wall, vec3(.8, .78, .78), clamp(hz, 0., .8)), day); gl_FragColor = vec4(col, 1.);`);
  const b = new T.InstancedMesh(box, m, N), M = new T.Matrix4(), tips: T.Vector3[] = [];
  for (let i = 0; i < N; i++) { const row = i < 20 ? 0 : i < 46 ? 1 : 2, n = [20, 26, 28][row], j = i - [0, 20, 46][row], z = [-13, -26, -44][row] - r() * 7, w = [3.2, 3.6, 5][row] + r() * 2.6, x = (j - (n - 1) / 2) * [4.4, 4.6, 6][row] + r() * 1.6; let top = [-4.2 + r() * 4.6, -3 + r() * 6.6, -1 + r() * 7][row]; const sx = (x - 0) / (z - 12) * (SUN.z - 12); if (Math.abs(sx - SUN.x) < 5.5) top = Math.min(top, -3.6); // 해가 보이는 자리는 비워 둔다
    M.makeScale(w, top + 24, 4); M.setPosition(x, (top - 24) / 2, z); b.setMatrixAt(i, M); if (r() < .3) tips.push(new T.Vector3(x, top + 1.3, z)); }
  b.frustumCulled = false; g.add(b);
  const steel = quiet(new T.MeshBasicMaterial({ color: 0x2a1c3c })); for (const t of tips) { const a = new T.Mesh(new T.CylinderGeometry(.03, .06, 1.3, 4), steel); a.position.set(t.x, t.y - .65, t.z); g.add(a); }
  // 간판
  for (const [s, c, x, y, z, w] of [['분식', '#ff8a5c', -9.6, -1.6, -11.5, 2.2], ['세탁', '#6fe3ff', 4.6, -2.2, -11.4, 2], ['24시', '#9dff8a', -3.6, -.6, -19, 2.4], ['노래방', '#ff7ad9', 13.4, -.4, -12, 3]] as const) {
    const k = document.createElement('canvas'), q = k.getContext('2d')!; k.width = 256; k.height = 128; q.font = '900 84px system-ui,sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.strokeStyle = c; q.lineWidth = 5; q.strokeRect(8, 8, 240, 112); q.fillStyle = c; q.fillText(s, 128, 68, 220); const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace;
    const o = new T.Mesh(new T.PlaneGeometry(w, w / 2), quiet(new T.MeshBasicMaterial({ map: t, transparent: true, color: new T.Color(2.2, 2.2, 2.2) }))); o.position.set(x, y, z); g.add(o);
  }
  return { group: g, tips };
}
/** 켜진 불 하나하나의 번지는 빛. a: 자리, 색, 크기, 깜박임 */
export function glows(a: { p: T.Vector3; c: number; s: number; blink?: number }[]) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a.flatMap(v => v.p.toArray()), 3)); g.setAttribute('col', new T.Float32BufferAttribute(a.flatMap(v => new T.Color(v.c).toArray()), 3)); g.setAttribute('k', new T.Float32BufferAttribute(a.flatMap((v, i) => [v.s, v.blink ?? 0, i]), 3));
  const m = shader({ ...shared, px: { value: 1 } }, 'attribute vec3 col, k; uniform float time, dusk, px; varying vec3 c; void main(){ vec4 q = modelViewMatrix * vec4(position, 1.); float b = k.y > 0. ? smoothstep(.0, .6, sin(time * k.y + k.z * 1.7)) : .9 + .1 * sin(time * 3. + k.z * 2.); c = col * b * (.5 + dusk * .75); gl_Position = projectionMatrix * q; gl_PointSize = k.x * px / -q.z; }', 'varying vec3 c; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = pow(max(0., 1. - r), 2.4); gl_FragColor = vec4(c * a * 1.5, 1.);', { transparent: true, blending: T.AdditiveBlending, depthWrite: false });
  const p = new T.Points(g, m); p.frustumCulled = false; return p;
}
/** 조명탑과 빛기둥 */
export function flood(x: number, z: number, tx: number, tz: number) {
  const g = new T.Group(), steel = toon(0x3b3550), pole = new T.Mesh(new T.CylinderGeometry(.07, .1, 6.2, 8), steel), head = new T.Mesh(new T.BoxGeometry(.9, .42, .16), steel), top = new T.Vector3(x, 5.9, z), to = new T.Vector3(tx, 0, tz); pole.position.set(x, 2.9, z); head.position.copy(top); head.lookAt(to); g.add(pole, head);
  for (const s of [-.22, .22]) { const l = new T.Mesh(new T.CircleGeometry(.15, 16), quiet(new T.MeshBasicMaterial({ color: new T.Color(5, 4.4, 3.3) }))); l.position.set(s, 0, .09); head.add(l); }
  const H = 7.6, c = new T.Mesh(new T.CylinderGeometry(.3, 2.7, H, 28, 1, true).translate(0, -H / 2, 0), shader(shared, 'varying vec3 n, v; varying float y; void main(){ vec4 q = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-q.xyz); y = uv.y; gl_Position = projectionMatrix * q; }', 'varying vec3 n, v; varying float y; uniform float dusk; void main(){ float e = pow(abs(dot(n, v)), 2.2); gl_FragColor = vec4(vec3(1., .84, .6) * e * y * y * (.05 + dusk * .16), 1.);', { transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
  c.position.copy(top); c.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), to.sub(top).normalize()); g.add(c); return g;
}
const models: Record<string, T.Object3D> = {};
/** 재질 이름마다 우리 그림에 맞는 밝은 색 */
const PAINT: Record<string, number> = { Wood: 0xc98a54, DarkWood: 0x8f5a3c, LightMetal: 0x8d93ad, Black: 0x4a4360, Orange: 0xf0683a, White: 0xf6efe0, metal: 0xd9d2e0, metalDark: 0x8f86a3, _defaultMat: 0xf6efe0, metalRed: 0x8f86a3, dark: 0x4a4360, 'Material.013': 0x2f2a44, 'Material.001': 0xf2c14e, BlackStruss: 0x4a4360, 'Material.014': 0xd9d2e0 };
/** 받아 온 소품을 옥상에 놓는다. 못 받으면 그 물건만 없이 한다 */
export async function loadProps() { const g = new T.Group(), l = new GLTFLoader(); await Promise.all(['bench', 'bin', 'cone', 'crate', 'dish', 'fridge', 'speaker'].map(n => l.loadAsync(`${import.meta.env.BASE_URL}props/${n}.glb`).then(o => { models[n] = o.scene; }, () => {})));
  put(g, 'bench', -9, 0, 5.4, .8, Math.PI / 2); put(g, 'fridge', .9, 0, -1.6, 1.9); put(g, 'crate', 1.75, 0, -1.5, .5, .2); put(g, 'crate', 1.8, .5, -1.5, .5, -.25); put(g, 'speaker', -.6, 0, -1.4, .95, .15); put(g, 'bin', -4.6, 0, -1.3, .8); put(g, 'cone', 5.6, 0, -1.2, .6); put(g, 'cone', -8.7, 0, .6, .6); put(g, 'dish', 8.2, 0, -1.8, 1.7, -.5); pack(g); return g;
}
/** 소품을 바닥에 세운다. h 는 높이, ry 는 도는 각도 */
function put(g: T.Group, n: string, x: number, y: number, z: number, h: number, ry = 0) {
  if (!models[n]) return; const o = models[n].clone(), b = new T.Box3().setFromObject(o), k = h / (b.max.y - b.min.y), at = new T.Matrix4().makeRotationY(ry).setPosition(x, y, z).multiply(new T.Matrix4().makeScale(k, k, k)).multiply(new T.Matrix4().makeTranslation(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2)); o.updateMatrixWorld(true);
  o.traverse(q => { const m = q as T.Mesh; if (!m.isMesh) return; const a = m.material as T.MeshStandardMaterial, s = m.geometry.clone().applyMatrix4(at.clone().multiply(m.matrixWorld)), t = toon(a.map ? 0xffffff : PAINT[a.name] ?? 0xd9d2e0); if (a.transparent) return; t.map = a.map; for (const e of Object.keys(s.attributes)) if (!['position', 'normal', 'uv'].includes(e)) s.deleteAttribute(e); if (!s.attributes.uv) s.setAttribute('uv', new T.BufferAttribute(new Float32Array(s.attributes.position.count * 2), 2)); const w = new T.Mesh(s, t); w.castShadow = w.receiveShadow = true; g.add(w); });
}
/** 철망 밖 옥상 살림: 실외기, 배기구, 화분, 빨래, 물통 */
export function props() {
  const g = new T.Group(), add = (geo: T.BufferGeometry, c: number, x: number, y: number, z: number) => { const o = new T.Mesh(geo, toon(c)); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; }, fans: T.Object3D[] = [];
  for (const [x, z] of [[-3.6, -1.5], [-2.2, -1.5], [6.9, -1.7]]) { add(new T.BoxGeometry(1.1, .85, .6), 0xd9d2e0, x, .45, z); const f = add(new T.CircleGeometry(.3, 24), 0x4a4360, x, .48, z + .31); for (let i = 0; i < 4; i++) { const b = new T.Mesh(new T.PlaneGeometry(.09, .27), quiet(new T.MeshBasicMaterial({ color: 0xbfb4cf }))); b.position.set(Math.sin(i * Math.PI / 2) * .14, Math.cos(i * Math.PI / 2) * .14, .01); b.rotation.z = -i * Math.PI / 2; f.add(b); } fans.push(f); }
  for (const [x, z, h] of [[2.6, -1.6, 1.1], [3.2, -1.9, .8]]) { add(new T.CylinderGeometry(.16, .16, h, 12), 0x8f86a3, x, h / 2, z); add(new T.CylinderGeometry(.27, .2, .16, 12), 0x6d6485, x, h + .06, z); }
  let s = 5; for (const [x, z] of [[-9, 2.2], [-9.1, 3.3], [9, 1.6], [9.1, 6.8], [8.9, 7.8], [-9, 8.6], [4.6, -1.4]]) { add(new T.CylinderGeometry(.27, .2, .42, 10), 0xc4593e, x, .21, z); for (let i = 0; i < 5; i++) { s++; add(new T.IcosahedronGeometry(.2 + s % 3 * .05, 0), [0x3f8f5c, 0x57a866, 0x2f7a5c][s % 3], x + Math.cos(i * 1.3) * .17, .58 + i % 3 * .16, z + Math.sin(i * 1.3) * .17); } }
  // 바람에 흔들리는 빨래
  const line = add(new T.CylinderGeometry(.012, .012, 5, 4), 0x2a1c3c, 9.2, 2.1, 4.2); line.rotation.x = Math.PI / 2; for (const z of [1.7, 6.7]) add(new T.CylinderGeometry(.04, .04, 2.2, 6), 0x3b3550, 9.2, 1.1, z);
  [0xf6efe0, 0xff8a6b, 0x6fc7c0, 0xf2c14e, 0x8d7bd8].forEach((c, i) => { const m = shader({ ...shared, c: { value: new T.Color(c) }, k: { value: i * 1.9 } }, 'uniform float time, k; varying float l; void main(){ vec3 p = position; float a = (.5 - uv.y); float w = sin(time * 2.4 + k + uv.y * 4. + uv.x * 2.) ; p.z += w * .16 * (a + .5); l = .84 + .16 * cos(time * 2.4 + k + uv.y * 4. + uv.x * 2.); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }', 'uniform vec3 c; uniform float dusk; varying float l; void main(){ gl_FragColor = vec4(c * l * mix(vec3(1.05, .86, .8), vec3(.36, .34, .6), dusk), 1.);', { side: T.DoubleSide }), o = new T.Mesh(new T.PlaneGeometry(.72, .95 + i % 2 * .25, 5, 8), m); o.position.set(9.2, 1.58 - i % 2 * .1, 2.3 + i * .95); o.rotation.y = -Math.PI / 2; g.add(o); });
  pack(g, fans); return { group: g, fans };
}

/** 비와 눈: 정해 둔 상자 안에서 끝없이 떨어진다. 자리는 그래픽 카드가 시간으로 계산한다 */
export function weather() {
  const N = 900, r = seeded(5), at = Array.from({ length: N }, () => [r() * 24 - 12, r() * 10, r() * 22 - 5]), line = new T.BufferGeometry(), dot = new T.BufferGeometry();
  line.setAttribute('position', new T.Float32BufferAttribute(at.flatMap(p => [...p, ...p]), 3)); line.setAttribute('k', new T.Float32BufferAttribute(at.flatMap(() => [0, 1]), 1)); dot.setAttribute('position', new T.Float32BufferAttribute(at.flat(), 3));
  const rain = new T.LineSegments(line, shader(shared, 'attribute float k; uniform float time; varying float a; void main(){ vec3 p = position; float h = fract(sin(dot(p.xz, vec2(12.9, 78.2))) * 437.); p.y = mod(p.y - time * (11. + h * 4.), 10.) + k * .42; p.x += k * .05; a = k; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }', 'varying float a; void main(){ gl_FragColor = vec4(vec3(.62, .72, 1.) * (.12 + .3 * (1. - a)), 1.);', { transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  const snow = new T.Points(dot, quiet(new T.ShaderMaterial({ uniforms: { ...shared, px: { value: 1 } }, vertexShader: 'uniform float time, px; void main(){ vec3 p = position; float h = fract(sin(dot(p.xz, vec2(12.9, 78.2))) * 437.); p.y = mod(p.y - time * (.7 + h * .6), 10.); p.x += sin(time * .8 + h * 40.) * .4; p.z += cos(time * .6 + h * 30.) * .3; vec4 q = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; gl_PointSize = (.05 + h * .06) * px / -q.z; }', fragmentShader: 'void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; gl_FragColor = vec4(.92, .95, 1., .85 * smoothstep(1., .5, r)); }', transparent: true, depthWrite: false })));
  rain.frustumCulled = snow.frustumCulled = false; rain.visible = snow.visible = false; return { rain, snow };
}
