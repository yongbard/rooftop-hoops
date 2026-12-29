export type Skill = 'hes' | 'stop' | 'stepback' | 'spin' | 'power' | 'hook' | 'look' | 'pump' | 'burst' | 'give' | 'seal' | 'high';
export interface Char {
  id: string; name: string; pos: string; tag: string; hard: string; skill: Skill; skillName: string; tip: string;
  spd: number; mid: number; three: number; close: number; handle: number; steal: number; reach: number; board: number; power: number;
  height: number; color: number; hair: number; skin: number; girl?: boolean;
  /** 궁극기: 이름, 설명, 지속 시간(초) */
  ult: string; ultTip: string; ultDur: number; charge?: number;
}
export const CHARS: Char[] = [
  { id: 'seoyoon', name: '한서윤', pos: 'PG', tag: '좌우로 흔들어 넘어뜨린다', hard: '보통', skill: 'hes', skillName: '멈칫', tip: '멈칫한 직후의 방향 전환은 훨씬 크게 흔듭니다.', spd: 1.1, mid: 1.06, three: 1.0, close: 1.07, handle: 1.35, steal: 1.1, reach: 0.95, board: .8, power: .8, height: 1.74, color: 0xff5a4f, hair: 0x2b1b2e, skin: 0xf0c3a0, girl: true, ult: '골목 바람', ultTip: '돌파와 방향 전환이 지치지 않고 훨씬 크게 흔듭니다.', ultDur: 6 },
  { id: 'mujin', name: '도무진', pos: 'PG', tag: '동작을 끊고 다음 동작으로 잇는다', hard: '매우 어려움', skill: 'stop', skillName: '끊기', tip: '돌파나 페이크가 끝나는 순간(발밑 고리가 빛날 때) 다음 버튼을 누르면 세 번까지 이어집니다.', spd: 1.07, mid: 1.15, three: 1.05, close: 1.13, handle: 1.05, steal: 1, reach: 1.03, board: .85, power: .95, height: 1.8, color: 0x7b5cff, hair: 0xe8e3f5, skin: 0xc98d64, ult: '끝없는 박자', ultTip: '잇는 박자가 넉넉해지고, 놓쳐도 굳지 않고, 횟수 제한이 없어집니다.', ultDur: 7 },
  { id: 'jio', name: '유지오', pos: 'SG', tag: '받자마자 쏘는 3점', hard: '쉬움', skill: 'stepback', skillName: '물러서기', tip: '물러선 직후나 패스를 받은 직후에는 슛이 빨라집니다.', spd: 1, mid: 1.04, three: 1.08, close: 0.91, handle: .92, steal: .9, reach: .93, board: .8, power: .8, height: 1.83, color: 0x22b8a7, hair: 0xc8722c, skin: 0xf3cfae, ult: '노을 세 방', ultTip: '밖에서 쏘는 슛이 빨라지고 방해를 덜 받습니다.', ultDur: 8 },
  { id: 'ideun', name: '서이든', pos: 'SF', tag: '공중에서 손을 바꿔 피한다', hard: '보통', skill: 'spin', skillName: '회전', tip: '골밑 슛으로 뛴 뒤 돌파를 누르면 손을 바꿔 첫 블록을 피합니다.', spd: 1.02, mid: 0.93, three: .9, close: 1.0, handle: 1.02, steal: 1, reach: 0.98, board: .95, power: 1, height: 1.89, color: 0x3d8bff, hair: 0x1d2433, skin: 0x9a6242, ult: '두 번째 하늘', ultTip: '멀리서도 골밑 슛으로 날아오르고 손을 두 번 바꿉니다.', ultDur: 8 },
  { id: 'ihyeon', name: '강이현', pos: 'PF', tag: '헛뛰어도 바로 다시 뛴다', hard: '보통', skill: 'power', skillName: '밀고 가기', tip: '착지하자마자 블록을 또 누를 수 있습니다. 리바운드에도 강합니다.', spd: 0.98, mid: .88, three: .72, close: 1.06, handle: .84, steal: .85, reach: 1.0, board: 1.16, power: 1.25, height: 1.95, color: 0xffb21f, hair: 0x2f7a5c, skin: 0xe5b089, ult: '옥상 울림', ultTip: '땅을 울려 가까운 상대의 중심을 무너뜨리고, 잠시 리바운드를 독차지합니다.', ultDur: 6 },
  { id: 'geonwoo', name: '마건우', pos: 'C', tag: '참았다가 막고, 공까지 잡는다', hard: '어려움', skill: 'hook', skillName: '훅슛', tip: '완벽한 때에 뛰면 막은 공을 바로 잡습니다. 버티면 거의 안 속습니다.', spd: .88, mid: .9, three: .66, close: 0.92, handle: .74, steal: .8, reach: 1.03, board: 1.02, power: 1.35, height: 2.05, color: 0x46546e, hair: 0x101015, skin: 0xb87a54, ult: '빗장', ultTip: '블록이 멀리 닿고, 막으면 무조건 공을 잡습니다.', ultDur: 8 },
  { id: 'haram', name: '오하람', pos: 'PG', tag: '수비를 모으고 빈 동료를 살린다', hard: '쉬움', skill: 'look', skillName: '딴 데 보기', tip: '딴 데를 본 뒤 1.5초 안에 준 패스는 안 끊기고, 받은 동료의 슛이 빨라집니다.', spd: 1.09, mid: 1.15, three: 1.13, close: 1.11, handle: 1.18, steal: 1.05, reach: 1.0, board: .85, power: .85, height: 1.77, color: 0xff8fc4, hair: 0x5a2f22, skin: 0xe9b58f, girl: true, ult: '모두의 박자', ultTip: '동료들의 슛이 방해를 덜 받습니다.', ultDur: 9 },
  { id: 'baroun', name: '배로운', pos: 'SG', tag: '세 번 속이고 한 번 쏜다', hard: '어려움', skill: 'pump', skillName: '크게 속이기', tip: '페이크를 할 때마다 다음 슛이 정확해집니다(세 번까지).', spd: 1.04, mid: 1.19, three: 1.13, close: 1.1, handle: 1.08, steal: .95, reach: 1.0, board: .85, power: .88, height: 1.86, color: 0xb6e33a, hair: 0x1a1a22, skin: 0xf0c9a6, ult: '멈춘 시계', ultTip: '버티지 않는 가까운 수비는 페이크에 반드시 뜁니다.', ultDur: 8 },
  { id: 'taeo', name: '문태오', pos: 'SF', tag: '패스길을 끊고 바로 쏜다', hard: '보통', skill: 'burst', skillName: '치고 나가기', tip: '직접 뺏은 공은 3점선 밖에 나가지 않고 바로 넣을 수 있습니다.', spd: 1.06, mid: .97, three: 0.92, close: 1.02, handle: .98, steal: 1.32, reach: .98, board: .92, power: .95, height: 1.88, color: 0x35d0ff, hair: 0x7a4a2b, skin: 0xb98058, ult: '그림자 손', ultTip: '스틸과 가로채기가 훨씬 잘 되고, 실패해도 비틀거리지 않습니다.', ultDur: 9 },
  { id: 'doha', name: '남도하', pos: 'PF', tag: '벽을 세우고 골밑으로 파고든다', hard: '쉬움', skill: 'give', skillName: '건네고 막기', tip: '동료가 넣을 때마다 궁극기가 더 찹니다.', spd: .98, mid: .92, three: .8, close: 0.96, handle: .88, steal: .85, reach: 1, board: 1.05, power: 1.18, height: 1.96, color: 0xd9583b, hair: 0x20222e, skin: 0x8a5638, ult: '길을 내라', ultTip: '몸싸움에서 안 밀리고, 골밑 슛이 방해를 덜 받습니다.', ultDur: 8 },
  { id: 'baeksan', name: '백산', pos: 'C', tag: '자리를 지키고 리바운드를 따낸다', hard: '쉬움', skill: 'seal', skillName: '등지고 밀기', tip: '버티기를 누르면 아무도 밀지 못합니다. 떨어지는 공 밑에 먼저 서세요.', spd: .87, mid: .84, three: .6, close: 0.94, handle: .72, steal: .75, reach: 1.0, board: 1.13, power: 1.5, height: 2.08, color: 0xf4f1e6, hair: 0xd8d2c4, skin: 0xd9a27a, ult: '산', ultTip: '리바운드가 닿는 거리가 크게 늘고, 골밑 슛이 방해를 덜 받습니다.', ultDur: 9 },
  { id: 'haeon', name: '류해온', pos: 'C', tag: '밖에서 쏘는 센터', hard: '보통', skill: 'high', skillName: '높이 쏘기', tip: '키가 커서 밖에서 쏠 때는 손을 뻗은 수비가 덜 방해합니다.', spd: 0.89, mid: 0.85, three: 0.85, close: 0.8, handle: .8, steal: .8, reach: 0.96, board: 0.94, power: 1.05, height: 1.98, color: 0x8d6bff, hair: 0x2c4a7a, skin: 0xf2cdb0, girl: true, ult: '긴 노을', ultTip: '아주 먼 곳에서도 3점이 들어가고, 방해를 덜 받습니다.', ultDur: 8 },
];

