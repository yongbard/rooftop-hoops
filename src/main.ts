import './style.css';
import { CHARS, TALENTS, TALENT_MAX, grow, scale, type Char } from './core/chars.ts';
import { LADDER, lineup } from './core/ladder.ts';
import { SHEET } from './core/sheet.ts';
import { MOVES } from './core/moves.ts';
import { Lesson, STEPS } from './core/lesson.ts';
import { earn, left, readSave } from './core/save.ts';
import { DT, Sim, type Ev } from './core/sim.ts';
import { Ai, PLAIN } from './core/ai.ts';
import { View } from './game/view.ts';
import { MOVE_POSE, SKILL_POSE, type PoseName } from './game/poses.ts';
import { ICON, radar } from './ui.ts';
import { Controls, type Mode } from './game/controls.ts';
import { loadDolls } from './game/doll.ts';
import { loadProps } from './game/world.ts';
import { beat, mute, setMusic, sfx, wake } from './game/sound.ts';

const $ = <E extends HTMLElement = HTMLElement>(q: string) => document.querySelector<E>(q)!, KEY = 'rooftop-hoops';
let kept: string | null = null; try { kept = localStorage.getItem(KEY); } catch { /* 사생활 보호 창 */ } const save = readSave(kept);
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 사생활 보호 창 */ } };
const btns = [...document.querySelectorAll<HTMLButtonElement>('#btns button')], view = new View($<HTMLCanvasElement>('#view')), ctl = new Controls($('#pad'), $('#knob'), btns);
let sim: Sim, ai: Ai, me = -1, paused = false, playing = false, slow = 0, acc = 0, noteT = 0, label = '', tally: number[][] = [], foe = -1, pick = 0, lesson: Lesson | null = null;

