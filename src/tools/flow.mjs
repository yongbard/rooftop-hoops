// 슛 한 번을 옆에서 잇달아 찍고, 공과 몸이 칸마다 얼마나 매끄럽게 움직이는지 잰다. node src/tools/flow.mjs {주소} {출력 폴더} [장면들] [칸 간격]
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
const [url, out, list = 'three,early,late,miss,layup,dunk,pass', gap = 5] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu'] });
await Promise.all(list.split(',').map(async want => {
  const p = await br.newPage(); p.on('pageerror', e => console.log('오류', e.message)); await p.setViewport({ width: 520, height: 420 }); await p.goto(url + '?debug&court'); await p.waitForFunction(() => window.hoops?.view.dolls.length === 6, { polling: 100 });
  const r = await p.evaluate((want, gap) => {
    const h = hoops, v = h.view, s = h.sim, cam = v.cam.clone(), D = 1 / 60, H = { x: 0, z: 1.6 }; h.paused = true; h.cast([want === 'dunk' ? 5 : want === 'layup' ? 0 : 2, 6, 1], [3, 4, 7]); const S = h.sim, me = S.p[0];
    // 혼자 있는 코트에서 정한 자리와 정한 손놀림으로 던진다. 나머지는 구석에 둔다
    const [z0, from, let_go] = { three: [8.6, 10, 47], early: [6.4, 10, 34], late: [6.4, 10, 80], mid: [6, 10, 47], miss: [6.4, 10, 47], layup: [6.6, 34, 99], dunk: [6.2, 40, 99], run: [9, 999, 0], pass: [7, 20, 26] }[want]; S.ball.mode = 'held'; S.ball.by = 0; S.off = 0; S.needClear = false; S.phase = 'live'; Object.assign(me, { x: 0, z: z0, face: Math.PI, vx: 0, vz: 0 });
    const N = 150, W = 260, HH = 230, cols = 8, C = document.createElement('canvas'), count = Math.ceil(N / gap); C.width = W * cols; C.height = 2 * HH * Math.ceil(count / cols); const g = C.getContext('2d'); g.font = '13px sans-serif'; const log = []; let k = 0;
    const none = () => ({ mx: 0, mz: 0, shoot: false, drive: false, pass: false, skill: false, skill2: false, block: false, steal: false, hold: false, help: false, ult: false });
    for (let n = 0; n < N; n++) {
      S.p.forEach((q, i) => { if (i && !(want === 'pass' && i === 1)) Object.assign(q, { x: -6 + i * .9, z: 11.4, vx: 0, vz: 0 }); }); if (want === 'pass') Object.assign(S.p[1], { x: 0, z: 2.6 }); const inp = S.p.map(none), run = (want === 'layup' || want === 'dunk') && n < from + 2; inp[0].mz = run ? -1 : 0; if (want === 'run') { const w = Math.floor(n / 30); inp[0].mz = [-1, 0, 1, -1, -.7][w]; inp[0].mx = [0, 1, -.3, 0, -.7][w]; inp[0].drive = n > 92 && n < 96; S.phase = 'live'; } if (want === 'pass') inp[0].pass = n >= from && n < let_go; else inp[0].shoot = n >= from && n < let_go; S.clock = 14; S.needClear = false; S.step(inp); for (const e of S.events) v.event(e, S);
      if (S.ball.mode === 'shot') S.ball.made = want !== 'miss'; v.star = null; v.draw(S, 0, D); const b = v.ball.position, bone = q => v.dolls[0].bone[q].getWorldPosition(b.clone());
      log.push([n, S.ball.mode, me.act.k, +me.act.t.toFixed(3), +me.y.toFixed(3), ...['', 'hand_r', 'hand_l', 'pelvis', 'ball_l', 'ball_r'].map(q => q ? bone(q) : b).flatMap(q => [q.x, q.y, q.z].map(x => +x.toFixed(4)))]);
      if (n % gap) continue; const shoot = (x, y, z, X, Y, Z, fov, row) => { cam.position.set(x, y, z); cam.fov = fov; cam.aspect = W / HH; cam.lookAt(X, Y, Z); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); v.r.setRenderTarget(null); v.r.setClearColor(0x9aa7c4, 1); v.r.clear(); v.fx.render(v.scene, cam); const X0 = (k % cols) * W, Y0 = (Math.floor(k / cols) * 2 + row) * HH; g.drawImage(v.r.domElement, X0, Y0, W, HH); if (!row) { g.fillStyle = '#fff'; g.fillText(`${n} ${S.ball.mode} ${me.act.k} ${me.act.t.toFixed(2)}`, X0 + 4, Y0 + 14); } };
      shoot(6.8, 2.6, (z0 + 1.2) / 2 + .4, 0, 2.5, (z0 + 1.2) / 2, 62, 0); shoot(me.x + 3, 1.5, me.z + .4, me.x, 1.55, me.z, 52, 1); k++;
    }
    return { png: C.toDataURL('image/jpeg', .9), log, who: me.c.name };
  }, want, +gap);
  if (!r) return console.log(want, '못 찾음'); writeFileSync(`${out}/${want}.jpg`, Buffer.from(r.png.split(',')[1], 'base64')); writeFileSync(`${out}/${want}.json`, JSON.stringify(r.log));
  // 공의 속도와 가속도를 칸마다: 날아가는 동안 중력이 일정한지, 갑자기 튀는 곳이 있는지
  const L = r.log, P = L.map(l => l.slice(5, 8)), sp = (a, b) => Math.hypot(...a.map((x, i) => x - b[i])) * 60, say = [r.who]; for (let i = 12; i < L.length; i++) { const v1 = sp(P[i - 1], P[i - 2]), v2 = sp(P[i], P[i - 1]); if (Math.abs(v2 - v1) > 3) say.push(`칸 ${i} ${L[i - 1][1]}→${L[i][1]} ${L[i][2]} 공 빠르기 ${v1.toFixed(1)}→${v2.toFixed(1)}`); }
  const fly = L.filter(l => l[1] === 'shot'); if (fly.length > 8) { const m = Math.floor(fly.length / 2), y = i => fly[i][6]; say.push(`나는 시간 ${(fly.length / 60).toFixed(2)}초 꼭대기 ${Math.max(...fly.map(l => l[6])).toFixed(2)} 떨어지는 가속도 ${((2 * y(m) - y(m + 3) - y(m - 3)) * 400).toFixed(1)}`); }
  if (want === 'run') { const slip = []; for (let i = 6; i < L.length; i++) for (const o of [17, 20]) { const y = L[i][o + 1]; if (y < .075 && L[i - 1][o + 1] < .075) slip.push(Math.hypot(L[i][o] - L[i - 1][o], L[i][o + 2] - L[i - 1][o + 2]) * 60); } slip.sort((a, b) => a - b); say.push(`땅에 닿은 발이 미끄러지는 빠르기 가운데값 ${slip[slip.length >> 1]?.toFixed(2)} 큰 쪽 ${slip[Math.floor(slip.length * .9)]?.toFixed(2)} (${slip.length}칸)`); }
  console.log('== ' + want + '\n' + say.join('\n'));
})); await br.close();
