import { HOOP, dist, type Player, type Sim } from './sim.ts';

/** 선수마다 하나씩 더 가진 기술: two 공격 두 번째, off 공 없을 때, def 수비. 이름, 설명, 쓸 수 있는 때, 하는 일, AI 가 쓰는 때를 여기 모은다 */
export interface Move { name: string; tip: string; cd: number; can?: (s: Sim, p: Player) => boolean; run: (s: Sim, p: Player, x: number, z: number) => void; ai: (s: Sim, p: Player) => boolean; rate?: number }
export type Slot = 'two' | 'off' | 'def';
const hoop = (p: Player) => dist(p, HOOP), driving = (_: Sim, p: Player) => p.act.k === 'drive' || p.act.k === 'cross';
const near = (s: Sim, p: Player, r: number) => s.foes(p).filter(f => dist(f, p) < r), to = (a: { x: number; z: number }, b: { x: number; z: number }) => { const d = dist(a, b) || 1; return [(b.x - a.x) / d, (b.z - a.z) / d] as const; };
/** 골대에 가장 가까운 동료 */
const inside = (s: Sim, p: Player) => s.mates(p).sort((a, b) => hoop(a) - hoop(b))[0];
const free = (s: Sim, p: Player) => !s.needClear && near(s, p, 1).length === 0;
/** 버티지 않는 가까운 수비가 속아서 뛴다 */
const bite = (s: Sim, p: Player, r: number, odds: number) => { for (const d of near(s, p, r)) if (!d.hold && d.act.k === 'none' && !s.using(d, 'def', 'baroun') && s.rand() < odds) { s.begin(d, 'block', 1); d.beat = true; s.events.push({ k: 'jump', by: d.i }); } };
const buff = (slot: 'off' | 'def', sec: number) => (_: Sim, p: Player) => { p[slot === 'off' ? 'offT' : 'defT'] = sec; };
const guard = (r: number) => (s: Sim, p: Player) => !!s.carrier && dist(p, s.carrier) < r;

