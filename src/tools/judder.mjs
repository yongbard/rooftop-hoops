// 실제로 도는 화면에서 움직이던 선수가 멈칫하는 칸을 센다. node src/tools/judder.mjs {주소...}
import puppeteer from 'puppeteer-core';
for (const url of process.argv.slice(2)) {
  const br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--disable-frame-rate-limit', '--disable-gpu-vsync'] }), p = await br.newPage(); await p.setViewport({ width: 640, height: 320 }); await p.goto(url + '?debug&court'); await p.waitForFunction(() => window.hoops?.view.dolls.length === 6, { polling: 200 });
  console.log(url, await p.evaluate(() => new Promise(done => { const D = hoops.view.dolls, was = D.map(() => null); let n = 0, still = 0, moving = 0, t0 = performance.now(), last = t0; const slow = { n: 0, still: 0 }; hoops.view.lite(true);
    const f = () => { D.forEach((d, i) => { const q = hoops.sim.p[i], r = hoops.view.dolls[i].root.position, v = Math.hypot(q.vx, q.vz); if (was[i] && v > 2) { moving++; if (Math.hypot(r.x - was[i][0], r.z - was[i][1]) < 1e-5) still++; } was[i] = [r.x, r.z]; }); n++; if (performance.now() - t0 < 9000) requestAnimationFrame(f); else done(`1초에 ${(n / 9).toFixed(0)}장, 움직이는 선수가 제자리인 칸 ${(still / moving * 100).toFixed(1)}%`); }; requestAnimationFrame(f); }))); await br.close();
}