/** 재능: 단계마다 조금씩 오른다. 한 가지는 세 단계까지 */
export const TALENTS: { name: string; tip: string; up: Partial<Record<'spd' | 'mid' | 'three' | 'close' | 'handle' | 'steal' | 'reach' | 'board' | 'power' | 'charge', number>> }[] = [
  { name: '마무리', tip: '골밑과 중거리 슛', up: { close: .035, mid: .035 } },
  { name: '먼 거리', tip: '3점 슛', up: { three: .04 } },
  { name: '발', tip: '달리는 속도', up: { spd: .015 } },
  { name: '손', tip: '흔들기와 스틸', up: { handle: .06, steal: .07 } },
  { name: '높이', tip: '블록과 리바운드', up: { reach: .025, board: .05 } },
  { name: '기세', tip: '몸싸움과 궁극기 차는 속도', up: { power: .06, charge: .12 } },
];
export const TALENT_MAX = 3;
export function grow(c: Char, t: number[]): Char { const o = { ...c, charge: c.charge ?? 1 }; TALENTS.forEach((v, i) => { for (const k in v.up) o[k as 'spd'] += v.up[k as 'spd']! * (t[i] ?? 0); }); return o; }
/** 상대 팀 세기: 1 이 보통 */
export const scale = (c: Char, k: number): Char => { const o = { ...c }; for (const n of ['mid', 'three', 'close', 'handle', 'steal'] as const) o[n] *= k; o.spd *= 1 + (k - 1) * .4; o.reach *= 1 + (k - 1) * .4; return o; };
