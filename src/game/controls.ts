import { noInput, type Input } from '../core/sim.ts';
const KEYS: Record<string, number> = { KeyJ: 0, KeyK: 1, KeyL: 2, KeyI: 3, KeyO: 4, KeyU: 5 };
export type Mode = 'ball' | 'off' | 'def';
const MAP: Record<Mode, (keyof Input | null)[]> = { ball: ['shoot', 'drive', 'pass', 'skill', 'ult', 'skill2'], off: [null, null, 'pass', null, 'ult', 'skill2'], def: ['block', 'steal', 'hold', 'help', 'ult', 'skill2'] };
export class Controls {
  private down = [false, false, false, false, false, false]; private tap = [false, false, false, false, false, false]; private stick = { id: -1, x: 0, y: 0, mx: 0, mz: 0 }; private keys = new Set<string>(); private mode: Mode = 'def'; active = false; private want = 0;
  constructor(pad: HTMLElement, knob: HTMLElement, public buttons: HTMLButtonElement[]) {
    const base = knob.parentElement!;
    pad.addEventListener('pointerdown', e => { if (this.stick.id >= 0) return; pad.setPointerCapture(e.pointerId); Object.assign(this.stick, { id: e.pointerId, x: e.clientX, y: e.clientY, mx: 0, mz: 0 }); base.style.left = e.clientX + 'px'; base.style.top = e.clientY + 'px'; base.classList.add('on'); });
    pad.addEventListener('pointermove', e => { if (e.pointerId !== this.stick.id) return; let x = (e.clientX - this.stick.x) / 52, y = (e.clientY - this.stick.y) / 52; const n = Math.hypot(x, y); if (n > 1) { x /= n; y /= n; } this.stick.mx = n < .15 ? 0 : x; this.stick.mz = n < .15 ? 0 : y; knob.style.transform = `translate(${x * 40}px,${y * 40}px)`; });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) pad.addEventListener(t, e => { if (e.pointerId !== this.stick.id) return; this.stick.id = -1; this.stick.mx = this.stick.mz = 0; knob.style.transform = ''; base.classList.remove('on'); });
    buttons.forEach((b, i) => { b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); this.press(i, true); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(t, () => this.press(i, false)); });
    addEventListener('keydown', e => { if (!this.active) return; if (e.code in KEYS) { if (!e.repeat) this.press(KEYS[e.code], true); e.preventDefault(); } else if (/^(Arrow|Key[WASD]$)/.test(e.code)) { this.keys.add(e.code); e.preventDefault(); } });
    addEventListener('keyup', e => { if (e.code in KEYS) this.press(KEYS[e.code], false); this.keys.delete(e.code); });
    addEventListener('blur', () => this.clear()); document.addEventListener('contextmenu', e => { if (this.active) e.preventDefault(); });
  }
  private press(i: number, v: boolean) { this.down[i] = v; if (v) this.tap[i] = true; if (v && i === 4) this.want = 60; this.buttons[i].classList.toggle('down', v); }
  clear() { this.want = 0; this.down.fill(false); this.tap.fill(false); this.keys.clear(); this.stick.mx = this.stick.mz = 0; this.buttons.forEach(b => b.classList.remove('down')); }
  /** 공수가 바뀌면 누르고 있던 버튼은 버린다. 블록을 누르다가 공을 잡자마자 슛이 나가지 않게 */
  read(mode: Mode): Input {
    if (mode !== this.mode) { this.mode = mode; this.down.fill(false); this.tap.fill(false); }
    const o = noInput(), k = (a: string, b: string) => +(this.keys.has(a) || this.keys.has(b)); o.mx = this.stick.mx || k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'); o.mz = this.stick.mz || k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp');
    MAP[mode].forEach((n, i) => { if (n) (o as unknown as Record<string, boolean>)[n] = this.down[i] || this.tap[i]; }); this.tap.fill(false); o.ult = this.want-- > 0; return o; // 궁극기는 비틀거리거나 공수가 바뀌는 순간에 눌러도 1초 안에 나간다
  }
}
