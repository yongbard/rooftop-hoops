import { describe, expect, it } from 'vitest';
import { ARC, HOOP, Sim, noInput, shotChance, type Ev, type Input } from './sim.ts';
import { CHARS } from './chars.ts';

const A = 0; // 공격 선수
function live(team: [number[], number[]] = [[0, 1, 2], [3, 4, 5]], seed = 3) {
  const s = new Sim(team, seed); s.next = 0; s.setup(); s.phase = 'live';
  s.p.forEach((p, i) => { p.x = i < 3 ? -6 + i : 5 + (i - 3) * .9; p.z = 11; }); return s;
}
function run(s: Sim, sec: number, f: (t: number, i: Input[]) => void) { const ev: Ev[] = []; for (let n = 0; n < sec * 60; n++) { const i = s.p.map(noInput); f(n / 60, i); s.step(i); ev.push(...structuredClone(s.events)); } return ev; }
const at = (s: Sim, i: number, x: number, z: number) => { s.p[i].x = x; s.p[i].z = z; };

describe('슛과 블록', () => {
  it('짧게 누르면 페이크, 길게 누르면 슛', () => {
    const s = live(); at(s, A, 0, 6);
    expect(run(s, .6, (t, i) => { i[A].shoot = t < .1; }).map(e => e.k)).toContain('fake');
    const r = run(s, 1, (t, i) => { i[A].shoot = t < .62; }).find(e => e.k === 'release'); expect(r).toMatchObject({ q: 'good', contest: 'open' });
  });
  it('제때 뛰면 막고, 페이크에 뛰면 노마크가 된다', () => {
    const s = live(); at(s, A, 0, 6); at(s, 3, 0, 4.9);
    expect(run(s, 1, (t, i) => { i[A].shoot = t < .62; i[3].block = t > .3 && t < .4; }).some(e => e.k === 'block')).toBe(true);
    const z = live(); at(z, A, 0, 6); at(z, 3, 0, 4.9);
    const ev = run(z, 1.6, (t, i) => { i[A].shoot = t < .1 || t > .5 && t < 1.12; i[3].block = t > .1 && t < .2; });
    expect(ev.some(e => e.k === 'block')).toBe(false); expect(ev.find(e => e.k === 'release')).toMatchObject({ contest: 'open' });
  });
  it('손을 바꾸면 첫 블록은 피하지만 두 번째 블록에 막힌다', () => {
    for (const second of [false, true]) {
      const s = live([[3, 1, 2], [0, 4, 5]]); at(s, A, 0, 3.6); at(s, 3, .9, 3.2); if (second) at(s, 4, -.7, 2.4);
      const ev = run(s, 1.4, (t, i) => { i[A].shoot = t < 1; i[A].drive = t > .45 && t < .5; i[3].block = t > .3 && t < .4; i[4].block = second && t > .5 && t < .6; });
      expect(ev.some(e => e.k === 'switch')).toBe(true); const b = ev.find(e => e.k === 'block');
      if (second) expect(b).toMatchObject({ by: 4, second: true }); else expect(b).toBeUndefined();
    }
  });
  it('노마크가 언제나 방해받은 슛보다 낫다', () => { for (const c of CHARS) for (const d of [1.5, 5, 7]) for (const q of ['good', 'ok', 'bad'] as const) { expect(shotChance(c, d, 'open', q)).toBeGreaterThan(shotChance(c, d, 'hand', q)); expect(shotChance(c, d, 'hand', q)).toBeGreaterThan(shotChance(c, d, 'tight', q)); } });
});
describe('심리전', () => {
  const shake = (hold: boolean) => { const s = live(); at(s, A, 0, 9); at(s, 3, 0, 7.6); return run(s, 1.1, (t, i) => { i[A].mx = .7; i[A].mz = -.7; i[A].drive = t < .05 || t > .2 && t < .25 || t > .4 && t < .45; i[3].hold = hold; if (!hold) i[3].mx = 1; }).some(e => e.k === 'ankle'); };
  it('따라가면 넘어가고 버티면 안 넘어간다', () => { expect(shake(false)).toBe(true); expect(shake(true)).toBe(false); });
  it('도무진은 끝 박자에 이으면 이어지고, 이은 뒤 서두르면 굳는다', () => {
    const f = (second: number) => { const s = live([[1, 0, 2], [3, 4, 5]]); at(s, A, 0, 9); return run(s, 1, (t, i) => { i[A].mx = 1; i[A].drive = t < .05 || t > .3 && t < .35 || t > second && t < second + .04; }).map(e => e.k); };
    expect(f(.62).filter(k => k === 'chain').length).toBe(2); expect(f(.42)).toContain('flub');
  });
});
describe('공수 교대와 시간', () => {
  it('뺏은 뒤 3점선 밖에 나가야 쏠 수 있다', () => {
    const s = live(); at(s, 3, 0, 5); s.give(s.p[3]); expect(s.needClear).toBe(true);
    expect(run(s, .8, (t, i) => { i[3].shoot = t > .05; }).map(e => e.k)).toContain('mustclear'); expect(s.carrier).toBe(s.p[3]);
    s.p[3].z = HOOP.z + ARC + .5; run(s, .1, () => {}); expect(s.needClear).toBe(false);
  });
  it('14초 안에 못 쏘면 공을 넘긴다', () => { const s = live(); expect(run(s, 14.2, () => {}).map(e => e.k)).toContain('violation'); expect(s.next).toBe(1); });
  it('시간이 끝나도 날아가던 슛까지 본다', () => {
    const s = live(); at(s, A, 0, 6); s.score = [0, 1]; s.time = .7; s.rand = () => 0; const ev = run(s, 3, (t, i) => { i[A].shoot = t < .62; });
    expect(ev.map(e => e.k)).toContain('score'); expect(s.score[0]).toBe(2); expect(s.phase).toBe('over');
  });
  it('동점이면 먼저 넣을 때까지 간다', () => { const s = live(); s.time = .1; run(s, .3, () => {}); expect(s.golden).toBe(true); expect(s.phase).toBe('live'); });
});

