// 모션 캡처를 훑어본다: 시각, 골반 높이·속도·방향, 두 손과 발 높이(m)
import { Vector3 } from 'three'; import { CM, readBvh } from './bvh.mjs';
for (const a of process.argv.slice(2)) { const [f, step = '.2'] = a.split('@'), b = readBvh(`data/mocap/${f}.bvh`), k = Math.round(+step / b.dt); let prev = null; console.log(f, (b.n * b.dt).toFixed(1) + 's'); let l = [];
  for (let i = 1; i < b.n; i += k) { const p = b.pose(i), g = n => p[b.idx[n]].p, h = g('Hips'), q = p[0].q, fw = new Vector3(0, 0, 1).applyQuaternion(q); const v = prev ? Math.hypot(h.x - prev.x, h.z - prev.z) * CM / (k * b.dt) : 0; prev = h.clone();
    l.push(`${(i * b.dt).toFixed(1)}:h${(h.y * CM).toFixed(2)} v${v.toFixed(1)} y${(Math.atan2(fw.x, fw.z) * 57.3).toFixed(0)} L${(g('LeftHand').y * CM).toFixed(1)} R${(g('RightHand').y * CM).toFixed(1)} f${(g('LeftFoot').y * CM).toFixed(2)}/${(g('RightFoot').y * CM).toFixed(2)}`); }
  for (let i = 0; i < l.length; i += 4) console.log(l.slice(i, i + 4).join(' | ')); }
