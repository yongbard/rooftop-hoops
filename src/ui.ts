import type { Char } from './core/chars.ts';
import { BARS, bar } from './core/sheet.ts';

const svg = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const ICON = {
  back: svg('<path d="M15 4 7 12l8 8"/>'), pause: svg('<path d="M8 5v14M16 5v14"/>'), help: svg('<path d="M8.5 9a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1-1.5 2.3M12 18.5v.1"/>'), full: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M18.8 10.3L21.9 10.5L21.9 13.5L18.8 13.7L18.0 15.6L20.0 17.9L17.9 20.0L15.6 18.0L13.7 18.8L13.5 21.9L10.5 21.9L10.3 18.8L8.4 18.0L6.1 20.0L4.0 17.9L6.0 15.6L5.2 13.7L2.1 13.5L2.1 10.5L5.2 10.3L6.0 8.4L4.0 6.1L6.1 4.0L8.4 6.0L10.3 5.2L10.5 2.1L13.5 2.1L13.7 5.2L15.6 6.0L17.9 4.0L20.0 6.1L18.0 8.4z"/>'), cup: svg('<path d="M7 4h10v6a5 5 0 0 1-10 0zM7 6H4c0 3 1 5 3.500 5M17 6h3c0 3-1 5-3.500 5M12 15v4M8 20h8"/>'), star: svg('<path d="m12 4 2.400 5.200 5.600.6-4.200 3.800 1.200 5.600L12 16.300l-5 2.900 1.200-5.600L4 9.800l5.600-.6z"/>'), bars: svg('<path d="M5 20v-7M12 20V5M19 20v-10"/>'), book: svg('<path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'), check: svg('<path d="m5 12.500 4.500 4.500L19 7"/>'), team: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.500-6.500 8-6.500s8 2.500 8 6.500"/>'), up: svg('<path d="M12 20V5M5 11l7-7 7 7"/>'),
};
/** 능력치를 다각형으로 그린다 */
export function radar(c: Char) {
  const n = BARS.length, at = (i: number, r: number) => { const a = i / n * Math.PI * 2 - Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r].map(v => v.toFixed(1)).join(); }, ring = (r: number) => BARS.map((_, i) => at(i, r)).join(' '), v = BARS.map(([, f]) => bar(f(c)));
  return `<svg class="radar" viewBox="-122 -84 244 166" role="img" aria-label="${BARS.map(([k], i) => `${k} ${v[i]}`).join(', ')}">${[60, 36].map(r => `<polygon class="net" points="${ring(r)}"/>`).join('')}${BARS.map((_, i) => `<path class="net" d="M0 0L${at(i, 60)}"/>`).join('')}<polygon class="val" points="${v.map((x, i) => at(i, x * 12)).join(' ')}"/>${BARS.map(([k], i) => { const [x, y] = at(i, 72).split(','); return `<text x="${x}" y="${+y + 4}" text-anchor="${Math.abs(+x) < 9 ? 'middle' : +x > 0 ? 'start' : 'end'}" dx="${Math.abs(+x) < 9 ? 0 : +x > 0 ? -5 : 5}">${k} <tspan>${v[i]}</tspan></text>`; }).join('')}</svg>`;
}
