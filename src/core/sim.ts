import { CHARS, type Char } from './chars.ts';
import { MOVES, type Slot } from './moves.ts';
import type { Rule } from './modes.ts';

export const DT = 1 / 60, HOOP = { x: 0, y: 3.05, z: 1.6 }, ARC = 6.6, W = 7.5, L = 12, RELEASE = .62, G = 9.8, SHOT_CLOCK = 14, /** 돌파에 드는 체력과, 마지막 돌파·방향 전환 뒤 다시 돌파할 때까지 초 */ DRIVE_COST = 22, DRIVE_WAIT = 2.5;
export interface Input { mx: number; mz: number; shoot: boolean; drive: boolean; pass: boolean; skill: boolean; block: boolean; steal: boolean; hold: boolean; help: boolean; ult: boolean; skill2: boolean }
export const noInput = (): Input => ({ mx: 0, mz: 0, shoot: false, drive: false, pass: false, skill: false, block: false, steal: false, hold: false, help: false, ult: false, skill2: false });
export type Kind = 'none' | 'shot' | 'fake' | 'drive' | 'cross' | 'hes' | 'stop' | 'stepback' | 'spin' | 'power' | 'block' | 'steal' | 'stumble' | 'fall' | 'flub' | 'throw' | 'screen' | 'seal' | 'dash' | 'slide' | 'euro';
export interface Act { k: Kind; t: number; dur: number; dx: number; dz: number; held: boolean; close: boolean; hook: boolean; end: number; switched: boolean; again: boolean; hit: boolean;
  /** 기술로 쏜 슛: firm 은 짧게 눌러도 페이크가 안 되고 알아서 제때 떠난다(tap), ease 는 방해를 한 단계 덜, slam 은 어설픈 블록을 튕겨 냄 */
  firm?: boolean; tap?: boolean; ease?: boolean; slam?: boolean; fly?: number; back?: number; luck?: number;
  /** ghost 는 사람을 스쳐 지나감, wide 는 넓은 블록, long 은 긴 스틸, next 는 동작이 끝나면 이어서 할 일 */
  ghost?: boolean; wide?: boolean; long?: boolean; next?: (s: Sim) => void }
export interface Player {
  i: number; team: 0 | 1; c: Char; x: number; z: number; vx: number; vz: number; y: number; face: number; act: Act;
  balance: number; calm: number; stamina: number; heat: number; chain: number; hesT: number; quickT: number; cd: number; stealCd: number; /** 다음 돌파까지 */ driveCd: number; /** 속이거나 제쳐서 앞이 빈 시간 */ edge: number;
  hold: boolean; helpT: number; missT: number; beat: boolean; /** 누구의 슛을 막으러 뛰었는지와 그 뒤 지난 시간. 엉뚱한 곳에서 뛴 것은 적지 않는다 */ leapOn: number; leapT: number; /** 떨어지는 빠르기 */ sink: number;
  /** 궁극기 게이지 0 ~ 100, 남은 시간. pump 는 배로운이 쌓은 페이크 수, trickT 는 딴 데 보기·치고 나가기가 남은 시간 */
  ult: number; ultT: number; pump: number; pumpT: number; trickT: number; sealT: number;
  /** 더 가진 기술의 기다리는 시간과 효과가 남은 시간 */
  cd2: number; cdO: number; cdD: number; offT: number; defT: number;
}
export type Result = 'open' | 'hand' | 'tight';
export type Quality = 'good' | 'ok' | 'bad';
export type Ev =
  | { k: 'release'; by: number; contest: Result; eased: boolean; q: Quality; three: boolean } | { k: 'score'; by: number; pts: number } | { k: 'miss' }
  | { k: 'block'; by: number; on: number; caught: boolean; second: boolean } | { k: 'ankle'; by: number; on: number; fall: boolean }
  | { k: 'fake' | 'jump' | 'pass' | 'cross' | 'drive' | 'rebound' | 'intercept' | 'help' | 'switch' | 'chain' | 'flub' | 'ult' | 'screen' | 'trick'; by: number }
  | { k: 'move'; by: number; slot: Slot } | { k: 'steal'; by: number; ok: boolean } | { k: 'won'; by: number; on: number; how: 'fake' | 'drive' } | { k: 'bounce' | 'violation' | 'mustclear' | 'start' | 'over' | 'golden' };
export interface Ball { mode: 'held' | 'pass' | 'shot' | 'loose'; by: number; to: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; T: number; sx: number; sy: number; sz: number; made: boolean; pts: number; tried: number[]; age: number; safe: boolean; last: number; /** 빗나갈 때 림의 어디에 맞고 어느 쪽으로 튀는지 */ ang: number; side: number; gift?: 'lob' | 'feed' }

