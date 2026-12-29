import { CHARS, TALENTS, TALENT_MAX } from './chars.ts';
import { LADDER } from './ladder.ts';

export interface Save { char: number; win: number; lose: number; seen: boolean; snd: number; step: number; grown: Record<string, { got: number; t: number[] }> }
const int = (v: unknown, max: number) => Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v as number))) : 0;
/** 저장된 글을 읽는다. 깨졌거나 옛 모양이어도 읽을 수 있는 것은 살린다 */
export function readSave(text: string | null): Save {
  let o: Record<string, unknown> = {}; try { const v = JSON.parse(text ?? '{}'); if (v && typeof v === 'object') o = v; } catch { /* 처음부터 */ }
  const s: Save = { char: int(o.char, CHARS.length - 1), win: int(o.win, 1e6), lose: int(o.lose, 1e6), seen: o.seen === true, snd: o.mute === true ? 2 : int(o.snd, 2), step: int(o.step, LADDER.length), grown: {} }, g = (o.grown ?? {}) as Save['grown'];
  for (const c of CHARS) { const v = g[c.id]; if (!v) continue; const got = int(v.got, POINT_MAX), t = TALENTS.map((_, i) => int(v.t?.[i], TALENT_MAX)); s.grown[c.id] = { got, t: t.reduce((a, b) => a + b, 0) > got ? t.map(() => 0) : t }; }
  return s;
}
export const POINT_MAX = TALENTS.length * TALENT_MAX;
export const left = (s: Save, id: string) => { const g = s.grown[id]; return g ? g.got - g.t.reduce((a, b) => a + b, 0) : 0; };
export function earn(s: Save, id: string, n: number) { const g = s.grown[id] ??= { got: 0, t: TALENTS.map(() => 0) }, was = g.got; g.got = Math.min(POINT_MAX, g.got + n); return g.got - was; }
