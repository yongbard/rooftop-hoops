import { describe, expect, it } from 'vitest';
import { autoPlay } from './ai.ts';
import { CHARS } from './chars.ts';
import { MOVES } from './moves.ts';
import { SHEET } from './sheet.ts';
import { HOOP, Sim, dist, noInput, type Ev, type Input } from './sim.ts';

const ix = (id: string) => CHARS.findIndex(c => c.id === id);
/** 0 번이 id, 1 번이 mate, 3 번이 foe. 나머지는 구석 */
function live(id: string, foe = 'jio', mate = 'taeo') { const s = new Sim([[ix(id), ix(mate), ix('jio')], [ix(foe), ix('taeo'), ix('jio')]], 3); s.next = 0; s.setup(); s.phase = 'live'; s.p.forEach((p, i) => { p.x = i < 3 ? -6.5 + i * .8 : 5 + (i - 3) * .9; p.z = 11; }); return s; }
function run(s: Sim, sec: number, f: (t: number, i: Input[]) => void = () => {}) { const ev: Ev[] = []; for (let n = 0; n < sec * 60; n++) { const i = s.p.map(noInput); f(n / 60, i); s.step(i); ev.push(...structuredClone(s.events)); } return ev; }
const at = (s: Sim, i: number, x: number, z: number) => { s.p[i].x = x; s.p[i].z = z; }, use = (t: number, i: Input, from = 0) => { i.skill2 = t >= from && t < from + .05; }, has = (e: Ev[], k: Ev['k']) => e.some(v => v.k === k);
/** 상대가 공을 갖게 한다 */
const theirs = (s: Sim) => { s.give(s.p[3]); s.needClear = false; };
const release = (e: Ev[]) => e.find(v => v.k === 'release') as Extract<Ev, { k: 'release' }>;

