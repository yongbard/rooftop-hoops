import { describe, expect, it } from 'vitest';
import { CHARS, TALENTS, grow } from './chars.ts';
import { LADDER, lineup } from './ladder.ts';
import { SHEET } from './sheet.ts';
import { earn, left, readSave } from './save.ts';
import { Sim, noInput, type Ev, type Input } from './sim.ts';

const ix = (id: string) => CHARS.findIndex(c => c.id === id);
function live(me: string, foe = 'ihyeon') { const s = new Sim([[ix(me), 0, 2], [ix(foe), 5, 2]], 3); s.next = 0; s.setup(); s.phase = 'live'; s.p.forEach((p, i) => { p.x = i < 3 ? -6 + i : 5 + (i - 3) * .9; p.z = 11; }); return s; }
function run(s: Sim, sec: number, f: (t: number, i: Input[]) => void) { const ev: Ev[] = []; for (let n = 0; n < sec * 60; n++) { const i = s.p.map(noInput); f(n / 60, i); s.step(i); ev.push(...structuredClone(s.events)); } return ev; }
const at = (s: Sim, i: number, x: number, z: number) => { s.p[i].x = x; s.p[i].z = z; };

describe('궁극기', () => {
  it('게이지가 차야 나가고, 쓰면 비고, 시간이 지나면 끝난다', () => {
    const s = live('jio'); expect(run(s, .1, (_, i) => { i[0].ult = true; }).some(e => e.k === 'ult')).toBe(false); run(s, .1, () => {}); s.p[0].ult = 100;
    expect(run(s, .1, (_, i) => { i[0].ult = true; }).filter(e => e.k === 'ult').length).toBe(1); expect(s.p[0].ult).toBe(0); expect(s.p[0].ultT).toBeGreaterThan(7); run(s, 8.2, () => {}); expect(s.p[0].ultT).toBe(0);
  });
  it('비틀거릴 때 누르고 있으면 일어나자마자 나간다', () => { const s = live('jio'); s.p[0].ult = 100; s.begin(s.p[0], 'stumble', .4); const ev = run(s, .3, (_, i) => { i[0].ult = true; }); expect(ev.some(e => e.k === 'ult')).toBe(false); expect(run(s, .3, (_, i) => { i[0].ult = true; }).filter(e => e.k === 'ult').length).toBe(1); });
  it('열두 명 모두 궁극기를 쓰는 동안 규칙이 깨지지 않는다', () => { for (const c of CHARS) { const s = live(c.id); s.p[0].ult = 100; run(s, 3, (t, i) => { i[0].ult = t < .1; i[0].drive = t > .3 && t < .35 || t > .6 && t < .65; i[0].skill = t > 1 && t < 1.1; i[0].shoot = t > 1.6 && t < 2.3; }); for (const p of s.p) expect(Number.isFinite(p.x + p.z + p.y + p.ult)).toBe(true); } });
  it('옥상 울림은 가까운 상대만 흔들고, 버티면 견딘다', () => { for (const hold of [false, true]) { const s = live('ihyeon'); at(s, 0, 0, 7); at(s, 3, 0, 5.6); s.p[0].ult = 100; const ev = run(s, .2, (t, i) => { i[3].hold = hold; i[0].ult = t > .05; }); expect(ev.some(e => e.k === 'ankle' && e.on === 3)).toBe(!hold); expect(ev.some(e => e.k === 'ankle' && e.on !== 3)).toBe(false); } });
  it('빗장은 보통 때 안 닿는 블록을 잡아낸다', () => { for (const on of [false, true]) { const s = live('jio', 'geonwoo'); at(s, 0, 0, 7); at(s, 3, 0, 5.45); if (on) s.p[3].ultT = 5; const b = run(s, 1, (t, i) => { i[0].shoot = t < .62; i[3].block = t > .3 && t < .4; }).find(e => e.k === 'block'); if (on) expect(b).toMatchObject({ by: 3, caught: true }); else expect(b).toBeUndefined(); } });
  it('멈춘 시계: 버티지 않는 수비는 페이크에 뛴다', () => { for (const hold of [false, true]) { const s = live('baroun'); at(s, 0, 0, 7); at(s, 3, 0, 5.8); s.p[0].ultT = 5; expect(run(s, .5, (t, i) => { i[3].hold = hold; i[0].shoot = t > .05 && t < .13; }).some(e => e.k === 'jump')).toBe(!hold); } });
});
describe('새 선수', () => {
  it('문태오는 뺏은 공을 바로 쏠 수 있고 리바운드는 아니다', () => { const s = live('jio', 'taeo'); s.give(s.p[3], true); expect(s.needClear).toBe(false); const z = live('jio', 'taeo'); z.give(z.p[3]); expect(z.needClear).toBe(true); });
  it('오하람이 딴 데를 본 뒤 준 패스는 안 끊긴다', () => { const cut = (trick: boolean) => { const s = live('haram'); s.rand = () => 0; at(s, 0, -3, 8); at(s, 1, 3, 8); at(s, 2, -7, 11); at(s, 3, 0, 8); return run(s, 1, (t, i) => { i[0].skill = trick && t < .05; i[0].mx = 1; i[0].pass = t > .1 && t < .15; }).some(e => e.k === 'intercept'); }; expect(cut(false)).toBe(true); expect(cut(true)).toBe(false); });
  it('남도하의 벽에 부딪히면 멈칫하고, 버티면 괜찮다', () => { for (const hold of [false, true]) { const s = live('jio'); s.p[1].c = CHARS[ix('doha')]; at(s, 1, 0, 7); at(s, 3, -1.6, 7); let hit = false; run(s, .9, (t, i) => { i[1].skill2 = t < .05; i[3].mx = 1; i[3].hold = hold; hit ||= s.p[3].act.k === 'stumble'; }); expect(hit).toBe(!hold); } });
  it('배로운은 페이크를 세 번까지 쌓고 쏘면 비운다', () => { const s = live('baroun'); at(s, 0, 0, 7); run(s, 1.9, (t, i) => { i[0].shoot = t % .6 < .1; }); expect(s.p[0].pump).toBe(3); run(s, 1.4, (t, i) => { i[0].shoot = t > .5 && t < 1.12; }); expect(s.p[0].pump).toBe(0); });
});
describe('재능, 도장, 저장', () => {
  it('재능을 올리면 그 능력만 오르고 원본은 그대로다', () => { const c = CHARS[0], was = c.three, g = grow(c, [0, 3, 0, 0, 0, 0]); expect(g.three).toBeCloseTo(was + .12); expect(g.spd).toBe(c.spd); expect(c.three).toBe(was); });
  it('상대 팀은 늘 서로 다른 세 명이고 내 선수와 겹치지 않는다', () => { for (const t of LADDER) for (const c of CHARS) { const l = lineup(t, c.id); expect(l).not.toContain(-1); expect(new Set(l).size).toBe(3); expect(l).not.toContain(ix(c.id)); } });
  it('깨진 저장과 옛 저장을 읽는다', () => { expect(readSave('{{').step).toBe(0); expect(readSave('null').char).toBe(0); expect(readSave('{"char":3,"win":2,"lose":1,"seen":true}')).toMatchObject({ char: 3, win: 2, step: 0 }); expect(readSave('{"char":99,"step":-4,"grown":{"jio":{"got":2,"t":[3,3,"x"]}}}')).toMatchObject({ char: 11, step: 0, grown: { jio: { got: 2, t: [0, 0, 0, 0, 0, 0] } } }); });
  it('점수는 끝까지 모으면 더 안 쌓인다', () => { const s = readSave(null); expect(earn(s, 'jio', 3)).toBe(3); expect(left(s, 'jio')).toBe(3); expect(earn(s, 'jio', 99)).toBe(TALENTS.length * 3 - 3); });
});
describe('선수 설정', () => {
  it('열두 명 모두 설정이 있고 번호, 기술, 특성, 궁극기가 안 겹친다', () => { for (const f of [(c: typeof CHARS[0]) => String(SHEET[c.id].num), (c: typeof CHARS[0]) => c.skill, (c: typeof CHARS[0]) => c.skillName, (c: typeof CHARS[0]) => SHEET[c.id].trait[0], (c: typeof CHARS[0]) => c.ult, (c: typeof CHARS[0]) => SHEET[c.id].look]) expect(new Set(CHARS.map(f)).size).toBe(12); });
  it('건네고 막기: 공이 나가고 그 자리에서 벽이 된다', () => { const s = live('doha'); at(s, 0, 0, 8); at(s, 1, 3, 8); const ev = run(s, .2, (t, i) => { i[0].skill = t < .05; }); expect(ev.map(e => e.k)).toEqual(expect.arrayContaining(['pass', 'screen'])); expect(s.p[0].act.k).toBe('screen'); });
  it('높이 쏘기: 바짝 붙은 수비도 방해를 덜 준다', () => { const s = live('haeon'); at(s, 0, 0, 7); at(s, 3, 0, 6.2); expect(run(s, 1, (t, i) => { i[0].skill = t < .05; i[0].shoot = t > .02 && t < .62; }).find(e => e.k === 'release')).toMatchObject({ contest: 'hand' }); });
  it('등지고 밀기: 앞의 수비를 밀고 나아간다', () => { const s = live('baeksan'); at(s, 0, 0, 6); at(s, 3, 0, 5); run(s, .8, (t, i) => { i[0].skill = t < .05; }); expect(s.p[0].z).toBeLessThan(4.6); expect(s.p[3].z).toBeLessThan(4.6); });
  it('신바람: 흔들면 체력이 찬다', () => { const s = live('seoyoon'); s.p[0].stamina = 20; s.p[3].balance = 10; s.hurt(s.p[3], s.p[0], 30); expect(s.p[0].stamina).toBe(100); });
});