/** 손이 닿는 거리와, 헛뛰거나 넘어진 뒤 다시 막을 수 있을 때까지 초 */
export const HAND = 1.4;
const MISSED = .4;
export const EDGE = .6;
export function rng(seed: number) { let a = seed >>> 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** 이 골밑 슛이 덩크인지 */
export const slams = (p: Player) => p.act.close && !p.act.hook && p.c.height > 1.88 && dist(p, HOOP) < 1.5;
const newAct = (k: Kind, dur: number, dx = 0, dz = 0): Act => ({ k, t: 0, dur, dx, dz, held: true, close: false, hook: false, end: RELEASE, switched: false, again: false, hit: false });
/** 도무진이 다음 동작으로 이을 수 있는 끝 무렵의 길이(초) */
export const linkWindow = (p: Player) => p.ultT > 0 ? .28 : .19 - .03 * p.chain;
const CHAINABLE: Kind[] = ['drive', 'cross', 'fake', 'stop'];
const SPOTS = [{ x: 0, z: 9.3 }, { x: -5.4, z: 6.6 }, { x: 4.2, z: 3.6 }];

export function shotChance(c: Char, d: number, contest: Result, q: Quality, far = false) {
  const three = d > ARC;
  let p = contest === 'open' ? (three ? { good: .7, ok: .48, bad: .22 } : { good: .9, ok: .7, bad: .42 })[q]
    : (contest === 'hand' ? (three ? .28 : .45) : (three ? .1 : .2)) * { good: 1.15, ok: 1, bad: .6 }[q];
  p *= three ? c.three : d < 2.6 ? c.close * 1.05 : c.mid;
  if (d > 8 && !far) p *= Math.max(.1, 1 - (d - 8) * .28);
  return clamp(p, .02, .97);
}

export class Sim {
  p: Player[] = []; score = [0, 0]; time: number; clock = SHOT_CLOCK; off: 0 | 1 = 0; needClear = false; phase: 'live' | 'dead' | 'over' = 'dead'; dead = 1; golden = false;
  events: Ev[] = []; rand: () => number; prev: Input[]; ball: Ball; next: 0 | 1 = 0; warn = 0;
  constructor(teams: [(number | Char)[], (number | Char)[]], seed = 1, public seconds = 180, public rule: Partial<Rule> = {}) {
    this.rand = rng(seed); this.time = seconds; if (rule.lead) this.score = [...rule.lead];
    teams.forEach((t, team) => t.forEach(ci => this.p.push({
      i: this.p.length, team: team as 0 | 1, c: typeof ci === 'number' ? CHARS[ci] : ci, x: 0, z: 0, vx: 0, vz: 0, y: 0, face: 0, act: newAct('none', 0), balance: 100, calm: 1, stamina: 100, heat: 0, chain: 0,
      hesT: 0, quickT: 0, cd: 0, stealCd: 0, driveCd: 0, edge: 0, hold: false, helpT: 0, missT: 9, beat: false, leapOn: -1, leapT: 9, sink: 0, ult: 0, ultT: 0, pump: 0, pumpT: 0, trickT: 0, sealT: 0, cd2: 0, cdO: 0, cdD: 0, offT: 0, defT: 0,
    })));
    this.prev = this.p.map(noInput);
    this.ball = { mode: 'held', by: 0, to: 0, x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, t: 0, T: 1, sx: 0, sy: 0, sz: 0, made: false, pts: 2, tried: [], age: 0, safe: false, last: -1, ang: 0, side: 1 };
    this.next = this.rand() < .5 ? 0 : 1; this.setup();
  }
  get carrier() { return this.ball.mode === 'held' ? this.p[this.ball.by] : null; }
  mates(p: Player) { return this.p.filter(q => q.team === p.team && q !== p); }
  foes(p: Player) { return this.p.filter(q => q.team !== p.team); }

  setup() {
    this.off = this.next; this.clock = this.rule.clock ?? SHOT_CLOCK; this.needClear = false;
    for (const p of this.p) {
      const s = SPOTS[p.i % 3], d = Math.hypot(s.x - HOOP.x, s.z - HOOP.z), k = p.team === this.off ? 1 : (d - 1.8) / d;
      Object.assign(p, { x: HOOP.x + (s.x - HOOP.x) * k, z: HOOP.z + (s.z - HOOP.z) * k, vx: 0, vz: 0, y: 0, act: newAct('none', 0), balance: 100, stamina: Math.min(100, p.stamina + 35), driveCd: 0, edge: 0, heat: 0, chain: 0, helpT: 0, missT: 9, beat: false, leapOn: -1, leapT: 9, sink: 0, hold: false, offT: 0, defT: 0 });
      p.face = p.team === this.off ? Math.atan2(HOOP.x - p.x, HOOP.z - p.z) : Math.atan2(p.x - HOOP.x, p.z - HOOP.z);
    }
    this.give(this.p[this.off * 3]);
  }
  charge(p: Player, n: number) { if (p.ultT <= 0) p.ult = Math.min(100, p.ult + n * (p.c.charge ?? 1) * (this.rule.charge ?? 1)); }
  /** 공 없을 때 기술(off)이나 수비 기술(def)의 효과가 켜져 있는지 */
  using(p: Player, slot: 'off' | 'def', id: string) { return p.c.id === id && (slot === 'off' ? p.offT : p.defT) > 0; }
  /** 더 가진 기술을 지금 쓸 수 있는지 */
  ready(p: Player, slot: Slot) {
    const m = MOVES[p.c.id][slot], a = p.act.k, wait = slot === 'two' ? p.cd2 : slot === 'off' ? p.cdO : p.cdD;
    return wait <= 0 && (a === 'none' || slot === 'two' && (a === 'drive' || a === 'cross' || p.c.id === 'mujin' && CHAINABLE.includes(a))) && (m.can?.(this, p) ?? true);
  }
  move2(p: Player, slot: Slot, mx: number, mz: number) {
    if (!this.ready(p, slot)) { if (slot === 'two' && this.needClear && this.warn <= 0) { this.events.push({ k: 'mustclear' }); this.warn = 1; } return; }
    const m = MOVES[p.c.id][slot]; p[slot === 'two' ? 'cd2' : slot === 'off' ? 'cdO' : 'cdD'] = m.cd; this.events.push({ k: 'move', by: p.i, slot }); m.run(this, p, mx, mz);
  }
  on(p: Player, id: string) { return p.ultT > 0 && p.c.id === id; }
  give(p: Player, stole = false) {
    const b = this.ball;
    if (p.team !== this.off) { this.off = p.team; this.needClear = !(stole && p.c.id === 'taeo'); this.clock = this.rule.clock ?? SHOT_CLOCK; }
    b.mode = 'held'; b.by = p.i; b.age = 0;
    if (p.act.k === 'shot' || p.act.k === 'fake') p.act = newAct('none', 0);
  }
  contest(p: Player): Result {
    let r: Result = 'open';
    for (const d of this.foes(p)) {
      if (d.beat || d.missT < (d.c.id === 'ihyeon' ? .1 : MISSED) || ['fall', 'stumble', 'flub'].includes(d.act.k) || d.act.k === 'block' && d.act.t > .6) continue;
      const g = dist(p, d) / this.behind(p, d), s = (p.edge > 0 ? EDGE : 1) * (p.c.id === 'haeon' && dist(p, HOOP) > 4 ? .82 : 1) * (this.using(d, 'def', 'jio') ? 1.3 : 1); if (g < .98 * s) return 'tight'; if (g < HAND * s || dist(p, d) < 1.1) r = 'hand';
    }
    return r;
  }
  /** 심리전에서 이긴 순간: 속임에 상대가 떴거나, 앞을 막던 상대를 돌파로 지나쳤을 때. 잠깐 앞이 빈다 */
  private front = -1; private fakeT = 9;
  private duel() {
    const c = this.carrier; this.fakeT += DT; if (this.events.some(e => e.k === 'fake')) this.fakeT = 0; if (!c || this.needClear) { this.front = -1; return; }
    const ahead = (r: number) => this.foes(c).filter(d => dist(c, d) < r && this.behind(c, d) === 1).sort((a, b) => dist(a, c) - dist(b, c))[0];
    const won = (d: Player, how: 'fake' | 'drive') => { c.edge = 1.5; this.events.push({ k: 'won', by: c.i, on: d.i, how }); };
    if (this.fakeT < .5) { const d = this.foes(c).find(d => d.act.k === 'block' && d.act.t < Math.min(.5, this.fakeT + .2) && dist(c, d) < 2.2); if (d) { this.fakeT = 9; won(d, 'fake'); } }
    const f = this.p[this.front]; if (c.act.k !== 'drive' && c.act.k !== 'cross') this.front = ahead(2.2)?.i ?? -1;
    else if (f && f.team !== c.team && dist(c, f) < 2.2 && this.behind(c, f) < 1) { this.front = -1; if (dist(c, f) < 1.5 && !ahead(1.5) && !['fall', 'stumble'].includes(f.act.k)) won(f, 'drive'); }
  }
  /** 이미 제친 상대는 뒤에서 손이 덜 닿는다 */
  behind(p: Player, d: Player) { return dist(p, HOOP) > .8 && (d.x - p.x) * (HOOP.x - p.x) + (d.z - p.z) * (HOOP.z - p.z) < 0 ? .6 : 1; }
  /** 곁에 있지만 속았거나 헛뛰어서 못 막은 상대가 있는지. 화면에서 노마크와 다르게 부른다 */
  late(p: Player) { return this.foes(p).some(d => dist(p, d) < HAND); }
  /** 골대 쪽에서 막고 있거나 바로 곁에 붙은 상대인지. 이미 제친 사람은 흔들리지 않는다 */
  facing(p: Player, d: Player) { return dist(p, d) < .95 || (d.x - p.x) * (HOOP.x - p.x) + (d.z - p.z) * (HOOP.z - p.z) > 0; }
  hurt(d: Player, by: Player, n: number) {
    if (['fall', 'stumble'].includes(d.act.k) || d.y > .05) return;
    d.balance -= n * (this.rule.slip ?? 1) * (this.using(d, 'def', 'baroun') ? .15 : d.hold ? (d.c.id === 'geonwoo' ? .15 : .3) : 1); d.calm = 0;
    if (d.balance > 22) return;
    const fall = this.rand() < .45;
    d.act = newAct(fall ? 'fall' : 'stumble', fall ? 1.5 : .8); d.balance = 65; d.missT = 0;
    if (by.c.id === 'seoyoon') { by.stamina = 100; by.heat = 0; } this.charge(by, 16); this.events.push({ k: 'ankle', by: by.i, on: d.i, fall });
  }
  begin(p: Player, k: Kind, dur: number, dx = 0, dz = 0, next?: Act['next']) { p.act = newAct(k, dur, dx, dz); p.act.next = next; }
  /** 도무진: 동작 끝 무렵에 누르면 이어진다. 되면 true, 박자를 놓쳤으면 false, 상관없으면 null */
  link(p: Player): boolean | null {
    if (p.c.id !== 'mujin' || !CHAINABLE.includes(p.act.k)) return null;
    const left = p.act.dur - p.act.t;
    const ult = this.on(p, 'mujin'); if (left < linkWindow(p) && (ult || p.chain < 3)) { p.chain = Math.min(3, p.chain + 1); p.stamina -= ult ? 0 : 8; this.events.push({ k: 'chain', by: p.i }); return true; }
    if (ult) return null; if (p.chain > 0) { p.chain = 0; this.begin(p, 'flub', .45); this.events.push({ k: 'flub', by: p.i }); return false; }
    return null;
  }

  control(p: Player, now: Input, was: Input) {
    const press = (k: 'shoot' | 'drive' | 'pass' | 'skill' | 'block' | 'steal' | 'help' | 'skill2') => now[k] && !was[k];
    const a = p.act, mine = this.carrier === p, free = a.k === 'none', len = Math.hypot(now.mx, now.mz), mx = len > 1 ? now.mx / len : now.mx, mz = len > 1 ? now.mz / len : now.mz;
    p.hold = false;
    if (now.ult && p.ult >= 100 && !['fall', 'stumble', 'flub'].includes(a.k)) this.ultimate(p);
    if (mine) {
      if (a.k === 'shot') {
        a.held &&= now.shoot || !!a.firm && (now.skill || now.skill2); if (a.firm && !a.held && a.t < .34) a.tap = true;
        if (press('drive') && p.c.id === 'ideun' && a.close && a.t > .3 && a.t < a.end && (!a.switched || this.on(p, 'ideun') && !a.again)) {
          a.again = a.switched; a.switched = true; a.end = Math.max(a.end, a.t + .36); a.dur = a.end + .3;
          for (const d of this.foes(p)) if (d.act.k === 'block') d.beat = true;
          this.events.push({ k: 'switch', by: p.i });
        }
        if (!a.held && a.t < .2 && !a.hook && !a.firm) { p.act = { ...newAct('fake', .45), t: a.t }; this.faked(p); }
        return;
      }
      const canLink = CHAINABLE.includes(a.k) && p.c.id === 'mujin', open = free || canLink;
      if (press('shoot') && (open || a.k === 'drive' || a.k === 'cross' || a.k === 'spin' || a.k === 'power' || a.k === 'seal' || a.k === 'hes' || a.k === 'stepback')) {
        if (this.needClear) { if (this.warn <= 0) { this.events.push({ k: 'mustclear' }); this.warn = 1; } return; }
        const l = this.link(p); if (l === false) return;
        this.shoot(p, l === true); return;
      }
      if (press('pass') && !['fall', 'stumble', 'flub', 'throw'].includes(a.k)) { this.pass(p, mx, mz); return; }
      if (press('drive') && p.stamina > 10 && (open && (canLink || p.driveCd <= 0 && p.stamina >= DRIVE_COST || this.on(p, 'seoyoon')) || (a.k === 'drive' || a.k === 'cross') && a.t > .12 || a.k === 'hes')) {
        const l = this.link(p); if (l === false) return; const wind = this.on(p, 'seoyoon');
        let dx = mx, dz = mz; const n = Math.hypot(dx, dz);
        if (n < .25) { const d = dist(p, HOOP) || 1; dx = (HOOP.x - p.x) / d; dz = (HOOP.z - p.z) / d; } else { dx /= n; dz /= n; }
        const moving = a.k === 'drive' || a.k === 'cross' || a.k === 'hes' || (l === true && (a.dx || a.dz));
        if (moving) {
          if (a.k !== 'hes' && dx * a.dx + dz * a.dz > .5) { // 같은 쪽을 또 누르면 골대 방향을 축으로 뒤집는다
            const d = dist(p, HOOP) || 1, hx = (HOOP.x - p.x) / d, hz = (HOOP.z - p.z) / d, side = a.dx * hz - a.dz * hx;
            const s = Math.abs(side) < .15 ? (this.rand() < .5 ? 1 : -1) : -Math.sign(side); dx = hx * .45 + hz * s * .9; dz = hz * .45 - hx * s * .9; const m = Math.hypot(dx, dz); dx /= m; dz /= m;
          }
          // 다다다 누르면 공이 손에 안 붙는다: 앞 동작이 자리 잡기 전에 누른 것은 안 통하고, 두세 번 이어지면 더듬는다
          const rush = !l && !wind && a.k !== 'hes' && a.t < .2; if (rush) p.heat++;
          if (!l && !wind && p.heat >= 3) { p.stamina -= 20; p.heat = 1; this.begin(p, 'flub', .7); this.events.push({ k: 'flub', by: p.i }); return; }
          const mult = (rush ? .25 : 1) * p.c.handle * (p.hesT > 0 ? 1.7 : 1) * (l ? 1 + .25 * p.chain : 1 / (1 + .5 * p.heat)) * (wind ? 1.6 : 1);
          this.begin(p, 'cross', .38, dx, dz); if (!wind) { p.stamina -= 14; p.driveCd = DRIVE_WAIT; } if (!l && !wind) p.heat++; p.hesT = 0; this.events.push({ k: 'cross', by: p.i });
          for (const d of this.foes(p)) if (dist(p, d) < 2.1 && this.facing(p, d)) this.hurt(d, p, 42 * mult * (Math.hypot(d.vx, d.vz) > 1.5 ? 1 : .75));
        } else {
          this.begin(p, 'drive', .42, dx, dz); if (!wind) { p.stamina -= DRIVE_COST; p.driveCd = DRIVE_WAIT; } this.events.push({ k: 'drive', by: p.i });
          for (const d of this.foes(p)) if (dist(p, d) < 2.2 && this.facing(p, d)) this.hurt(d, p, 12 * p.c.handle);
        }
        return;
      }
      if (press('skill')) this.skill(p, mx, mz); else if (press('skill2')) this.move2(p, 'two', mx, mz);
      return;
    }
    if (press('help')) { p.helpT = 1.8; this.events.push({ k: 'help', by: p.i }); }
    if (this.off === p.team && this.carrier) { if (press('pass')) p.helpT = 1.2; if (press('skill2')) this.move2(p, 'off', mx, mz); return; } // 공을 달라는 신호
    if (press('skill2') && this.off !== p.team) { this.move2(p, 'def', mx, mz); return; }
    if (press('block') && (free || a.k === 'steal' && a.t > .3)) { this.begin(p, 'block', p.c.id === 'ihyeon' ? .76 : 1); p.beat = false; p.stamina = Math.max(0, p.stamina - 12); this.events.push({ k: 'jump', by: p.i }); return; }
    if (press('steal') && free && p.stealCd <= 0) { this.begin(p, 'steal', .4); p.stealCd = 1.1; p.stamina = Math.max(0, p.stamina - 8); return; }
    p.hold = now.hold && free;
  }
  shoot(p: Player, quick: boolean, o: Partial<Act> = {}, close = dist(p, HOOP) < (this.on(p, 'ideun') ? 4.4 : 2.6)) {
    const a = Object.assign(newAct('shot', RELEASE + .3), o); a.close = close; if (quick || p.quickT > 0 || this.on(p, 'jio')) a.t = .1;
    if (p.act.k !== 'none') { a.dx = p.act.dx; a.dz = p.act.dz; }
    p.act = a; p.chain = 0;
  }
  faked(p: Player) {
    this.events.push({ k: 'fake', by: p.i }); if (p.c.id !== 'baroun') return;
    p.pump = Math.min(3, p.pump + 1); p.pumpT = 2.5;
    if (this.on(p, 'baroun')) for (const d of this.foes(p)) if (dist(p, d) < 2.2 && !d.hold && d.act.k === 'none' && !this.using(d, 'def', 'baroun')) { this.begin(d, 'block', 1); d.beat = true; this.events.push({ k: 'jump', by: d.i }); }
  }
  ultimate(p: Player) {
    p.ult = 0; p.ultT = p.c.ultDur; p.cd = 0; this.events.push({ k: 'ult', by: p.i });
    if (p.c.id === 'ihyeon') for (const d of this.foes(p)) if (dist(p, d) < 2.8) this.hurt(d, p, 85);
  }
  skill(p: Player, mx: number, mz: number) {
    const a = p.act, k = p.c.skill, d = dist(p, HOOP) || 1, hx = (HOOP.x - p.x) / d, hz = (HOOP.z - p.z) / d, n = Math.hypot(mx, mz), dx = n > .25 ? mx / n : hx, dz = n > .25 ? mz / n : hz;
    if (k === 'stop') { // 재사용 대기 없이 돌파·페이크를 끊는다
      if (!CHAINABLE.includes(a.k) || a.k === 'stop') return;
      const l = this.link(p); if (l === false) return;
      const { dx: ox, dz: oz } = a; this.begin(p, 'stop', .3, ox, oz); p.vx = p.vz = 0;
      for (const f of this.foes(p)) if (dist(p, f) < 2.4) this.hurt(f, p, l ? 28 : 14); return;
    }
    if (p.cd > 0 || a.k !== 'none' && a.k !== 'drive' && a.k !== 'cross') return;
    if (k === 'hook') {
      if (this.needClear) { this.events.push({ k: 'mustclear' }); return; }
      if (d > 5) return; this.shoot(p, false); p.act.hook = p.act.close = true;
    } else if (k === 'high') { if (this.needClear) { this.events.push({ k: 'mustclear' }); return; } this.shoot(p, false, { firm: true }); p.act.hook = true; }
    else if (k === 'give') { this.pass(p, mx, mz); this.begin(p, 'screen', 1.1); p.cd = 4; this.events.push({ k: 'screen', by: p.i }); return; }
    else if (k === 'seal') { this.begin(p, 'seal', .85, hx, hz); p.sealT = 1.85; }
    else if (k === 'hes') { this.begin(p, 'hes', .3); p.hesT = .9; }
    else if (k === 'stepback') { this.begin(p, 'stepback', .3, -hx, -hz); p.quickT = .8; }
    else if (k === 'look' || k === 'burst') { p.trickT = 1.5; this.events.push({ k: 'trick', by: p.i }); if (k === 'look') for (const f of this.foes(p)) if (dist(p, f) < 2.6) this.hurt(f, p, 25); }
    else if (k === 'pump') { this.begin(p, 'fake', .5); this.faked(p); }
    else this.begin(p, k, .5, dx, dz);
    p.cd = k === 'pump' ? 1.2 : k === 'high' ? 6 : 4;
  }
  pass(p: Player, mx: number, mz: number, to?: Player, gift?: Ball['gift']) {
    const n = Math.hypot(mx, mz);
    to ??= this.mates(p).sort((a, b) => { const v = (q: Player) => n > .25 ? ((q.x - p.x) * mx + (q.z - p.z) * mz) / (dist(p, q) * n || 1) : Math.min(3, ...this.foes(p).map(f => dist(f, q))); return v(b) - v(a); })[0];
    const d = dist(p, to), T = (d / 14 + .06) * (gift === 'lob' ? 1.35 : 1), b = this.ball;
    Object.assign(b, { mode: 'pass', by: p.i, to: to.i, t: 0, T, sx: p.x, sy: 1.3 + p.y, sz: p.z, tried: [], age: 0, safe: !!gift || p.c.id === 'haram' && p.trickT > 0, last: p.i, gift }); this.begin(p, 'throw', .25); p.chain = 0;
    this.events.push({ k: 'pass', by: p.i });
  }
  release(p: Player) {
    const a = p.act, seen = this.contest(p), contest = a.close && this.foes(p).some(f => this.using(f, 'def', 'geonwoo') && dist(f, p) < 2.2) ? 'tight' : a.hook && seen === 'tight' ? 'hand' : seen, d = dist(p, HOOP) || .01, e = Math.abs(a.t - RELEASE);
    const q: Quality = a.tap && !a.close ? 'ok' : a.close || a.switched || e < .07 ? 'good' : e < .16 ? 'ok' : 'bad', b = this.ball;
    a.hit = true; const long = d > ARC, eased = (a.ease || this.on(p, 'jio') && !a.close || this.on(p, 'haeon') && long || (this.on(p, 'doha') || this.on(p, 'baeksan') || p.sealT > 0) && a.close || this.mates(p).some(m => this.on(m, 'haram'))), felt: Result = eased ? contest === 'tight' ? 'hand' : 'open' : contest, luck = (1 + .06 * p.pump) * (a.luck ?? 1); p.pump = 0;
    Object.assign(b, { mode: 'shot', by: p.i, t: 0, T: slams(p) ? .1 : .55 + d * .1, sx: p.x + (HOOP.x - p.x) / d * .3, sy: p.c.height * 1.12 + p.y, sz: p.z + (HOOP.z - p.z) / d * .3, ang: Math.PI * (this.rand() * .9 + .05), side: this.rand() < .5 ? -1 : 1, pts: d > ARC ? this.rule.far ?? 3 : 2, made: this.rand() < shotChance(p.c, d, felt, q, this.on(p, 'haeon')) * luck, age: 0 });
    this.events.push({ k: 'release', by: p.i, contest, eased, q, three: d > ARC });
    this.tryBlock();
  }
  tryBlock() {
    const b = this.ball, s = this.p[b.by];
    for (const d of this.foes(s)) {
      if (d.act.k !== 'block' || d.beat) continue;
      const u = (d.act.t - .08) / .62;
      const bar = this.on(d, 'geonwoo'); const wide = d.act.wide; if (u < (wide ? .04 : bar ? .12 : .22) || u > (bar || wide ? .95 : .64) || dist(s, d) / (d.act.dx || d.act.dz || bar || this.behind(s, d) === 1 ? 1 : .75) > 1.25 * d.c.reach * (bar ? 1.3 : wide ? 1.1 : 1) - (s.act.hook ? .3 : 0)) continue;
      if (s.act.slam && !bar && Math.abs(u - .42) >= .14) { d.act = newAct('stumble', .6); d.missT = 0; continue; }
      const second = this.mates(d).some(m => m.leapOn === s.i && m.leapT < 1.2 && (m.act.k !== 'block' || m.act.t > d.act.t)), caught = bar || !wide && Math.abs(u - .42) < .08 && this.rand() < (d.c.id === 'geonwoo' ? .8 : .4);
      this.charge(d, 20); this.events.push({ k: 'block', by: d.i, on: s.i, caught, second });
      if (caught) this.give(d);
      else { const g = dist(s, HOOP) || 1; Object.assign(b, { mode: 'loose', vx: (s.x - HOOP.x) / g * 4 + (this.rand() - .5) * 5, vy: 1.5, vz: (s.z - HOOP.z) / g * 4 + (this.rand() - .5) * 3, age: 0 }); }
      return;
    }
  }

  step(inputs: Input[]) {
    this.events.length = 0; if (this.phase === 'over') return;
    if (this.phase === 'dead') { this.dead -= DT; for (const p of this.p) this.move(p, noInput()); this.fly(); if (this.dead <= 0) { this.setup(); this.phase = 'live'; this.events.push({ k: 'start' }); } this.prev = inputs.map(i => ({ ...i })); return; }
    this.warn -= DT; this.ball.age += DT;
    for (const p of this.p) this.control(p, inputs[p.i], this.prev[p.i]);
    this.prev = inputs.map(i => ({ ...i }));
    for (const p of this.p) this.move(p, inputs[p.i]);
    this.collide();
    if (this.ball.mode === 'shot' && this.ball.t < .06) this.tryBlock();
    this.fly(); this.duel();
    const c = this.carrier;
    if (c && Math.hypot(c.x - HOOP.x, c.z - HOOP.z) > ARC) this.needClear = false;
    if (!this.golden && !this.rule.target) this.time = Math.max(0, this.time - DT);
    if (this.phase === 'live' && this.ball.mode !== 'shot') {
      this.clock -= DT;
      if (this.clock <= 0 && !(c && c.act.k === 'shot')) { this.events.push({ k: 'violation' }); this.stop(this.off ? 0 : 1); }
      if (this.time <= 0 && !this.golden && !(c && c.act.k === 'shot')) this.finish();
    }
  }
  stop(next: 0 | 1) { this.next = next; this.phase = 'dead'; this.dead = 1.5; }
  finish() {
    if (this.score[0] === this.score[1]) { this.golden = true; this.events.push({ k: 'golden' }); return; }
    this.phase = 'over'; this.events.push({ k: 'over' });
  }
  move(p: Player, inp: Input) {
    const a = p.act, mine = this.carrier === p; let len = Math.hypot(inp.mx, inp.mz), mx = inp.mx, mz = inp.mz; if (len > 1) { mx /= len; mz /= len; len = 1; }
    for (const k of ['hesT', 'quickT', 'cd', 'stealCd', 'driveCd', 'edge', 'helpT', 'ultT', 'trickT', 'pumpT', 'sealT', 'cd2', 'cdO', 'cdD', 'offT', 'defT'] as const) p[k] = Math.max(0, p[k] - DT);
    if (p.pumpT <= 0) p.pump = 0; if (this.phase === 'live') this.charge(p, .3 * DT); p.missT += DT; p.leapT += DT; p.calm += DT; p.heat = Math.max(0, p.heat - .4 * DT); p.stamina = Math.min(100, p.stamina + 12 * DT);
    if (p.calm > .5) p.balance = Math.min(100, p.balance + 24 * DT);
    let sp = 5.5 * p.c.spd * (p.stamina < 20 ? .9 : 1) * (mine ? .92 : this.carrier && this.off !== p.team ? .89 : 1) * (p.hold ? .62 : 1) * (p.c.id === 'taeo' && p.trickT > 0 ? 1.22 : 1) * (this.using(p, 'def', 'seoyoon') ? 1.18 : this.using(p, 'off', 'taeo') ? 1.1 : 1) * (this.off !== p.team && this.p.some(m => m.defT > 0 && m !== p && m.team === p.team && m.c.id === 'haram') ? 1.12 : 1) * (this.p.some(f => f.defT > 0 && f.team !== p.team && f.c.id === 'baeksan' && dist(f, p) < 1.8) ? .7 : 1), tx = mx * sp, tz = mz * sp, grip = 14;
    const y0 = p.y; a.t += DT; p.y = 0;
    const wind = .72 + .28 * Math.min(1, p.stamina / 45); // 숨이 차면 돌파가 느려진다
    const burst = (v: number) => { tx = a.dx * v; tz = a.dz * v; grip = 40; };
    switch (a.k) {
      case 'drive': burst(8.2 * p.c.spd * wind); break;
      case 'cross': burst(7.6 * p.c.spd * wind); break;
      case 'spin': burst(7.4); break;
      case 'power': burst(6.6); break;
      case 'seal': burst(3.4); break;
      case 'stepback': case 'slide': burst(6.4); break;
      case 'dash': burst(7.8 * p.c.spd); break;
      case 'euro': { const d = dist(p, HOOP) || 1; if (a.t < .2) burst(7); else { tx = (HOOP.x - p.x) / d * 7.6; tz = (HOOP.z - p.z) / d * 7.6; grip = 40; } break; }
      case 'shot': {
        const up = .28, u = (a.t - up) / (a.dur - up); if (a.t > up) p.y = Math.max(0, 4 * (a.close ? .75 : .5) * u * (1 - u));
        const d = dist(p, HOOP), v = a.fly ?? (this.on(p, 'ideun') ? 5 : clamp((d - .8) / Math.max(.12, a.end - a.t), 0, 4)); // 놓을 때 골대 앞에 닿도록 달리던 힘을 이어 간다
         if (a.back) { tx = -(HOOP.x - p.x) / (d || 1) * a.back; tz = -(HOOP.z - p.z) / (d || 1) * a.back; } else if (a.close && d > .85) { tx = (HOOP.x - p.x) / d * v; tz = (HOOP.z - p.z) / d * v; } else tx = tz = 0; grip = 7;
        if (!a.hit && mine && (a.t >= (a.close || a.switched ? a.end : .85) || !a.close && !a.held && a.t > (a.tap ? RELEASE : .34))) this.release(p); break;
      }
      case 'block': { const u = (a.t - .08) / .62; p.y = u > 0 && u < 1 ? 4 * .85 * u * (1 - u) : 0; tx *= u > 0 && u < 1 ? .45 : .1; tz *= u > 0 && u < 1 ? .45 : .1; if ((a.dx || a.dz) && u < 1) { tx = a.dx * 6; tz = a.dz * 6; } grip = a.dx || a.dz ? 12 : 5; const s = this.carrier ?? (this.ball.mode === 'shot' ? this.p[this.ball.by] : null); if (u > 0 && u < 1 && s && s.team !== p.team && ['shot', 'fake'].includes(s.act.k) && dist(p, s) < 2.2) { p.leapOn = s.i; p.leapT = 0; } if (u >= 1 && !a.hit) { a.hit = true; p.missT = 0; } break; }
      case 'steal': {
        const c = this.carrier; tx *= .8; tz *= .8;
        if (a.t > .1 && !a.hit) {
          a.hit = true; let ok = false;
          if (c && c.team !== p.team && dist(p, c) < (a.long ? 2.2 : 1.4) && c.y < .1) {
            const ghost = this.on(p, 'taeo'), ch = (ghost ? .4 : .15) * p.c.steal / c.c.handle + (c.heat > 1 ? .28 : 0) + (c.act.k === 'cross' ? .08 : 0) + (c.act.k === 'flub' || c.act.k === 'stop' ? .25 : 0);
            ok = this.rand() < ch; if (ok) { c.act = newAct('stumble', .4); this.charge(p, 18); this.give(p, true); }
          }
          this.events.push({ k: 'steal', by: p.i, ok }); if (!ok && !this.on(p, 'taeo')) { a.k = 'stumble'; a.t = 0; a.dur = .45; }
        } break;
      }
      case 'screen': tx = tz = 0; grip = 20; break;
      case 'fall': tx = tz = 0; grip = 5; break;
      case 'stumble': case 'flub': tx *= .15; tz *= .15; grip = 5; break;
      case 'fake': case 'hes': case 'stop': case 'throw': tx *= .15; tz *= .15; grip = 12; break;
    }
    // 공중에서 동작이 끊겨도 땅으로 순간이동하지 않고 떨어진다
    if (p.y < y0) { p.sink = Math.min((y0 - p.y) / DT, p.sink + 20 * DT); p.y = y0 - p.sink * DT; } else p.sink = 0;
    if (a.k !== 'none' && a.t >= a.dur) { p.act = newAct('none', 0); p.beat = false; p.chain = 0; if (a.next && (mine || p.team === this.off && this.carrier)) a.next(this); }
    const g = Math.min(1, grip * DT); p.vx += (tx - p.vx) * g; p.vz += (tz - p.vz) * g;
    const x0 = p.x; p.x = clamp(p.x + p.vx * DT, -W + .3, W - .3); p.z = clamp(p.z + p.vz * DT, .5, L - .3);
    if (Math.abs(p.x) < 1.1 && p.z < 1.3) { if (Math.abs(x0) >= 1.1) p.x = Math.sign(x0) * 1.1; else p.z = Math.min(1.3, p.z + 3 * DT); } // 백보드 뒤로는 들어가지 못한다
    const c = this.carrier, look = p.act.k === 'shot' || p.act.k === 'fake' ? HOOP : c && c.team !== p.team && dist(p, c) < 4 ? c : Math.hypot(p.vx, p.vz) > .6 ? { x: p.x + p.vx, z: p.z + p.vz } : mine ? HOOP : c ?? this.ball;
    const want = Math.atan2(look.x - p.x, look.z - p.z); let df = want - p.face; df = Math.atan2(Math.sin(df), Math.cos(df)); p.face += clamp(df * 12, -11, 11) * DT; // 아무리 급해도 반 바퀴 도는 데 0.3초쯤 걸린다
  }
  collide() {
    for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
      const a = this.p[i], b = this.p[j], d = dist(a, b), r = a.team === b.team ? .7 : .84;
      if (d >= r || a.act.k === 'fall' || b.act.k === 'fall' || a.act.k === 'spin' || b.act.k === 'spin' || a.act.ghost || b.act.ghost) continue;
      for (const [s, o] of [[a, b], [b, a]]) if (s.act.k === 'screen' && s.team !== o.team && !o.hold && (o.act.k === 'none' || this.using(s, 'def', 'doha') && ['drive', 'cross', 'power'].includes(o.act.k)) && Math.hypot(o.vx, o.vz) > 1.5) { this.begin(o, 'stumble', .5); this.charge(s, 5); }
      const w = (p: Player) => p.c.power * (p.hold ? p.c.id === 'baeksan' ? 6 : 2 : 1) * (p.act.k === 'screen' || this.on(p, 'doha') || this.on(p, 'baeksan') || this.using(p, 'off', 'geonwoo') || this.using(p, 'off', 'baeksan') ? 4 : 1) * (p.act.k === 'power' || p.act.k === 'seal' ? 5 : p.act.k === 'stumble' ? .3 : 1), k = w(b) / (w(a) + w(b)), nx = d ? (a.x - b.x) / d : 1, nz = d ? (a.z - b.z) / d : 0, o = r - d > .3 ? .1 : r - d; // 깊이 겹친 채 기술이 끝나도 한 번에 튕겨 나가지 않게
      a.x += nx * o * k; a.z += nz * o * k; b.x -= nx * o * (1 - k); b.z -= nz * o * (1 - k);
    }
  }
  /** 패스를 막 받았을 때 준비해 둔 기술이 이어진다 */
  caught(p: Player) {
    const b = this.ball, id = p.c.id, d = dist(p, HOOP); if (b.gift === 'feed') p.sealT = 1.5;
    if (p.offT > 0) { if (id === 'mujin') { p.chain = 1; p.quickT = .9; } if (id === 'geonwoo') p.sealT = 1.5; if (id === 'haram') p.trickT = 1.5; if (id === 'haeon') p.quickT = .9; }
    if (!this.needClear && (b.gift === 'lob' && d < 3.4 || this.using(p, 'off', 'ideun') && d < 3.8)) this.shoot(p, false, { firm: true, fly: 4 }, true);
    p.offT = 0; b.gift = undefined;
  }
  fly() {
    const b = this.ball;
    if (b.mode === 'held') { const p = this.p[b.by], s = Math.sin(p.face), c = Math.cos(p.face); b.x = p.x + s * .4 - c * .28; b.z = p.z + c * .4 + s * .28; b.y = p.act.k === 'shot' || p.act.k === 'fake' ? p.c.height + p.y : 1; return; }
    b.t += DT;
    if (b.mode === 'pass') {
      const to = this.p[b.to], u = Math.min(1, b.t / b.T); b.x = b.sx + (to.x - b.sx) * u; b.z = b.sz + (to.z - b.sz) * u; b.y = b.sy + (1.3 - b.sy) * u + (b.gift === 'lob' ? 7 : .5) * u * (1 - u);
      for (const d of this.foes(this.p[b.by])) if (!b.safe && !this.using(to, 'off', 'taeo') && !b.tried.includes(d.i) && u > .12 && u < .92 && dist(d, b) < (this.using(d, 'def', 'taeo') ? 1.15 : .75) && !['fall', 'stumble'].includes(d.act.k)) {
        b.tried.push(d.i); if (this.rand() < .3 * d.c.steal * (this.on(d, 'taeo') ? 2 : this.using(d, 'def', 'taeo') ? 1.7 : 1)) { this.charge(d, 18); this.events.push({ k: 'intercept', by: d.i }); this.give(d, true); return; }
      }
      if (u >= 1) { if (['fall', 'stumble'].includes(to.act.k)) { b.mode = 'loose'; b.vx = b.vz = 0; b.vy = 1; b.age = 0; } else { this.give(to); if (to.c.id === 'jio' || this.p[b.by].c.id === 'haram') to.quickT = .7; this.caught(to); } }
      return;
    }
    if (b.mode === 'shot') {
      const u = Math.min(1, b.t / b.T), off = b.made ? 0 : .25 * b.side, hx = HOOP.x + Math.cos(b.ang) * off, hz = HOOP.z + Math.sin(b.ang) * off, hy = HOOP.y + (b.made ? 0 : .15); b.x = b.sx + (hx - b.sx) * u; b.z = b.sz + (hz - b.sz) * u; b.y = b.sy + (hy - b.sy) * u + G * b.T * b.T / 2 * u * (1 - u); // 떨어진 공과 같은 중력으로 난다
      if (u < 1) return;
      const v = 1.2 + this.rand() * 2.8;
      Object.assign(b, { mode: 'loose', age: 0, vx: b.made ? 0 : Math.cos(b.ang) * v, vz: b.made ? 0 : Math.sin(b.ang) * v, vy: b.made ? -2 : 2.5 + this.rand() * 1.8 });
      if (b.made) { const s = this.p[b.by]; this.score[s.team] += b.pts; this.charge(s, b.pts * 7); for (const m of this.mates(s)) if (m.c.id === 'doha') this.charge(m, 8); if (b.last >= 0 && b.last !== b.by && this.p[b.last].team === s.team) this.charge(this.p[b.last], 9); this.events.push({ k: 'score', by: b.by, pts: b.pts }); if (this.golden || this.score[s.team] >= (this.rule.target ?? 1e9) || this.time <= 0 && !this.rule.target && this.score[0] !== this.score[1]) { this.phase = 'over'; this.events.push({ k: 'over' }); } else this.stop(s.team ? 0 : 1); }
      else { this.clock = this.rule.clock ?? SHOT_CLOCK; this.events.push({ k: 'miss' }); }
      return;
    }
    b.vy -= G * DT; b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT;
    if (b.y < .12) { b.y = .12; if (b.vy < -1) this.events.push({ k: 'bounce' }); b.vy = Math.abs(b.vy) > .8 ? -b.vy * .6 : 0; b.vx *= .75; b.vz *= .75; }
    if (Math.abs(b.x) > W - .2) { b.x = clamp(b.x, -W + .2, W - .2); b.vx *= -.5; } // 철망에 맞고 돌아온다
    if (b.z < .3 || b.z > L - .2) { b.z = clamp(b.z, .3, L - .2); b.vz *= -.5; }
    if (this.phase !== 'live' || b.age < .12) return;
    let best: Player | null = null, bs = 1e9;
    for (const p of this.p) {
      if (['fall', 'stumble', 'flub'].includes(p.act.k)) continue;
      const d = dist(p, b), air = p.act.k === 'block' && p.y > .1; if (d > (air ? .95 * p.c.board : .8) * (this.on(p, 'baeksan') || this.on(p, 'ihyeon') ? 1.4 : this.using(p, 'off', 'ihyeon') ? 1.3 : this.using(p, 'off', 'baeksan') ? 1.2 : 1) || b.y > p.c.height + .35 + p.y) continue;
      const s = d / p.c.board - p.y * .5; if (s < bs) { bs = s; best = p; }
    }
    if (best) { this.charge(best, 6); this.events.push({ k: 'rebound', by: best.i }); this.give(best); }
  }
}
