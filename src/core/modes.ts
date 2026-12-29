import { LADDER } from './ladder.ts';
import { CHARS } from './chars.ts';
import { rng } from './sim.ts';

/** 특별 규칙. 적지 않은 것은 보통 경기와 같다. far 는 3점선 밖 점수, slip 은 중심이 깎이는 정도 */
export interface Rule { name: string; tip: string; target?: number; clock?: number; far?: number; charge?: number; slip?: number; lead?: [number, number] }
export const RULES: Rule[] = [
  { name: '보통', tip: '3분 경기' },
  { name: '먼저 11점', tip: '시계 없이 11점을 먼저 넣으면 끝', target: 11 },
  { name: '먼 곳 잔치', tip: '3점선 밖에서 넣으면 4점', far: 4 },
  { name: '골밑 싸움', tip: '어디서 넣어도 2점', far: 2 },
  { name: '빠른 손', tip: '공격 시간이 7초', clock: 7 },
  { name: '불붙은 날', tip: '궁극기가 세 배로 빨리 참', charge: 3 },
  { name: '미끄러운 바닥', tip: '중심이 훨씬 잘 무너짐', slip: 1.7 },
  { name: '뒤집기', tip: '0 대 6 으로 뒤진 채 시작', lead: [0, 6] },
];
export const PLACES = [{ name: '노을 옥상', tip: '해가 지고 밤이 된다', need: 0 }, { name: '비 오는 밤', tip: '젖은 바닥에 불빛이 비친다', need: 4 }, { name: '첫눈', tip: '옥상에 눈이 쌓인다', need: 9 }, { name: '맑은 아침', tip: '아무도 없는 이른 코트', need: 15 }];
/** 세기: k 는 상대 능력, react 는 반응이 늦는 정도, bite 는 페이크에 속는 정도 */
export const LEVELS = [{ name: '쉬움', k: .86, react: .1, bite: 1.35 }, { name: '보통', k: 1, react: 0, bite: 1 }, { name: '어려움', k: 1.1, react: -.03, bite: .75 }];
export const LENGTHS = [120, 180, 300];

const shuffled = <V>(a: V[], r: () => number) => { const o = [...a]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
/** 옥상컵 대진. 0 번이 내 팀, 나머지는 도장 팀 번호(1 부터). rounds[n] 은 n 번째 경기에 남은 팀. 같은 씨앗이면 늘 같다 */
export function bracket(seed: number) {
  const r = rng(seed), rounds = [[0, ...shuffled(LADDER.map((_, i) => i + 1), r).slice(0, 7)]];
  while (rounds.at(-1)!.length > 1) { const l = rounds.at(-1)!, n: number[] = []; for (let i = 0; i < l.length; i += 2) { const [a, b] = [l[i], l[i + 1]]; n.push(a === 0 ? 0 : r() < LADDER[a - 1].k ** 4 / (LADDER[a - 1].k ** 4 + LADDER[b - 1].k ** 4) ? a : b); } rounds.push(n); }
  return rounds;
}
/** 옥상컵 상대의 세기. 팀 버릇은 그대로 두고 올라갈수록 세진다 */
export const CUP_K = [.94, 1.04, 1.14];

/** 날짜(2026-12-29)마다 정해지는 경기 */
export function today(day: string) {
  let h = 7; for (const c of day) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; const r = rng(h), team = shuffled(CHARS.map((_, i) => i), r).slice(0, 3);
  return { team, foe: Math.floor(r() * LADDER.length), rule: 1 + Math.floor(r() * (RULES.length - 1)), place: Math.floor(r() * PLACES.length) };
}
export const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