it('엉뚱한 곳에서 뛴 것은 협력 블록이 아니다', () => {
  for (const near of [true, false]) {
    const s = live([[3, 1, 2], [0, 4, 5]]); at(s, A, 0, 3.6); at(s, 3, near ? .9 : 6, near ? 3.2 : 10); at(s, 4, -.7, 2.4);
    const b = run(s, 1.4, (t, i) => { i[A].shoot = t < 1; i[A].drive = t > .45 && t < .5; i[3].block = t > .3 && t < .4; i[4].block = t > .5 && t < .6; }).find(e => e.k === 'block'); expect(b).toMatchObject({ by: 4, second: near });
  }
});

it('돌파를 다다다 누르면 더듬고, 박자를 두면 이어진다', () => {
  const go = (gap: number) => { const s = live([[1, 0, 2], [3, 4, 5]]); at(s, A, 0, 11); return run(s, 1, (t, i) => { i[A].mz = -1; i[A].drive = t % gap < .03; }).map(e => e.k); };
  expect(go(.07)).toContain('flub'); expect(go(.3)).not.toContain('flub'); expect(go(.3)).toContain('cross');
});

describe('공이 나는 길', () => {
  /** (0, z) 에서 혼자 던져 공의 자리를 칸마다 적는다 */
  const toss = (z: number, made: boolean, who = 2) => { const s = new Sim([[who, 0, 1], [3, 4, 7]], 3), path: { y: number; x: number; z: number; mode: string }[] = []; s.phase = 'live'; s.needClear = false; s.ball.by = 0; for (let n = 0; n < 160 && s.phase === 'live'; n++) { s.p.forEach((p, i) => { if (i) Object.assign(p, { x: -6 + i, z: 11.4 }); else if (!n) Object.assign(p, { x: 0, z }); }); const i = s.p.map(noInput); i[0].shoot = n < 38; s.step(i); if (s.ball.mode === 'shot') s.ball.made = made; if (s.ball.mode !== 'held') path.push({ ...s.ball }); else if (path.length) break; } return path; };
  it('멀든 가깝든 같은 중력으로 떨어진다', () => { for (const z of [3.4, 6, 9]) { const f = toss(z, true).filter(q => q.mode === 'shot'), m = f.length >> 1; expect((2 * f[m].y - f[m + 1].y - f[m - 1].y) * 3600).toBeCloseTo(9.8, 1); } });
  it('빗나간 공은 림 가운데가 아니라 테두리에 맞고 튄다', () => { const f = toss(6, false), i = f.findIndex(q => q.mode === 'loose'); expect(Math.hypot(f[i].x - HOOP.x, f[i].z - HOOP.z)).toBeGreaterThan(.2); expect(f[i + 5].y).toBeGreaterThan(f[i].y); });
  it('덩크는 공이 솟지 않고 바로 꽂힌다', () => { const f = toss(2.7, true, 5).filter(q => q.mode === 'shot'); expect(f.length).toBeLessThan(9); });
});

