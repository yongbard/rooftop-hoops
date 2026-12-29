import { CHARS, TALENTS, TALENT_MAX } from './chars.ts';
import { LADDER } from './ladder.ts';

/** 한 경기에서 선수마다 세는 것 */
export const COUNTS = ['득점', '도움', '리바운드', '블록', '스틸', '흔들기', '협력 블록', '3점', '덩크'] as const;
export const PTS = 0, AST = 1, REB = 2, BLK = 3, STL = 4, ANK = 5, DUO = 6, THREE = 7, DUNK = 8;
export interface Settings { level: number; len: number; fx: number; music: number; amb: number; buzz: boolean; size: number; left: boolean; lite: boolean }
export interface Log { char: number; foe: string; us: number; them: number }
export interface Save {
  char: number; mates: string[]; win: number; lose: number; seen: boolean; step: number; grown: Record<string, { got: number; t: number[] }>;
  /** 선수마다 [경기, 이김, ...COUNTS] */
  stat: Record<string, number[]>; best: number[]; run: number; maxRun: number; log: Log[];
  cup: { seed: number; round: number } | null; cups: number; day: string; days: number; shoot: number; hard: number; back: number;
  done: string[]; ball: number; kit: number; place: number; set: Settings;
}
const int = (v: unknown, max = 1e6) => Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v as number))) : 0;
const nums = (v: unknown, n: number) => Array.from({ length: n }, (_, i) => int((v as number[] | undefined)?.[i]));
/** 저장된 글을 읽는다. 깨졌거나 옛 모양이어도 읽을 수 있는 것은 살린다 */
export function readSave(text: string | null): Save {
  let o: Record<string, unknown> = {}; try { const v = JSON.parse(text ?? '{}'); if (v && typeof v === 'object') o = v; } catch { /* 처음부터 */ }
  const e = (o.set && typeof o.set === 'object' ? o.set : {}) as Record<string, unknown>, vol = (v: unknown, was: number) => v === undefined ? was : int(v, 4), old = o.mute === true ? 2 : int(o.snd, 2), cup = o.cup as Save['cup'], ids = CHARS.map(c => c.id), char = int(o.char, CHARS.length - 1);
  const s: Save = {
    char, mates: Array.isArray(o.mates) ? [...new Set(o.mates as string[])].filter(m => ids.includes(m) && m !== ids[char]).slice(0, 2) : [], win: int(o.win), lose: int(o.lose), seen: o.seen === true, step: int(o.step, LADDER.length * 2), grown: {},
    stat: {}, best: nums(o.best, COUNTS.length), run: int(o.run), maxRun: int(o.maxRun), log: Array.isArray(o.log) ? (o.log as Log[]).filter(l => l && typeof l === 'object').slice(0, 8).map(l => ({ char: int(l.char, CHARS.length - 1), foe: String(l.foe ?? '').replace(/[<>&"]/g, '').slice(0, 20), us: int(l.us, 999), them: int(l.them, 999) })) : [],
    cup: cup && Number.isFinite(cup.seed) ? { seed: int(cup.seed, 2 ** 31), round: int(cup.round, 2) } : null, cups: int(o.cups), day: typeof o.day === 'string' ? o.day.slice(0, 10) : '', days: int(o.days), shoot: int(o.shoot, 30), hard: int(o.hard), back: int(o.back),
    done: Array.isArray(o.done) ? (o.done as unknown[]).filter((d): d is string => typeof d === 'string').slice(0, 99) : [], ball: int(o.ball, 5), kit: int(o.kit, 5), place: int(o.place, 4),
    set: { level: e.level === undefined ? 1 : int(e.level, 2), len: e.len === undefined ? 1 : int(e.len, 2), fx: vol(e.fx, old === 2 ? 0 : 3), music: vol(e.music, old ? 0 : 3), amb: vol(e.amb, old === 2 ? 0 : 3), buzz: e.buzz !== false, size: e.size === undefined ? 1 : int(e.size, 2), left: e.left === true, lite: e.lite === true },
  };
  const g = (o.grown ?? {}) as Save['grown'], st = (o.stat ?? {}) as Save['stat'];
  for (const c of CHARS) { if (st[c.id]) s.stat[c.id] = nums(st[c.id], COUNTS.length + 2); const v = g[c.id]; if (!v) continue; const got = int(v.got, POINT_MAX), t = TALENTS.map((_, i) => int(v.t?.[i], TALENT_MAX)); s.grown[c.id] = { got, t: t.reduce((a, b) => a + b, 0) > got ? t.map(() => 0) : t }; }
  return s;
}
export const POINT_MAX = TALENTS.length * TALENT_MAX;
export const left = (s: Save, id: string) => { const g = s.grown[id]; return g ? g.got - g.t.reduce((a, b) => a + b, 0) : 0; };
export function earn(s: Save, id: string, n: number) { const g = s.grown[id] ??= { got: 0, t: TALENTS.map(() => 0) }, was = g.got; g.got = Math.min(POINT_MAX, g.got + n); return g.got - was; }
/** 경기 하나를 기록에 더한다. mine 은 내 선수가 한 것 */
export function record(s: Save, id: string, mine: number[], l: Log, level: number, behind: number) {
  const win = l.us > l.them, a = s.stat[id] ??= nums(null, COUNTS.length + 2); a[0]++; if (win) a[1]++; mine.forEach((v, i) => { a[i + 2] += v; s.best[i] = Math.max(s.best[i], v); });
  if (win) { s.win++; s.run++; s.maxRun = Math.max(s.maxRun, s.run); if (level === 2) s.hard++; if (behind >= 6) s.back++; } else { s.lose++; s.run = 0; } s.log = [l, ...s.log].slice(0, 8);
}
/** 모든 선수의 기록을 더한 것 */
export const total = (s: Save, i: number) => Object.values(s.stat).reduce((a, v) => a + v[i + 2], 0);
