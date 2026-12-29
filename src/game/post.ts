import * as T from 'three';
import type { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

/** 그린 화면에 덧입히는 것: 빛 번짐, 햇살, 구석 그늘, 먼 곳 흐림, 색 보정, 충격 때 일렁임과 속도선 */
const FRAG = /* glsl */`
varying vec2 vUv; uniform sampler2D tC, tD; uniform vec2 px, sun, at, wave; uniform vec3 tint; uniform float near, far, time, hq, rays, punch, focus, flash, dusk, waveT, aspect;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float depth(vec2 u){ float z = texture2D(tD, u).r * 2. - 1.; return 2. * near * far / (far + near - z * (far - near)); }
void main(){
  vec2 u = vUv, c = u - at;
  if (waveT > 0.) { vec2 w = u - wave; w.x *= aspect; float r = length(w), k = (1. - waveT) * .75, b = exp(-pow((r - k) * 14., 2.)); u -= normalize(w + 1e-5) * b * .022 * waveT; }
  vec3 col = texture2D(tC, u).rgb;
  float d = depth(u);
  if (hq > .5) {
    if (d > 19.) { vec3 s = col; float n = 1.; float rad = 2.6 * smoothstep(19., 34., d); for (int i = 0; i < 8; i++) { float a = float(i) * .785; vec2 q = u + vec2(cos(a), sin(a)) * px * rad * (i % 2 == 0 ? 1. : .55); if (depth(q) > 17.) { s += min(texture2D(tC, q).rgb, vec3(4.)); n++; } } col = s / n; }
    else { float o = 0., R = 34. / d; for (int i = 0; i < 10; i++) { float a = float(i) * 2.4 + h(gl_FragCoord.xy) * 6.28; float e = d - depth(u + vec2(cos(a), sin(a)) * px * R * sqrt((float(i) + .5) / 10.)); o += smoothstep(.03, .14, e) * (1. - smoothstep(.35, .8, e)); } col *= mix(vec3(1.), vec3(.52, .42, .62), min(1., o / 10. * 1.25)); }
  }
  if (punch > .01) { vec2 s = c * punch * .035; vec3 a = vec3(0.); for (int i = 0; i < 7; i++) { float k = float(i) / 6.; vec2 q = u - s * k; a += vec3(texture2D(tC, q - s * .22).r, texture2D(tC, q).g, texture2D(tC, q + s * .22).b); } col = mix(col, a / 7., min(1., length(c) * 2.6)); }
  if (rays > .01) { vec2 s = (sun - u) / 15.; vec2 q = u + s * h(gl_FragCoord.xy + time); float e = 1.; vec3 a = vec3(0.); for (int i = 0; i < 14; i++) { vec3 t = texture2D(tC, clamp(q, .002, .998)).rgb; a += max(vec3(0.), min(t, vec3(2.4)) - 1.25) * e; e *= .93; q += s; } col += a / 14. * rays * vec3(1., .72, .5); }
  if (focus > .01) { vec2 w = c; w.x *= aspect; float r = length(w), g = dot(col, vec3(.3, .55, .15)); col = mix(col, mix(vec3(g), tint * g * 1.6, .55) * .5, focus * smoothstep(.16, .5, r));
    float an = atan(w.y, w.x) * 42., l = h(vec2(floor(an), floor(time * 14.))); col += tint * step(.86, l) * smoothstep(.42, .8, r) * (1. - abs(fract(an) - .5) * 2.) * focus * .9; }
  col += flash * vec3(1., .93, .8);
  float g = dot(col, vec3(.3, .55, .15)); col = mix(vec3(g), col, 1.13); // 색을 조금 진하게
  col = mix(col, col * vec3(.9, .93, 1.13) + vec3(.004, .002, .016), (1. - smoothstep(0., .5, g)) * .8); col *= mix(vec3(1.05, 1., .95), vec3(.98, .97, 1.06), dusk); // 그늘은 푸르게, 밝은 곳은 따뜻하게
  col = mix(col, .78 + .22 * (1. - exp(-(col - .78) / .5)), step(.78, col)); // 너무 밝은 곳이 하얗게 뭉개지지 않게
  vec3 k = clamp(col, 0., 1.); col = mix(col, k * k * (3. - 2. * k), .3); // 대비
  vec2 v = vUv - .5; col *= 1. - dot(v, v) * .62; col += (h(gl_FragCoord.xy + fract(time) * 91.) - .5) * .016;
  gl_FragColor = vec4(max(col, 0.), 1.);
  #include <colorspace_fragment>
}`;
export class Post {
  rt: T.WebGLRenderTarget; bloom = new UnrealBloomPass(new T.Vector2(2, 2), .4, .45, 1.15); u; private quad: FullScreenQuad;
  constructor(private r: T.WebGLRenderer) {
    const hp = this.bloom.materialHighPassFilter as T.ShaderMaterial, was = hp.fragmentShader; hp.fragmentShader = was.replace('texture2D( tDiffuse, vUv )', 'min( texture2D( tDiffuse, vUv ), vec4( 2.4 ) )'); if (hp.fragmentShader === was) console.warn('빛 번짐 상한을 못 넣음'); // 겹친 빛이 화면을 하얗게 태우지 않게
    this.rt = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, samples: 4, depthTexture: new T.DepthTexture(2, 2) });
    const n = (value: number) => ({ value }), v = (x = .5, y = .5) => ({ value: new T.Vector2(x, y) });
    this.u = { tC: { value: this.rt.texture }, tD: { value: this.rt.depthTexture }, px: v(), sun: v(), at: v(), wave: v(), tint: { value: new T.Color(1, 1, 1) }, near: n(.1), far: n(120), time: n(0), hq: n(1), rays: n(0), punch: n(0), focus: n(0), flash: n(0), dusk: n(0), waveT: n(0), aspect: n(1) };
    this.quad = new FullScreenQuad(new T.ShaderMaterial({ uniforms: this.u, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: FRAG, depthTest: false, depthWrite: false }));
  }
  size(w: number, h: number, samples: number) { if (this.rt.samples !== samples) { this.rt.samples = samples; this.rt.dispose(); } this.rt.setSize(w, h); this.bloom.setSize(w / 2, h / 2); this.u.px.value.set(1 / w, 1 / h); this.u.aspect.value = w / h; }
  render(fx: OutlineEffect, scene: T.Scene, cam: T.PerspectiveCamera) {
    this.u.near.value = cam.near; this.u.far.value = cam.far; this.r.setRenderTarget(this.rt); this.r.clear(); fx.render(scene, cam); this.bloom.render(this.r, this.rt, this.rt, 0, false);
    this.r.setRenderTarget(null); this.quad.render(this.r);
  }
}
