let ac: AudioContext | null = null, on = true;
export const wake = () => { try { ac ??= new AudioContext(); void ac.resume(); } catch { /* 소리 없이도 할 수 있다 */ } };
export const mute = (m: boolean) => { on = !m; };
function tone(f: number, to: number, dur: number, vol: number, type: OscillatorType = 'sine') { if (!ac || !on) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(ac.destination); o.start(); o.stop(t + dur); }
function hiss(f: number, dur: number, vol: number) { if (!ac || !on) return; const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); n.buffer = b; const q = ac.createBiquadFilter(), g = ac.createGain(); q.type = 'bandpass'; q.frequency.value = f; g.gain.value = vol; n.connect(q).connect(g).connect(ac.destination); n.start(); }
export const sfx = {
  bounce: () => tone(150, 60, .1, .3), swish: () => { hiss(3200, .35, .5); tone(520, 780, .18, .08, 'triangle'); }, rim: () => { tone(420, 300, .25, .16, 'square'); }, block: () => { tone(190, 50, .22, .55); hiss(900, .16, .6); },
  shoe: () => tone(1500, 2300, .08, .04, 'triangle'), ankle: () => { tone(900, 120, .5, .18, 'sawtooth'); hiss(500, .3, .5); }, pass: () => hiss(1400, .12, .25), steal: () => { hiss(2200, .1, .4); tone(300, 700, .12, .15, 'triangle'); }, horn: () => tone(220, 210, .7, .2, 'sawtooth'), chain: () => tone(700, 1400, .12, .14, 'triangle'),
};
