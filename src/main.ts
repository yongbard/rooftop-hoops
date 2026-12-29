import './style.css';
import { CHARS, TALENTS, TALENT_MAX, grow, scale } from './core/chars.ts';
import { LADDER, lineup } from './core/ladder.ts';
import { BARS, SHEET, bar } from './core/sheet.ts';
import { MOVES } from './core/moves.ts';
import { Lesson, STEPS } from './core/lesson.ts';
import { earn, left, readSave } from './core/save.ts';
import { DT, Sim, type Ev } from './core/sim.ts';
import { Ai, PLAIN } from './core/ai.ts';
import { View } from './game/view.ts';
import { Controls, type Mode } from './game/controls.ts';
import { loadDolls } from './game/doll.ts';
import { beat, mute, setMusic, sfx, wake } from './game/sound.ts';

const $ = <E extends HTMLElement = HTMLElement>(q: string) => document.querySelector<E>(q)!, KEY = 'rooftop-hoops';
let kept: string | null = null; try { kept = localStorage.getItem(KEY); } catch { /* 사생활 보호 창 */ } const save = readSave(kept);
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 사생활 보호 창 */ } };
const btns = [...document.querySelectorAll<HTMLButtonElement>('#btns button')], view = new View($<HTMLCanvasElement>('#view')), ctl = new Controls($('#pad'), $('#knob'), btns);
let sim: Sim, ai: Ai, me = -1, paused = false, playing = false, slow = 0, acc = 0, noteT = 0, label = '', got = { pts: 0, block: 0, second: 0, ankle: 0, steal: 0 }, foe = -1, pick = 0, lesson: Lesson | null = null;