export const MOVES: Record<string, Record<Slot, Move>> = {
  seoyoon: {
    two: { name: '되감기', tip: '돌파하던 길을 그대로 되돌아 나온다. 따라 달리던 수비일수록 크게 흔들린다', cd: 4, can: driving, run: (s, p) => { const { dx, dz } = p.act; s.begin(p, 'cross', .34, -dx, -dz); s.events.push({ k: 'cross', by: p.i }); for (const d of near(s, p, 2.6)) s.hurt(d, p, (Math.hypot(d.vx, d.vz) > 1.5 ? 48 : 20) * p.c.handle); }, ai: (s, p) => near(s, p, 2).length > 0 },
    off: { name: '뒷길', tip: '골대 쪽으로 확 뛰어든다. 붙어 있던 수비가 흔들린다', cd: 5, run: (s, p) => { s.begin(p, 'dash', .45, ...to(p, HOOP)); for (const d of near(s, p, 1.7)) s.hurt(d, p, 30); }, ai: (s, p) => hoop(p) > 4 && near(s, p, 1.7).length > 0 },
    def: { name: '따라붙기', tip: '1.6초 동안 18% 빨라져 놓친 상대를 따라잡는다', cd: 6, run: buff('def', 1.6), ai: (s, p) => !!s.carrier && hoop(s.carrier) < hoop(p) },
  },
  mujin: {
    two: { name: '엇박 슛', tip: '한 박자 빠르게 쏜다. 두 번 넘게 이은 뒤라면 방해도 덜 받는다', cd: 3, can: s => !s.needClear, run: (s, p) => { const l = s.link(p); if (l === false) return; s.shoot(p, true, { firm: true, ease: p.chain >= 2 }); }, ai: (s, p) => hoop(p) < 7.4 && near(s, p, 1.3).length === 0, rate: .1 },
    off: { name: '박자 받기', tip: '1.8초 안에 패스를 받으면 이음 한 번을 한 것으로 치고, 슛도 빨라진다', cd: 6, run: buff('off', 1.8), ai: () => true },
    def: { name: '박자 뺏기', tip: '상대가 돌파를 막 시작한 순간에 누르면 멈춰 세운다. 틀리면 내가 굳는다', cd: 5, can: guard(2.4), run: (s, p) => { const c = s.carrier!; if (['drive', 'cross', 'spin', 'power', 'euro'].includes(c.act.k) && c.act.t < .22) { s.begin(c, 'stumble', .5); s.charge(p, 10); } else { s.begin(p, 'flub', .4); s.events.push({ k: 'flub', by: p.i }); } }, ai: (s, p) => ['drive', 'cross'].includes(s.carrier!.act.k) && s.carrier!.act.t < .2 && dist(p, s.carrier!) < 2.2, rate: .06 },
  },
  jio: {
    two: { name: '옆걸음 슛', tip: '막대를 민 쪽으로 옆걸음한 뒤 바로 빠르게 쏜다', cd: 5, can: s => !s.needClear, run: (s, p, x, z) => { const [hx, hz] = to(p, HOOP), k = x * hz - z * hx < 0 ? -1 : 1; s.begin(p, 'slide', .26, hz * k, -hx * k, q => q.shoot(p, true, { firm: true })); }, ai: (s, p) => hoop(p) < 7.6 && near(s, p, 1.6).length > 0 },
    off: { name: '빈자리', tip: '사람들 사이를 스쳐 빠르게 빠져나간다', cd: 5, run: (s, p, x, z) => { const f = near(s, p, 9).sort((a, b) => dist(a, p) - dist(b, p))[0], [ax, az] = Math.hypot(x, z) > .25 ? to({ x: 0, z: 0 }, { x, z }) : f ? to(f, p) : [0, 1]; s.begin(p, 'dash', .5, ax, az); p.act.ghost = true; }, ai: (s, p) => hoop(p) > 5 && near(s, p, 1.4).length > 0 },
    def: { name: '손 뻗기', tip: '1.8초 동안 슛을 방해하는 거리가 30% 늘어난다', cd: 6, run: buff('def', 1.8), ai: guard(2.6) },
  },
  ideun: {
    two: { name: '꺾어 딛기', tip: '돌파하다가 옆으로 한 걸음, 골대로 한 걸음. 수비를 지나쳐 골밑이면 바로 올라간다', cd: 5, can: driving, run: (s, p) => { const [hx, hz] = to(p, HOOP), k = p.act.dx * hz - p.act.dz * hx < 0 ? 1 : -1; s.begin(p, 'euro', .5, hz * k, -hx * k, q => { if (!q.needClear && hoop(p) < 3.6) q.shoot(p, false, { firm: true }, true); }); p.act.ghost = true; }, ai: (s, p) => hoop(p) < 5.6 && near(s, p, 1.8).length > 0 },
    off: { name: '받아 날기', tip: '1.6초 안에 골대 가까이에서 패스를 받으면 그대로 날아올라 넣는다', cd: 6, run: (_, p) => { p.offT = p.helpT = 1.6; }, ai: (s, p) => hoop(p) < 3.8 && free(s, p) },
    def: { name: '뒤따라 막기', tip: '공 가진 상대에게 몸을 날리며 뛴다. 뚫린 뒤에도 뒤에서 막을 수 있다', cd: 5, can: guard(4.5), run: (s, p) => { s.begin(p, 'block', 1, ...to(p, s.carrier!)); p.beat = false; s.events.push({ k: 'jump', by: p.i }); }, ai: (s, p) => s.carrier!.act.k === 'shot' && s.carrier!.act.t > .3 && dist(p, s.carrier!) > 1.3 && dist(p, s.carrier!) < 3, rate: .1 },
  },
  ihyeon: {
    two: { name: '내려찍기', tip: '골대 4미터 안에서 뛰어올라 내려찍는다. 완벽한 때가 아닌 블록은 튕겨 낸다', cd: 7, can: (s, p) => !s.needClear && hoop(p) < 4, run: (s, p) => s.shoot(p, false, { firm: true, slam: true, fly: 4.5 }, true), ai: () => true },
    off: { name: '튄 공 먼저', tip: '4초 동안 튄 공을 30% 더 멀리서 잡는다', cd: 8, run: buff('off', 4), ai: (s, p) => hoop(p) < 5 },
    def: { name: '두 손 벽', tip: '두 손을 들고 뛴다. 막히는 때가 훨씬 넓지만 공을 잡지는 못한다', cd: 5, run: (s, p) => { s.begin(p, 'block', 1); p.act.wide = true; p.beat = false; s.events.push({ k: 'jump', by: p.i }); }, ai: (s, p) => !!s.carrier && s.carrier.act.k === 'shot' && s.carrier.act.t > .25 && dist(p, s.carrier) < 1.4, rate: .1 },
  },
  geonwoo: {
    two: { name: '골밑 눈속임', tip: '골대 4.5미터 안에서 쏘는 척하고 한 걸음 파고든다. 이어 쏘는 골밑 슛은 방해를 덜 받는다', cd: 5, can: (s, p) => !s.needClear && hoop(p) < 4.5, run: (s, p) => { s.events.push({ k: 'fake', by: p.i }); bite(s, p, 2, .45); s.begin(p, 'fake', .34, 0, 0, q => { q.begin(p, 'power', .28, ...to(p, HOOP)); p.sealT = 1.2; }); }, ai: (s, p) => near(s, p, 1.7).length > 0 },
    off: { name: '자리 잡기', tip: '1.8초 동안 밀리지 않고, 그 사이 패스를 받으면 골밑 슛이 방해를 덜 받는다', cd: 6, run: buff('off', 1.8), ai: (s, p) => hoop(p) < 4.2 },
    def: { name: '문 닫기', tip: '2초 동안 내 옆 2.2미터 안의 골밑 슛은 모두 바짝 막힌 슛이 된다', cd: 8, run: buff('def', 2), ai: (s, p) => !!s.carrier && hoop(p) < 3.2 && hoop(s.carrier) < 4 },
  },
  haram: {
    two: { name: '높이 띄우기', tip: '골대에 가장 가까운 동료에게 높이 띄운다. 골밑에서 받으면 바로 넣으러 올라간다', cd: 6, can: (s, p) => !s.needClear && hoop(inside(s, p)) < 4.5, run: (s, p) => s.pass(p, 0, 0, inside(s, p), 'lob'), ai: (s, p) => { const m = inside(s, p); return hoop(m) < 3.2 && near(s, m, 1.5).length === 0; }, rate: .015 },
    off: { name: '되돌려 주기', tip: '공을 달라고 한다. 받은 뒤 1.5초 동안 내 패스는 끊기지 않는다', cd: 5, run: (_, p) => { p.offT = p.helpT = 1.8; }, ai: (s, p) => free(s, p) },
    def: { name: '짚어 주기', tip: '2초 동안 수비하는 동료들이 12% 빨라진다', cd: 7, run: buff('def', 2), ai: s => !!s.carrier && hoop(s.carrier) < 7 },
  },
  baroun: {
    two: { name: '슛인 척', tip: '쏘는 척하다 가장 비어 있는 동료에게 준다. 버티지 않는 수비는 절반쯤 뛰고, 뛴 수비는 이 패스를 끊지 못한다', cd: 5, run: (s, p, x, z) => { s.events.push({ k: 'fake', by: p.i }); bite(s, p, 2.3, .5); s.pass(p, x, z); s.ball.tried = s.foes(p).filter(f => f.act.k === 'block').map(f => f.i); }, ai: (s, p) => near(s, p, 1.5).length > 0 && s.mates(p).some(m => near(s, m, 1.8).length === 0 && hoop(m) < 7.8), rate: .01 },
    off: { name: '가짜 달리기', tip: '뛰쳐나가는 척해서 붙어 있는 수비를 흔든다', cd: 4, run: (s, p) => { s.begin(p, 'hes', .25); for (const d of near(s, p, 2)) s.hurt(d, p, 45); }, ai: (s, p) => near(s, p, 1.8).length > 0 },
    def: { name: '안 속아', tip: '중심을 되찾고, 1.6초 동안 페이크와 방향 전환에 거의 안 흔들린다', cd: 6, run: (_, p) => { p.balance = 100; p.defT = 1.6; }, ai: (s, p) => p.balance < 60 && guard(2.5)(s, p) },
  },
  taeo: {
    two: { name: '급정지 슛', tip: '돌파하다 뚝 멈춰 쏜다. 달려오던 수비는 지나쳐 버려 방해하지 못한다', cd: 5, can: (s, p) => !s.needClear && driving(s, p), run: (s, p) => { p.vx = p.vz = 0; for (const d of near(s, p, 2.6)) if (Math.hypot(d.vx, d.vz) > 2.5 && !d.hold) d.missT = 0; s.begin(p, 'none', 0); s.shoot(p, true, { firm: true }); }, ai: (s, p) => hoop(p) < 7 && near(s, p, 2.4).some(d => Math.hypot(d.vx, d.vz) > 2.5) },
    off: { name: '그늘로 뛰기', tip: '1.6초 동안 10% 빨라지고, 나에게 오는 패스는 끊기지 않는다', cd: 6, run: (_, p) => { p.offT = p.helpT = 1.6; }, ai: (s, p) => free(s, p) },
    def: { name: '길 끊기', tip: '1.6초 동안 패스를 가로채는 거리와 확률이 크게 는다', cd: 7, run: buff('def', 1.6), ai: (s, p) => !!s.carrier && dist(p, s.carrier) > 2 },
  },
  doha: {
    two: { name: '찔러 주기', tip: '골대에 가장 가까운 동료에게 끊기지 않게 찔러 준다. 받은 동료의 골밑 슛은 방해를 덜 받는다', cd: 5, run: (s, p) => s.pass(p, 0, 0, inside(s, p), 'feed'), ai: (s, p) => !s.needClear && hoop(inside(s, p)) < 3.6 },
    off: { name: '벽 세우기', tip: '그 자리에 벽을 세운다. 달려와 부딪힌 수비는 멈칫한다', cd: 3, run: (s, p) => { s.begin(p, 'screen', 1.3); s.events.push({ k: 'screen', by: p.i }); }, ai: () => false },
    def: { name: '몸으로 막기', tip: '0.8초 동안 몸으로 길을 막는다. 돌파로 들이받은 상대가 멈춰 선다', cd: 5, can: guard(3), run: (s, p) => { s.begin(p, 'screen', .8); p.defT = .8; }, ai: (s, p) => dist(p, s.carrier!) < 1.7 && ['drive', 'cross'].includes(s.carrier!.act.k), rate: .08 },
  },
  baeksan: {
    two: { name: '두 손 꽂기', tip: '골대 2.8미터 안에서 붙은 수비를 밀어내고 두 손으로 넣는다. 버티던 수비는 안 밀린다', cd: 7, can: (s, p) => !s.needClear && hoop(p) < 2.8, run: (s, p) => { for (const d of near(s, p, 1.6)) if (!d.hold && d.y < .05 && d.act.k !== 'fall') s.begin(d, 'stumble', .45); s.begin(p, 'power', .2, ...to(p, HOOP), q => q.shoot(p, false, { firm: true }, true)); }, ai: () => true },
    off: { name: '버팀목', tip: '2.5초 동안 아무도 밀지 못하고, 튄 공을 20% 더 멀리서 잡는다', cd: 7, run: buff('off', 2.5), ai: (s, p) => hoop(p) < 4.5 },
    def: { name: '숨 막기', tip: '1.6초 동안 내 옆 1.8미터 안의 상대가 30% 느려진다', cd: 7, run: buff('def', 1.6), ai: guard(2) },
  },
  haeon: {
    two: { name: '기울여 쏘기', tip: '뒤로 물러나며 쏜다. 방해를 덜 받지만 정확도가 조금 떨어진다. 3점선 안에서만 쓴다', cd: 6, can: (s, p) => !s.needClear && hoop(p) < 6.6, run: (s, p) => s.shoot(p, false, { firm: true, ease: true, back: 2, luck: .9 }, false), ai: (s, p) => near(s, p, 1.6).length > 0 },
    off: { name: '치고 빠지기', tip: '잠깐 벽을 세웠다가 밖으로 빠진다. 그때 패스를 받으면 슛이 빨라진다', cd: 6, run: (s, p) => { s.begin(p, 'screen', .55, 0, 0, q => { const [x, z] = to(HOOP, p); q.begin(p, 'dash', .45, x, z); p.offT = 1.8; }); s.events.push({ k: 'screen', by: p.i }); }, ai: (s, p) => hoop(p) < 6 && !!s.carrier && dist(p, s.carrier) < 4 },
    def: { name: '긴 팔', tip: '보통보다 훨씬 먼 2.2미터에서 공을 쳐 낸다', cd: 5, can: guard(4), run: (s, p) => { s.begin(p, 'steal', .4); p.act.long = true; }, ai: (s, p) => dist(p, s.carrier!) < 2 && s.carrier!.act.k === 'cross', rate: .05 },
  },
};
