import './style.css';
import { CHARS } from './core/chars.ts';
import { DT, Sim, type Ev } from './core/sim.ts';
import { Ai } from './core/ai.ts';
import { View } from './game/view.ts';
import { Controls, type Mode } from './game/controls.ts';
import { loadDolls } from './game/doll.ts';
import { mute, sfx, wake } from './game/sound.ts';

const $ = <E extends HTMLElement = HTMLElement>(q: string) => document.querySelector<E>(q)!, KEY = 'rooftop-hoops';
let save = { char: 0, win: 0, lose: 0, seen: false, mute: false }; try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { /* 저장을 못 읽으면 처음부터 */ } if (!CHARS[save.char]) save.char = 0;
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 사생활 보호 창 */ } };
const btns = [...document.querySelectorAll<HTMLButtonElement>('#btns button')], view = new View($<HTMLCanvasElement>('#view')), ctl = new Controls($('#pad'), $('#knob'), btns);
let sim: Sim, ai: Ai, me = -1, paused = false, playing = false, slow = 0, acc = 0, noteT = 0, label = '', got = { pts: 0, block: 0, second: 0, ankle: 0, steal: 0 }; mute(save.mute);

const shuffle = <V>(a: V[]) => a.map(v => [Math.random(), v] as const).sort((x, y) => x[0] - y[0]).map(v => v[1]);
function start(human: boolean) {
  const mine = CHARS[save.char], rest = shuffle(CHARS.map((_, i) => i).filter(i => i !== save.char));
  // 내 팀에 가드와 큰 선수가 고루 들어가게 한 명은 다른 덩치에서 고른다
  const big = (i: number) => CHARS[i].height > 1.9, k = rest.findIndex(i => big(i) !== (mine.height > 1.9)), first = rest.splice(k, 1)[0], second = rest.pop()!, seed = Math.random() * 1e9 | 0;
  const order = (l: number[]) => l.sort((a, b) => CHARS[a].height - CHARS[b].height), team = order([save.char, first, second]);
  me = human ? team.indexOf(save.char) : -1; sim = new Sim([team, order(rest)], seed); ai = new Ai(sim, seed + 1, me); view.players(sim, me); slow = acc = 0; got = { pts: 0, block: 0, second: 0, ankle: 0, steal: 0 }; ctl.clear();
  if (import.meta.env.DEV || location.search.includes('debug')) Object.assign(window, { hoops: { get sim() { return sim; }, get me() { return me; }, get ai() { return ai; }, view, step: tick, set paused(v: boolean) { paused = v; } } });
}
function play() { start(true); playing = ctl.active = true; paused = false; $('#menu').hidden = true; $('#game').hidden = false; note('노란 고리가 나'); wake(); }
function menu() { playing = ctl.active = false; $('#menu').hidden = false; $('#game').hidden = true; cards(); start(false); }
function cards() {
  $('#rec').textContent = save.win + save.lose ? `${save.win}승 ${save.lose}패` : ''; const box = $('#cards'), had = box.contains(document.activeElement);
  box.replaceChildren(...CHARS.map((c, i) => { const b = document.createElement('button'); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(i === save.char)); b.style.setProperty('--c', '#' + c.color.toString(16).padStart(6, '0')); b.innerHTML = `<small>${c.pos} · ${Math.round(c.height * 100)}cm</small><strong>${c.name}</strong><small>${c.tag}</small><small>난이도 ${c.hard}</small>`; b.onclick = () => { save.char = i; store(); cards(); }; return b; }));
  if (had) (box.children[save.char] as HTMLElement).focus(); const c = CHARS[save.char]; $('#tip').textContent = `기술 「${c.skillName}」 ${c.tip}`;
}
function panel(title: string, html: string, a: [string, () => void], b?: [string, () => void]) { $('#ptitle').textContent = title; $('#pbody').innerHTML = html; const x = $('#pa'), y = $('#pb'); const set = (el: HTMLElement, v?: [string, () => void]) => { el.hidden = !v; if (v) { el.textContent = v[0]; el.onclick = () => { $('#panel').hidden = true; v[1](); }; } }; set(x, a); set(y, b); $('#panel').hidden = false; x.focus(); }
const HOW = `<ul><li><b>슛</b> 짧게 누르면 페이크, 누르고 있다가 막대가 초록 칸에 올 때 떼면 슛</li><li><b>돌파</b> 달리는 중에 한 번 더 누르면 방향 전환. 상대 중심이 무너지면 넘어집니다</li><li><b>패스</b> 막대로 고른 쪽 동료에게. 공이 없을 때는 달라는 신호</li><li><b>블록</b> 상대 발이 뜨는 것을 보고. 페이크에 뛰면 뚫립니다</li><li><b>버티기</b> 누르고 있으면 느려지지만 안 흔들립니다</li><li><b>도움</b> 동료가 두 번째 블록을 준비합니다. 대신 한 명이 빕니다</li></ul><p>공을 뺏으면 3점선 밖에 나갔다 와야 합니다. 키보드: WASD, J 슛·블록, K 돌파·스틸, L 패스·버티기, I 기술·도움</p>`;
const how = (then: () => void) => panel('하는 법', HOW, ['알겠어요', () => { save.seen = true; store(); then(); }]);
function pause() { if (!playing || paused || sim.phase === 'over') return; paused = true; ctl.clear(); panel('잠깐 멈춤', HOW, ['계속하기', () => { paused = false; }], ['그만두기', menu]); }
const note = (s: string) => { $('#note').textContent = s; noteT = 1.8; };
function pop(i: number, s: string, cls = '') { const p = sim.p[i], q = view.screen(p.x, 2.5 + p.y, p.z), e = document.createElement('span'); e.textContent = s; e.className = cls; e.style.left = Math.max(80, Math.min(innerWidth - 80, q.x)) + 'px'; e.style.top = Math.max(110, q.y) + 'px'; $('#pops').append(e); setTimeout(() => e.remove(), 1100); }
function hear(e: Ev) {
  if (!playing) return;
  switch (e.k) {
    case 'release': pop(e.by, (e.contest === 'open' ? '노마크' : e.contest === 'hand' ? '방해받음' : '바짝 막힘') + (e.by === me && !sim.p[me].act.close ? { good: ' · 타이밍 완벽', ok: '', bad: ' · 타이밍 어긋남' }[e.q] : ''), e.contest === 'open' ? '' : 'bad'); break;
    case 'score': sfx.swish(); view.swish(); pop(e.by, `+${e.pts}`, 'big'); if (e.by === me) got.pts += e.pts; break;
    case 'miss': sfx.rim(); break;
    case 'block': sfx.block(); view.bump(e.second ? 1 : .6); pop(e.by, e.second ? '협력 블록!' : e.caught ? '잡았다!' : '블록!', 'big'); if (e.second) slow = .45; if (e.by === me) got.block++; if (e.second && sim.p[e.by].team === sim.p[me].team) got.second++; break;
    case 'ankle': sfx.ankle(); pop(e.on, e.fall ? '앵클 브레이커!' : '휘청!', e.fall ? 'big' : ''); if (e.fall) { slow = .45; view.bump(.5); } if (e.by === me) got.ankle++; break;
    case 'steal': if (e.ok) { sfx.steal(); pop(e.by, '스틸!', 'big'); if (e.by === me) got.steal++; } break;
    case 'intercept': sfx.steal(); pop(e.by, '가로채기!', 'big'); if (e.by === me) got.steal++; break;
    case 'drive': case 'cross': case 'fake': case 'jump': sfx.shoe(); break;
    case 'switch': pop(e.by, '손 바꾸기'); break; case 'chain': if (e.by === me) { sfx.chain(); pop(e.by, `이음 ${sim.p[me].chain}`); } break; case 'flub': if (e.by === me) pop(e.by, '박자를 놓쳤다', 'bad'); break;
    case 'pass': sfx.pass(); break; case 'bounce': sfx.bounce(); break; case 'help': if (e.by === me) pop(me, '도와줘!'); break;
    case 'violation': sfx.horn(); note('14초를 넘겼습니다'); break; case 'mustclear': note('먼저 3점선 밖으로'); break;
    case 'start': note(sim.off === sim.p[me].team ? '우리 공격' : '수비'); break; case 'golden': note('동점! 먼저 넣으면 끝'); break;
    case 'over': sfx.horn(); over(); break;
  }
}
function over() {
  const t = sim.p[me].team, win = sim.score[t] > sim.score[1 - t]; if (win) save.win++; else save.lose++; store(); ctl.clear();
  setTimeout(() => panel(win ? '이겼습니다' : '졌습니다', `<p>${sim.score[0]} 대 ${sim.score[1]}</p><dl>${([['득점', got.pts], ['블록', got.block], ['팀 협력 블록', got.second], ['흔들기', got.ankle], ['스틸', got.steal]] as const).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`, ['한 판 더', play], ['선수 고르기', menu]), 900);
}
function tick() { ai.observe(); const inp = sim.p.map(p => p.i === me ? ctl.read(mode()) : ai.input(p.i)); sim.step(inp); for (const e of sim.events) hear(e); }
const mode = (): Mode => sim.carrier?.i === me ? 'ball' : (sim.carrier || sim.ball.mode === 'pass') && sim.off === sim.p[me].team ? 'off' : 'def';
let dribT = 0;
function hud(dt: number) {
  const p = sim.p[me], m = mode(), key = m + p.c.skillName; if (key !== label) { label = key; const t = { ball: ['슛', '돌파', '패스', p.c.skillName], off: ['', '', '공 줘!', ''], def: ['블록', '스틸', '버티기', '도움'] }[m]; btns.forEach((b, i) => { b.textContent = t[i]; b.classList.toggle('off', !t[i]); b.disabled = false; }); }
  btns[3].classList.toggle('off', m === 'off' || m === 'ball' && p.cd > 0); $('#s0').textContent = String(sim.score[0]); $('#s1').textContent = String(sim.score[1]); const s = Math.ceil(sim.time); $('#time').textContent = sim.golden ? '연장' : `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; const c = $('#clock'); c.textContent = String(Math.max(0, Math.ceil(sim.clock))); c.classList.toggle('low', sim.clock < 4);
  const mt = $('#meter'), show = m === 'ball' && p.act.k === 'shot' && !p.act.close; mt.hidden = !show; if (show) { const q = view.screen(p.x, 1.6 + p.y, p.z); mt.style.left = q.x + 34 + 'px'; mt.style.top = q.y - 50 + 'px'; (mt.firstElementChild as HTMLElement).style.height = Math.min(100, p.act.t / .85 * 100) + '%'; }
  const bal = $('#bal'); (bal.lastElementChild as HTMLElement).style.transform = `scaleX(${Math.max(0, p.balance / 100)})`; bal.classList.toggle('low', p.balance < 50); if ((noteT -= dt) < 0) $('#note').textContent = '';
  if (sim.carrier && (dribT += dt) > .571) { dribT = 0; sfx.bounce(); }
}
let last = performance.now();
function frame(now: number) {
  requestAnimationFrame(frame); const real = Math.min(.1, (now - last) / 1000); last = now; if (paused) return; slow = Math.max(0, slow - real); const dt = real * (slow > 0 ? .3 : 1); acc += dt;
  while (acc >= DT) { acc -= DT; tick(); } if (!playing && sim.phase === 'over') start(false); view.draw(sim, Math.max(0, me), dt); if (playing) hud(real);
}
$('#go').onclick = () => save.seen ? play() : how(play); $('#howto').onclick = () => how(() => {}); $('#pause').onclick = pause; document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
cards(); void loadDolls().then(() => { $<HTMLButtonElement>('#go').disabled = false; $('#go').textContent = '경기 시작'; menu(); last = performance.now(); requestAnimationFrame(frame); }, () => { $('#go').textContent = '불러오지 못했습니다'; });
