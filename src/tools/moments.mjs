// 경기에서 볼 만한 순간을 연속으로 찍는다. node src/tools/moments.mjs {주소} {출력.png}
import puppeteer from 'puppeteer-core';
const [url, out] = process.argv.slice(2), br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu'] });
const p = await br.newPage(); p.on('pageerror', e => console.log('오류', e.message)); await p.setViewport({ width: 844, height: 390 }); await p.goto(url + '?debug&court'); await p.waitForFunction(() => window.hoops?.view.dolls.length === 6); await p.addStyleTag({ content: '#menu{display:none!important}' });
const shots = []; // 화면을 멈추고 한 칸씩 진행시켜, 원하는 장면이 나오면 0.1초 간격으로 다섯 장
for (const want of ['dunk', 'layup', 'jumper', 'block', 'cross', 'pass']) {
  const ok = await p.evaluate(want => { const h = window.hoops, v = h.view; h.paused = true; for (let n = 0; n < 9000; n++) { const s = h.sim; h.step(); v.draw(s, 0, 1 / 60); const c = s.carrier, a = c?.act;
    if (want === 'dunk' ? a?.k === 'shot' && a.t > .3 && v.dolls[c.i].dunk : want === 'layup' ? a?.k === 'shot' && a.close && a.t > .15 && a.t < .2 && c.c.height < 1.86 : want === 'jumper' ? a?.k === 'shot' && !a.close && a.t > .1 && a.t < .15 : want === 'block' ? s.p.some(q => q.act.k === 'block' && q.act.t > .1 && q.act.t < .13) && a?.k === 'shot' : want === 'cross' ? a?.k === 'cross' && a.t < .03 : s.ball.mode === 'pass' && s.ball.t < .03) return true; if (s.phase === 'over') s.phase = 'live', s.time = 170; } return false; }, want);
  if (!ok) { console.log('못 찾음', want); continue; } for (let k = 0; k < 5; k++) { shots.push(await p.screenshot({ encoding: 'base64' })); await p.evaluate(() => { const h = window.hoops; for (let i = 0; i < 6; i++) { h.step(); h.view.draw(h.sim, 0, 1 / 60); } }); }
}
await p.setViewport({ width: 1900, height: Math.ceil(shots.length / 5) * 263 }); await p.setContent('<body style="margin:0;display:grid;grid-template-columns:repeat(5,380px)">' + shots.map(s => `<div style="width:380px;height:263px;overflow:hidden"><img style="width:570px;margin-left:-95px" src="data:image/png;base64,${s}"></div>`).join('')); await p.screenshot({ path: out }); await br.close();
