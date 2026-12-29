import type { Ball, Ev, Player, Sim } from './sim.ts';

export interface Frame { p: Player[]; ball: Ball; events: Ev[]; time: number; phase: Sim['phase'] }
const BEFORE = 150, AFTER = 55;
/** 지난 몇 초를 적어 두었다가 가장 멋진 장면을 남긴다 */
export class Recorder {
  private ring: Frame[] = []; private due: { left: number; n: number; by: number } | null = null; best: { n: number; by: number; frames: Frame[] } | null = null;
  constructor(private team: 0 | 1) {}
  add(s: Sim, dunk: boolean) {
    if (s.events.some(e => e.k === 'start')) this.ring = []; // 자리로 돌아가는 순간이 섞이지 않게
    this.ring.push({ p: s.p.map(p => ({ ...p, act: { ...p.act } })), ball: { ...s.ball }, events: [...s.events], time: s.time, phase: s.phase }); if (this.ring.length > BEFORE + AFTER) this.ring.shift();
    for (const e of s.events) {
      const n = e.k === 'score' ? (dunk ? 4 : e.pts > 2 ? 3 : 1) + (s.phase === 'over' ? 4 : 0) : e.k === 'block' ? e.second ? 5 : e.caught ? 3.5 : 2.5 : e.k === 'ankle' && e.fall ? 4.5 : 0; if (!n || !('by' in e)) continue;
      const w = n + (s.p[e.by].team === this.team ? 1.5 : 0); if (w >= (this.best?.n ?? 0) && w >= (this.due?.n ?? 0)) this.due = { left: AFTER, n: w, by: e.by };
    }
    if (this.due && --this.due.left <= 0) this.flush();
  }
  /** 뒷부분이 덜 쌓였어도 지금까지로 장면을 끝낸다 */
  flush() { if (this.due) this.best = { n: this.due.n, by: this.due.by, frames: [...this.ring] }; this.due = null; }
}