it('돌파는 잠깐 쉬어야 다시 되고 체력이 든다', () => {
  const s = live([[1, 0, 2], [3, 4, 5]]); at(s, A, 0, 11); const n = (sec: number) => run(s, sec, (t, i) => { i[A].mx = t % 2 < 1 ? 1 : -1; i[A].drive = t % .6 < .03; }).filter(e => e.k === 'drive').length;
  expect(n(.3)).toBe(1); expect(s.p[A].stamina).toBeLessThan(85); expect(n(1.9)).toBe(0); s.p[A].driveCd = 0; expect(n(.3)).toBe(1);
  s.p[A].driveCd = 0; s.p[A].stamina = 12; expect(n(.3)).toBe(0);
});

it('속임에 상대가 뜨면 잠깐 앞이 비고, 안 뜨면 그대로다', () => {
  const go = (bite: boolean) => { const s = live([[1, 0, 2], [3, 4, 5]]); at(s, A, 0, 6); const d = s.p[3]; d.x = 0; d.z = 4.8; const ev = run(s, .7, (t, i) => { i[A].shoot = t < .08; i[3].block = bite && t > .1 && t < .2; }); d.x = 0; d.z = 4.8; d.act.k = 'none'; d.missT = 9; d.beat = false; d.y = 0; return [ev.filter(e => e.k === 'won').length, s.contest(s.p[A])]; };
  expect(go(true)).toEqual([1, 'open']); expect(go(false)).toEqual([0, 'hand']);
});

it('바로 곁에 서 있는 수비는 늘 방해로 친다. 헛뛰었어도 내려와 자리 잡으면 다시 친다', () => {
  const s = live([[1, 0, 2], [3, 4, 5]]); at(s, A, 0, 6); const p = s.p[A], d = s.p[3], see = (x: number, z: number, missT: number) => { Object.assign(d, { x, z, missT, beat: false, y: 0 }); d.act.k = 'none'; return s.contest(p); };
  for (const edge of [0, 1]) { p.edge = edge; for (const [x, z] of [[0, 5], [1, 6], [0, 7]]) expect(see(x, z, .5)).not.toBe('open'); } expect(see(0, 5, .1)).toBe('open'); expect(s.late(p)).toBe(true);
});
it('블록은 너무 일찍·늦게 누르면 안 된다', () => {
  const go = (t0: number) => { const s = live([[1, 0, 2], [3, 4, 5]]); at(s, A, 0, 6); Object.assign(s.p[3], { x: 0, z: 5 }); return run(s, 1, (t, i) => { i[A].shoot = t < .62; i[3].block = t > t0 && t < t0 + .05; }).some(e => e.k === 'block'); };
  expect([.05, .3, .55].map(go)).toEqual([false, true, false]);
});

it('화면에서 보이는 자리와 판정이 맞는다', () => {
  // 앞에 다른 수비가 남아 있으면 제친 것이 아니다
  const past = (other: boolean) => { const s = live([[1, 0, 2], [3, 4, 5]]); at(s, A, 0, 9); Object.assign(s.p[3], { x: .85, z: 8.2 }); if (other) Object.assign(s.p[4], { x: -.9, z: 7.2 }); return run(s, .6, (t, i) => { i[A].drive = t > .1 && t < .15; i[A].mz = t > .1 ? -1 : 0; }).some(e => e.k === 'won'); };
  expect([past(false), past(true)]).toEqual([true, false]);
  // 뒤에서 뛴 블록은 바로 붙어 있어야 닿는다
  const chase = (gap: number) => { const s = live([[1, 0, 2], [3, 4, 5]]); at(s, A, 0, 6); Object.assign(s.p[3], { x: 0, z: 6 + gap }); return run(s, 1, (t, i) => { i[A].shoot = t < .62; i[3].block = t > .3 && t < .4; }).some(e => e.k === 'block'); };
  expect([chase(.85), chase(1.2)]).toEqual([true, false]);
  // 두 걸음 떨어진 수비는 방향 전환에 흔들리지 않는다
  const far = (z: number) => { const s = live([[1, 0, 2], [3, 4, 5]]); at(s, A, 0, 9); Object.assign(s.p[3], { x: 0, z }); run(s, .4, (t, i) => { i[A].mx = i[3].mx = 1; i[A].drive = t < .05 || t > .22 && t < .27; }); return s.p[3].balance; };
  expect(far(7.7)).toBeLessThan(80); expect(far(6.4)).toBe(100);
});
