import { MOVES, type Slot } from './moves.ts';
import { ARC, DT, EDGE, HAND, HOOP, L, RELEASE, W, clamp, dist, noInput, rng, shotChance, type Input, type Player, type Sim } from './sim.ts';

interface Mind { think: number; plan: 'none' | 'shot' | 'fake' | 'drive'; pt: number; until: number; dx: number; dz: number; crosses: number; spot: { x: number; z: number }; spotT: number; seen: number; jumpAt: number; passTo: number; hold: number; low: number; lostT: number }
const SPOTS = [{ x: 0, z: 9 }, { x: -5.2, z: 7 }, { x: 5.2, z: 7 }, { x: -6.7, z: 2.4 }, { x: 6.7, z: 2.4 }, { x: -2.4, z: 3.4 }, { x: 2.4, z: 3.4 }];
/** 팀 버릇. 1 이 보통. react 는 반응이 늦는 정도(초) */
export interface Style { fake: number; drive: number; three: number; steal: number; bite: number; help: number; react: number }
export const PLAIN: Style = { fake: 1, drive: 1, three: 1, steal: 1, bite: 1, help: 1, react: 0 };
/** 수비가 떨어져 서는 거리, 슛마다 따라 뛸 확률, 기술을 쓰는 잦기. 다 같이 쉬지 않고 뛰면 제친 보람이 없다 */
const GAP = 1.25, LEAP = .7, SKILL = .3, HELP = .4;
export class Ai {
  mind: Mind[]; rand: () => number; mark = [3, 4, 5, 0, 1, 2]; markT = 0; shotNo = [0, 0, 0, 0, 0, 0]; wasShot = [false, false, false, false, false, false];
  /** 팀마다 페이크를 얼마나 쓰는지. 많이 쓰면 상대가 참기 시작한다 */
  fakeRate = [.4, .4];
  constructor(public s: Sim, seed: number, public human = -1, public style: [Style, Style] = [PLAIN, PLAIN]) {
    this.rand = rng(seed);
    this.mind = s.p.map(() => ({ think: 0, plan: 'none', pt: 0, until: 0, dx: 0, dz: 0, crosses: 0, spot: SPOTS[0], spotT: 0, seen: 0, jumpAt: -1, passTo: -1, hold: 0, low: .5, lostT: 0 }));
  }
  observe() {
    const s = this.s;
    for (const e of s.events) { if (e.k === 'fake') this.fakeRate[s.p[e.by].team] += (1 - this.fakeRate[s.p[e.by].team]) * .22; if (e.k === 'release') this.fakeRate[s.p[e.by].team] *= .86; }
    for (const p of s.p) { const sh = p.act.k === 'shot' || p.act.k === 'fake'; if (sh && !this.wasShot[p.i]) this.shotNo[p.i]++; this.wasShot[p.i] = sh; }
    if ((this.markT -= DT) <= 0) { this.markT = .5; this.assign(); }
  }
  assign() {
    const s = this.s;
    for (const t of [0, 1]) {
      const d = s.p.filter(p => p.team === t), o = s.p.filter(p => p.team !== t); let best = 1e9, pick = [0, 1, 2];
      for (const m of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) { const c = m.reduce((a, j, i) => a + dist(d[i], o[j]) * (d[i].i === this.human ? 1.6 : 1) - (this.mark[d[i].i] === o[j].i ? .8 : 0), 0); if (c < best) { best = c; pick = m; } }
      d.forEach((p, i) => this.mark[p.i] = o[pick[i]].i);
    }
  }
  go(p: Player, inp: Input, x: number, z: number, slow = .5) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < .12) return; const k = Math.min(1, d / slow); inp.mx = dx / d * k; inp.mz = dz / d * k; }
  input(i: number): Input {
    const s = this.s, p = s.p[i], b = s.ball, inp = noInput(); if (s.phase !== 'live') return inp;
    if (p.ult >= 100 && this.rand() < .04) inp.ult = this.ripe(p);
    if (s.carrier === p) this.attack(p, inp);
    else if (b.mode === 'loose' || b.mode === 'shot') this.chase(p, inp);
    else if (s.off === p.team) this.space(p, inp);
    else this.defend(p, inp);
    return inp;
  }
  /** 궁극기를 쓸 만한 때인지 */
  ripe(p: Player) {
    const s = this.s, c = s.carrier, id = p.c.id; if (!c || s.needClear || s.clock < 3) return false; const def = c.team !== p.team, near = dist(p, c) < 5;
    if (id === 'geonwoo' || id === 'taeo') return def && near && dist(c, HOOP) < 7.5;
    if (id === 'ihyeon') return s.foes(p).filter(f => dist(f, p) < 2.6).length > 1 || def && dist(p, c) < 1.6;
    if (id === 'haram' || id === 'baeksan') return !def;
    return c === p && (id !== 'jio' && id !== 'haeon' || dist(p, HOOP) > 5);
  }
  near(p: Player) { return Math.min(...this.s.foes(p).filter(f => !['fall', 'stumble'].includes(f.act.k) && !f.beat && !(f.act.k === 'block' && f.act.t > .3)).map(f => dist(f, p) / this.s.behind(p, f) / (p.edge > 0 ? EDGE : 1)), 9); }
  value(p: Player, gap: number) { const d = dist(p, HOOP); return shotChance(p.c, d, gap < .98 ? 'tight' : gap < HAND ? 'hand' : 'open', d < 2.6 ? 'good' : 'ok') * (d > ARC ? (this.s.rule.far ?? 3) * this.style[p.team].three : 2) * (d < 2.6 ? 1.05 : 1); }
  lane(a: Player, b: Player) { // 패스길에 가장 가까운 상대까지의 거리
    const dx = b.x - a.x, dz = b.z - a.z, n = dx * dx + dz * dz || 1;
    return Math.min(...this.s.foes(a).map(f => { const u = clamp(((f.x - a.x) * dx + (f.z - a.z) * dz) / n, .1, .92); return Math.hypot(a.x + dx * u - f.x, a.z + dz * u - f.z); }));
  }
  /** 더 가진 기술을 쓸 만한 때면 가끔 쓴다 */
  extra(p: Player, slot: Slot, inp: Input) { const m = MOVES[p.c.id][slot]; if (this.rand() < (m.rate ?? .03) * SKILL && this.s.ready(p, slot) && m.ai(this.s, p)) { inp.skill2 = true; return true; } return false; }
  attack(p: Player, inp: Input) {
    const s = this.s, m = this.mind[p.i], a = p.act, r = this.rand, st = this.style[p.team]; m.pt += DT;
    // 사람이 달라고 하면 하던 생각을 멈추고 준다. 패스길이 막혔을 때만 기다린다
    const me = s.p[this.human]; if (me && me.team === p.team && me.helpT > 0 && m.plan !== 'shot' && a.k !== 'shot' && a.k !== 'throw' && this.lane(p, me) > .7) { m.plan = 'none'; this.passTo(p, me, inp); return; }
    if ((m.plan === 'none' || m.plan === 'drive') && !s.needClear && this.extra(p, 'two', inp)) { m.plan = 'none'; m.think = .3; return; }
    if (m.plan === 'drive' && m.pt > .1 && !s.needClear) { const d = dist(p, HOOP), gap = this.near(p); if (d < 2.4 && gap > .9 || gap > 1.7 && m.pt > .3 && this.value(p, gap) > 1.1) { this.plan(p, 'shot', d < 2.6 ? 1 : RELEASE + (r() + r() - 1) * .17); return; } }
    if (m.plan === 'shot') {
      inp.shoot = m.pt < m.until || a.close;
      if (a.k !== 'shot' && m.pt > .1) { m.plan = 'none'; inp.shoot = false; }
      if (a.k === 'shot' && a.close && p.c.id === 'ideun' && !a.switched && a.t > .42 && s.foes(p).some(f => f.act.k === 'block' && dist(f, p) < 1.7)) inp.drive = r() < .3;
      return;
    }
    if (m.plan === 'fake') { inp.shoot = m.pt < .1; if (m.pt > .5) { m.plan = 'none'; m.think = 0; } return; }
    if (m.plan === 'drive') {
      inp.mx = m.dx; inp.mz = m.dz; inp.drive = m.pt < .05;
      if (m.pt > .27 && m.crosses > 0 && (a.k === 'drive' || a.k === 'cross')) { m.crosses--; const d = dist(p, HOOP) || 1, hx = (HOOP.x - p.x) / d, hz = (HOOP.z - p.z) / d, side = Math.sign(m.dx * hz - m.dz * hx) || 1; m.dx = hx * .5 - hz * side * .85; m.dz = hz * .5 + hx * side * .85; m.pt = 0; inp.drive = false; m.until = .4; }
      if (m.pt > m.until) { m.plan = 'none'; m.think = 0; } return;
    }
    if (s.needClear) { this.go(p, inp, p.x * .8, 9); if (this.near(p) < 1.3 && (m.think -= DT) < 0) { m.think = .7; const t = s.mates(p).find(q => dist(q, HOOP) > ARC && this.lane(p, q) > 1); if (t) this.passTo(p, t, inp); } return; }
    // 생각하는 사이에는 골대 쪽을 보며 천천히 움직인다
    const d = dist(p, HOOP), gap = this.near(p); this.go(p, inp, p.x * .97, Math.max(6, p.z - .4)); inp.mx *= .4; inp.mz *= .4;
    if ((m.think -= DT) > 0 || a.k !== 'none') return; m.think = .16 + r() * .24;
    const want = s.clock > 9 ? 1.33 : s.clock > 5 ? 1 : s.clock > 2.5 ? .75 : .2, own = this.value(p, gap);
    if (own > want || d < 1.9 && own > .7) {
      const wary = s.foes(p).some(f => f.y < .05 && dist(f, p) < 2 && f.act.k === 'none');
      if (wary && s.clock > 2 && r() < .38 * st.fake * (p.c.id === 'baroun' && p.pump < 2 ? 1.4 : 1)) this.plan(p, 'fake', 0); else this.plan(p, 'shot', d < 2.6 ? 1 : RELEASE + (r() + r() - 1) * .17 - (p.quickT > 0 ? .1 : 0)); return;
    }
    let best: Player | null = null, bv = own + .12;
    for (const q of s.mates(p)) { const ln = this.lane(p, q); let v = this.value(q, this.near(q)) - (ln < .75 ? .55 : ln < 1.2 ? .15 : 0); if (q.helpT > 0) v += .8; if (v > bv && dist(p, q) > 1.5) { bv = v; best = q; } }
    if (best && r() < .55) { this.passTo(p, best, inp); return; }
    if (p.cd <= 0 && gap < 2 && r() < .3 && p.c.skill !== 'stop' && (p.c.skill !== 'burst' || gap > 1) && (p.c.skill !== 'hook' || d < 4.5) && (p.c.skill !== 'high' || d < 8) && (p.c.skill !== 'seal' || d < 6)) { inp.skill = true; if (p.c.skill === 'hook') this.plan(p, 'shot', 1); else if (p.c.skill === 'high') this.plan(p, 'shot', RELEASE + (r() + r() - 1) * .17); else m.think = .3; return; }
    if (gap < 2 && r() < .2 * st.fake && d < 7.6) { this.plan(p, 'fake', 0); return; }
    if (p.stamina > 45 && p.driveCd <= 0 && r() < .6 * st.drive) {
      const hx = (HOOP.x - p.x) / d, hz = (HOOP.z - p.z) / d, side = r() < .5 ? 1 : -1; this.plan(p, 'drive', .42); m.dx = hx * .8 + hz * side * .6; m.dz = hz * .8 - hx * side * .6;
      m.crosses = gap < 2.4 ? (r() < p.c.handle * .5 ? 1 : 0) + (r() < p.c.handle * .35 ? 1 : 0) : 0;
    }
  }
  passTo(p: Player, q: Player, inp: Input) { const d = dist(p, q) || 1; inp.mx = (q.x - p.x) / d; inp.mz = (q.z - p.z) / d; inp.pass = true; }
  plan(p: Player, k: Mind['plan'], until: number) { const m = this.mind[p.i]; m.plan = k; m.pt = 0; m.until = until; m.crosses = 0; }
  space(p: Player, inp: Input) {
    const m = this.mind[p.i], c = this.s.carrier ?? this.s.p[this.s.ball.to]; m.plan = 'none'; m.think = Math.min(m.think, .15);
    if (this.s.ball.mode === 'pass' && this.s.ball.to === p.i) return;
    if (!this.s.needClear && this.extra(p, 'off', inp)) return;
    if (p.c.id === 'doha' && p.cdO <= 0 && c.team === p.team && !this.s.needClear) { // 공 가진 동료의 수비 옆에 벽을 세운다
      const f = this.s.foes(p).sort((x, y) => dist(x, c) - dist(y, c))[0]; if (dist(f, c) < 2 && dist(p, f) < 4) { if (dist(p, f) < 1.05) inp.skill2 = true; else this.go(p, inp, f.x, f.z, .2); return; }
    }
    if ((m.spotT -= DT) <= 0) {
      m.spotT = 1.6 + this.rand() * 2; const big = p.c.three < .8, mate = this.s.mates(p).find(q => q !== c);
      m.spot = SPOTS.map(q => ({ q, v: Math.min(4, dist(q, c)) + (mate ? Math.min(3.5, dist(q, mate)) : 0) + (big === dist(q, HOOP) < 4 ? 1.6 : 0) - dist(q, p) * .15 + this.rand() * 1.5 })).sort((x, y) => y.v - x.v)[0].q;
    }
    this.go(p, inp, m.spot.x, m.spot.z);
  }
  chase(p: Player, inp: Input) {
    const s = this.s, b = s.ball, m = this.mind[p.i]; m.plan = 'none'; const shot = b.mode === 'shot', drop = b.vy * b.vy + 19.6 * (b.y - 2.3), land = drop > 0 && b.y > 2 ? (b.vy + Math.sqrt(drop)) / 9.8 : .3; // 손이 닿는 높이로 내려올 때까지의 시간
    const tx = shot ? HOOP.x + (p.x > 0 ? .9 : -.9) : b.x + b.vx * land, tz = shot ? HOOP.z + 1.4 : b.z + b.vz * land, order = s.p.filter(q => q.team === p.team).sort((q, w) => dist(q, { x: tx, z: tz }) - dist(w, { x: tx, z: tz })).indexOf(p);
    if (order === 2 && (shot || dist(p, b) > 2.5)) { this.go(p, inp, clamp(p.x, -4, 4), 6.5); return; }
    if (order === 1 && dist(p, b) > 1.3) { const f = s.foes(p).sort((q, w) => dist(q, { x: tx, z: tz }) - dist(w, { x: tx, z: tz }))[1], d = dist(f, { x: tx, z: tz }) || 1; this.go(p, inp, f.x + (tx - f.x) / d * .95, f.z + (tz - f.z) / d * .95, .2); inp.hold = dist(p, f) < 1.1; return; } // 두 번째는 상대를 등지고 자리를 막는다
    this.go(p, inp, clamp(tx, -W, W), clamp(tz, .6, L), .2);
    if (!shot && b.y > 2.1 && b.y < 3.1 && b.vy < 1 && dist(p, b) < 1.1 && this.rand() < .2) inp.block = true;
  }
  defend(p: Player, inp: Input) {
    const s = this.s, m = this.mind[p.i], st = this.style[p.team], c = s.carrier ?? s.p[s.ball.to], man = s.p[this.mark[p.i]], r = this.rand; m.plan = 'none'; m.hold -= DT; if (this.extra(p, 'def', inp)) return;
    const toHoop = (q: { x: number; z: number }, g: number) => { const d = dist(q, HOOP) || 1, k = Math.min(1, g / d); return { x: q.x + (HOOP.x - q.x) * k, z: q.z + (HOOP.z - q.z) * k }; };
    const lead = s.mates(p).concat(p).find(q => this.mark[q.i] === c.i)!, sh = c.act.k === 'shot' || c.act.k === 'fake';
    const lost = lead !== p && (lead.beat || lead.missT < .7 || ['block', 'fall', 'stumble'].includes(lead.act.k) || dist(lead, c) > 2.6 && dist(c, HOOP) < 5), called = s.mates(p).some(q => q.helpT > 0);
    const helper = lead !== p && s.mates(lead).filter(q => q.i !== this.human).sort((q, w) => dist(q, c) - dist(w, c))[0] === p;
    m.lostT = lost ? m.lostT + DT : 0; // 동료가 뚫린 것을 알아채는 데 잠깐 걸린다
    if (helper && (m.lostT > HELP / st.help || called && dist(c, HOOP) < 7.5)) { // 두 번째로 막으러 간다
      const t = toHoop(c, called && !lost ? 1.5 : .95); this.go(p, inp, t.x, t.z, .25);
      if (c.act.k === 'shot' && dist(p, c) < 1.45 * p.c.reach) {
        if (m.seen !== this.shotNo[c.i]) { m.seen = this.shotNo[c.i]; m.jumpAt = (called ? .26 + r() * .14 : r() < .9 ? .3 + r() * .28 / st.help : 9) + st.react; }
        if (c.act.t > m.jumpAt + (c.act.switched ? c.act.end - RELEASE : 0)) inp.block = true;
      } return;
    }
    if (man === c) {
      const d = dist(p, c), t = toHoop(c, dist(c, HOOP) > 8 ? 1.9 : GAP); this.go(p, inp, t.x + c.vx * .1, t.z + c.vz * .1, .3);
      if (m.hold < -.6 && d < 2.1 && r() < .02) m.hold = .5 + r() * .6; inp.hold = m.hold > 0 && d < 2.1;
      if (sh && d < 1.9) {
        if (m.seen !== this.shotNo[c.i]) { // 슛 동작을 처음 봤다: 속아서 바로 뛸지, 발이 뜨는 것을 보고 뛸지
          m.seen = this.shotNo[c.i]; const bite = clamp((.62 - this.fakeRate[c.team] * .85) * st.bite, .08, .75); m.jumpAt = r() < bite ? .1 + r() * .12 : r() < LEAP ? .22 + r() * .38 + st.react : 9;
        }
        if (c.act.t > m.jumpAt && (c.act.k === 'shot' || c.act.t < .28)) inp.block = true;
      } else if (d < 1.35 && r() < (c.heat > 1 || c.act.k === 'flub' ? 1.6 : .22) * st.steal * DT) inp.steal = true;
      return;
    }
    // 공 없는 상대: 공과 골대 쪽으로 조금 당겨 선다. 동료가 도우러 갔으면 더 위험한 쪽을 맡는다
    let q = man; const helping = lead !== p && !helper && (called || lead.missT < .7); if (helping) q = s.mates(c).sort((x, y) => dist(x, HOOP) - dist(y, HOOP))[0];
    const t = toHoop(q, 1.3), k = helping ? .3 : .16; this.go(p, inp, t.x + (c.x - t.x) * k, t.z + (c.z - t.z) * k);
  }
}
/** 사람 없이 한 경기 */
export function autoPlay(sim: Sim, seed: number, each?: (s: Sim) => void, style?: [Style, Style]) { const ai = new Ai(sim, seed, -1, style); let n = 0; while (sim.phase !== 'over' && n++ < 60 * 600) { ai.observe(); const inp = sim.p.map(p => ai.input(p.i)); sim.step(inp); each?.(sim); } return n; }
