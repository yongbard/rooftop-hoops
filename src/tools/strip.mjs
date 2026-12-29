// 움직임을 연속 그림으로 본다. node src/tools/strip.mjs {주소} {출력.png} {초 간격} {장 수}
import puppeteer from 'puppeteer-core';
const [url, out, gap = '.12', n = '12'] = process.argv.slice(2);
const br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu'] });
const p = await br.newPage(); p.on('pageerror', e => console.log('오류', e.message)); p.on('console', m => m.type() === 'error' && console.log(m.text())); await p.setViewport({ width: 720, height: 405 }); await p.goto(url + '?debug&court'); await new Promise(r => setTimeout(r, 3000));
await p.addStyleTag({ content: '#menu{display:none!important}' }); const shots = [];
for (let i = 0; i < +n; i++) { shots.push(await p.screenshot({ encoding: 'base64' })); await new Promise(r => setTimeout(r, +gap * 1000)); }
await p.setViewport({ width: 1440, height: Math.ceil(+n / 3) * 270 }); await p.setContent('<body style="margin:0;display:grid;grid-template-columns:repeat(3,480px)">' + shots.map(s => `<img width=480 src="data:image/png;base64,${s}">`).join('')); await p.screenshot({ path: out }); await br.close();
