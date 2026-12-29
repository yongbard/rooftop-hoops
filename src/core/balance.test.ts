import { expect, it } from 'vitest';
import { Sim, rng } from './sim.ts';
import { autoPlay } from './ai.ts';
import { CHARS, scale } from './chars.ts';
import { LADDER, lineup } from './ladder.ts';
import { PLAIN } from './ai.ts';

const GAMES = Number(process.env.GAMES ?? 60), FROM = Number(process.env.FROM ?? 0); // 여러 창에서 나눠 돌릴 때 FROM 을 다르게 준다
it('AI 끼리 경기가 멈추지 않고 재미의 재료가 나온다', () => {
  const n: Record<string, number> = {}, win = CHARS.map(() => [0, 0]); let pts = 0, open = 0, rel = 0, long = 0;
  for (let g = FROM; g < FROM + GAMES; g++) {
    const o = CHARS.map((_, i) => i), r = rng(g + 1); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
    const t: [number[], number[]] = [o.slice(0, 3).sort((a, b) => a - b), o.slice(3, 6).sort((a, b) => a - b)], sim = new Sim(t, g * 7 + 5);
    long = Math.max(long, autoPlay(sim, g + 99, z => { for (const e of z.events) { let k: string = e.k; if (e.k === 'block' && e.second) k = 'block2'; if (e.k === 'steal' && !e.ok) k = 'stealMiss'; n[k] = (n[k] ?? 0) + 1; if (e.k === 'release') { rel++; if (e.contest === 'open') open++; } } for (const p of z.p) if (!Number.isFinite(p.x + p.z + p.y)) throw new Error('좌표가 깨짐'); }));
    expect(sim.phase).toBe('over'); pts += sim.score[0] + sim.score[1]; const w = sim.score[0] > sim.score[1] ? 0 : 1; t.forEach((l, i) => l.forEach(c => { win[c][1]++; if (i === w) win[c][0]++; }));
  }
  const per = Object.fromEntries(Object.entries(n).map(([k, v]) => [k, +(v / GAMES).toFixed(1)]));
  console.log('한 경기 평균', per, '두 팀 점수 합', +(pts / GAMES).toFixed(1), '노마크 비율', +(open / rel).toFixed(2), '가장 긴 경기(초)', +(long / 60).toFixed(0), '승률', CHARS.map((c, i) => `${c.name} ${(win[i][0] / win[i][1] * 100).toFixed(0)}%`).join(' '));
  expect(per.block).toBeGreaterThan(.5); expect(per.block2).toBeGreaterThan(.2); expect(per.ankle).toBeGreaterThan(.3); expect(pts / GAMES).toBeGreaterThan(20);
}, 180000);
it('도장 상대는 뒤로 갈수록 세다', () => {
  const n = Number(process.env.GAMES ?? 60) / 4 | 0, lose = LADDER.map((t, k) => { let w = 0; for (let g = FROM; g < FROM + n; g++) { const foe = lineup(t, ''), rest = CHARS.map((_, i) => i).filter(i => !foe.includes(i)), a = [0, 3, 6].map(j => rest[(j + g) % rest.length]), s = new Sim([a, foe.map(i => scale(CHARS[i], t.k))], g * 13 + k); autoPlay(s, g + 7, undefined, [PLAIN, t.style]); if (s.score[1] > s.score[0]) w++; } return w / n; });
  console.log('도장 상대가 이긴 비율', LADDER.map((t, i) => `${t.name} ${(lose[i] * 100).toFixed(0)}%`).join(' ')); expect(lose[0] + lose[1]).toBeLessThan(lose[6] + lose[7]);
}, 180000);
