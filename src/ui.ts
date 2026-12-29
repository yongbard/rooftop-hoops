import type { Char } from './core/chars.ts';
import { BARS, bar } from './core/sheet.ts';

const svg = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const ICON = {
  back: svg('<path d="M15 4 7 12l8 8"/>'), pause: svg('<path d="M8 5v14M16 5v14"/>'), help: svg('<path d="M8.5 9a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1-1.5 2.3M12 18.5v.1"/>'), full: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  snd: ['<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.500" cy="16" r="2.500"/>', '<path d="M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6"/>', '<path d="M4 9v6h4l5 4V5L8 9zM17 9.500l4 5M21 9.500l-4 5"/>'].map(svg),
  lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'), check: svg('<path d="m5 12.500 4.500 4.500L19 7"/>'), team: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.500-6.500 8-6.500s8 2.500 8 6.500"/>'), up: svg('<path d="M12 20V5M5 11l7-7 7 7"/>'),
};
/** 능력치를 다각형으로 그린다 */
export function radar(c: Char) {
  const n = BARS.length, at = (i: number, r: number) => { const a = i / n * Math.PI * 2 - Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r].map(v => v.toFixed(1)).join(); }, ring = (r: number) => BARS.map((_, i) => at(i, r)).join(' '), v = BARS.map(([, f]) => bar(f(c)));
  return `<svg class="radar" viewBox="-122 -84 244 166" role="img" aria-label="${BARS.map(([k], i) => `${k} ${v[i]}`).join(', ')}">${[60, 36].map(r => `<polygon class="net" points="${ring(r)}"/>`).join('')}${BARS.map((_, i) => `<path class="net" d="M0 0L${at(i, 60)}"/>`).join('')}<polygon class="val" points="${v.map((x, i) => at(i, x * 12)).join(' ')}"/>${BARS.map(([k], i) => { const [x, y] = at(i, 72).split(','); return `<text x="${x}" y="${+y + 4}" text-anchor="${Math.abs(+x) < 9 ? 'middle' : +x > 0 ? 'start' : 'end'}" dx="${Math.abs(+x) < 9 ? 0 : +x > 0 ? -5 : 5}">${k} <tspan>${v[i]}</tspan></text>`; }).join('')}</svg>`;
}
