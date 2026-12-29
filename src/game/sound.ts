let ac: AudioContext | null = null, on = true;
export const wake = () => { try { ac ??= new AudioContext(); void ac.resume(); } catch { /* 소리 없이도 할 수 있다 */ } };
export const mute = (m: boolean) => { on = !m; };
function tone(f: number, to: number, dur: number, vol: number, type: OscillatorType = 'sine') { if (!ac || !on) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(ac.destination); o.start(); o.stop(t + dur); }
function hiss(f: number, dur: number, vol: number) { if (!ac || !on) return; const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); n.buffer = b; const q = ac.createBiquadFilter(), g = ac.createGain(); q.type = 'bandpass'; q.frequency.value = f; g.gain.value = vol; n.connect(q).connect(g).connect(ac.destination); n.start(); }
export const sfx = {
  tap: () => { tone(620, 940, .07, .09, 'triangle'); hiss(3000, .04, .12); }, whoosh: () => hiss(900, .28, .4), win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, f, .3, .14, 'triangle'), i * 110)),
  bounce: () => tone(150, 60, .1, .3), swish: () => { hiss(3200, .35, .5); tone(520, 780, .18, .08, 'triangle'); }, rim: () => { tone(420, 300, .25, .16, 'square'); }, block: () => { tone(190, 50, .22, .55); hiss(900, .16, .6); },
  ult: () => { tone(180, 900, .45, .22, 'sawtooth'); hiss(1800, .4, .35); }, shoe: () => tone(1500, 2300, .08, .04, 'triangle'), ankle: () => { tone(900, 120, .5, .18, 'sawtooth'); hiss(500, .3, .5); }, pass: () => hiss(1400, .12, .25), steal: () => { hiss(2200, .1, .4); tone(300, 700, .12, .15, 'triangle'); }, horn: () => tone(220, 210, .7, .2, 'sawtooth'), chain: () => tone(700, 1400, .12, .14, 'triangle'),
};
/** 배경 박자. 매 화면마다 불러 0.2초 앞까지만 예약한다. 90박, 16칸 */
let next = 0, cell = 0, music = true;
export const setMusic = (m: boolean) => { music = m; };
const BASS = [55, 0, 0, 55, 0, 0, 65.4, 0, 49, 0, 0, 49, 0, 58.3, 0, 0];
export function beat(play: boolean) {
  if (!ac) return; if (!play || !on || !music) { next = 0; return; } const t0 = ac.currentTime; if (next < t0) { next = t0 + .05; cell = 0; }
  while (next < t0 + .2) {
    const hit = (f: number, to: number, d: number, v: number, type: OscillatorType) => { const o = ac!.createOscillator(), g = ac!.createGain(); o.type = type; o.frequency.setValueAtTime(f, next); o.frequency.exponentialRampToValueAtTime(to, next + d); g.gain.setValueAtTime(v, next); g.gain.exponentialRampToValueAtTime(.001, next + d); o.connect(g).connect(ac!.destination); o.start(next); o.stop(next + d); };
    if (cell === 0 || cell === 7 || cell === 10) hit(120, 42, .18, .16, 'sine'); if (cell === 4 || cell === 12) hit(240, 130, .11, .06, 'triangle'); if (cell % 2 === 0) hit(6500, 5200, .03, .008, 'square'); if (BASS[cell]) hit(BASS[cell] * 2, BASS[cell] * 2, .26, .05, 'triangle');
    next += 60 / 90 / 4; cell = (cell + 1) % 16;
  }
}
