import { Sim, noInput, type Ev, type Input } from './sim.ts';

/** 혼자 하는 배우기. 0 번이 사용자, 3 번이 상대, 나머지는 구석에 서 있는다 */
interface Step { say: string; ball: 0 | 3; me: [number, number]; foe: [number, number]; limit: number; prep?: (s: Sim) => void; rival?: (t: number, i: Input, s: Sim) => void; done: (e: Ev[], s: Sim, l: Lesson) => boolean }
const by = (e: Ev[], k: Ev['k'], i = 0) => e.some(v => v.k === k && 'by' in v && v.by === i);
/** 상대가 t0 에 쏜다. fake 면 먼저 한 번 속인다 */
const shooter = (fake: boolean) => (t: number, i: Input) => { i.shoot = fake ? t > 1 && t < 1.1 || t > 1.9 && t < 2.6 : t > 1.2 && t < 1.9; };
export const STEPS: Step[] = [
  { say: '왼쪽 막대를 밀어 움직여 보세요', ball: 0, me: [0, 9], foe: [6.5, 11], limit: 99, done: (_, s) => Math.hypot(s.p[0].x, s.p[0].z - 9) > 2 },
  { say: '슛을 누르고 있다가, 막대가 초록 칸에 올 때 떼세요', ball: 0, me: [0, 6], foe: [6.5, 11], limit: 99, done: e => e.some(v => v.k === 'release' && v.by === 0 && v.q !== 'bad') },
  { say: '슛을 짧게 톡 눌러 수비를 띄운 다음, 바로 쏘세요', ball: 0, me: [0, 6], foe: [0, 4.9], limit: 99, rival: (_, i, s) => { const a = s.p[0].act; i.block = (a.k === 'shot' || a.k === 'fake') && a.t > .12; }, done: (e, _, l) => { if (by(e, 'fake')) l.mark = l.t; return l.mark > 0 && l.t - l.mark < 1.6 && by(e, 'release') && e.some(v => v.k === 'release' && v.contest === 'open'); } },
  { say: '돌파를 누르고, 나가는 도중에 한두 번 더 눌러 방향을 바꾸세요', ball: 0, me: [0, 9], foe: [0, 7.4], limit: 6, prep: s => { s.p[3].balance = 70; }, rival: (_, i, s) => { s.p[0].stamina = 100; s.p[0].driveCd = 0; i.mx = Math.sign(s.p[0].x - s.p[3].x); }, done: e => by(e, 'ankle') },
  { say: '상대 발이 뜨는 것을 보고 블록을 누르세요', ball: 3, me: [0, 5], foe: [0, 6.1], limit: 4, rival: shooter(false), done: e => by(e, 'block') },
  { say: '이번에는 먼저 속입니다. 참았다가 진짜 슛에 뛰세요', ball: 3, me: [0, 5], foe: [0, 6.1], limit: 5, rival: shooter(true), done: e => by(e, 'block') },
  { say: '도움을 누르면 동료가 두 번째 블록을 준비합니다', ball: 3, me: [0, 6], foe: [0, 7.4], limit: 99, done: e => by(e, 'help') },
  { say: '노란 칸이 다 찼습니다. 궁극기를 누르세요', ball: 0, me: [0, 7], foe: [0, 5.4], limit: 99, prep: s => { s.p[0].ult = 100; }, done: e => by(e, 'ult') },
];
export class Lesson {
  i = 0; t = 0; mark = 0; won = 0; tries = 0;
  constructor(public s: Sim) { this.prep(); }
  get step() { return STEPS[Math.min(this.i, STEPS.length - 1)]; }
  get over() { return this.i >= STEPS.length; }
  prep() {
    const s = this.s, v = this.step; s.next = v.ball ? 1 : 0; s.setup(); s.phase = 'live'; s.score = [0, 0]; this.t = this.mark = this.won = 0;
    s.p.forEach((p, i) => { p.x = i < 3 ? -6.8 : 6.8; p.z = 9 + i % 3; p.stamina = 100; p.ultT = p.cd = p.driveCd = p.stealCd = p.cd2 = p.cdO = p.cdD = 0; p.ult = 0; }); [s.p[0].x, s.p[0].z] = v.me; [s.p[3].x, s.p[3].z] = v.foe; s.needClear = false; s.prev = s.p.map(() => ({ ...noInput(), shoot: true, drive: true, block: true })); v.prep?.(s);
  }
  /** 한 칸 진행. 이번 칸에 해냈으면 'good', 다시 해야 하면 'again' */
  tick(mine: Input): 'good' | 'again' | null {
    const s = this.s; if (this.over) return null; this.t += 1 / 60; s.time = 180; s.clock = 14; s.needClear = false; const inp = s.p.map(noInput); inp[0] = mine; this.step.rival?.(this.t, inp[3], s); s.step(inp);
    if (this.won) { if ((this.won -= 1 / 60) <= .02) { this.i++; this.tries = 0; if (!this.over) this.prep(); } return null; }
    if (this.step.done(s.events, s, this)) { this.won = 1.6; return 'good'; }
    const lost = this.step.ball ? s.carrier?.i !== 3 && s.ball.mode === 'loose' && s.ball.age > .6 : s.phase !== 'live' || s.carrier?.i !== 0 && s.ball.mode === 'loose' && s.ball.age > .6;
    if (this.t > this.step.limit || lost || s.phase !== 'live') { this.tries++; this.prep(); return 'again'; } return null;
  }
}
