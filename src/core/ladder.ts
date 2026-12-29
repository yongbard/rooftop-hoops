import { PLAIN, type Style } from './ai.ts';
import { CHARS } from './chars.ts';

/** 도장 깨기 상대. who 는 주전 셋과 겹칠 때 나올 후보 하나, k 는 세기 */
export interface Team { name: string; habit: string; who: string[]; k: number; style: Style }
const T = (name: string, habit: string, who: string, k: number, s: Partial<Style>): Team => ({ name, habit, who: who.split(' '), k, style: { ...PLAIN, ...s } });
export const LADDER: Team[] = [
  T('빨래 걷는 날', '몸풀기 상대. 반응이 느리고 페이크에 잘 뜁니다.', 'haram doha baeksan jio', .76, { bite: 1.7, react: .15, help: .5, drive: .8 }),
  T('심야 배달', '쉬지 않고 파고듭니다. 버티기로 길을 막으세요.', 'seoyoon taeo ideun haram', 0.89, { drive: 1.6, three: .8, react: .06 }),
  T('분식집 삼총사', '틈만 나면 밖에서 쏩니다. 떨어지지 마세요.', 'jio haram haeon baroun', 0.93, { three: 1.25, drive: .8, react: .04 }),
  T('공사장 점심시간', '골밑이 단단하고 리바운드가 셉니다. 밖에서 쏘세요.', 'doha ihyeon baeksan geonwoo', 1.0, { three: .7, drive: 1.2, react: .02 }),
  T('거짓말 동호회', '슛의 절반은 페이크입니다. 참았다가 뛰세요.', 'baroun ideun haeon seoyoon', 1.01, { fake: 2.2 }),
  T('골목 그물', '패스길과 손을 노립니다. 공을 오래 끌지 마세요.', 'seoyoon taeo ihyeon jio', 0.95, { steal: 2.6, help: 1.5 }),
  T('야간반', '페이크에 거의 안 속고 둘이서 막습니다. 패스로 푸세요.', 'haram baroun geonwoo doha', 1.09, { bite: .45, help: 2 }),
  T('옥상 주인', '다 잘합니다. 지금까지 배운 것을 모두 쓰세요.', 'mujin ideun geonwoo haeon', 1.15, { bite: .6, help: 2, fake: 1.4, steal: 1.4 }),
];
/** 사용자가 고른 선수와 겹치면 후보로 바꾼다 */
export const lineup = (t: Team, mine: string | string[]) => { const used = [mine].flat(), l = t.who.slice(0, 3); l.forEach((id, i) => { if (used.includes(id)) l[i] = [t.who[3], ...CHARS.map(c => c.id)].find(v => !used.includes(v) && !l.includes(v))!; }); return l.map(id => CHARS.findIndex(c => c.id === id)); };
/** 도장 n 번째 상대. 여덟을 넘으면 밤의 도장: 같은 팀이 더 세고 덜 속는다 */
export const dojo = (n: number): Team => { const t = LADDER[n % LADDER.length]; return n < LADDER.length ? t : { ...t, k: t.k + .12 + (n - LADDER.length) * .004, style: { ...t.style, bite: t.style.bite * .7, help: t.style.help * 1.3, react: t.style.react * .5 } }; };
