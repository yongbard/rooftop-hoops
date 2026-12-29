// 브라우저 자동 확인. node src/tools/play.mjs {주소} {그림 폴더}
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
const [url = 'http://localhost:4177/', out = 'data/shots'] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu'] });
const wait = ms => new Promise(r => setTimeout(r, ms)), errs = [];
async function one(name, w, h, touch) {
  const c = await br.createBrowserContext(), p = await c.newPage(); p.on('pageerror', e => errs.push(name + ' ' + e)); p.on('console', m => m.type() === 'error' && errs.push(name + ' ' + m.text()));
  await p.setViewport({ width: w, height: h, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 }); await p.goto(url + '?debug'); await p.waitForFunction(() => !document.querySelector('#title').disabled); await p.click('#title'); await wait(300); await p.screenshot({ path: `${out}/${name}-menu.png` });
  await p.click('#free'); await wait(200); await p.screenshot({ path: `${out}/${name}-how.png` }); await p.click('#pb'); await wait(100); await p.click('#start'); await p.waitForFunction(() => !document.querySelector('#game').hidden, { timeout: 20000 }); await wait(500);
  const want = new Set(['block', 'fall', 'shot', 'fake']); let shots = 0, moved = 0; const st = () => p.evaluate(() => { const s = window.hoops.sim, m = window.hoops.me, q = s.p[m]; return { mine: s.carrier?.i === m, clear: s.needClear, x: q.x, z: q.z, act: s.p.map(v => v.act.k), t: s.time, score: s.score, bk: s.ball.mode }; });
  const s0 = await st(), end = Date.now() + 38000;
  if (touch) { const a = await p.touchscreen.touchStart(w > h ? 150 : 90, h * .8); await a.move(w > h ? 150 : 90, h * .8 - 45); await wait(500); const s = await st(); moved = Math.hypot(s.x - s0.x, s.z - s0.z); await a.end(); }
  while (Date.now() < end) {
    const s = await st(); for (const k of want) if (s.act.includes(k)) { want.delete(k); await p.screenshot({ path: `${out}/${name}-${k}.png` }); }
    if (Math.random() < .15) await p.keyboard.press('KeyO', { delay: 40 }); if (Math.random() < .4) await p.keyboard.press('KeyU', { delay: 40 }); if (s.mine) { const d = s.clear ? 'KeyS' : 'KeyW'; await p.keyboard.down(d); await p.keyboard.press('KeyK', { delay: 40 }); await wait(250); await p.keyboard.up(d); if (!s.clear) { await p.keyboard.down('KeyJ'); await wait(600); await p.keyboard.up('KeyJ'); shots++; } } else { await p.keyboard.press(Math.random() < .5 ? 'KeyI' : 'KeyJ', { delay: 40 }); await wait(250); }
  }
  const e = await st(); const fps = await p.evaluate(() => new Promise(r => { let n = 0; const t = performance.now(), f = () => { n++; performance.now() - t < 2000 ? requestAnimationFrame(f) : r(Math.round(n / 2)); }; f(); }));
  await p.click('#pause'); await wait(150); const t1 = (await st()).t; await wait(500); const t2 = (await st()).t; await p.click('#pa');
  await p.evaluate(() => { const s = window.hoops.sim; s.score[0] = 9; s.score[1] = 2; s.time = .05; }); await p.waitForFunction(() => !document.querySelector('#end').hidden, { timeout: 20000 }); await wait(900); await p.screenshot({ path: `${out}/${name}-over.png` }); await p.click('#again'); await p.waitForFunction(() => !document.querySelector('#game').hidden, { timeout: 20000 });
  console.log(name, { 슛시도: shots, 이동: +moved.toFixed(2), 경과: +(s0.t - e.t).toFixed(1), 점수: e.score, fps, 멈춤: t1 === t2, 다시시작: (await st()).t > 170 }); await c.close();
}
await Promise.all([one('phone', 844, 390, true), one('pc', 1280, 720, false), one('tall', 390, 844, true)]); console.log('오류', errs); await br.close();
