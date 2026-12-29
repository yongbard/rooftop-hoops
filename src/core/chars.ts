export type Skill = 'hes' | 'stop' | 'stepback' | 'spin' | 'power' | 'hook';
export interface Char {
  id: string; name: string; pos: string; tag: string; hard: string; skill: Skill; skillName: string; tip: string;
  spd: number; mid: number; three: number; close: number; handle: number; steal: number; reach: number; board: number; power: number;
  height: number; color: number; hair: number; skin: number;
}
export const CHARS: Char[] = [
  { id: 'seoyoon', name: '한서윤', pos: 'PG', tag: '좌우로 흔들어 넘어뜨린다', hard: '보통', skill: 'hes', skillName: '멈칫', tip: '멈칫한 직후의 방향 전환은 훨씬 크게 흔듭니다.', spd: 1.08, mid: 1.05, three: .92, close: 1.03, handle: 1.35, steal: 1.1, reach: .9, board: .8, power: .8, height: 1.74, color: 0xff5a4f, hair: 0x2b1b2e, skin: 0xf0c3a0 },
  { id: 'mujin', name: '도무진', pos: 'PG', tag: '동작을 끊고 다음 동작으로 잇는다', hard: '매우 어려움', skill: 'stop', skillName: '끊기', tip: '돌파나 페이크가 끝나는 순간(발밑 고리가 빛날 때) 다음 버튼을 누르면 세 번까지 이어집니다.', spd: 1.05, mid: 1.05, three: .9, close: 1.03, handle: 1.05, steal: 1, reach: 1, board: .85, power: .95, height: 1.8, color: 0x7b5cff, hair: 0xe8e3f5, skin: 0xc98d64 },
  { id: 'jio', name: '유지오', pos: 'SG', tag: '받자마자 쏘는 3점', hard: '쉬움', skill: 'stepback', skillName: '물러서기', tip: '물러선 직후나 패스를 받은 직후에는 슛이 빨라집니다.', spd: 1, mid: 1.04, three: 1.14, close: .88, handle: .92, steal: .9, reach: .93, board: .8, power: .8, height: 1.83, color: 0x22b8a7, hair: 0xc8722c, skin: 0xf3cfae },
  { id: 'ideun', name: '서이든', pos: 'SF', tag: '공중에서 손을 바꿔 피한다', hard: '보통', skill: 'spin', skillName: '회전', tip: '골밑 슛으로 뛴 뒤 돌파를 누르면 손을 바꿔 첫 블록을 피합니다.', spd: 1.04, mid: .97, three: .9, close: 1.04, handle: 1.02, steal: 1, reach: 1, board: .95, power: 1, height: 1.89, color: 0x3d8bff, hair: 0x1d2433, skin: 0x9a6242 },
  { id: 'ihyeon', name: '강이현', pos: 'PF', tag: '헛뛰어도 바로 다시 뛴다', hard: '보통', skill: 'power', skillName: '밀고 가기', tip: '착지하자마자 블록을 또 누를 수 있습니다. 리바운드에도 강합니다.', spd: 1, mid: .88, three: .72, close: 1.06, handle: .84, steal: .85, reach: 1.03, board: 1.2, power: 1.25, height: 1.95, color: 0xffb21f, hair: 0x2f7a5c, skin: 0xe5b089 },
  { id: 'geonwoo', name: '마건우', pos: 'C', tag: '참았다가 막고, 공까지 잡는다', hard: '어려움', skill: 'hook', skillName: '훅슛', tip: '완벽한 때에 뛰면 막은 공을 바로 잡습니다. 버티면 거의 안 속습니다.', spd: .88, mid: .9, three: .66, close: .99, handle: .74, steal: .8, reach: 1.05, board: 1.02, power: 1.35, height: 2.05, color: 0x46546e, hair: 0x101015, skin: 0xb87a54 },
];
