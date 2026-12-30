import { expect, it } from 'vitest';
import { CHARS } from './chars.ts';
import { Lesson, STEPS } from './lesson.ts';
import { Sim, noInput, type Input } from './sim.ts';
import { Ai } from './ai.ts';

// 과제마다 사람이 할 만한 입력
const DO: ((t: number, i: Input) => void)[] = [
  (_, i) => { i.mx = 1; }, (t, i) => { i.shoot = t > .3 && t < .93; }, (t, i) => { i.shoot = t > .3 && t < .4 || t > .85 && t < 1.5; }, (t, i) => { i.mx = .7; i.mz = -.7; i.drive = [.3, .52, .76].some(v => t > v && t < v + .05); },
  (t, i) => { i.block = t > 1.55 && t < 1.65; }, (t, i) => { i.block = t > 2.25 && t < 2.35; }, (t, i) => { i.help = t > .3; }, (t, i) => { i.ult = t > .3; },
];
it('열두 명 누구로든 배우기를 끝까지 할 수 있다', () => { for (let c = 0; c < CHARS.length; c++) { const o = CHARS.map((_, i) => i).filter(i => i !== c), l = new Lesson(new Sim([[c, o[0], o[1]], [o[2], o[3], o[4]]], c + 1)); let n = 0; while (!l.over && n++ < 60 * 120) { const i = noInput(); if (!l.won) DO[l.i](l.t, i); l.tick(i); } expect(l.over, `${CHARS[c].name} ${STEPS[l.i]?.say}`).toBe(true); } });
it('가만히 있으면 아무 과제도 저절로 끝나지 않는다', () => { for (let k = 0; k < STEPS.length; k++) { const l = new Lesson(new Sim([[0, 1, 2], [3, 4, 5]], 2)); l.i = k; l.prep(); for (let n = 0; n < 60 * 8; n++) expect(l.tick(noInput())).not.toBe('good'); } });
// 1,300번 물으면 0.72. 여기는 120번쯤이라 0.04 안팎으로 흔들린다
it('공을 달라고 하면 동료가 거의 바로 준다', () => { let ask = 0, got = 0; for (let g = 0; g < 12; g++) { const s = new Sim([[0, 1 + g % 5, 6 + g % 6], [2 + g % 3 === 1 + g % 5 ? 11 : 2 + g % 3, 5, 9]], g + 1), ai = new Ai(s, g, 0); let wait = 0; for (let n = 0; n < 60 * 90; n++) { ai.observe(); const inp = s.p.map(p => ai.input(p.i)), c = s.carrier; if (c && c.team === 0 && c.i !== 0 && !wait && n % 40 === 0) { inp[0].pass = true; wait = 1; ask++; } s.step(inp); if (wait) { if (s.ball.mode === 'pass' && s.ball.to === 0) { got++; wait = 0; } else if (++wait > 75) wait = 0; } } } console.log('달라고 했을 때 1.2초 안에 패스', got, '/', ask); expect(got / ask).toBeGreaterThan(.62); }, 30000);
it('돌파 과제: 한참 서투르게 한 뒤에도 제대로 누르면 된다', () => { let ok = 0; for (let g = 0; g < 20; g++) { const l = new Lesson(new Sim([[1, 0, 2], [3, 4, 5]], g + 1)); l.i = 3; l.prep(); for (let n = 0; n < 60 * 20 && !l.won; n++) { const t = n / 60, i = noInput(), gap = t < 10 ? .7 : .24, u = t < 10 ? t : (t - 10) % 1.1; i.mx = .7; i.mz = -.7; i.drive = (t < 10 || u < .72) && u % gap < .05; l.tick(i); } if (l.won) ok++; } expect(ok).toBe(20); });
