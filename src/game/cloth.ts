import * as T from 'three';

const css = (c: number, k = 1) => { const f = (s: number) => Math.min(255, (c >> s & 255) * k | 0); return `rgb(${f(16)},${f(8)},${f(0)})`; };
const sheet = (w: number, h: number, f: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')!); const t = new T.CanvasTexture(c); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
/** 윗옷. 왼쪽 반이 앞, 오른쪽 반이 뒤 (tools/body.py 의 paint) */
export const jersey = (base: number, side: number, ink: number, word: string, num: number) => sheet(768, 416, g => {
  g.fillStyle = css(base); g.fillRect(0, 0, 768, 416); g.fillStyle = css(base, .93); for (let y = 6; y < 416; y += 13) for (let x = (y / 13 & 1) * 6; x < 768; x += 13) g.fillRect(x, y, 3, 3);
  for (const x of [0, 384, 768]) { g.fillStyle = css(side); g.fillRect(x - 40, 120, 80, 296); g.fillStyle = css(ink); g.fillRect(x - 48, 120, 7, 296); g.fillRect(x + 41, 120, 7, 296); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const text = (s: string, x: number, y: number, z: number) => { g.font = `${z}px Black, sans-serif`; g.lineWidth = z * .11; g.strokeStyle = css(ink); g.strokeText(s, x, y); g.fillStyle = css(side); g.fillText(s, x, y); };
  text(word, 192, 132, 62); text(String(num), 192, 238, 142); text(String(num), 576, 200, 150);
});
export const shorts = (base: number, side: number, ink: number) => sheet(384, 192, g => { g.fillStyle = css(base); g.fillRect(0, 0, 384, 192); for (const x of [0, 192, 384]) { g.fillStyle = css(ink); g.fillRect(x - 24, 0, 48, 192); g.fillStyle = css(side); g.fillRect(x - 17, 0, 34, 192); } g.fillStyle = css(ink); g.fillRect(0, 0, 384, 14); });
/** 농구화를 옆에서 본 모양. 왼쪽이 발끝 */
export const shoe = (c: number) => sheet(256, 128, g => {
  g.fillStyle = '#f7f3ea'; g.fillRect(0, 0, 256, 128); g.fillStyle = css(c); g.beginPath(); g.moveTo(70, 0); g.lineTo(256, 0); g.lineTo(256, 92); g.lineTo(150, 92); g.quadraticCurveTo(110, 78, 88, 40); g.fill(); g.fillStyle = css(c, .62); g.fillRect(150, 0, 106, 16); g.fillRect(222, 0, 34, 92);
  g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(122, 74); g.quadraticCurveTo(168, 74, 214, 30); g.stroke(); g.lineWidth = 5; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(84 + i * 13, 52 - i * 13); g.lineTo(104 + i * 13, 46 - i * 13); g.stroke(); }
  g.fillStyle = '#fff'; g.fillRect(0, 94, 256, 34); g.fillStyle = css(c); g.fillRect(0, 101, 256, 6); g.fillStyle = '#4a3b45'; g.fillRect(0, 119, 256, 9);
});