/** ?court 는 확인 도구가 코트만 볼 때 쓴다 */
const court = /[?&]court/.test(location.search), hex = (c: Char) => '#' + c.color.toString(16).padStart(6, '0'), face = (c: Char, team: 0 | 1 = 0) => view.snap(c, team, 'face', true);
const SCREENS = ['title', 'menu', 'who', 'dojo', 'vs', 'game', 'end'];
/** 화면을 바꾸고 그 위로 띠가 쓸고 지나가게 한다 */
function go(to: string) { for (const s of SCREENS) $('#' + s).hidden = s !== to; const w = $('#wipe'); w.classList.remove('on'); void w.offsetWidth; w.classList.add('on'); sfx.whoosh(); }
const shuffle = <V>(a: V[]) => a.map(v => [Math.random(), v] as const).sort((x, y) => x[0] - y[0]).map(v => v[1]);
function start(human: boolean) {
  const mine = CHARS[save.char], team2 = human && foe >= 0 ? lineup(LADDER[foe], mine.id) : null, rest = shuffle(CHARS.map((_, i) => i).filter(i => i !== save.char && !team2?.includes(i)));
  // 내 팀에 가드와 큰 선수가 고루 들어가게 한 명은 다른 덩치에서 고른다
  const big = (i: number) => CHARS[i].height > 1.9, k = rest.findIndex(i => big(i) !== (mine.height > 1.9)), first = rest.splice(k, 1)[0], second = rest.pop()!, seed = Math.random() * 1e9 | 0;
  const order = (l: number[]) => l.sort((a, b) => CHARS[a].height - CHARS[b].height), team = order([save.char, first, second]);
  me = human ? team.indexOf(save.char) : -1; const rival = team2 ? LADDER[foe] : null;
  sim = new Sim([team.map(i => human && i === save.char ? grow(CHARS[i], save.grown[mine.id]?.t ?? []) : CHARS[i]), rival ? order(team2!).map(i => scale(CHARS[i], rival.k)) : order(rest.slice(0, 3))], seed); ai = new Ai(sim, seed + 1, me, [PLAIN, rival?.style ?? PLAIN]); view.players(sim, me); slow = acc = 0; tally = sim.p.map(() => [0, 0, 0, 0, 0]); label = ''; ctl.clear();
  if (import.meta.env.DEV || location.search.includes('debug')) Object.assign(window, { hoops: { get sim() { return sim; }, get me() { return me; }, get ai() { return ai; }, get lesson() { return lesson; }, view, step: tick, set paused(v: boolean) { paused = v; }, cast(a: number[], b: number[]) { me = -1; sim = new Sim([a, b], 1); ai = new Ai(sim, 1); view.players(sim, -1); } } });
}
const SOUND = ['소리 모두', '효과음만', '소리 끔'];
function sound(k = save.snd) { save.snd = k % 3; mute(save.snd === 2); setMusic(save.snd === 0); $('#snd').innerHTML = ICON.snd[save.snd]; $('#snd').setAttribute('aria-label', SOUND[save.snd]); } sound();
function learn() { foe = -1; start(true); const s = sim, i = me; [s.p[0], s.p[i]] = [s.p[i], s.p[0]]; s.p.forEach((p, k) => { p.i = k; }); me = 0; view.players(sim, 0); lesson = new Lesson(sim); view.show(null); buttons(); playing = ctl.active = true; paused = false; go('game'); ctl.clear(); teach(); wake(); }
const teach = () => { if (lesson && !lesson.over) { note(`${lesson.i + 1}/${STEPS.length} ${lesson.step.say}`); $('#note').classList.add('long'); noteT = 1e9; } };
function learnTick() {
  const l = lesson!, was = l.i, r = l.tick(ctl.read(mode())); for (const e of sim.events) view.event(e, sim); for (const e of sim.events) if (e.k !== 'start' && e.k !== 'mustclear') hear(e);
  if (r === 'good') { pop(me, '좋아요!', 'big'); sfx.chain(); } else if (r === 'again') { ctl.clear(); pop(me, l.i === 5 ? '속았습니다. 발을 보세요' : '다시 한번', 'bad'); }
  if (l.over) { save.seen = true; store(); lesson = null; playing = ctl.active = false; panel('배우기 끝', '<p>이제 도장 첫 상대와 붙을 만합니다. 막히면 언제든 다시 배울 수 있습니다.</p>', ['도장 깨기', ladder], ['로비', menu]); } else if (l.i !== was || r) { if (l.i !== was) ctl.clear(); teach(); }
}
function play() {
  lesson = null; noteT = 0; paused = false; playing = false; start(true); view.show(null); buttons(); const side = (t: 0 | 1) => sim.p.filter(p => p.team === t).map(p => `<figure style="--c:${hex(p.c)}"><img src="${t ? view.snap(p.c, 1, 'cool', true) : face(p.c)}" alt=""><figcaption><small>${p.c.pos}</small> ${p.c.name}</figcaption></figure>`).join('');
  $('#vs').innerHTML = `<div class="us"><h2>우리 팀</h2>${side(0)}</div><div class="them"><h2>${foe >= 0 ? LADDER[foe].name : '연습 상대'}</h2>${side(1)}</div><b>VS</b>`; go('vs'); wake(); let done = false;
  const on = () => { if (done) return; done = true; go('game'); playing = ctl.active = true; ctl.clear(); note(sim.off === sim.p[me].team ? '우리 공격' : '수비'); }; $('#vs').onclick = on; setTimeout(on, 2800);
}
/** 로비 */
function menu() {
  lesson = null; noteT = 0; paused = playing = ctl.active = false; start(false); const c = CHARS[save.char], n = left(save, c.id), at = Math.min(save.step, LADDER.length - 1), t = LADDER[at]; view.show(c);
  $<HTMLImageElement>('#myface').src = face(c); $('#plate').style.setProperty('--c', hex(c)); $('#rank').textContent = save.step ? save.step === LADDER.length ? '옥상 주인' : `도장 ${save.step}개 깬 팀` : '새로 온 팀'; $('#rec').textContent = save.win + save.lose ? `${save.win}승 ${save.lose}패` : '첫 경기를 기다리는 중';
  $('#hero').innerHTML = `<small style="--c:${hex(c)}">${c.pos}</small><b>${c.name}</b><span>${c.tag}</span>`; $('#next').textContent = save.step === LADDER.length ? '모두 깼습니다. 다시 붙어 보세요' : `다음 상대 ${t.name}`;
  $('#go .pips').innerHTML = LADDER.map((_, i) => `<i class="${i < save.step ? 'on' : ''}"></i>`).join(''); $('#go .cast').innerHTML = lineup(t, c.id).map(i => `<img src="${face(CHARS[i], 1)}" alt="">`).join('');
  $('#info2').innerHTML = ICON.team + '선수'; $('#grow').innerHTML = ICON.up + '재능' + (n ? `<em>${n}</em>` : ''); go('menu');
}
function panel(title: string, html: string, a: [string, () => void], b?: [string, () => void]) { $('#ptitle').textContent = title; $('#pbody').innerHTML = html; const x = $('#pa'), y = $('#pb'); const set = (el: HTMLElement, v?: [string, () => void]) => { el.hidden = !v; if (v) { el.textContent = v[0]; el.onclick = () => { $('#panel').hidden = true; v[1](); }; } }; set(x, a); set(y, b); $('#panel').hidden = false; x.focus({ preventScroll: true }); }
const HOW = `<ul><li><b>슛</b> 짧게 누르면 페이크, 누르고 있다가 막대가 초록 칸에 올 때 떼면 슛</li><li><b>돌파</b> 달리는 중에 한 번 더 누르면 방향 전환. 상대 중심이 무너지면 넘어집니다</li><li><b>패스</b> 막대로 고른 쪽 동료에게. 공이 없을 때는 달라는 신호</li><li><b>블록</b> 상대 발이 뜨는 것을 보고. 페이크에 뛰면 뚫립니다</li><li><b>버티기</b> 누르고 있으면 느려지지만 안 흔들립니다</li><li><b>도움</b> 동료가 두 번째 블록을 준비합니다. 대신 한 명이 빕니다</li><li><b>둘째 기술</b> 맨 위 버튼. 공을 가졌을 때, 공이 없을 때, 수비할 때 서로 다른 기술로 바뀝니다. 흐리면 아직 못 쓰는 때입니다</li><li><b>궁극기</b> 노란 칸이 다 차면 쓸 수 있습니다. 득점, 블록, 흔들기, 스틸로 빨리 찹니다</li></ul><p>공을 뺏으면 3점선 밖에 나갔다 와야 합니다.</p><p class="keys">키보드: WASD, J 슛·블록, K 돌파·스틸, L 패스·버티기, I 기술·도움, U 둘째 기술, O 궁극기</p>`;
const how = (then: () => void) => panel('처음이신가요?', '<p>2분쯤 걸리는 배우기에서 슛, 페이크, 블록을 직접 눌러 볼 수 있습니다.</p>', ['배우기', learn], ['바로 하기', () => { save.seen = true; store(); then(); }]);
function pause() { if (!playing || paused || !lesson && sim.phase === 'over') return; paused = true; ctl.clear(); panel('잠깐 멈춤', HOW, ['계속하기', () => { paused = false; }], ['그만두기', menu]); }
/** 도장 깨기 상대 고르기 */
function ladder() {
  pick = Math.min(pick, save.step, LADDER.length - 1); view.show(null); go('dojo');
  const draw = () => {
    const t = LADDER[pick], hard = Math.ceil((pick + 1) / LADDER.length * 5);
    $('#map').innerHTML = `<svg viewBox="0 0 4 2" preserveAspectRatio="none" aria-hidden="true"><path d="M.5 .5H3.5V1.5H.5"/></svg>` + LADDER.map((v, i) => { const shut = i > save.step, c = CHARS.find(q => q.id === v.who[0])!; return `<button style="--c:${hex(c)};order:${i < 4 ? i : 11 - i}" aria-pressed="${i === pick}" ${shut ? 'disabled' : ''}><span>${shut ? ICON.lock : `<img src="${face(c, 1)}" alt="">`}${i < save.step ? `<em>${ICON.check}</em>` : ''}</span><b>${i + 1}. ${shut ? '???' : v.name}</b></button>`; }).join('');
    $('#foe').innerHTML = `<h3>${t.name}</h3><div class="hard" aria-label="세기 ${hard}">${'<i class="on"></i>'.repeat(hard)}${'<i></i>'.repeat(5 - hard)}</div><div class="cast">${lineup(t, CHARS[save.char].id).map(i => `<figure style="--c:${hex(CHARS[i])}"><img src="${face(CHARS[i], 1)}" alt=""><figcaption>${CHARS[i].name}</figcaption></figure>`).join('')}</div><p>${t.habit}</p><button id="fight" class="main">붙어 보자<small>이기면 재능 +3</small></button>`;
    $('#map').querySelectorAll('button').forEach((b, i) => { b.onclick = () => { pick = i; draw(); $('#map').querySelectorAll('button')[i].focus(); }; }); $('#fight').onclick = () => { foe = pick; play(); };
  }; draw();
}
/** 선수 화면: 모습, 능력, 기술, 재능 */
let tab = 0, seen = 0, slot = 0;
function who(i = save.char, t = tab) {
  const first = $('#who').hidden, was = seen; seen = i; tab = t; const c = CHARS[i], s = SHEET[c.id], m = MOVES[c.id]; if (first) { slot = 0; go('who'); } if (first || was !== i) view.show(c);
  $('#wname').innerHTML = `<small style="--c:${hex(c)}">${c.pos}</small><b>${c.name}</b><span>${s.num}번 · ${Math.round(c.height * 100)}cm · 난이도 ${c.hard}</span>`; document.querySelectorAll('#who .tabs button').forEach((b, k) => { b.setAttribute('aria-selected', String(k === tab)); (b as HTMLElement).onclick = () => who(seen, k); });
  const body = $('#wbody'), n = left(save, c.id), g = save.grown[c.id]; body.scrollTop = 0;
  if (tab === 0) body.innerHTML = `${radar(c)}<div><p>${s.who}</p><p><b>강점</b> ${c.tag}</p><p><b>약점</b> ${s.weak}</p></div>`;
  if (tab === 1) {
    const all: [string, string, string, PoseName][] = [['공격 1', c.skillName, s.skill, SKILL_POSE[c.skill]], ['공격 2', m.two.name, m.two.tip, MOVE_POSE[c.id].two], ['공 없이', m.off.name, m.off.tip, MOVE_POSE[c.id].off], ['수비', m.def.name, m.def.tip, MOVE_POSE[c.id].def], ['특성', ...s.trait, 'cheer'], ['궁극기', c.ult, c.ultTip, 'slam']], [k, name, tip] = all[slot];
    body.innerHTML = `<div class="moves" role="radiogroup" aria-label="기술">${all.map(([k, nm, , p], x) => `<button role="radio" aria-checked="${x === slot}" class="${x === 5 ? 'gold' : ''}"><img src="${view.snap(c, 0, p)}" alt=""><b>${nm}</b><small>${k}</small></button>`).join('')}</div><div class="tip"><small>${k}</small><b>${name}</b><p>${tip}</p></div>`; body.querySelectorAll('button').forEach((b, x) => { b.onclick = () => { slot = x; who(seen); body.querySelectorAll('button')[x].focus(); }; });
  }
  if (tab === 2) {
    body.innerHTML = `<p class="left">남은 점수 <b>${n}</b><small>도장에서 이기면 3점, 지면 1점. 연습 경기는 이기면 1점</small></p><div class="tal">${TALENTS.map((q, x) => { const v = g?.t[x] ?? 0; return `<div><span>${q.name}<small>${q.tip}</small></span><i aria-label="${v}단계">${'<u class="on"></u>'.repeat(v)}${'<u></u>'.repeat(TALENT_MAX - v)}</i><button aria-label="${q.name} 올리기" ${n && v < TALENT_MAX ? '' : 'disabled'}>+</button></div>`; }).join('')}</div>${g?.t.some(v => v) ? '<button id="redo">처음부터 다시 나누기</button>' : ''}`;
    body.querySelectorAll<HTMLButtonElement>('.tal button').forEach((b, x) => { b.onclick = () => { g.t[x]++; store(); sfx.chain(); who(seen); }; }); const r = body.querySelector<HTMLButtonElement>('#redo'); if (r) r.onclick = () => { g.t.fill(0); store(); who(seen); };
  }
  const box = $('#cards'), had = box.contains(document.activeElement); box.innerHTML = CHARS.map((q, x) => `<button role="radio" aria-checked="${x === seen}" aria-label="${q.name}" style="--c:${hex(q)}"><img src="${face(q)}" alt=""><small>${q.pos}</small>${x === save.char ? `<em>${ICON.check}</em>` : ''}</button>`).join('');
  box.querySelectorAll('button').forEach((b, x) => { b.onclick = () => who(x); }); const cur = box.children[seen] as HTMLElement; if (had) cur.focus({ preventScroll: true }); box.scrollLeft = cur.offsetLeft - box.clientWidth / 2 + cur.offsetWidth / 2; $('#wok').onclick = () => { save.char = seen; store(); menu(); };
}
const note = (s: string) => { const e = $('#note'); e.textContent = s; e.className = ''; void e.offsetWidth; e.className = 'on'; noteT = 1.8; };
function pop(i: number, s: string, cls = '') { const p = sim.p[i], q = view.screen(p.x, 2.5 + p.y, p.z), e = document.createElement('span'); e.textContent = s; e.className = cls; e.style.left = Math.max(80, Math.min(innerWidth - 80, q.x)) + 'px'; e.style.top = Math.max(110, q.y) + 'px'; $('#pops').append(e); setTimeout(() => e.remove(), 1100); }
/** 궁극기 이름이 화면을 가로지르는 띠 */
function cut(i: number) { const c = sim.p[i].c, e = document.createElement('div'); e.className = 'cut'; e.style.setProperty('--c', '#' + c.color.toString(16).padStart(6, '0')); e.innerHTML = `<img src="${face(c, sim.p[i].team)}" alt=""><b>${c.ult}</b><small>${c.name}</small>`; document.querySelectorAll('.cut').forEach(v => v.remove()); $('#game').append(e); setTimeout(() => e.remove(), 1200); }
function hear(e: Ev) {
  if (!playing) return;
  switch (e.k) {
    case 'release': pop(e.by, (e.contest === 'open' ? '노마크' : e.eased ? '막아도 쏜다' : e.contest === 'hand' ? '방해받음' : '바짝 막힘') + (e.by === me && !sim.p[me].act.close ? { good: ' · 타이밍 완벽', ok: '', bad: ' · 타이밍 어긋남' }[e.q] : ''), e.contest === 'open' ? '' : 'bad'); break;
    case 'score': sfx.swish(); if (e.pts === 3 || view.dunked) sfx.cheer(); for (const q of sim.p) if (q.team === sim.p[e.by].team) view.dolls[q.i].cheer = q.i === e.by ? 1.4 : .7; pop(e.by, `+${e.pts}`, 'big'); tally[e.by][0] += e.pts; break;
    case 'miss': sfx.rim(); break;
    case 'block': sfx.block(); pop(e.by, e.second ? '협력 블록!' : e.caught ? '잡았다!' : '블록!', 'big'); if (e.second) slow = .45; tally[e.by][1]++; if (e.second) tally[e.by][4]++; break;
    case 'ankle': sfx.ankle(); pop(e.on, e.fall ? '앵클 브레이커!' : '휘청!', e.fall ? 'big' : ''); if (e.fall) { slow = .45; sfx.cheer(); } tally[e.by][3]++; break;
    case 'steal': if (e.ok) { sfx.steal(); pop(e.by, '스틸!', 'big'); tally[e.by][2]++; } break;
    case 'intercept': sfx.steal(); pop(e.by, '가로채기!', 'big'); tally[e.by][2]++; break;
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
  // 이긴 팀에서 가장 잘한 선수를 세운다
  const worth = (i: number) => tally[i][0] + tally[i][1] * 1.5 + tally[i][2] * 1.2 + tally[i][3], best = sim.p.filter(p => p.team === (win ? t : 1 - t)).sort((a, b) => worth(b.i) - worth(a.i) || b.i - a.i)[0], ps = sim.p, mine = me, score = sim.score, next = first && save.step < LADDER.length;
  setTimeout(() => {
    playing = ctl.active = false; view.show(best.c, best.team, true); sfx.clap(); if (win) sfx.win(); $('#end').className = 'screen ' + (win ? 'win' : 'lose'); $('#mvp').innerHTML = `<small>최고의 선수</small><b>${best.c.name}</b>`;
    $('#ebody').innerHTML = `<h2>${win ? '승리' : '패배'}<span>${score[t]} : ${score[1 - t]}</span></h2><table><thead><tr><th></th>${['득점', '블록', '스틸', '흔들기', '협력'].map(v => `<th scope="col">${v}</th>`).join('')}</tr></thead><tbody>${ps.map(p => `<tr class="t${p.team}${p.i === mine ? ' me' : ''}"><th scope="row"><img src="${face(p.c, p.team)}" alt="">${p.c.name}</th>${tally[p.i].map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table><p>${more ? `<em>재능 점수 +${more}</em>` : ''}${first ? next ? `다음 상대는 ${LADDER[save.step].name}` : '도장을 모두 깼습니다!' : ''}</p>`;
    $('#again').textContent = next ? '다음 상대' : '한 판 더'; $('#again').onclick = next ? ladder : play; go('end');
  }, 1300);
}
function tick() { if (lesson) return learnTick(); ai.observe(); const inp = sim.p.map(p => p.i === me ? ctl.read(mode()) : ai.input(p.i)); sim.step(inp); for (const e of sim.events) { view.event(e, sim); hear(e); } }
const mode = (): Mode => sim.carrier?.i === me ? 'ball' : (sim.carrier || sim.ball.mode === 'pass') && sim.off === sim.p[me].team ? 'off' : 'def';
let dribT = 0, top1 = 0, KEYS: Record<Mode, [string, PoseName][]>;
/** 버튼 이름과 그림. 경기 중에 멈칫하지 않게 미리 다 찍어 둔다 */
function buttons() {
  const c = sim.p[me].c, m = MOVES[c.id], q = MOVE_POSE[c.id], no: [string, PoseName] = ['', 'face']; KEYS = { ball: [['슛', 'shoot'], ['돌파', 'drive'], ['패스', 'toss'], [c.skillName, SKILL_POSE[c.skill]], no, [m.two.name, q.two]], off: [no, no, ['공 줘!', 'cheer'], no, no, [m.off.name, q.off]], def: [['블록', 'block'], ['스틸', 'steal'], ['버티기', 'hold'], ['도움', 'cheer'], no, [m.def.name, q.def]] };
  for (const l of Object.values(KEYS)) for (const [n, p] of l) if (n) view.snap(c, 0, p); for (const p of sim.p) face(p.c, p.team); btns[4].innerHTML = `<img src="${face(c)}" alt=""><span></span>`;
}
function hud(dt: number) {
  const p = sim.p[me], m = mode(), key = m; if (key !== label) { label = key; KEYS[m].forEach(([v, pose], i) => { if (i === 4) return; const b = btns[i]; b.classList.toggle('off', !v); b.innerHTML = v ? `<img src="${view.snap(p.c, 0, pose)}" alt=""><span>${v}</span><i></i>` : ''; }); }
  const cool = (b: HTMLElement, left: number, max: number) => { b.style.setProperty('--cd', String(Math.min(100, Math.max(0, left / max * 100)))); const e = b.querySelector('i'); if (e) e.textContent = left > 0 ? String(Math.ceil(left)) : ''; }; top1 = p.cd > 0 ? Math.max(top1, p.cd) : 0; cool(btns[3], m === 'ball' ? p.cd : 0, top1 || 1); const s2 = m === 'ball' ? 'two' : m; cool(btns[5], m === 'ball' ? p.cd2 : m === 'off' ? p.cdO : p.cdD, MOVES[p.c.id][s2].cd);
  btns[3].classList.toggle('off', m === 'off' || m === 'ball' && p.cd > 0); btns[5].classList.toggle('off', !(m !== 'def' || sim.off !== p.team) || !sim.ready(p, s2)); const u = btns[4]; u.style.setProperty('--u', String(p.ultT > 0 ? p.ultT / p.c.ultDur * 100 : p.ult)); u.classList.toggle('ready', p.ult >= 100); u.lastElementChild!.textContent = p.ultT > 0 ? String(Math.ceil(p.ultT)) : p.ult >= 100 ? '궁극기' : `${p.ult | 0}%`; $('#s0').textContent = String(sim.score[0]); $('#s1').textContent = String(sim.score[1]); const s = Math.ceil(sim.time); $('#time').textContent = sim.golden ? '연장' : `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; const c = $('#clock'); c.textContent = String(Math.max(0, Math.ceil(sim.clock))); c.classList.toggle('low', sim.clock < 4);
  const mt = $('#meter'), show = m === 'ball' && p.act.k === 'shot' && !p.act.close; mt.hidden = !show; if (show) { const q = view.screen(p.x, 1.6 + p.y, p.z); mt.style.left = q.x + 34 + 'px'; mt.style.top = q.y - 50 + 'px'; (mt.firstElementChild as HTMLElement).style.height = Math.min(100, p.act.t / .85 * 100) + '%'; }
  const bal = $('#bal'); (bal.lastElementChild as HTMLElement).style.transform = `scaleX(${Math.max(0, p.balance / 100)})`; bal.classList.toggle('low', p.balance < 50); if ((noteT -= dt) < 0) $('#note').className = '';
  if (sim.carrier && (dribT += dt) > .571) { dribT = 0; sfx.bounce(); }
}
let last = performance.now();
function frame(now: number) {
  requestAnimationFrame(frame); const real = Math.max(0, Math.min(.1, (now - last) / 1000)); // 첫 화면의 시각은 last 보다 앞설 수 있다. 음수면 공 좌표가 깨진다
  last = now; beat(!paused && !document.hidden); if (paused) return; if (real < .1) view.pace(real); slow = Math.max(0, slow - real); const dt = real * (slow > 0 ? .3 : 1); acc += dt;
  while (acc >= DT) { acc -= DT; if (playing || court) tick(); } if (court && !playing && sim.phase === 'over') start(false); view.draw(sim, Math.max(0, me), dt); if (playing) hud(real);
}
$('#go').onclick = () => save.seen ? ladder() : how(ladder); $('#free').onclick = () => { foe = -1; if (save.seen) play(); else how(play); }; $('#grow').onclick = () => who(save.char, 2); $('#info2').onclick = () => who(save.char, 1); $('#plate').onclick = () => who(save.char, 0); $('#learn').onclick = learn; $('#home').onclick = menu;
$('#snd').onclick = () => { sound(save.snd + 1); store(); wake(); }; $('#tips').onclick = () => panel('조작법', HOW, ['알겠어요', () => {}]); $('#pause').onclick = pause; document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
$('#tips').innerHTML = ICON.help; $('#pause').innerHTML = ICON.pause; $('#full').innerHTML = ICON.full; $('#full').hidden = !document.fullscreenEnabled; $('#full').onclick = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen().then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => { /* 돌려 잠그지 못하는 기기 */ }); };
document.querySelectorAll<HTMLElement>('.back').forEach(b => { b.innerHTML = ICON.back; b.onclick = menu; }); document.addEventListener('click', e => { if ((e.target as HTMLElement).closest('button')) sfx.tap(); });
// 로비와 선수 화면에서 선수를 손가락으로 돌려 본다
for (const q of ['#hero', '#spin']) { const e = $(q); let x = 0; e.addEventListener('pointerdown', v => { e.setPointerCapture(v.pointerId); x = v.clientX; }); e.addEventListener('pointermove', v => { if (!e.hasPointerCapture(v.pointerId)) return; view.turn += (v.clientX - x) * .012; x = v.clientX; }); }
void Promise.all([loadDolls(), loadProps().then(g => { view.scene.add(g); }), document.fonts.load('20px Black', '옥상').catch(() => {})]).then(() => {
  pick = save.step; last = performance.now(); if (court) { for (const s of SCREENS) $('#' + s).hidden = true; start(false); requestAnimationFrame(frame); return; }
  // 초상 열두 장을 한 장씩 찍으며 막대를 채운다
  let n = 0; const one = () => { if (n < CHARS.length) { if (!sim) start(false); face(CHARS[n++]); $('#load i').style.transform = `scaleX(${n / CHARS.length})`; setTimeout(one); return; } const t = $<HTMLButtonElement>('#title'); view.show(CHARS[save.char]); t.classList.add('ok'); t.disabled = false; $('#tap').textContent = '화면을 눌러 시작'; t.onclick = () => { wake(); menu(); }; requestAnimationFrame(frame); }; one();
}, () => { $('#tap').textContent = '불러오지 못했습니다. 새로 고침해 주세요'; });
