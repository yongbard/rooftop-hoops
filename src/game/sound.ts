let ac: AudioContext | null = null, on = true;
/** 녹음한 소리: 이름과 가짓수. 아직 못 받았으면 아래의 만든 소리를 대신 낸다 */
const FILES = { bounce: 4, swish: 4, squeak: 4, whoosh: 2, board: 1, slap: 1, horn: 1 }, buf: Record<string, AudioBuffer> = {}; let night: GainNode | null = null;
async function load() {
  const c = ac!, get = async (n: string, e: string) => { try { buf[n] = await c.decodeAudioData(await (await fetch(`${import.meta.env.BASE_URL}snd/${n}.${e}`)).arrayBuffer()); } catch { /* 만든 소리로 한다 */ } };
  await Promise.all([...Object.entries(FILES).flatMap(([n, k]) => Array.from({ length: k }, (_, i) => get(n + (i + 1), 'wav'))), get('cheer', 'mp3'), get('clap', 'mp3'), get('night', 'mp3')]);
  if (buf.night) { const s = c.createBufferSource(); night = c.createGain(); night.gain.value = on ? .3 : 0; s.buffer = buf.night; s.loop = true; s.connect(night).connect(c.destination); s.start(); }
}
export const wake = () => { try { if (!ac) { ac = new AudioContext(); void load(); } void ac.resume(); } catch { /* 소리 없이도 할 수 있다 */ } };
export const mute = (m: boolean) => { on = !m; if (night) night.gain.value = on ? .3 : 0; };
document.addEventListener('visibilitychange', () => { if (document.hidden) void ac?.suspend(); else void ac?.resume(); });
/** 녹음한 소리를 낸다. 매번 높이를 조금 바꿔 같은 소리로 들리지 않게 한다. 없으면 false */
function play(n: string, vol: number, wide = .06) { if (!ac || !on) return true; const k = n in FILES ? n + (1 + Math.random() * FILES[n as keyof typeof FILES] | 0) : n; if (!buf[k]) return false; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[k]; s.playbackRate.value = 1 + (Math.random() * 2 - 1) * wide; g.gain.value = vol; s.connect(g).connect(ac.destination); s.start(); return true; }
function tone(f: number, to: number, dur: number, vol: number, type: OscillatorType = 'sine') { if (!ac || !on) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(ac.destination); o.start(); o.stop(t + dur); }
function hiss(f: number, dur: number, vol: number) { if (!ac || !on) return; const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); n.buffer = b; const q = ac.createBiquadFilter(), g = ac.createGain(); q.type = 'bandpass'; q.frequency.value = f; g.gain.value = vol; n.connect(q).connect(g).connect(ac.destination); n.start(); }
export const sfx = {
  tap: () => { tone(620, 940, .07, .09, 'triangle'); hiss(3000, .04, .12); }, whoosh: () => { play('whoosh', .3) || hiss(900, .28, .4); }, win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, f, .3, .14, 'triangle'), i * 110)),
  bounce: () => { play('bounce', .5) || tone(150, 60, .1, .3); }, swish: () => { play('swish', .8) || hiss(3200, .35, .5); tone(520, 780, .18, .05, 'triangle'); }, rim: () => { play('board', .6) || tone(420, 300, .25, .16, 'square'); }, block: () => { tone(190, 50, .22, .45); play('slap', .9) || hiss(900, .16, .6); },
  cheer: () => { play('cheer', .4, .03); }, clap: () => { play('clap', .5, .03); },
  ult: () => { tone(180, 900, .45, .22, 'sawtooth'); hiss(1800, .4, .35); }, shoe: () => { play('squeak', .22, .1) || tone(1500, 2300, .08, .04, 'triangle'); }, ankle: () => { tone(900, 120, .5, .18, 'sawtooth'); hiss(500, .3, .5); }, pass: () => { play('whoosh1', .25) || hiss(1400, .12, .25); }, steal: () => { play('slap', .6) || hiss(2200, .1, .4); tone(300, 700, .12, .15, 'triangle'); }, horn: () => { play('horn', .16, 0) || tone(220, 210, .7, .2, 'sawtooth'); }, chain: () => tone(700, 1400, .12, .14, 'triangle'),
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
