let ac: AudioContext | null = null;
/** 소리 셋의 크기: 효과음, 음악, 현장음. 0 ~ 4 */
const vols = [3, 3, 3], bus: GainNode[] = [], size = (i: number) => (vols[i] / 3) ** 1.6;
export const setVolume = (v: number[]) => { v.forEach((x, i) => { vols[i] = x; if (bus[i]) bus[i].gain.value = size(i); }); };
/** 녹음한 소리: 이름과 가짓수. 아직 못 받았으면 아래의 만든 소리를 대신 낸다 */
const FILES = { bounce: 4, swish: 4, squeak: 4, whoosh: 2, board: 1, slap: 1, horn: 1 }, buf: Record<string, AudioBuffer> = {}; let rain: GainNode | null = null, wetNow = false;
/** 비 오는 곳이면 빗소리를 깐다 */
export const setRain = (v: boolean) => { wetNow = v; if (rain) rain.gain.value = v ? .16 : 0; };
async function load() {
  const c = ac!, get = async (n: string, e: string) => { try { buf[n] = await c.decodeAudioData(await (await fetch(`${import.meta.env.BASE_URL}snd/${n}.${e}`)).arrayBuffer()); } catch { /* 만든 소리로 한다 */ } };
  await Promise.all([...Object.entries(FILES).flatMap(([n, k]) => Array.from({ length: k }, (_, i) => get(n + (i + 1), 'wav'))), get('cheer', 'mp3'), get('clap', 'mp3'), get('night', 'mp3')]);
  if (buf.night) { const s = c.createBufferSource(), g = c.createGain(); g.gain.value = .3; s.buffer = buf.night; s.loop = true; s.connect(g).connect(bus[2]); s.start(); }
}
export const wake = () => { try { if (!ac) { ac = new AudioContext(); for (let i = 0; i < 3; i++) { bus[i] = ac.createGain(); bus[i].gain.value = size(i); bus[i].connect(ac.destination); } const n = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), d = n.getChannelData(0), s = ac.createBufferSource(), q = ac.createBiquadFilter(); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; s.buffer = n; s.loop = true; q.type = 'bandpass'; q.frequency.value = 2600; q.Q.value = .4; rain = ac.createGain(); rain.gain.value = wetNow ? .16 : 0; s.connect(q).connect(rain).connect(bus[2]); s.start(); void load(); } void ac.resume(); } catch { /* 소리 없이도 할 수 있다 */ } };
document.addEventListener('visibilitychange', () => { if (document.hidden) void ac?.suspend(); else void ac?.resume(); });
/** 녹음한 소리를 낸다. 매번 높이를 조금 바꿔 같은 소리로 들리지 않게 한다. 없으면 false */
function play(n: string, vol: number, wide = .06) { if (!ac || !vols[0]) return true; const k = n in FILES ? n + (1 + Math.random() * FILES[n as keyof typeof FILES] | 0) : n; if (!buf[k]) return false; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[k]; s.playbackRate.value = 1 + (Math.random() * 2 - 1) * wide; g.gain.value = vol; s.connect(g).connect(bus[0]); s.start(); return true; }
function tone(f: number, to: number, dur: number, vol: number, type: OscillatorType = 'sine') { if (!ac || !vols[0]) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(bus[0]); o.start(); o.stop(t + dur); }
function hiss(f: number, dur: number, vol: number) { if (!ac || !vols[0]) return; const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); n.buffer = b; const q = ac.createBiquadFilter(), g = ac.createGain(); q.type = 'bandpass'; q.frequency.value = f; g.gain.value = vol; n.connect(q).connect(g).connect(bus[0]); n.start(); }
export const sfx = {
  tap: () => { tone(620, 940, .07, .09, 'triangle'); hiss(3000, .04, .12); }, whoosh: () => { play('whoosh', .3) || hiss(900, .28, .4); }, win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, f, .3, .14, 'triangle'), i * 110)),
  bounce: () => { play('bounce', .5) || tone(150, 60, .1, .3); }, swish: () => { play('swish', .8) || hiss(3200, .35, .5); tone(520, 780, .18, .05, 'triangle'); }, rim: () => { play('board', .6) || tone(420, 300, .25, .16, 'square'); }, block: () => { tone(190, 50, .22, .45); play('slap', .9) || hiss(900, .16, .6); },
  cheer: () => { play('cheer', .4, .03); }, clap: () => { play('clap', .5, .03); },
  ult: () => { tone(180, 900, .45, .22, 'sawtooth'); hiss(1800, .4, .35); }, shoe: () => { play('squeak', .22, .1) || tone(1500, 2300, .08, .04, 'triangle'); }, ankle: () => { tone(900, 120, .5, .18, 'sawtooth'); hiss(500, .3, .5); }, pass: () => { play('whoosh1', .25) || hiss(1400, .12, .25); }, steal: () => { play('slap', .6) || hiss(2200, .1, .4); tone(300, 700, .12, .15, 'triangle'); }, horn: () => { play('horn', .16, 0) || tone(220, 210, .7, .2, 'sawtooth'); }, tick: () => tone(880, 880, .09, .12, 'triangle'), chain: () => tone(700, 1400, .12, .14, 'triangle'),
};
/** 배경 박자. 매 화면마다 불러 0.2초 앞까지만 예약한다. 90박, 16칸 */
let next = 0, cell = 0, bar = 0;
/** 곡 둘: 로비는 느긋하게, 경기는 빠르게. 넷째 마디마다 가락이 바뀐다. hurry 는 마지막 30초 */
const SONG = { lobby: { bpm: 88, bass: [55, 0, 0, 55, 0, 0, 65.4, 0, 49, 0, 0, 49, 0, 58.3, 0, 0], kick: [0, 7, 10], lead: [0, 0, 440, 0, 0, 523.3, 0, 0, 392, 0, 0, 0, 329.6, 0, 0, 0] }, game: { bpm: 102, bass: [55, 0, 55, 0, 0, 65.4, 0, 0, 73.4, 0, 73.4, 0, 0, 65.4, 0, 49], kick: [0, 3, 8, 10], lead: [440, 0, 0, 523.3, 0, 0, 587.3, 0, 0, 523.3, 0, 440, 0, 0, 392, 0] } };
export function beat(song: keyof typeof SONG | null, hurry = false) {
  if (!ac) return; if (!song || !vols[1]) { next = 0; return; } const t0 = ac.currentTime, S = SONG[song]; if (next < t0) { next = t0 + .05; cell = bar = 0; }
  while (next < t0 + .2) {
    const hit = (f: number, to: number, d: number, v: number, type: OscillatorType) => { const o = ac!.createOscillator(), g = ac!.createGain(); o.type = type; o.frequency.setValueAtTime(f, next); o.frequency.exponentialRampToValueAtTime(to, next + d); g.gain.setValueAtTime(v, next); g.gain.exponentialRampToValueAtTime(.001, next + d); o.connect(g).connect(bus[1]); o.start(next); o.stop(next + d); }, up = bar % 8 > 5 ? 1.335 : 1;
    if (S.kick.includes(cell)) hit(120, 42, .18, .16, 'sine'); if (cell === 4 || cell === 12) hit(240, 130, .11, .06, 'triangle'); if (hurry || cell % 2 === 0) hit(6500, 5200, .03, .008, 'square'); if (S.bass[cell]) hit(S.bass[cell] * 2 * up, S.bass[cell] * 2 * up, .26, .05, 'triangle'); if (S.lead[cell] && bar % 4 > 1) hit(S.lead[cell] * up, S.lead[cell] * up, .22, .022, 'triangle');
    next += 60 / (S.bpm * (hurry ? 1.18 : 1)) / 4; if (++cell > 15) { cell = 0; bar++; }
  }
}
