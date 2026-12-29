import { ANK, AST, BLK, DUNK, DUO, PTS, REB, STL, THREE, total, type Save } from './save.ts';
import { PLACES } from './modes.ts';

/** 과제. at 은 [지금, 채워야 할 수] */
export interface Goal { id: string; name: string; tip: string; at: (s: Save) => [number, number] }
const sum = (id: string, name: string, tip: string, i: number, n: number): Goal => ({ id, name, tip, at: s => [total(s, i), n] }), one = (id: string, name: string, tip: string, i: number, n: number): Goal => ({ id, name, tip, at: s => [s.best[i], n] });
const played = (s: Save) => Object.values(s.stat).filter(v => v[1]).length;
export const GOALS: Goal[] = [
  { id: 'learn', name: '몸풀기', tip: '배우기를 끝낸다', at: s => [+s.done.includes('learn'), 1] }, { id: 'w1', name: '첫 승', tip: '한 번 이긴다', at: s => [s.win, 1] }, { id: 'w10', name: '이름이 알려지다', tip: '열 번 이긴다', at: s => [s.win, 10] }, { id: 'w40', name: '옥상의 단골', tip: '마흔 번 이긴다', at: s => [s.win, 40] }, { id: 'run3', name: '기세', tip: '세 번 이어 이긴다', at: s => [s.maxRun, 3] }, { id: 'run7', name: '멈출 수 없다', tip: '일곱 번 이어 이긴다', at: s => [s.maxRun, 7] },
  { id: 'dojo3', name: '문을 두드리다', tip: '도장 세 팀을 깬다', at: s => [s.step, 3] }, { id: 'dojo8', name: '옥상 주인', tip: '도장 여덟 팀을 모두 깬다', at: s => [s.step, 8] }, { id: 'night', name: '밤의 주인', tip: '밤의 도장까지 모두 깬다', at: s => [s.step, 16] },
  { id: 'cup1', name: '첫 우승컵', tip: '옥상컵에서 우승한다', at: s => [s.cups, 1] }, { id: 'cup5', name: '우승컵 다섯', tip: '옥상컵에서 다섯 번 우승한다', at: s => [s.cups, 5] }, { id: 'day1', name: '오늘도 옥상', tip: '오늘의 한 판을 이긴다', at: s => [s.days, 1] }, { id: 'day7', name: '일곱 날', tip: '오늘의 한 판을 일곱 날 이긴다', at: s => [s.days, 7] },
  { id: 'shoot15', name: '손끝이 뜨겁다', tip: '슛 대결에서 15점', at: s => [s.shoot, 15] }, { id: 'shoot24', name: '눈 감고도', tip: '슛 대결에서 24점', at: s => [s.shoot, 24] }, { id: 'hard5', name: '일부러 어렵게', tip: '어려움에서 다섯 번 이긴다', at: s => [s.hard, 5] }, { id: 'back', name: '뒤집었다', tip: '6점 넘게 뒤지다가 이긴다', at: s => [s.back, 1] },
  { id: 'cast6', name: '여섯 얼굴', tip: '선수 여섯 명으로 이긴다', at: s => [played(s), 6] }, { id: 'cast12', name: '모두의 옥상', tip: '열두 명 모두로 이긴다', at: s => [played(s), 12] },
  one('p15', '혼자 열다섯', '한 경기에 15점을 넣는다', PTS, 15), sum('p300', '삼백 점', '모두 합쳐 300점', PTS, 300), sum('b10', '손바닥', '블록 열 번', BLK, 10), one('b4', '들어올 테면', '한 경기에 블록 네 번', BLK, 4), sum('duo10', '둘이서 막는다', '협력 블록 열 번', DUO, 10), sum('ank10', '발목 조심', '열 번 휘청이게 하거나 넘어뜨린다', ANK, 10), one('ank4', '춤추는 드리블', '한 경기에 네 번 흔든다', ANK, 4),
  sum('st15', '도둑고양이', '스틸 열다섯 번', STL, 15), sum('as30', '눈이 넷', '도움 서른 번', AST, 30), sum('re40', '떨어지는 것은 내 것', '리바운드 마흔 번', REB, 40), sum('t30', '선 밖의 사람', '3점 서른 개', THREE, 30), sum('d15', '림이 운다', '덩크 열다섯 개', DUNK, 15),
];
export const met = (s: Save) => GOALS.filter(g => { const [a, b] = g.at(s); return a >= b; });
/** 새로 이룬 과제를 적어 두고 돌려준다. 한 번 이룬 것은 기록이 바뀌어도 남는다 */
export function claim(s: Save) { const n = met(s).filter(g => g.id !== 'learn' && !s.done.includes(g.id)); s.done.push(...n.map(g => g.id)); return n; }
export const count = (s: Save) => GOALS.filter(g => s.done.includes(g.id)).length;

/** 과제를 need 개 이루면 열린다. 공: 바탕, 줄. 유니폼: 윗옷, 바지, 번호 */
export const BALLS = [{ name: '옥상 공', need: 0, c: ['#f07a28', '#3a1a22'] }, { name: '바다', need: 2, c: ['#2f7fd1', '#f6efe0'] }, { name: '딸기 우유', need: 6, c: ['#ff8fb4', '#7a2440'] }, { name: '풀밭', need: 10, c: ['#63b34e', '#1d3a22'] }, { name: '한밤중', need: 16, c: ['#2b2450', '#ffd93b'] }, { name: '금빛', need: 24, c: ['#f2bd2e', '#5a3208'] }];
export const KITS = [{ name: '우리 옷', need: 0, c: [0xfdf3dc, 0x1fa79a, 0x1b7f74] }, { name: '해바라기', need: 3, c: [0xffd23f, 0x3b3f6b, 0x3b3f6b] }, { name: '하늘', need: 7, c: [0x8fd3ff, 0xffffff, 0x1f5a96] }, { name: '포도', need: 12, c: [0x7a55d1, 0xf6efe0, 0xffe27a] }, { name: '민트 초코', need: 18, c: [0xa5e8d0, 0x5a3a2c, 0x5a3a2c] }, { name: '옥상 주인', need: 26, c: [0xe2ab22, 0x201a33, 0x201a33] }];
/** 과제 수 n 에서 막 열린 것들의 이름 */
export const opened = (from: number, to: number) => [...BALLS.map(b => ({ ...b, k: '공' })), ...KITS.map(b => ({ ...b, k: '유니폼' })), ...PLACES.map(b => ({ ...b, k: '장소' }))].filter(v => v.need > from && v.need <= to).map(v => `${v.k} ${v.name}`);
