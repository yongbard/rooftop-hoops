import { readFileSync } from 'node:fs';
import { Matrix4, Quaternion, Vector3 } from 'three';
export const CM = .056444; // 카네기멜런 자료 단위 → 미터 (1/0.45 인치)
export function readBvh(file) {
  const tk = readFileSync(file, 'utf8').split(/\s+/), J = []; let i = 0, cur = -1, ch = 0, end = false;
  for (; tk[i] !== 'MOTION'; i++) {
    if (tk[i] === 'ROOT' || tk[i] === 'JOINT') { J.push({ name: tk[i + 1], parent: cur, off: null, ch: [], at: 0 }); cur = J.length - 1; }
    else if (tk[i] === 'End') end = true;
    else if (tk[i] === 'OFFSET') { if (!end) J[cur].off = new Vector3(+tk[i + 1], +tk[i + 2], +tk[i + 3]); }
    else if (tk[i] === 'CHANNELS') { const n = +tk[i + 1]; J[cur].at = ch; J[cur].ch = tk.slice(i + 2, i + 2 + n); ch += n; }
    else if (tk[i] === '}') { if (end) end = false; else cur = J[cur].parent; }
  }
  const n = +tk[i + 2], dt = +tk[i + 5], data = Float32Array.from(tk.slice(i + 6, i + 6 + n * ch), Number), AX = { X: new Vector3(1, 0, 0), Y: new Vector3(0, 1, 0), Z: new Vector3(0, 0, 1) };
  const pose = f => { // 관절마다 월드 회전과 위치
    const out = []; for (const j of J) { const q = new Quaternion(), p = j.off.clone(); j.ch.forEach((c, k) => { const v = data[f * ch + j.at + k]; if (c.endsWith('rotation')) q.multiply(new Quaternion().setFromAxisAngle(AX[c[0]], v * Math.PI / 180)); else if (j.parent < 0) p[c[0].toLowerCase()] = v; });
      if (j.parent >= 0) { const a = out[j.parent]; p.applyQuaternion(a.q).add(a.p); q.premultiply(a.q); } out.push({ q, p }); } return out; };
  return { J, n, dt, pose, idx: Object.fromEntries(J.map((j, k) => [j.name, k])) };
}
