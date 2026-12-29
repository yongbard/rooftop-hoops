// 열두 명의 얼굴과 온몸을 크게 모아 찍는다. node src/tools/faces.mjs {주소} {출력.png} [자세] [가로 칸 크기]
import puppeteer from 'puppeteer-core';
const [url, out, pose = 'face', w = 300] = process.argv.slice(2), br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu'] }), p = await br.newPage(); p.on('pageerror', e => console.log('오류', e.message)); p.on('console', m => /error/i.test(m.type()) && console.log(m.text().slice(0, 600)));
await p.goto(url + '?debug'); await p.waitForFunction(() => !document.querySelector('#title').disabled, { timeout: 30000 }); await p.click('#title');
const list = await p.evaluate(async pose => { const v = hoops.view, L = hoops.chars; return [...L.map(c => v.snap(c, 0, pose, true)), ...L.map((c, i) => v.snap(c, i % 2, ['drive', 'shoot', 'cheer', 'run'][i % 4], false))]; }, pose);
await p.setViewport({ width: 6 * w, height: 100 }); await p.setContent(`<body style="margin:0;font-size:0;background:#7c8fb0">${list.map(x => `<img style="width:${w}px" src="${x}">`).join('')}`); await p.screenshot({ path: out, fullPage: true }); await br.close();
