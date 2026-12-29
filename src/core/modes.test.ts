import { expect, it } from 'vitest';
import { CHARS, scale } from './chars.ts';
import { autoPlay, PLAIN } from './ai.ts';
import { BALLS, GOALS, KITS, claim, count, opened } from './goals.ts';
import { LADDER, dojo, lineup } from './ladder.ts';
import { PLACES, RULES, bracket, dayOf, today } from './modes.ts';
import { Recorder } from './replay.ts';
import { COUNTS, readSave, record } from './save.ts';
import { RACKS, Shootout } from './shootout.ts';
import { Sim, noInput } from './sim.ts';
import { GREET, WORDS } from './words.ts';

it('특별 규칙마다 경기가 끝나고 규칙대로 된다', () => {
  for (const r of RULES) for (let g = 0; g < 4; g++) {
    const s = new Sim([[0, 3, 5], [1, 4, 8]], g * 9 + 1, 60, r), pts = new Set<number>(); let clock = 0; if (r.lead) expect(s.score).toEqual(r.lead);
    autoPlay(s, g + 3, z => { clock = Math.max(clock, z.clock); for (const e of z.events) if (e.k === 'score') pts.add(e.pts); }); expect(s.phase, r.name).toBe('over'); expect(s.score[0]).not.toBe(s.score[1]);
    if (r.target) { expect(Math.max(...s.score)).toBeGreaterThanOrEqual(r.target); expect(Math.min(...s.score)).toBeLessThan(r.target); } if (r.clock) expect(clock).toBeLessThanOrEqual(r.clock); if (r.far === 2) expect(pts.has(3)).toBe(false); if (r.far === 4) expect(pts.has(3)).toBe(false);
  }
  expect(RULES[7].lead).toEqual([0, 6]);
}, 60000);
it('옥상컵 대진은 내 팀이 끝까지 남고 상대가 겹치지 않는다', () => { for (let n = 0; n < 50; n++) { const b = bracket(n); expect(b.map(l => l.length)).toEqual([8, 4, 2, 1]); expect(new Set(b[0]).size).toBe(8); for (const l of b) expect(l[0]).toBe(0); expect(bracket(n)).toEqual(b); expect(new Set([0, 1, 2].map(i => b[i][1])).size).toBe(3); } });
it('오늘의 한 판은 날마다 정해져 있고 바뀐다', () => { const d = Array.from({ length: 60 }, (_, i) => dayOf(new Date(2027, 0, i + 1))), t = d.map(today); expect(d[0]).toBe('2027-01-01'); expect(today(d[3])).toEqual(t[3]); for (const v of t) { expect(new Set(v.team).size).toBe(3); expect(v.rule).toBeGreaterThan(0); expect(RULES[v.rule]).toBeDefined(); expect(PLACES[v.place]).toBeDefined(); } expect(new Set(t.map(v => v.rule)).size).toBe(RULES.length - 1); expect(new Set(t.map(v => v.team.join())).size).toBeGreaterThan(50); });
it('내 팀 셋이 누구든 상대 셋과 겹치지 않는다', () => { for (const t of LADDER) for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) for (let c = 0; c < 12; c++) { const mine = [a, b, c], l = lineup(t, mine.map(i => CHARS[i].id)); if (new Set(l).size !== 3 || l.some(i => i < 0 || mine.includes(i))) throw new Error(`${t.name} ${mine} ${l}`); } });
it('밤의 도장은 낮보다 세다', () => { for (let i = 0; i < 8; i++) expect(dojo(i + 8).k).toBeGreaterThan(dojo(i).k); let w = 0; for (let g = 0; g < 16; g++) { const s = new Sim([[0, 3, 5], lineup(dojo(8), ['seoyoon', 'ideun', 'geonwoo']).map(i => scale(CHARS[i], dojo(15).k))], g + 1, 90); autoPlay(s, g, undefined, [PLAIN, dojo(15).style]); if (s.score[1] > s.score[0]) w++; } expect(w).toBeGreaterThan(8); }, 60000);
it('슛 대결: 제때 떼면 점수가 나고 25개나 60초에서 끝난다', () => {
  const run = (hold: number) => { const s = new Shootout(new Sim([[2, 0, 1], [3, 4, 5]], 7)); let n = 0; while (!s.over && n++ < 60 * 90) { const i = noInput(), a = s.s.p[0].act; i.shoot = s.s.ball.mode === 'held' && (a.k === 'none' ? n % 2 > 0 : a.t < hold); s.tick(i); } return s; };
  const good = run(.62), bad = run(.4); expect(good.over).toBe(true); expect(good.score).toBeGreaterThan(18); expect(good.left).toBe(0); expect(good.score).toBeLessThanOrEqual(RACKS.length * 6); expect(bad.score).toBeLessThan(good.score - 6);
  const idle = new Shootout(new Sim([[2, 0, 1], [3, 4, 5]], 7)); for (let i = 0; i < 600; i++) idle.tick(noInput()); expect(idle.time).toBe(60);
});
it('다시 보기: 멋진 장면을 앞뒤까지 남긴다', () => { const s = new Sim([[0, 3, 5], [1, 4, 8]], 3, 60), r = new Recorder(0); autoPlay(s, 3, z => r.add(z, false)); for (let i = 0; i < 80; i++) { s.step(s.p.map(noInput)); r.add(s, false); } expect(r.best).not.toBeNull(); expect(r.best!.frames.length).toBeGreaterThan(100); expect(r.best!.frames.some(f => f.events.length)).toBe(true); });
it('기록과 과제: 쌓이고, 한 번 이룬 것은 남고, 열리는 것이 생긴다', () => {
  const s = readSave(null); expect(s.set).toMatchObject({ level: 1, len: 1, fx: 3 }); expect(count(s)).toBe(0); record(s, 'jio', [16, 0, 0, 4, 0, 0, 0, 2, 0], { char: 2, foe: '빨래 걷는 날', us: 20, them: 11 }, 2, 7);
  expect(claim(s).map(g => g.id)).toEqual(expect.arrayContaining(['w1', 'p15', 'b4', 'back'])); expect(claim(s)).toEqual([]); const back = readSave(JSON.stringify(s)); expect(back).toEqual(s); expect(back.stat.jio.slice(0, 3)).toEqual([1, 1, 16]);
  record(s, 'jio', COUNTS.map(() => 0), { char: 2, foe: 'x', us: 1, them: 2 }, 1, 0); expect([s.run, s.maxRun, s.lose]).toEqual([0, 1, 1]); expect(opened(0, 4)).toEqual(['공 바다', '유니폼 해바라기', '장소 비 오는 밤']);
  expect(new Set(GOALS.map(g => g.id)).size).toBe(GOALS.length); for (const v of [...BALLS, ...KITS, ...PLACES]) expect(v.need).toBeLessThan(GOALS.length);
});
it('저장이 이상해도 읽는다', () => { const s = readSave('{"mates":["jio","jio","nobody","mujin","taeo"],"char":2,"cup":{"seed":5,"round":9},"log":[null,{"foe":"<b>"}],"set":7,"done":[3,"w1"],"stat":{"jio":"?"},"snd":2,"step":99}'); expect(s.mates).toEqual(['mujin', 'taeo']); expect(s.cup).toEqual({ seed: 5, round: 2 }); expect(s.log).toHaveLength(1); expect(s.log[0].foe).toBe('b'); expect(s.done).toEqual(['w1']); expect(s.set).toMatchObject({ fx: 0, music: 0, level: 1 }); expect(s.step).toBe(16); });
it('모든 선수와 팀에 할 말이 있다', () => { for (const c of CHARS) expect(WORDS[c.id]).toHaveLength(3); expect(GREET).toHaveLength(LADDER.length); });