describe('더 가진 기술 36개', () => {
  it('이름이 하나도 안 겹친다', () => { const n = CHARS.flatMap(c => [c.skillName, c.ult, SHEET[c.id].trait[0], ...Object.values(MOVES[c.id]).map(m => m.name)]); expect(n.length).toBe(72); expect(new Set(n).size).toBe(72); });
  it('AI 경기에서 36개가 모두 나온다', () => { const n: Record<string, number> = {}; for (let g = 0; g < 24; g++) { const t = [0, 1, 2, 3, 4, 5].map(k => (g + k * (g % 2 ? 1 : 5)) % 12), s = new Sim([t.slice(0, 3), t.slice(3)], g + 1); autoPlay(s, g, z => { for (const e of z.events) if (e.k === 'move') { const m = MOVES[z.p[e.by].c.id][e.slot].name; n[m] = (n[m] ?? 0) + 1; } }); } console.log('24경기에서 쓴 횟수', n); expect(CHARS.flatMap(c => Object.values(MOVES[c.id]).map(m => m.name)).filter(m => !n[m])).toEqual([]); }, 60000);
  it('쓰면 기다리는 시간이 생기고 그동안 다시 못 쓴다', () => { const s = live('baroun'); at(s, 0, 0, 7); const e = run(s, 1, (t, i) => { i[0].skill2 = t < .05; }); expect(e.filter(v => v.k === 'move').length).toBe(1); expect(s.p[0].cd2).toBeGreaterThan(3); expect(s.ready(s.p[0], 'two')).toBe(false); });
  it('3점선 밖에 나가기 전에는 쏘는 기술이 안 나간다', () => { const s = live('ihyeon'); at(s, 0, 0, 4); s.needClear = true; const e = run(s, .3, (t, i) => use(t, i[0])); expect(has(e, 'mustclear')).toBe(true); expect(has(e, 'move')).toBe(false); });
});
describe('공격 두 번째', () => {
  it('되감기: 돌파 중에만 되고, 온 길로 되돌아간다', () => { const s = live('seoyoon'); at(s, 0, 0, 9); expect(has(run(s, .2, (t, i) => use(t, i[0])), 'move')).toBe(false); let z = 0; run(s, .6, (t, i) => { i[0].drive = t < .05; use(t, i[0], .2); if (t < .2) z = s.p[0].z; }); expect(s.p[0].z).toBeGreaterThan(z + .5); });
  it('엇박 슛: 보통 슛보다 먼저 떠난다', () => { const when = (k: 'shoot' | 'skill2') => { const s = live('mujin'); at(s, 0, 0, 7); let w = 0; run(s, 1.2, (t, i) => { i[0][k] = t < (k === 'shoot' ? .62 : .05); if (!w && has(s.events, 'release')) w = t; }); return w; }; expect(when('skill2')).toBeGreaterThan(0); expect(when('skill2')).toBeLessThan(when('shoot')); });
  it('옆걸음 슛: 톡 눌러도 옆으로 비켜서 제때 쏜다', () => { const s = live('jio'); at(s, 0, 0, 7); const e = run(s, 1.4, (t, i) => { use(t, i[0]); i[0].mx = t < .05 ? 1 : 0; }); expect(release(e).q).toBe('ok'); expect(s.p[0].x).toBeGreaterThan(.8); });
  it('꺾어 딛기: 앞의 수비를 지나 골밑 슛까지 간다', () => { const s = live('ideun'); at(s, 0, 0, 6.4); at(s, 3, 0, 5); const e = run(s, 1.8, (t, i) => { i[0].drive = t < .05; i[0].mz = -1; use(t, i[0], .15); }); expect(release(e)).toBeTruthy(); expect(dist(s.p[0], HOOP)).toBeLessThan(2.6); });
  it('내려찍기: 어설픈 블록은 튕기고, 완벽한 블록에는 막힌다', () => { for (const [t0, ok] of [[.4, false], [.27, true]] as const) { const s = live('ihyeon'); at(s, 0, 0, 3.6); at(s, 3, 0, 2.4); s.p[3].balance = 100; const e = run(s, 1, (t, i) => { use(t, i[0]); i[3].block = t > t0 && t < t0 + .05; }); expect(has(e, 'block'), `${t0}`).toBe(ok); expect(release(e)).toBeTruthy(); } });
  it('골밑 눈속임: 버티지 않는 수비만 뛰고, 이어서 파고든다', () => { for (const hold of [false, true]) { const s = live('geonwoo'); s.rand = () => .1; at(s, 0, 0, 5.4); at(s, 3, 0, 4.4); const e = run(s, .7, (t, i) => { use(t, i[0], .1); i[3].hold = hold; }); expect(has(e, 'jump')).toBe(!hold); expect(s.p[0].sealT).toBeGreaterThan(0); expect(s.p[0].z).toBeLessThan(5.2); } });
  it('높이 띄우기: 골밑 동료가 받자마자 넣으러 올라가고, 중간에 안 끊긴다', () => { const s = live('haram'); s.rand = () => 0; at(s, 0, 0, 8); at(s, 1, 0, 3); at(s, 3, 0, 5.5); const e = run(s, 2, (t, i) => use(t, i[0])); expect(has(e, 'intercept')).toBe(false); expect(release(e).by).toBe(1); });
  it('슛인 척: 수비를 띄우고 공은 동료에게 간다', () => { const s = live('baroun'); s.rand = () => .1; at(s, 0, 0, 7); at(s, 1, 4, 7); at(s, 3, 0, 5.8); const e = run(s, .8, (t, i) => use(t, i[0], .1)); expect(has(e, 'jump')).toBe(true); expect(s.carrier?.team).toBe(0); expect(s.carrier?.i).not.toBe(0); });
  it('급정지 슛: 달려오던 수비가 방해하지 못한다', () => { const s = live('taeo'); at(s, 0, 0, 8); at(s, 3, .9, 8.4); const e = run(s, 1.2, (t, i) => { i[0].drive = t < .05; i[0].mz = i[3].mz = t < .35 ? -1 : 0; use(t, i[0], .3); }); expect(release(e).contest).toBe('open'); });
  it('찔러 주기: 골밑 동료가 받고 골밑 슛이 쉬워진다', () => { const s = live('doha'); s.rand = () => 0; at(s, 0, 0, 7); at(s, 1, 0, 3); at(s, 3, 0, 5); run(s, .6, (t, i) => use(t, i[0])); expect(s.carrier?.i).toBe(1); expect(s.p[1].sealT).toBeGreaterThan(.8); });
  it('두 손 꽂기: 붙은 수비가 밀려나고, 버티면 안 밀린다', () => { for (const hold of [false, true]) { const s = live('baeksan'); at(s, 0, 0, 3.8); at(s, 3, 0, 2.8); let hit = false; const e = run(s, 1.2, (t, i) => { i[3].hold = hold; use(t, i[0], .1); hit ||= s.p[3].act.k === 'stumble'; }); expect(hit).toBe(!hold); expect(release(e)).toBeTruthy(); } });
  it('기울여 쏘기: 물러나며 쏘고 방해를 덜 받는다', () => { const s = live('haeon'); at(s, 0, 0, 5); at(s, 3, 0, 3.9); const e = run(s, 1.2, (t, i) => use(t, i[0])); expect(release(e).eased).toBe(true); expect(s.p[0].z).toBeGreaterThan(5.6); });
});
describe('공 없을 때', () => {
  /** 1 번이 공을 갖고, 0 번이 공 없이 기술을 쓴 뒤 패스를 받는다 */
  const off = (id: string, x: number, z: number, foe?: [number, number]) => { const s = live(id); s.give(s.p[1]); at(s, 1, 4, 7); at(s, 2, 7, 11); at(s, 2, 7, 11); at(s, 2, 7, 11); at(s, 2, 7, 11); at(s, 0, x, z); if (foe) at(s, 3, ...foe); return s; };
  it('뒷길: 골대 쪽으로 뛰어든다', () => { const s = off('seoyoon', 0, 8, [0, 7]); run(s, .5, (t, i) => use(t, i[0])); expect(s.p[0].z).toBeLessThan(6.2); expect(s.p[3].balance).toBeLessThan(80); });
  it('박자 받기, 자리 잡기, 되돌려 주기, 치고 빠지기: 받으면 이어진다', () => { for (const [id, f] of [['mujin', s => s.p[0].chain === 1 && s.p[0].quickT > 0], ['geonwoo', s => s.p[0].sealT > 0], ['haram', s => s.p[0].trickT > 0], ['haeon', s => s.p[0].quickT > 0]] as [string, (s: Sim) => boolean][]) { const s = off(id, 0, 6); let ok = false; run(s, 2, (t, i) => { use(t, i[0]); i[1].pass = t > 1.15 && t < 1.2; i[1].mx = i[1].pass ? -1 : 0; ok ||= s.carrier?.i === 0 && f(s); }); expect(ok, id).toBe(true); } });
  it('빈자리: 수비를 스쳐 지나간다', () => { const s = off('jio', 0, 8, [1, 8]); run(s, .5, (t, i) => { use(t, i[0]); i[0].mx = 1; }); expect(s.p[0].x).toBeGreaterThan(2.4); });
  it('받아 날기: 골밑에서 받자마자 쏜다', () => { const s = off('ideun', 0, 4); const e = run(s, 2, (t, i) => { use(t, i[0]); i[1].pass = t > .3 && t < .35; i[1].mx = i[1].pass ? -1 : 0; }); expect(release(e).by).toBe(0); });
  it('튄 공 먼저: 보통은 못 잡는 거리의 공을 잡는다', () => { for (const on of [false, true]) { const s = off('ihyeon', 0, 5); run(s, .1, (t, i) => { i[0].skill2 = on && t < .05; }); Object.assign(s.ball, { mode: 'loose', x: .95, y: 1, z: 5, vx: 0, vy: 0, vz: 0, age: 1 }); run(s, .05); expect(s.carrier?.i === 0).toBe(on); } });
  it('가짜 달리기: 붙은 수비의 중심이 흔들린다', () => { const s = off('baroun', 0, 8, [0, 7]); run(s, .1, (t, i) => use(t, i[0])); expect(s.p[3].balance).toBeLessThan(65); });
  it('그늘로 뛰기: 오는 패스가 안 끊긴다', () => { for (const on of [false, true]) { const s = off('taeo', -3, 7, [0, 7]); s.rand = () => 0; const e = run(s, 1, (t, i) => { i[0].skill2 = on && t < .05; i[1].pass = t > .1 && t < .15; i[1].mx = i[1].pass ? -1 : 0; }); expect(has(e, 'intercept')).toBe(!on); } });
  it('버팀목: 밀어도 자리를 지킨다', () => { const push = (on: boolean) => { const s = off('baeksan', 0, 6, [0, 5]); run(s, 1, (t, i) => { i[0].skill2 = on && t < .05; i[3].mz = 1; }); return s.p[0].z; }; expect(push(true)).toBeLessThan(push(false)); });
});
describe('수비', () => {
  const def = (id: string, foe = 'jio') => { const s = live(id, foe); theirs(s); at(s, 3, 0, 6.5); at(s, 0, 0, 5); return s; };
  const far = (id: string) => { const d = (on: boolean) => { const s = def(id); at(s, 0, -5, 9); run(s, 1, (t, i) => { i[0].skill2 = on && t < .05; i[0].mx = 1; }); return s.p[0].x; }; return d(true) - d(false); };
  it('따라붙기: 더 멀리 달린다', () => expect(far('seoyoon')).toBeGreaterThan(.4));
  it('박자 뺏기: 돌파가 시작될 때만 멈춰 세우고, 틀리면 굳는다', () => { for (const go of [false, true]) { const s = def('mujin'); run(s, .3, (t, i) => { i[3].drive = go && t < .05; use(t, i[0], .08); }); expect(s.p[3].act.k === 'stumble').toBe(go); expect(s.p[0].act.k === 'flub').toBe(!go); } });
  it('손 뻗기: 더 먼 슛도 방해한다', () => { const s = def('jio'); at(s, 0, 0, 4.7); expect(s.contest(s.p[3])).toBe('open'); run(s, .05, (t, i) => use(t, i[0])); at(s, 3, 0, 6.5); at(s, 0, 0, 4.7); expect(s.contest(s.p[3])).toBe('hand'); });
  it('뒤따라 막기: 두 걸음 뒤에서도 닿는다', () => { for (const k of ['block', 'skill2'] as const) { const s = def('ideun'); at(s, 0, 0, 8.7); const e = run(s, 1, (t, i) => { i[3].shoot = t < .62; i[0][k] = t > .32 && t < .37; }); expect(has(e, 'block'), k).toBe(k === 'skill2'); } });
  it('두 손 벽: 너무 일찍 뛰어도 막지만 공은 못 잡는다', () => { for (const k of ['block', 'skill2'] as const) { const s = def('ihyeon'); s.rand = () => 0; at(s, 0, 0, 5.7); const b = run(s, 1, (t, i) => { i[3].shoot = t < .62; i[0][k] = t > .04 && t < .06; }).find(e => e.k === 'block'); if (k === 'skill2') expect(b).toMatchObject({ caught: false }); else expect(b).toBeUndefined(); } });
  it('문 닫기: 옆의 골밑 슛이 바짝 막힌 슛이 된다', () => { const s = def('geonwoo'); at(s, 3, 0, 3.8); at(s, 0, 1.8, 2.6); const e = run(s, 1, (t, i) => { use(t, i[0]); i[3].shoot = t > .1; }); expect(release(e).contest).toBe('tight'); });
  it('짚어 주기: 동료가 빨라진다', () => { const d = (on: boolean) => { const s = def('haram'); at(s, 1, -5, 9); run(s, 1, (t, i) => { i[0].skill2 = on && t < .05; i[1].mx = 1; }); return s.p[1].x; }; expect(d(true)).toBeGreaterThan(d(false) + .3); });
  it('안 속아: 크게 흔들어도 버틴다', () => { const s = def('baroun'); s.p[0].balance = 30; run(s, .05, (t, i) => use(t, i[0])); s.hurt(s.p[0], s.p[3], 90); expect(s.p[0].balance).toBeGreaterThan(80); });
  it('길 끊기: 보통은 안 닿는 패스를 끊는다', () => { for (const on of [false, true]) { const s = def('taeo'); s.rand = () => .4; at(s, 3, -3, 7); at(s, 4, 3, 7); at(s, 0, 0, 6.05); expect(has(run(s, 1, (t, i) => { i[0].skill2 = on && t < .05; i[3].pass = t > .1 && t < .15; i[3].mx = i[3].pass ? 1 : 0; }), 'intercept')).toBe(on); } });
  it('몸으로 막기: 돌파로 들이받으면 멈춰 선다', () => { const s = def('doha'); at(s, 0, 0, 5.2); let hit = false; run(s, .8, (t, i) => { use(t, i[0]); i[3].drive = t > .1 && t < .15; hit ||= s.p[3].act.k === 'stumble'; }); expect(hit).toBe(true); });
  it('숨 막기: 옆의 상대가 느려진다', () => { const d = (on: boolean) => { const s = def('baeksan'); run(s, .7, (t, i) => { i[0].skill2 = on && t < .05; i[3].mx = 1; i[0].mx = 1; }); return s.p[3].x; }; expect(d(true)).toBeLessThan(d(false) - .2); });
  it('긴 팔: 보통 스틸이 안 닿는 거리에서 쳐 낸다', () => { for (const k of ['steal', 'skill2'] as const) { const s = def('haeon'); s.rand = () => 0; at(s, 0, 0, 4.6); expect(run(s, .3, (t, i) => { i[0][k] = t < .05; }).some(e => e.k === 'steal' && e.ok), k).toBe(k === 'skill2'); } });
});
