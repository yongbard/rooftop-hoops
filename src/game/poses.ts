import type { Skill } from '../core/chars.ts';
import type { Kind } from '../core/sim.ts';
import type { Emote } from './doll.ts';

/** 초상과 버튼 그림을 찍을 때의 자세. toss 는 공을 앞에 띄움 */
export interface Pose { k?: Kind; t?: number; y?: number; run?: number; ball?: boolean; toss?: boolean; face?: number; hold?: boolean; cheer?: boolean; close?: boolean; hook?: boolean; emote?: Emote; /** 궁극기를 쓸 때의 외치는 얼굴 */ roar?: boolean }
export const POSES = {
  face: { face: .3 }, roar: { roar: true, face: -.3 }, cool: { emote: 'Idle_FoldArms_Loop', face: -.3 }, shoot: { k: 'shot', t: .5, y: .3, ball: true, face: .8 }, drive: { k: 'drive', t: .2, run: 6, ball: true, face: .9 }, toss: { k: 'throw', t: .1, toss: true, face: .9 }, cheer: { cheer: true, face: .2 },
  block: { k: 'block', t: .4, y: .5, face: .6 }, steal: { k: 'steal', t: .15, run: 2, face: .9 }, hold: { hold: true, face: .4 }, wall: { k: 'screen', t: .3, face: 0 }, dash: { k: 'dash', t: .2, run: 7, face: .9 }, run: { run: 7.5, face: .7 },
  cross: { k: 'cross', t: .2, run: 4, ball: true, face: .3 }, hes: { k: 'hes', t: .2, ball: true, face: .5 }, stop: { k: 'stop', t: .1, ball: true, face: -.7 }, back: { k: 'stepback', t: .2, run: 2, ball: true, face: .9 }, spin: { k: 'spin', t: .2, run: 3, ball: true, face: .6 },
  power: { k: 'power', t: .2, run: 3, ball: true, face: 1.2 }, hook: { k: 'shot', t: .5, y: .35, ball: true, close: true, hook: true, face: 1.2 }, slam: { k: 'shot', t: .5, y: .7, ball: true, close: true, face: .8 }, fake: { k: 'fake', t: .2, ball: true, face: .8 },
} satisfies Record<string, Pose>;
export type PoseName = keyof typeof POSES;
export const SKILL_POSE: Record<Skill, PoseName> = { hes: 'hes', stop: 'stop', stepback: 'back', spin: 'spin', power: 'power', hook: 'hook', look: 'toss', pump: 'fake', burst: 'drive', give: 'toss', seal: 'power', high: 'shoot' };
/** 둘째 공격, 공 없이, 수비 기술의 자세 */
export const MOVE_POSE: Record<string, Record<'two' | 'off' | 'def', PoseName>> = Object.fromEntries(Object.entries({
  seoyoon: 'cross dash run', mujin: 'shoot cheer steal', jio: 'back dash block', ideun: 'spin slam block', ihyeon: 'slam cheer block', geonwoo: 'power hold wall', haram: 'toss cheer cheer', baroun: 'toss hes hold', taeo: 'stop run steal', doha: 'toss wall wall', baeksan: 'slam hold wall', haeon: 'back dash steal',
}).map(([id, s]) => { const [two, off, def] = s.split(' ') as PoseName[]; return [id, { two, off, def }]; }));