const shuffle = <V>(a: V[]) => a.map(v => [Math.random(), v] as const).sort((x, y) => x[0] - y[0]).map(v => v[1]);
function start(human: boolean) {
  const mine = CHARS[save.char], team2 = human && foe >= 0 ? lineup(LADDER[foe], mine.id) : null, rest = shuffle(CHARS.map((_, i) => i).filter(i => i !== save.char && !team2?.includes(i)));
  // 내 팀에 가드와 큰 선수가 고루 들어가게 한 명은 다른 덩치에서 고른다
  const big = (i: number) => CHARS[i].height > 1.9, k = rest.findIndex(i => big(i) !== (mine.height > 1.9)), first = rest.splice(k, 1)[0], second = rest.pop()!, seed = Math.random() * 1e9 | 0;
  const order = (l: number[]) => l.sort((a, b) => CHARS[a].height - CHARS[b].height), team = order([save.char, first, second]);
  me = human ? team.indexOf(save.char) : -1; const rival = team2 ? LADDER[foe] : null;
  sim = new Sim([team.map(i => human && i === save.char ? grow(CHARS[i], save.grown[mine.id]?.t ?? []) : CHARS[i]), rival ? order(team2!).map(i => scale(CHARS[i], rival.k)) : order(rest.slice(0, 3))], seed); ai = new Ai(sim, seed + 1, me, [PLAIN, rival?.style ?? PLAIN]); view.players(sim, me); slow = acc = 0; got = { pts: 0, block: 0, second: 0, ankle: 0, steal: 0 }; ctl.clear();
  if (import.meta.env.DEV || location.search.includes('debug')) Object.assign(window, { hoops: { get sim() { return sim; }, get me() { return me; }, get ai() { return ai; }, get lesson() { return lesson; }, view, step: tick, set paused(v: boolean) { paused = v; }, cast(a: number[], b: number[]) { me = -1; sim = new Sim([a, b], 1); ai = new Ai(sim, 1); view.players(sim, -1); } } });
}
const SOUND = ['소리 모두', '효과음만', '소리 끔'];
function sound(k = save.snd) { save.snd = k % 3; mute(save.snd === 2); setMusic(save.snd === 0); $('#snd').textContent = SOUND[save.snd]; } sound();
function learn() { foe = -1; start(true); const s = sim, i = me; [s.p[0], s.p[i]] = [s.p[i], s.p[0]]; s.p.forEach((p, k) => { p.i = k; }); me = 0; view.players(sim, 0); lesson = new Lesson(sim); playing = ctl.active = true; paused = false; $('#menu').hidden = true; $('#game').hidden = false; ctl.clear(); teach(); wake(); }
const teach = () => { if (lesson && !lesson.over) { $('#note').textContent = `${lesson.i + 1}/${STEPS.length} ${lesson.step.say}`; noteT = 1e9; } };
function learnTick() {
  const l = lesson!, was = l.i, r = l.tick(ctl.read(mode())); for (const e of sim.events) view.event(e, sim); for (const e of sim.events) if (e.k !== 'start' && e.k !== 'mustclear') hear(e);
  if (r === 'good') { pop(me, '좋아요!', 'big'); sfx.chain(); } else if (r === 'again') { ctl.clear(); pop(me, l.i === 5 ? '속았습니다. 발을 보세요' : '다시 한번', 'bad'); }
  if (l.over) { save.seen = true; store(); lesson = null; playing = ctl.active = false; panel('배우기 끝', '<p>이제 도장 첫 상대와 붙을 만합니다. 막히면 언제든 다시 배울 수 있습니다.</p>', ['도장 깨기', () => { menu(); ladder(); }], ['선수 고르기', menu]); } else if (l.i !== was || r) { if (l.i !== was) ctl.clear(); teach(); }
}
function play() { lesson = null; noteT = 0; start(true); playing = ctl.active = true; paused = false; $('#menu').hidden = true; $('#game').hidden = false; note(foe >= 0 ? LADDER[foe].name : '노란 고리가 나'); wake(); }
function menu() { lesson = null; noteT = 0; playing = ctl.active = false; $('#menu').hidden = false; $('#game').hidden = true; cards(); start(false); }
function cards() {
  $('#rec').textContent = save.win + save.lose ? `${save.win}승 ${save.lose}패` : ''; const box = $('#cards'), had = box.contains(document.activeElement);
  box.replaceChildren(...CHARS.map((c, i) => { const b = document.createElement('button'); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(i === save.char)); b.style.setProperty('--c', '#' + c.color.toString(16).padStart(6, '0')); b.innerHTML = `<small>${c.pos} · ${Math.round(c.height * 100)}cm</small><strong>${c.name}</strong><small class="tag">${c.tag}</small><small>난이도 ${c.hard}</small>`; b.onclick = () => { save.char = i; store(); cards(); }; return b; }));
  if (had) (box.children[save.char] as HTMLElement).focus(); const c = CHARS[save.char]; $('#tip').innerHTML = `<span>${c.tag}. </span>기술 ${c.skillName}, ${MOVES[c.id].two.name}, ${MOVES[c.id].off.name}, ${MOVES[c.id].def.name}. 궁극기 ${c.ult}`; const n = left(save, c.id); $('#grow').textContent = n ? `재능 +${n}` : '재능'; $('#go').textContent = `도장 깨기 ${save.step}/${LADDER.length}`;
}
function panel(title: string, html: string, a: [string, () => void], b?: [string, () => void]) { $('#ptitle').textContent = title; $('#pbody').innerHTML = html; const x = $('#pa'), y = $('#pb'); const set = (el: HTMLElement, v?: [string, () => void]) => { el.hidden = !v; if (v) { el.textContent = v[0]; el.onclick = () => { $('#panel').hidden = true; v[1](); }; } }; set(x, a); set(y, b); $('#panel').hidden = false; x.focus({ preventScroll: true }); }
const HOW = `<ul><li><b>슛</b> 짧게 누르면 페이크, 누르고 있다가 막대가 초록 칸에 올 때 떼면 슛</li><li><b>돌파</b> 달리는 중에 한 번 더 누르면 방향 전환. 상대 중심이 무너지면 넘어집니다</li><li><b>패스</b> 막대로 고른 쪽 동료에게. 공이 없을 때는 달라는 신호</li><li><b>블록</b> 상대 발이 뜨는 것을 보고. 페이크에 뛰면 뚫립니다</li><li><b>버티기</b> 누르고 있으면 느려지지만 안 흔들립니다</li><li><b>도움</b> 동료가 두 번째 블록을 준비합니다. 대신 한 명이 빕니다</li><li><b>둘째 기술</b> 맨 위 버튼. 공을 가졌을 때, 공이 없을 때, 수비할 때 서로 다른 기술로 바뀝니다. 흐리면 아직 못 쓰는 때입니다</li><li><b>궁극기</b> 노란 칸이 다 차면 쓸 수 있습니다. 득점, 블록, 흔들기, 스틸로 빨리 찹니다</li></ul><p>공을 뺏으면 3점선 밖에 나갔다 와야 합니다. 키보드: WASD, J 슛·블록, K 돌파·스틸, L 패스·버티기, I 기술·도움, U 둘째 기술, O 궁극기</p>`;
const how = (then: () => void) => panel('처음이신가요?', '<p>2분쯤 걸리는 배우기에서 슛, 페이크, 블록을 직접 눌러 볼 수 있습니다.</p>', ['배우기', learn], ['바로 하기', () => { save.seen = true; store(); then(); }]);
function pause() { if (!playing || paused || !lesson && sim.phase === 'over') return; paused = true; ctl.clear(); panel('잠깐 멈춤', HOW, ['계속하기', () => { paused = false; }], ['그만두기', menu]); }
/** 도장 깨기 상대 고르기 */
function ladder() {
  pick = Math.min(pick, save.step, LADDER.length - 1);
  const draw = () => {
    const t = LADDER[pick]; $('#pbody').innerHTML = `<div class="teams">${LADDER.map((v, i) => `<button aria-pressed="${i === pick}" ${i > save.step ? 'disabled' : ''}>${i + 1}. ${i > save.step ? '???' : v.name}${i < save.step ? ' ✓' : ''}</button>`).join('')}</div><p><b>${lineup(t, CHARS[save.char].id).map(i => CHARS[i].name).join(', ')}</b><br>${t.habit}</p>`;
    $('#pbody').querySelectorAll('button').forEach((b, i) => { b.onclick = () => { pick = i; draw(); (document.querySelectorAll('.teams button')[i] as HTMLElement).focus(); }; });
  };
  panel('도장 깨기', '', ['경기 시작', () => { foe = pick; play(); }], ['닫기', () => {}]); draw();
}
/** 선수 보기: 모습, 능력치, 기술 목록 */
function who(i = save.char) {
  i = (i + CHARS.length) % CHARS.length; const c = CHARS[i], s = SHEET[c.id], m = MOVES[c.id]; view.show(c); $('#menu').hidden = true; $('#who').hidden = false; $('#wbody').scrollTop = 0;
  $('#wbody').innerHTML = `<h2>${s.num}번 ${c.name}</h2><p>${c.pos} · ${Math.round(c.height * 100)}cm · 난이도 ${c.hard}. ${s.who}</p><div class="bars">${BARS.map(([n, f]) => { const v = bar(f(c)); return `<span>${n} <i aria-label="${v}칸">${'●'.repeat(v)}${'○'.repeat(5 - v)}</i></span>`; }).join('')}</div><dl>${[['공격 1', c.skillName, s.skill], ['공격 2', m.two.name, m.two.tip], ['공 없이', m.off.name, m.off.tip], ['수비', m.def.name, m.def.tip], ['특성', ...s.trait], ['궁극기', c.ult, c.ultTip]].map(([k, n, t]) => `<dt>${n}</dt><dd><small>${k}</small> ${t}</dd>`).join('')}<dt>약점</dt><dd>${s.weak}</dd></dl>`;
  const out = () => { $('#who').hidden = true; view.show(null); menu(); }; $('#wprev').onclick = () => who(i - 1); $('#wnext').onclick = () => who(i + 1); $('#wok').onclick = () => { save.char = i; store(); out(); };
}
function talents() {
  const c = CHARS[save.char], draw = () => {
    const g = save.grown[c.id], n = left(save, c.id); $('#pbody').innerHTML = `<p>남은 점수 <b>${n}</b>. 도장 경기에서 이기면 3점, 지면 1점, 연습 경기는 이기면 1점입니다.</p><div class="tal">${TALENTS.map((t, i) => { const v = g?.t[i] ?? 0; return `<div><span>${t.name}<small>${t.tip}</small></span><i aria-label="${v}단계">${'●'.repeat(v)}${'○'.repeat(TALENT_MAX - v)}</i><button aria-label="${t.name} 올리기" ${n && v < TALENT_MAX ? '' : 'disabled'}>+</button></div>`; }).join('')}</div>`;
    $('#pbody').querySelectorAll('button').forEach((b, i) => { b.onclick = () => { save.grown[c.id].t[i]++; store(); draw(); }; });
  };
  panel(`${c.name}의 재능`, '', ['닫기', cards], ['처음부터 다시 나누기', () => { save.grown[c.id]?.t.fill(0); store(); talents(); }]); draw();
}
const note = (s: string) => { $('#note').textContent = s; noteT = 1.8; };
function pop(i: number, s: string, cls = '') { const p = sim.p[i], q = view.screen(p.x, 2.5 + p.y, p.z), e = document.createElement('span'); e.textContent = s; e.className = cls; e.style.left = Math.max(80, Math.min(innerWidth - 80, q.x)) + 'px'; e.style.top = Math.max(110, q.y) + 'px'; $('#pops').append(e); setTimeout(() => e.remove(), 1100); }
/** 궁극기 이름이 화면을 가로지르는 띠 */
function cut(i: number) { const c = sim.p[i].c, e = document.createElement('div'); e.className = 'cut'; e.style.setProperty('--c', '#' + c.color.toString(16).padStart(6, '0')); e.innerHTML = `<b>${c.ult}</b><small>${c.name}</small>`; document.querySelectorAll('.cut').forEach(v => v.remove()); $('#game').append(e); setTimeout(() => e.remove(), 1200); }
function hear(e: Ev) {
  if (!playing) return;
  switch (e.k) {
    case 'release': pop(e.by, (e.contest === 'open' ? '노마크' : e.eased ? '막아도 쏜다' : e.contest === 'hand' ? '방해받음' : '바짝 막힘') + (e.by === me && !sim.p[me].act.close ? { good: ' · 타이밍 완벽', ok: '', bad: ' · 타이밍 어긋남' }[e.q] : ''), e.contest === 'open' ? '' : 'bad'); break;
    case 'score': sfx.swish(); for (const q of sim.p) if (q.team === sim.p[e.by].team) view.dolls[q.i].cheer = q.i === e.by ? 1.4 : .7; pop(e.by, `+${e.pts}`, 'big'); if (e.by === me) got.pts += e.pts; break;
    case 'miss': sfx.rim(); break;
    case 'block': sfx.block(); pop(e.by, e.second ? '협력 블록!' : e.caught ? '잡았다!' : '블록!', 'big'); if (e.second) slow = .45; if (e.by === me) got.block++; if (e.second && sim.p[e.by].team === sim.p[me].team) got.second++; break;
    case 'ankle': sfx.ankle(); pop(e.on, e.fall ? '앵클 브레이커!' : '휘청!', e.fall ? 'big' : ''); if (e.fall) slow = .45; if (e.by === me) got.ankle++; break;
    case 'steal': if (e.ok) { sfx.steal(); pop(e.by, '스틸!', 'big'); if (e.by === me) got.steal++; } break;
    case 'intercept': sfx.steal(); pop(e.by, '가로채기!', 'big'); if (e.by === me) got.steal++; break;
    case 'drive': case 'cross': case 'fake': case 'jump': sfx.shoe(); break;
    case 'ult': sfx.ult(); pop(e.by, sim.p[e.by].c.ult, 'big'); cut(e.by); slow = .3; break; case 'screen': sfx.shoe(); break; case 'trick': pop(e.by, sim.p[e.by].c.skillName); break;
    case 'switch': pop(e.by, '손 바꾸기'); break; case 'chain': if (e.by === me) { sfx.chain(); pop(e.by, `이음 ${sim.p[me].chain}`); } break; case 'flub': if (e.by === me) pop(e.by, '박자를 놓쳤다', 'bad'); break;
    case 'move': if (e.by !== me && e.slot !== 'two') break; sfx.shoe(); pop(e.by, MOVES[sim.p[e.by].c.id][e.slot].name); break; case 'pass': sfx.pass(); break; case 'bounce': sfx.bounce(); break; case 'help': if (e.by === me) pop(me, '도와줘!'); break;
    case 'violation': sfx.horn(); note('14초를 넘겼습니다'); break; case 'mustclear': note('먼저 3점선 밖으로'); break;
    case 'start': note(sim.off === sim.p[me].team ? '우리 공격' : '수비'); break; case 'golden': note('동점! 먼저 넣으면 끝'); break;
    case 'over': sfx.horn(); over(); break;
  }
}
function over() {
  const t = sim.p[me].team, win = sim.score[t] > sim.score[1 - t]; if (win) save.win++; else save.lose++; const more = earn(save, CHARS[save.char].id, foe >= 0 ? win ? 3 : 1 : win ? 1 : 0), first = win && foe >= 0 && foe === save.step; if (first) { save.step++; pick = save.step; } store(); ctl.clear();
  setTimeout(() => panel(win ? '이겼습니다' : '졌습니다', `<p>${sim.score[0]} 대 ${sim.score[1]}${more ? `. 재능 점수 +${more}` : ''}${first ? save.step === LADDER.length ? '. 도장을 모두 깼습니다!' : `. 다음 상대는 「${LADDER[save.step].name}」` : ''}</p><dl>${([['득점', got.pts], ['블록', got.block], ['팀 협력 블록', got.second], ['흔들기', got.ankle], ['스틸', got.steal]] as const).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`, first && save.step < LADDER.length ? ['다음 상대', () => { menu(); ladder(); }] : ['한 판 더', play], ['선수 고르기', menu]), 900);
}
function tick() { if (lesson) return learnTick(); ai.observe(); const inp = sim.p.map(p => p.i === me ? ctl.read(mode()) : ai.input(p.i)); sim.step(inp); for (const e of sim.events) { view.event(e, sim); hear(e); } }
const mode = (): Mode => sim.carrier?.i === me ? 'ball' : (sim.carrier || sim.ball.mode === 'pass') && sim.off === sim.p[me].team ? 'off' : 'def';
let dribT = 0;
function hud(dt: number) {
  const p = sim.p[me], m = mode(), key = m + p.c.skillName; if (key !== label) { label = key; const t = { ball: ['슛', '돌파', '패스', p.c.skillName, '', MOVES[p.c.id].two.name], off: ['', '', '공 줘!', '', '', MOVES[p.c.id].off.name], def: ['블록', '스틸', '버티기', '도움', '', MOVES[p.c.id].def.name] }[m]; t.forEach((v, i) => { if (i === 4) return; const b = btns[i]; b.textContent = v; b.classList.toggle('off', !v); b.disabled = false; }); }
  btns[3].classList.toggle('off', m === 'off' || m === 'ball' && p.cd > 0); btns[5].classList.toggle('off', !(m !== 'def' || sim.off !== p.team) || !sim.ready(p, m === 'ball' ? 'two' : m)); const u = btns[4]; u.style.setProperty('--u', String(p.ultT > 0 ? p.ultT / p.c.ultDur * 100 : p.ult)); u.classList.toggle('ready', p.ult >= 100); u.textContent = p.ultT > 0 ? String(Math.ceil(p.ultT)) : '궁극기'; $('#s0').textContent = String(sim.score[0]); $('#s1').textContent = String(sim.score[1]); const s = Math.ceil(sim.time); $('#time').textContent = sim.golden ? '연장' : `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; const c = $('#clock'); c.textContent = String(Math.max(0, Math.ceil(sim.clock))); c.classList.toggle('low', sim.clock < 4);
  const mt = $('#meter'), show = m === 'ball' && p.act.k === 'shot' && !p.act.close; mt.hidden = !show; if (show) { const q = view.screen(p.x, 1.6 + p.y, p.z); mt.style.left = q.x + 34 + 'px'; mt.style.top = q.y - 50 + 'px'; (mt.firstElementChild as HTMLElement).style.height = Math.min(100, p.act.t / .85 * 100) + '%'; }
  const bal = $('#bal'); (bal.lastElementChild as HTMLElement).style.transform = `scaleX(${Math.max(0, p.balance / 100)})`; bal.classList.toggle('low', p.balance < 50); if ((noteT -= dt) < 0) $('#note').textContent = '';
  if (sim.carrier && (dribT += dt) > .571) { dribT = 0; sfx.bounce(); }
}
let last = performance.now();
function frame(now: number) {
  requestAnimationFrame(frame); const real = Math.max(0, Math.min(.1, (now - last) / 1000)); // 첫 화면의 시각은 last 보다 앞설 수 있다. 음수면 공 좌표가 깨진다
  last = now; beat(playing && !paused && !document.hidden); if (paused) return; if (real < .1) view.pace(real); slow = Math.max(0, slow - real); const dt = real * (slow > 0 ? .3 : 1); acc += dt;
  while (acc >= DT) { acc -= DT; tick(); } if (!playing && sim.phase === 'over') start(false); view.draw(sim, Math.max(0, me), dt); if (playing) hud(real);
}
$('#go').onclick = () => save.seen ? ladder() : how(ladder); $('#free').onclick = () => { foe = -1; if (save.seen) play(); else how(play); }; $('#grow').onclick = talents; $('#info2').onclick = () => who(); $('#learn').onclick = learn; $('#snd').onclick = () => { sound(save.snd + 1); store(); wake(); }; $('#pause').onclick = pause; document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
cards(); void loadDolls().then(() => { $<HTMLButtonElement>('#go').disabled = false; $<HTMLButtonElement>('#free').disabled = $<HTMLButtonElement>('#learn').disabled = false; pick = save.step; menu(); last = performance.now(); requestAnimationFrame(frame); }, () => { $('#go').textContent = '불러오지 못했습니다'; });
