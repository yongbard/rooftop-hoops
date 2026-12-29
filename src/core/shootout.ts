import { HOOP, Sim, noInput, type Input } from './sim.ts';

/** 슛 대결: 다섯 자리에서 다섯 개씩, 60초. 자리마다 마지막 공은 2점 */
export const RACKS: [number, number][] = [[-6.95, 2.2], [-5.1, 6.6], [0, 8.6], [5.1, 6.6], [6.95, 2.2]], EACH = 5, SECONDS = 60;
export class Shootout {
  n = 0; score = 0; time = SECONDS; over = false; private wait = 0; private go = false;
  constructor(public s: Sim) { this.prep(); }
  get last() { return this.n % EACH === EACH - 1; }
  get left() { return RACKS.length * EACH - this.n; }
  /** 다음 공을 손에 쥐여 준다 */
  private prep() {
    const s = this.s; s.next = 0; s.setup(); s.phase = 'live'; s.needClear = false; s.p.forEach((p, i) => { p.x = (i - 3) * 1.5; p.z = .7; p.ult = p.ultT = p.quickT = 0; }); const me = s.p[0]; [me.x, me.z] = RACKS[this.n / EACH | 0]; me.face = Math.atan2(HOOP.x - me.x, HOOP.z - me.z); s.prev = s.p.map(() => ({ ...noInput(), shoot: true }));
  }
  /** 들어갔으면 점수, 빗나갔으면 0, 아직이면 null */
  tick(mine: Input): number | null {
    const s = this.s; if (this.over) { s.events.length = 0; return null; } const inp = s.p.map(noInput); inp[0] = { ...noInput(), shoot: mine.shoot }; s.clock = 14; s.needClear = false; if (mine.shoot) this.go = true;
    if (this.go) this.time = Math.max(0, this.time - 1 / 60); s.time = 99; s.step(inp);
    for (const e of s.events) if (e.k === 'release') s.ball.made = s.rand() < (e.q === 'good' ? .96 : e.q === 'ok' ? .5 * s.p[0].c.three : .08); // 막는 사람이 없으니 박자만 본다
    const hit = s.events.some(e => e.k === 'score'), miss = s.events.some(e => e.k === 'miss');
    if (hit || miss) { const v = hit ? this.last ? 2 : 1 : 0; this.score += v; this.wait = .12; s.phase = 'live'; if (hit) s.dead = 9; return v; }
    if (this.wait && (this.wait -= 1 / 60) <= 0) { this.wait = 0; this.n++; if (this.left && this.time > 0) this.prep(); else this.over = true; }
    if (this.time <= 0 && s.ball.mode === 'held' && !this.wait) this.over = true; return null;
  }
}
