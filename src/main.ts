import './style.css';
import { CHARS, TALENTS, TALENT_MAX, grow, scale, type Char } from './core/chars.ts';
import { LADDER, dojo, lineup, type Team } from './core/ladder.ts';
import { CUP_K, LENGTHS, LEVELS, PLACES, RULES, bracket, dayOf, today } from './core/modes.ts';
import { claim, count, opened } from './core/goals.ts';
import { Recorder, type Frame } from './core/replay.ts';
import { Shootout } from './core/shootout.ts';
import { GREET, WORDS } from './core/words.ts';
import { cupPage, dayPage, endingPage, freePage, goalsPage, hex, recordPage, settingsPage } from './pages.ts';
import { SHEET } from './core/sheet.ts';
import { MOVES } from './core/moves.ts';
import { Lesson, STEPS } from './core/lesson.ts';
import { ANK, AST, BLK, COUNTS, DUNK, DUO, PTS, REB, STL, THREE, earn, left, readSave, record, type Settings } from './core/save.ts';
import { DRIVE_COST, DRIVE_WAIT, DT, Sim, dist, type Ev } from './core/sim.ts';
import { Ai, PLAIN } from './core/ai.ts';
import { View } from './game/view.ts';
import { MOVE_POSE, SKILL_POSE, type PoseName } from './game/poses.ts';
import { ICON, radar } from './ui.ts';
import { Controls, type Mode } from './game/controls.ts';
import { loadDolls } from './game/doll.ts';
import { loadProps } from './game/world.ts';
import { beat, setRain, setVolume, sfx, wake } from './game/sound.ts';

const $ = <E extends HTMLElement = HTMLElement>(q: string) => document.querySelector<E>(q)!, KEY = 'rooftop-hoops';
let kept: string | null = null; try { kept = localStorage.getItem(KEY); } catch { /* 사생활 보호 창 */ } let save = readSave(kept);
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 사생활 보호 창 */ } };
const btns = [...document.querySelectorAll<HTMLButtonElement>('#btns button')], view = new View($<HTMLCanvasElement>('#view')), ctl = new Controls($('#pad'), $('#knob'), btns);
let sim: Sim, ai: Ai, me = -1, paused = false, playing = false, slow = 0, acc = 0, noteT = 0, label = '', tally: number[][] = [], pick = 0, lesson: Lesson | null = null, shot: Shootout | null = null, rec: Recorder | null = null, behind = 0, feed = { by: -1, to: -1, t: 0 };
/** 지금 하는 경기. foe 는 상대 팀(없으면 아무나 셋), n 은 도장 번호 */
interface Match { kind: 'free' | 'dojo' | 'cup' | 'day'; foe: Team | null; n: number; rule: number; place: number; team?: number[]; day?: string }
let match: Match = { kind: 'free', foe: null, n: 0, rule: 0, place: 0 };

/** ?court 는 확인 도구가 코트만 볼 때 쓴다 */
const court = /[?&]court/.test(location.search), face = (c: Char, team: 0 | 1 = 0) => view.snap(c, team, 'face', true);
const SCREENS = ['title', 'menu', 'who', 'dojo', 'page', 'vs', 'game', 'replay', 'end'];
/** 화면을 바꾸고 그 위로 띠가 쓸고 지나가게 한다 */
function go(to: string) { for (const s of SCREENS) $('#' + s).hidden = s !== to; const w = $('#wipe'); w.classList.remove('on'); void w.offsetWidth; w.classList.add('on'); sfx.whoosh(); }
const shuffle = <V>(a: V[]) => a.map(v => [Math.random(), v] as const).sort((x, y) => x[0] - y[0]).map(v => v[1]);
function start(human: boolean) {
  const id = (i: number) => CHARS[i].id, own = match.team, lead = human && own ? own[0] : save.char, mine = CHARS[lead], used = human ? own ?? [save.char, ...save.mates.map(m => CHARS.findIndex(c => c.id === m))] : [save.char], rival = human ? match.foe : null, team2 = rival ? lineup(rival, used.map(id)) : null, rest = shuffle(CHARS.map((_, i) => i).filter(i => !used.includes(i) && !team2?.includes(i))), crew = [...used];
  // 비워 둔 동료 자리에는 덩치가 다른 선수부터 넣는다
  const big = (i: number) => CHARS[i].height > 1.9; while (crew.length < 3) { const k = crew.length < 2 ? rest.findIndex(i => big(i) !== (mine.height > 1.9)) : 0; crew.push(rest.splice(Math.max(0, k), 1)[0]); }
  const seed = Math.random() * 1e9 | 0, order = (l: number[]) => l.sort((a, b) => CHARS[a].height - CHARS[b].height), team = order(crew), lv = LEVELS[save.set.level], st = rival?.style ?? PLAIN, rule = human ? RULES[match.rule] : {};
  me = human ? team.indexOf(lead) : -1;
  sim = new Sim([team.map(i => human && i === lead ? grow(CHARS[i], save.grown[mine.id]?.t ?? []) : CHARS[i]), order(team2 ?? rest.slice(0, 3)).map(i => human ? scale(CHARS[i], (rival?.k ?? 1) * lv.k) : CHARS[i])], seed, human && !own ? LENGTHS[save.set.len] : 180, rule);
  ai = new Ai(sim, seed + 1, me, [PLAIN, human ? { ...st, react: Math.max(-.05, st.react + lv.react), bite: st.bite * lv.bite } : PLAIN]); fresh();
  if (import.meta.env.DEV || location.search.includes('debug')) Object.assign(window, { hoops: { get sim() { return sim; }, get me() { return me; }, get ai() { return ai; }, get lesson() { return lesson; }, get shot() { return shot; }, get save() { return save; }, chars: CHARS, view, step: tick, hud: () => hud(DT), set paused(v: boolean) { paused = v; }, cast(a: number[], b: number[]) { me = -1; sim = new Sim([a, b], 1); ai = new Ai(sim, 1); view.players(sim, -1); } } });
}
/** 새 경기를 시작할 때 지난 경기의 것을 비운다 */
function fresh() { past = null; view.players(sim, me); slow = acc = behind = 0; tally = sim.p.map(() => COUNTS.map(() => 0)); feed = { by: -1, to: -1, t: 0 }; rec = new Recorder(sim.p[Math.max(0, me)].team); label = ''; ctl.clear(); }
/** 설정한 것을 소리와 화면에 옮긴다 */
function apply() { const s = save.set; setVolume([s.fx, s.music, s.amb]); document.body.classList.toggle('lefty', s.left); document.body.style.setProperty('--bs', ['.88', '1', '1.13'][s.size]); view.lite(s.lite); view.dress(save.kit, save.ball); }
function place(i: number) { view.place(i); setRain(i === 1); }
const buzz = (n: number | number[]) => { if (save.set.buzz) navigator.vibrate?.(n); };
/** 내 선수가 0 번인 판을 만든다. 배우기와 슛 대결이 쓴다 */
function alone() { match = { kind: 'free', foe: null, n: 0, rule: 0, place: 0 }; start(true); const s = sim, i = me; [s.p[0], s.p[i]] = [s.p[i], s.p[0]]; s.p.forEach((p, k) => { p.i = k; }); me = 0; view.players(sim, 0); }
function enter(kind = '') { view.aim = false; view.show(null); buttons(); playing = ctl.active = true; paused = false; $('#game').dataset.kind = kind; $('#n0').textContent = kind ? '점수' : '우리'; $('#n1').textContent = kind ? '최고' : '상대'; go('game'); ctl.clear(); wake(); }
function learn() { shot = null; place(0); alone(); lesson = new Lesson(sim); enter(); teach(); }
/** 슛 대결 */
function shootout() { lesson = null; place(0); alone(); shot = new Shootout(sim); enter('shoot'); view.aim = true; noteT = 0; note('막대가 초록 칸에 올 때 떼세요'); }
function shootTick() {
  const s = shot!, v = s.tick(ctl.read('ball')); for (const e of sim.events) { view.event(e, sim); if (e.k === 'miss') sfx.rim(); if (e.k === 'score') { sfx.swish(); buzz(15); } } if (v) pop(0, v > 1 ? '+2 마지막 공!' : '+1', v > 1 ? 'big' : ''); if (!s.over || !playing) return;
  playing = ctl.active = false; const best = s.score > save.shoot; save.shoot = Math.max(save.shoot, s.score); const won = prizes(); store(); sfx.clap(); if (best) sfx.win(); panel(best ? '새 기록!' : '끝', `<p class="bigscore">${s.score}<small>/ 30점</small></p><p>${best ? '지금까지 가운데 가장 높습니다.' : `최고 기록은 ${save.shoot}점입니다.`} 자리마다 마지막 공은 2점입니다.</p>${won}`, ['다시 하기', shootout], ['로비', menu]);
}
/** 새로 이룬 과제와 열린 것을 글로 */
function prizes() { const was = count(save), n = claim(save), open = opened(was, count(save)); if (n.length) setTimeout(sfx.chain, 500); return n.length ? `<p class="prize">${n.map(g => `<em>과제 ${g.name}</em>`).join('')}${open.map(v => `<em class="new">열림: ${v}</em>`).join('')}</p>` : ''; }
const teach = () => { if (lesson && !lesson.over) { note(`${lesson.i + 1}/${STEPS.length} ${lesson.step.say}`); $('#note').classList.add('long'); noteT = 1e9; } };
function learnTick() {
  const l = lesson!, was = l.i, r = l.tick(ctl.read(mode())); for (const e of sim.events) view.event(e, sim); for (const e of sim.events) if (e.k !== 'start' && e.k !== 'mustclear') hear(e);
  if (r === 'good') { pop(me, '좋아요!', 'big'); sfx.chain(); } else if (r === 'again') { ctl.clear(); pop(me, l.i === 5 ? '속았습니다. 발을 보세요' : '다시 한번', 'bad'); }
  if (l.over) { save.seen = true; if (!save.done.includes('learn')) save.done.push('learn'); store(); lesson = null; playing = ctl.active = false; panel('배우기 끝', '<p>이제 도장 첫 상대와 붙을 만합니다. 막히면 언제든 다시 배울 수 있습니다.</p>', ['도장 깨기', ladder], ['로비', menu]); } else if (l.i !== was || r) { if (l.i !== was) ctl.clear(); teach(); }
}
function play(m = match) {
  match = m; lesson = null; shot = null; view.aim = false; noteT = 0; paused = false; playing = false; place(m.place); start(true); view.show(null); buttons(); $('#game').dataset.kind = ''; $('#n0').textContent = '우리'; $('#n1').textContent = '상대';
  const side = (t: 0 | 1) => sim.p.filter(p => p.team === t).map(p => `<figure style="--c:${hex(p.c)}"><img src="${t ? view.snap(p.c, 1, 'cool', true) : face(p.c)}" alt=""><figcaption><small>${p.c.pos}</small> ${p.c.name}</figcaption></figure>`).join(''), cap = m.foe && sim.p.find(p => p.team && p.c.id === m.foe!.who[0]) || sim.p[5], rule = RULES[m.rule];
  $('#vs').innerHTML = `<div class="us"><h2>우리 팀</h2>${side(0)}<q>${WORDS[sim.p[me].c.id][0]}</q></div><div class="them"><h2>${m.foe?.name ?? '연습 상대'}</h2>${side(1)}<q>${m.kind === 'dojo' ? GREET[m.n % 8][+(m.n > 7)] : WORDS[cap.c.id][0]}</q></div><b>VS</b>${m.rule ? `<p>${rule.name}<small>${rule.tip}</small></p>` : ''}`; go('vs'); wake(); let done = false;
  const on = () => { if (done || match !== m || $('#vs').hidden) return; done = true; go('game'); playing = ctl.active = true; ctl.clear(); note(sim.off === sim.p[me].team ? '우리 공격' : '수비'); }; $('#vs').onclick = on; setTimeout(on, m.rule ? 4200 : 3400);
}
const day = () => dayOf(new Date());
/** 로비 */
function menu() {
  view.aim = false; lesson = null; shot = null; noteT = 0; paused = playing = ctl.active = false; match = { kind: 'free', foe: null, n: 0, rule: 0, place: 0 }; place(0); start(false); const c = CHARS[save.char], n = CHARS.some(q => left(save, q.id)) ? left(save, c.id) : 0, end = LADDER.length * 2, at = Math.min(save.step, end - 1), t = dojo(at), b = save.cup && bracket(save.cup.seed); view.show(c);
  $<HTMLImageElement>('#myface').src = face(c); $('#plate').style.setProperty('--c', hex(c)); $('#rank').textContent = save.step === end ? '밤의 주인' : save.step >= LADDER.length ? '옥상 주인' : save.step ? `도장 ${save.step}개 깬 팀` : '새로 온 팀'; $('#rec').textContent = save.win + save.lose ? `${save.win}승 ${save.lose}패` : '첫 경기를 기다리는 중';
  $('#crew').innerHTML = [0, 1].map(i => { const m = CHARS.find(q => q.id === save.mates[i]); return m ? `<img src="${face(m)}" style="--c:${hex(m)}" alt="${m.name}">` : '<i>?</i>'; }).join('') + '<small>동료</small>';
  $('#hero').innerHTML = `<small style="--c:${hex(c)}">${c.pos}</small><b>${c.name}</b><span>${c.tag}</span>`; $('#next').textContent = save.step === end ? '모두 깼습니다. 다시 붙어 보세요' : `${at > 7 ? '밤의 도장' : '다음 상대'} ${t.name}`;
  $('#go .pips').innerHTML = LADDER.map((_, i) => `<i class="${i + (at > 7 ? 8 : 0) < save.step ? 'on' : ''}"></i>`).join(''); $('#go .cast').innerHTML = lineup(t, [c.id, ...save.mates]).map(i => `<img src="${face(CHARS[i], 1)}" alt="">`).join('');
  $('#cup small').textContent = b ? `${['첫 경기', '준결승', '결승'][save.cup!.round]}: ${LADDER[b[save.cup!.round][1] - 1].name}` : '세 번 이기면 우승'; $('#day small').textContent = save.day === day() ? '오늘은 이겼습니다' : RULES[today(day()).rule].name; $('#day').classList.toggle('dot', save.day !== day()); $('#shoot small').textContent = save.shoot ? `최고 ${save.shoot}점` : '60초, 25개';
  $('#info2').innerHTML = ICON.team + '선수' + (n ? `<em>${n}</em>` : ''); $('#goal').innerHTML = ICON.star + '과제'; $('#recs').innerHTML = ICON.bars + '기록'; $('#learn').innerHTML = ICON.book + '배우기'; go('menu');
}
/** 글과 단추로 된 화면 하나. 고른 단추의 data-k, data-v 를 on 에 준다 */
function page(title: string, html: () => string, on: (k: string, v: number) => void = () => {}, then?: () => void) {
  view.show(null); $('#page h2').textContent = title; const box = $('#pbox'); box.scrollTop = 0; if ($('#page').hidden) go('page');
  const draw = () => { const y = box.scrollTop; box.innerHTML = html(); box.scrollTop = y; box.querySelectorAll<HTMLButtonElement>('[data-k]').forEach(b => { b.onclick = () => { const { k, v } = b.dataset; on(k!, +v!); draw(); box.querySelector<HTMLElement>(`[data-k="${k}"][data-v="${v}"]`)?.focus({ preventScroll: true }); }; }); $('#page').querySelector(':scope>#start')?.remove(); const s = box.querySelector<HTMLButtonElement>('#start'); if (s && then) { s.onclick = then; $('#page').append(s); } const w = box.querySelector<HTMLButtonElement>('#wipeall'); if (w) w.onclick = () => panel('기록을 모두 지울까요?', '<p>도장, 재능, 과제, 기록이 모두 사라지고 되돌릴 수 없습니다.</p>', ['그대로 두기', () => {}], ['지우기', () => { save = readSave(null); store(); apply(); pick = 0; menu(); }]); }; draw();
}
const goals = () => page('과제', () => goalsPage(save), (k, v) => { save[k as 'ball' | 'kit'] = v; store(); apply(); }), records = () => page('기록', () => recordPage(save, face));
const settings = () => page('설정', () => settingsPage(save), (k, v) => { const s = save.set as unknown as Record<string, unknown>; s[k] = typeof s[k as keyof Settings] === 'boolean' ? v > 0 : v; store(); apply(); if (k === 'buzz' && v) buzz(40); if (k === 'fx') sfx.bounce(); });
let rule = 0;
const free = () => page('연습 경기', () => freePage(save, rule), (k, v) => { if (k === 'rule') rule = v; else { save.place = v; store(); } }, () => { const open = PLACES.map((_, i) => i).filter(i => PLACES[i].need <= count(save)); play({ kind: 'free', foe: null, n: 0, rule, place: save.place ? save.place - 1 : open[Math.random() * open.length | 0] }); });
const cup = () => page('옥상컵', () => cupPage(save, face), undefined, () => { if (!save.cup) { save.cup = { seed: Math.random() * 1e9 | 0, round: 0 }; store(); cup(); return; } const { seed, round } = save.cup, n = bracket(seed)[round][1] - 1; play({ kind: 'cup', foe: { ...LADDER[n], k: CUP_K[round] }, n, rule: 0, place: [3, 0, 1][round] }); });
const daily = () => { const at = day(), d = today(at); page('오늘의 한 판', () => dayPage(save, at, face), undefined, () => play({ kind: 'day', foe: LADDER[d.foe], n: d.foe, rule: d.rule, place: d.place, team: d.team, day: at })); };
const ending = (night: boolean) => page(night ? '끝' : '옥상 주인', () => endingPage(night, face), undefined, night ? menu : () => { pick = LADDER.length; ladder(); });
function panel(title: string, html: string, a: [string, () => void], b?: [string, () => void]) { $('#ptitle').textContent = title; $('#pbody').innerHTML = html; const x = $('#pa'), y = $('#pb'); const set = (el: HTMLElement, v?: [string, () => void]) => { el.hidden = !v; if (v) { el.textContent = v[0]; el.onclick = () => { $('#panel').hidden = true; v[1](); }; } }; set(x, a); set(y, b); $('#panel').hidden = false; x.focus({ preventScroll: true }); }
const HOW = `<ul><li><b>슛</b> 짧게 누르면 페이크, 누르고 있다가 막대가 초록 칸에 올 때 떼면 슛</li><li><b>돌파</b> 달리는 중에 한 번 더 누르면 방향 전환. 상대 중심이 무너지면 넘어집니다. 마구 누르면 공을 더듬으니 박자를 두고 누르세요. 한 번 돌파하면 2.5초 뒤에 다시 할 수 있습니다</li><li><b>체력</b> 돌파, 블록, 스틸에 듭니다. 바닥나면 느려지고 돌파를 못 합니다. 가만두면 다시 찹니다</li><li><b>패스</b> 막대로 고른 쪽 동료에게. 공이 없을 때는 달라는 신호</li><li><b>블록</b> 상대 발이 뜨는 것을 보고. 페이크에 뛰면 뚫립니다</li><li><b>버티기</b> 누르고 있으면 느려지지만 안 흔들립니다</li><li><b>도움</b> 동료가 두 번째 블록을 준비합니다. 대신 한 명이 빕니다</li><li><b>둘째 기술</b> 맨 위 버튼. 공을 가졌을 때, 공이 없을 때, 수비할 때 서로 다른 기술로 바뀝니다. 흐리면 아직 못 쓰는 때입니다</li><li><b>궁극기</b> 노란 칸이 다 차면 쓸 수 있습니다. 득점, 블록, 흔들기, 스틸로 빨리 찹니다</li></ul><p>공을 뺏으면 3점선 밖에 나갔다 와야 합니다.</p><p class="keys">키보드: WASD, J 슛·블록, K 돌파·스틸, L 패스·버티기, I 기술·도움, U 둘째 기술, O 궁극기</p>`;
const how = (then: () => void) => panel('처음이신가요?', '<p>2분쯤 걸리는 배우기에서 슛, 페이크, 블록을 직접 눌러 볼 수 있습니다.</p>', ['배우기', learn], ['바로 하기', () => { save.seen = true; store(); then(); }]);
function pause() { if (!playing || paused || !lesson && !shot && sim.phase === 'over') return; paused = true; ctl.clear(); panel('잠깐 멈춤', HOW, ['계속하기', () => { paused = false; }], ['그만두기', menu]); }
/** 도장 깨기 상대 고르기 */
const PLACE_OF = [0, 1, 0, 3, 2, 1, 1, 0];
function ladder() {
  const N = LADDER.length; pick = Math.min(pick, save.step, N * 2 - 1); view.show(null); go('dojo');
  const draw = () => {
    const night = pick >= N, base = night ? N : 0, t = dojo(pick), hard = Math.min(5, Math.ceil((pick % N + 1) / N * 4) + +night);
    $('#round').innerHTML = save.step >= N ? ['낮', '밤'].map((v, i) => `<button aria-pressed="${+night === i}">${v}</button>`).join('') : ''; $('#round').querySelectorAll('button').forEach((b, i) => { b.onclick = () => { pick = i ? Math.min(save.step, N * 2 - 1) : N - 1; draw(); }; }); $('#dojo').classList.toggle('night', night);
    $('#map').innerHTML = `<svg viewBox="0 0 4 2" preserveAspectRatio="none" aria-hidden="true"><path d="M.5 .5H3.5V1.5H.5"/></svg>` + LADDER.map((v, j) => { const i = base + j, shut = i > save.step, c = CHARS.find(q => q.id === v.who[0])!; return `<button style="--c:${hex(c)};order:${j < 4 ? j : 11 - j}" aria-pressed="${i === pick}" ${shut ? 'disabled' : ''}><span>${shut ? ICON.lock : `<img src="${face(c, 1)}" alt="">`}${i < save.step ? `<em>${ICON.check}</em>` : ''}</span><b>${j + 1}. ${shut && !night ? '???' : v.name}</b></button>`; }).join('');
    $('#foe').innerHTML = `<h3>${t.name}</h3><div class="hard" aria-label="세기 ${hard}">${'<i class="on"></i>'.repeat(hard)}${'<i></i>'.repeat(5 - hard)}</div><div class="cast">${lineup(t, [CHARS[save.char].id, ...save.mates]).map(i => `<figure style="--c:${hex(CHARS[i])}"><img src="${face(CHARS[i], 1)}" alt=""><figcaption>${CHARS[i].name}</figcaption></figure>`).join('')}</div><p>${t.habit}</p><button id="fight" class="main">붙어 보자<small>이기면 재능 +3</small></button>`;
    $('#map').querySelectorAll('button').forEach((b, j) => { b.onclick = () => { pick = base + j; draw(); $('#map').querySelectorAll('button')[j].focus(); }; }); $('#fight').onclick = () => play({ kind: 'dojo', foe: t, n: pick, rule: 0, place: night ? [1, 2][pick % 2] : PLACE_OF[pick] });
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
    body.innerHTML = `<p class="left">남은 점수 <b>${n}</b><small>도장과 오늘의 한 판은 이기면 3점, 옥상컵은 2점, 연습은 1점</small></p><div class="tal">${TALENTS.map((q, x) => { const v = g?.t[x] ?? 0; return `<div><span>${q.name}<small>${q.tip}</small></span><i aria-label="${v}단계">${'<u class="on"></u>'.repeat(v)}${'<u></u>'.repeat(TALENT_MAX - v)}</i><button aria-label="${q.name} 올리기" ${n && v < TALENT_MAX ? '' : 'disabled'}>+</button></div>`; }).join('')}</div>${g?.t.some(v => v) ? '<button id="redo">처음부터 다시 나누기</button>' : ''}`;
    body.querySelectorAll<HTMLButtonElement>('.tal button').forEach((b, x) => { b.onclick = () => { g.t[x]++; store(); sfx.chain(); who(seen); }; }); const r = body.querySelector<HTMLButtonElement>('#redo'); if (r) r.onclick = () => { g.t.fill(0); store(); who(seen); };
  }
  const box = $('#cards'), had = box.contains(document.activeElement); box.innerHTML = CHARS.map((q, x) => `<button role="radio" aria-checked="${x === seen}" aria-label="${q.name}" style="--c:${hex(q)}"><img src="${face(q)}" alt=""><small>${q.pos}</small>${x === save.char ? `<em>${ICON.check}</em>` : save.mates.includes(q.id) ? '<em class="mate">동료</em>' : ''}</button>`).join('');
  box.querySelectorAll('button').forEach((b, x) => { b.onclick = () => who(x); }); const cur = box.children[seen] as HTMLElement; if (had) cur.focus({ preventScroll: true }); box.scrollLeft = cur.offsetLeft - box.clientWidth / 2 + cur.offsetWidth / 2; $('#wok').onclick = () => { const old = CHARS[save.char].id; save.mates = save.mates.map(m => m === c.id ? old : m).filter(m => m !== c.id); save.char = seen; store(); menu(); };
  const mate = save.mates.includes(c.id), b = $<HTMLButtonElement>('#wmate'); b.textContent = seen === save.char ? '내 선수' : mate ? '동료에서 빼기' : '동료로 넣기'; b.disabled = seen === save.char; b.onclick = () => { save.mates = mate ? save.mates.filter(m => m !== c.id) : [...save.mates, c.id].slice(-2); store(); who(seen); };
}
const note = (s: string) => { const e = $('#note'); e.textContent = s; e.className = ''; void e.offsetWidth; e.className = 'on'; noteT = 1.8; };
function pop(i: number, s: string, cls = '') { const p = sim.p[i], q = view.screen(p.x, 2.5 + p.y, p.z), e = document.createElement('span'); e.textContent = s; e.className = cls; e.style.top = Math.max(140, q.y) + 'px'; $('#pops').append(e); const half = e.offsetWidth / 2 + 14; e.style.left = Math.max(half, Math.min(innerWidth - half, q.x)) + 'px';
  let y = e.offsetTop; const h = e.offsetHeight; for (const o of ([...$('#pops').children].slice(0, -1) as HTMLElement[]).sort((a, b) => a.offsetTop - b.offsetTop)) if (Math.abs(o.offsetLeft - e.offsetLeft) < (o.offsetWidth + e.offsetWidth) / 2 && y - h < o.offsetTop && o.offsetTop - o.offsetHeight < y) y = o.offsetTop + h + 4; e.style.top = y + 'px'; // 먼저 뜬 글과 겹치면 그 아래로
  setTimeout(() => e.remove(), 1100); }
/** 궁극기 이름이 화면을 가로지르는 띠 */
function cut(i: number) { const c = sim.p[i].c, e = document.createElement('div'); e.className = 'cut'; e.style.setProperty('--c', '#' + c.color.toString(16).padStart(6, '0')); e.innerHTML = `<img src="${view.snap(c, sim.p[i].team, 'roar', true)}" alt=""><b>${c.ult}</b><small>${c.name}</small>`; document.querySelectorAll('.cut').forEach(v => v.remove()); $('#game').append(e); setTimeout(() => e.remove(), 1200); }
function hear(e: Ev) {
  if (!playing) return;
  switch (e.k) {
    case 'release': { const q = sim.p[me], u = (q.act.t - .08) / .62; if (q.act.k === 'block' && q.team !== sim.p[e.by].team && dist(q, sim.p[e.by]) < 1.8 && !sim.events.some(v => v.k === 'block') && (u > .64 || u < .12)) pop(me, u > .64 ? '너무 빨리 떴다' : '늦게 떴다', 'bad'); else if (q.act.k === 'block' && !q.beat && q.team !== sim.p[e.by].team && u >= .22 && u <= .64 && dist(q, sim.p[e.by]) < 2.6 && !sim.events.some(v => v.k === 'block')) pop(me, '손이 안 닿았다', 'bad'); } if ((e.by === me || dist(sim.p[e.by], sim.p[me]) < 2.2 || e.contest === 'open') && !sim.events.some(v => v.k === 'block')) pop(e.by, (e.contest === 'open' ? sim.late(sim.p[e.by]) ? '수비가 늦었다' : '노마크' : e.eased ? '막아도 쏜다' : e.contest === 'hand' ? '방해받음' : '바짝 막힘') + (e.by === me && !sim.p[me].act.close ? { good: ' · 타이밍 완벽', ok: '', bad: ' · 타이밍 어긋남' }[e.q] : ''), e.contest === 'open' ? '' : 'bad'); break;
    case 'score': sfx.swish(); if (e.pts === 3 || view.dunked) sfx.cheer(); for (const q of sim.p) if (q.team === sim.p[e.by].team) view.dolls[q.i].cheer = q.i === e.by ? 1.4 : .7; pop(e.by, `+${e.pts}`, 'big'); tally[e.by][PTS] += e.pts; if (sim.ball.sx !== undefined && Math.hypot(sim.ball.sx, sim.ball.sz - 1.6) > 6.3) tally[e.by][THREE]++; if (view.dunked) tally[e.by][DUNK]++; if (feed.to === e.by && feed.t < 4.5) tally[feed.by][AST]++; feed.to = -1; if (sim.p[e.by].team === sim.p[me].team) buzz(e.by === me ? 35 : 15); break;
    case 'miss': sfx.rim(); break;
    case 'won': if (e.by === me || e.on === me) { pop(e.on, e.how === 'fake' ? '속았다!' : '제쳤다!', e.by === me ? 'win' : 'bad'); if (e.by === me) { sfx.chain(); buzz(20); } } break;
    case 'block': sfx.block(); pop(e.by, e.second ? '협력 블록!' : e.caught ? '잡았다!' : '블록!', 'big'); if (e.second) slow = .45; tally[e.by][BLK]++; if (e.second) tally[e.by][DUO]++; if (e.by === me || e.on === me) buzz([20, 30, 50]); break;
    case 'ankle': sfx.ankle(); pop(e.on, e.fall ? '앵클 브레이커!' : '휘청!', e.fall ? 'big' : ''); if (e.fall) { slow = .45; sfx.cheer(); } tally[e.by][ANK]++; if (e.on === me || e.by === me) buzz(60); break;
    case 'steal': if (e.ok) { sfx.steal(); pop(e.by, '스틸!', 'big'); tally[e.by][STL]++; } else if (e.by === me) pop(me, sim.carrier && dist(sim.p[me], sim.carrier) > 1.4 ? '손이 안 닿았다' : '빗나갔다', 'bad'); break;
    case 'intercept': sfx.steal(); pop(e.by, '가로채기!', 'big'); tally[e.by][STL]++; break;
    case 'drive': case 'cross': case 'fake': case 'jump': sfx.shoe(); break;
    case 'ult': sfx.ult(); pop(e.by, sim.p[e.by].c.ult, 'big'); cut(e.by); slow = .3; break; case 'screen': sfx.shoe(); break; case 'trick': pop(e.by, sim.p[e.by].c.skillName); break;
    case 'switch': pop(e.by, '손 바꾸기'); break; case 'chain': if (e.by === me) { sfx.chain(); pop(e.by, `이음 ${sim.p[me].chain}`); } break; case 'flub': if (e.by === me) pop(e.by, sim.p[me].c.id === 'mujin' ? '박자를 놓쳤다' : '너무 급했다', 'bad'); break;
    case 'move': if (e.by !== me && e.slot !== 'two') break; sfx.shoe(); pop(e.by, MOVES[sim.p[e.by].c.id][e.slot].name); break; case 'pass': sfx.pass(); feed = { by: e.by, to: sim.ball.to, t: 0 }; break; case 'rebound': tally[e.by][REB]++; feed.to = -1; break; case 'bounce': sfx.bounce(); break; case 'help': if (e.by === me) pop(me, '도와줘!'); break;
    case 'violation': sfx.horn(); note(`${sim.rule.clock ?? 14}초를 넘겼습니다`); break; case 'mustclear': note('먼저 3점선 밖으로'); break;
    case 'start': $('#pops').replaceChildren(); note(sim.off === sim.p[me].team ? '우리 공격' : '수비'); break; case 'golden': note('동점! 먼저 넣으면 끝'); break;
    case 'over': sfx.horn(); over(); break;
  }
}
function over() {
  const t = sim.p[me].team, m = match, s = sim, win = s.score[t] > s.score[1 - t], c = CHARS[m.team ? m.team[0] : save.char], mine = me; let gain = earn(save, c.id, m.kind === 'free' ? +win : m.kind === 'cup' ? win ? 2 : 1 : win ? 3 : 1), last = '', next: [string, () => void] = ['한 판 더', () => play(m)], finale: (() => void) | null = null;
  record(save, c.id, tally[mine], { char: CHARS.indexOf(c), foe: m.foe?.name ?? '연습 상대', us: s.score[t], them: s.score[1 - t] }, save.set.level, s.rule.lead ? 0 : behind);
  if (m.kind === 'dojo' && win && m.n === save.step) { save.step++; pick = save.step; if (save.step % LADDER.length === 0) { const night = save.step > LADDER.length; finale = () => ending(night); next = ['계속', finale]; last = night ? '밤의 도장을 모두 깼습니다!' : '도장을 모두 깼습니다!'; } else { next = ['다음 상대', ladder]; last = `다음 상대는 ${dojo(save.step).name}`; } }
  if (m.kind === 'cup' && save.cup) { if (!win) { save.cup = null; last = '옥상컵은 여기까지'; next = ['대진표', cup]; } else if (save.cup.round > 1) { save.cup = null; save.cups++; gain += earn(save, c.id, 4); last = '옥상컵 우승!'; next = ['로비', menu]; } else { save.cup.round++; last = `${['', '준결승', '결승'][save.cup.round]}에 올랐습니다`; next = ['대진표', cup]; } }
  if (m.kind === 'day' && win && save.day !== m.day) { save.day = m.day!; save.days++; last = '오늘의 한 판 성공'; }
  const won = prizes(); store(); ctl.clear();
  // 이긴 팀에서 가장 잘한 선수를 세운다
  const all = tally, worth = (i: number) => all[i][PTS] + all[i][AST] + all[i][REB] * .5 + all[i][BLK] * 1.5 + all[i][STL] * 1.2 + all[i][ANK], best = s.p.filter(p => p.team === (win ? t : 1 - t)).sort((a, b) => worth(b.i) - worth(a.i) || b.i - a.i)[0];
  const show = () => {
    playing = ctl.active = false; view.show(best.c, best.team, true); sfx.clap(); if (win) sfx.win(); $('#end').className = 'screen ' + (win ? 'win' : 'lose'); $('#mvp').innerHTML = `<small>최고의 선수</small><b>${best.c.name}</b><q>${win ? WORDS[best.c.id][1] : WORDS[c.id][2]}</q>`;
    $('#ebody').innerHTML = `<h2>${win ? last.includes('우승') ? '우승!' : '승리' : '패배'}<span>${s.score[t]} : ${s.score[1 - t]}</span></h2><table><thead><tr><th></th>${COUNTS.slice(0, 6).map(v => `<th scope="col">${v === '리바운드' ? '리바' : v}</th>`).join('')}</tr></thead><tbody>${s.p.map(p => `<tr class="t${p.team}${p.i === mine ? ' me' : ''}"><th scope="row"><img src="${face(p.c, p.team)}" alt="">${p.c.name}</th>${all[p.i].slice(0, 6).map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table><p>${gain ? `<em>재능 점수 +${gain}</em>` : ''}${last}</p>`; $('#won').innerHTML = won;
    $('#again').textContent = next[0]; $('#again').onclick = next[1]; $('#home').hidden = !!finale || next[0] === '로비'; go('end');
  };
  setTimeout(() => { if (sim !== s || !playing) return; playing = ctl.active = false; again(show); }, 1300);
}
/** 계산한 두 칸의 사이. 계산은 1초에 60번이라, 화면이 더 자주 그리거나 느린 장면일 때 이것이 없으면 뚝뚝 끊긴다 */
function between(a: Pick<Frame, 'p' | 'ball' | 'time'>, b: Pick<Frame, 'p' | 'ball' | 'time'>, u: number): Sim {
  const mix = (x: number, y: number) => x + (y - x) * u, one = <V extends { x: number; y: number; z: number; t?: number }>(q: V, w: V): V => ({ ...q, x: mix(q.x, w.x), y: mix(q.y, w.y), z: mix(q.z, w.z) });
  const p = a.p.map((q, j) => { const w = b.p[j], turn = Math.atan2(Math.sin(w.face - q.face), Math.cos(w.face - q.face)), same = q.act.k === w.act.k && w.act.t > q.act.t; return { ...one(q, w), vx: mix(q.vx, w.vx), vz: mix(q.vz, w.vz), face: q.face + turn * u, act: same ? { ...q.act, t: mix(q.act.t, w.act.t) } : q.act }; });
  const ball = a.ball.mode === b.ball.mode && b.ball.t >= a.ball.t ? { ...one(a.ball, b.ball), t: mix(a.ball.t, b.ball.t) } : a.ball; return Object.assign(Object.create(sim) as Sim, { p, ball, time: a.time });
}
let past: Pick<Frame, 'p' | 'ball' | 'time'> | null = null;
/** 다시 보기: 적어 둔 칸을 느리게 이어 그린다 */
let tape: { f: Frame[]; at: number; seen: number; done: () => void } | null = null;
function again(done: () => void) { rec?.flush(); const b = rec?.best; if (!b || b.frames.length < 60) { done(); return; } const p = b.frames[0].p[b.by]; $('#replay span').textContent = p.c.name; view.cine = { n: b.by, t: 0 }; tape = { f: b.frames, at: 0, seen: -1, done }; go('replay'); $('#replay').onclick = () => { if (tape) tape.at = 1e9; }; }
function roll(real: number) {
  const r = tape!, n = r.f.length - 1; r.at += real * 60 * .62; if (r.at >= n) { tape = null; view.cine = null; r.done(); return; }
  const i = Math.floor(r.at), s = between(r.f[i], r.f[i + 1], r.at - i); s.phase = 'live';
  while (r.seen < i) for (const e of r.f[++r.seen].events) { if (e.k === 'over') continue; view.event(e, s); if (e.k === 'score') { sfx.swish(); sfx.cheer(); } if (e.k === 'block') sfx.block(); if (e.k === 'ankle') sfx.ankle(); if (e.k === 'bounce') sfx.bounce(); } view.draw(s, Math.max(0, me), real * .62);
}
function tick() { past = { p: sim.p.map(p => ({ ...p, act: { ...p.act } })), ball: { ...sim.ball }, time: sim.time }; step(); if (sim.events.some(e => e.k === 'start')) past = null; }
function step() { if (lesson) return learnTick(); if (shot) return shootTick(); feed.t += DT; ai.observe(); const inp = sim.p.map(p => p.i === me ? ctl.read(mode()) : ai.input(p.i)); sim.step(inp); for (const e of sim.events) { view.event(e, sim); hear(e); } if (me >= 0 && playing) { const t = sim.p[me].team; behind = Math.max(behind, sim.score[1 - t] - sim.score[t]); rec?.add(sim, view.dunked); } }
const mode = (): Mode => shot ? 'ball' : sim.carrier?.i === me ? 'ball' : (sim.carrier || sim.ball.mode === 'pass') && sim.off === sim.p[me].team ? 'off' : 'def';
let top1 = 0, sec = 0, KEYS: Record<Mode, [string, PoseName][]>;
/** 버튼 이름과 그림. 경기 중에 멈칫하지 않게 미리 다 찍어 둔다 */
function buttons() {
  const c = sim.p[me].c, m = MOVES[c.id], q = MOVE_POSE[c.id], no: [string, PoseName] = ['', 'face']; KEYS = { ball: [['슛', 'shoot'], ['돌파', 'drive'], ['패스', 'toss'], [c.skillName, SKILL_POSE[c.skill]], no, [m.two.name, q.two]], off: [no, no, ['공 줘!', 'cheer'], no, no, [m.off.name, q.off]], def: [['블록', 'block'], ['스틸', 'steal'], ['버티기', 'hold'], ['도움', 'cheer'], no, [m.def.name, q.def]] };
  for (const l of Object.values(KEYS)) for (const [n, p] of l) if (n) view.snap(c, 0, p); for (const p of sim.p) { face(p.c, p.team); view.snap(p.c, p.team, 'roar', true); } btns[4].innerHTML = `<img src="${face(c)}" alt=""><span></span>`;
}
function hud(dt: number) {
  const p = sim.p[me], m = mode(), key = m; if (key !== label) { label = key; KEYS[m].forEach(([v, pose], i) => { if (i === 4) return; const b = btns[i]; b.classList.toggle('off', !v); b.innerHTML = v ? `<img src="${view.snap(p.c, 0, pose)}" alt=""><span>${v}</span><i></i>` : ''; }); }
  const cool = (b: HTMLElement, left: number, max: number) => { b.style.setProperty('--cd', String(Math.min(100, Math.max(0, left / max * 100)))); const e = b.querySelector('i'); if (e) e.textContent = left > 0 ? String(Math.ceil(left)) : ''; }; const go = m === 'ball' && !['drive', 'cross', 'hes'].includes(p.act.k); cool(btns[1], go ? p.driveCd : 0, DRIVE_WAIT); btns[1].classList.toggle('off', m === 'off' || go && (p.driveCd > 0 || p.stamina < DRIVE_COST)); top1 = p.cd > 0 ? Math.max(top1, p.cd) : 0; cool(btns[3], m === 'ball' ? p.cd : 0, top1 || 1); const s2 = m === 'ball' ? 'two' : m; cool(btns[5], m === 'ball' ? p.cd2 : m === 'off' ? p.cdO : p.cdD, MOVES[p.c.id][s2].cd);
  btns[3].classList.toggle('off', m === 'off' || m === 'ball' && p.cd > 0); btns[5].classList.toggle('off', !(m !== 'def' || sim.off !== p.team) || !sim.ready(p, s2)); const u = btns[4]; u.style.setProperty('--u', String(p.ultT > 0 ? p.ultT / p.c.ultDur * 100 : p.ult)); u.classList.toggle('ready', p.ult >= 100); u.lastElementChild!.textContent = p.ultT > 0 ? String(Math.ceil(p.ultT)) : p.ult >= 100 ? '궁극기' : `${p.ult | 0}%`; $('#s0').textContent = String(shot ? shot.score : sim.score[0]); $('#s1').textContent = String(shot ? save.shoot : sim.score[1]); const s = Math.ceil(shot ? shot.time : sim.time); $('#time').textContent = sim.golden ? '연장' : sim.rule.target ? `${sim.rule.target}점 먼저` : `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; if (s !== sec) { const r = btns.filter(b => b.offsetWidth).map(b => b.getBoundingClientRect()), lefty = save.set.left; view.cover = { x: (lefty ? Math.max(...r.map(q => q.right)) : Math.min(...r.map(q => q.left))) / innerWidth * 2 - 1, y: 1 - Math.min(...r.map(q => q.top)) / innerHeight * 2, s: lefty ? -1 : 1 }; if (!sim.golden && !sim.rule.target && !lesson && s < sec) { if (s === 10 && !shot) note('10초 남았습니다'); if (s < 6 && s) sfx.tick(); } sec = s; } const c = $('#clock'); c.textContent = shot ? `${shot.left}개` : String(Math.max(0, Math.ceil(sim.clock))); c.classList.toggle('low', !shot && sim.clock < 4);
  const mt = $('#meter'), show = m === 'ball' && p.act.k === 'shot' && !p.act.close; mt.hidden = !show; if (show) { const q = view.screen(p.x, 1.6 + p.y, p.z); mt.style.left = q.x + 34 + 'px'; mt.style.top = q.y - 50 + 'px'; (mt.firstElementChild as HTMLElement).style.height = Math.min(100, p.act.t / .85 * 100) + '%'; }
  const sta = $('#sta'); (sta.firstElementChild as HTMLElement).style.transform = `scaleX(${Math.max(0, p.stamina / 100)})`; sta.classList.toggle('low', p.stamina < DRIVE_COST);
  const bal = $('#bal'); (bal.firstElementChild as HTMLElement).style.transform = `scaleX(${Math.max(0, p.balance / 100)})`; bal.classList.toggle('low', p.balance < 50); if ((noteT -= dt) < 0) $('#note').className = '';
  if (view.thump()) sfx.bounce();
}
let last = performance.now();
function frame(now: number) {
  requestAnimationFrame(frame); const real = Math.max(0, Math.min(.1, (now - last) / 1000)); // 첫 화면의 시각은 last 보다 앞설 수 있다. 음수면 공 좌표가 깨진다
  last = now; beat(paused || document.hidden ? null : playing ? 'game' : 'lobby', playing && !lesson && !shot && !sim.rule.target && sim.time < 30); if (paused) return; if (real < .1) view.pace(real); if (tape) { roll(real); return; } slow = Math.max(0, slow - real); const dt = real * (slow > 0 ? .3 : 1); acc += dt;
  while (acc >= DT) { acc -= DT; if (playing || court) tick(); } if (court && !playing && sim.phase === 'over') start(false); view.draw(past && past.p.length === sim.p.length ? between(past, sim, acc / DT) : sim, Math.max(0, me), dt); if (playing) hud(real);
}
$('#go').onclick = () => save.seen ? ladder() : how(ladder); $('#free').onclick = () => save.seen ? free() : how(free); $('#cup').onclick = () => save.seen ? cup() : how(cup); $('#day').onclick = () => save.seen ? daily() : how(daily); $('#shoot').onclick = shootout; $('#info2').onclick = () => who(save.char, left(save, CHARS[save.char].id) ? 2 : 1); $('#plate').onclick = () => who(save.char, 0); $('#crew').onclick = () => who(save.char, 0); $('#goal').onclick = goals; $('#recs').onclick = records; $('#gear').onclick = settings; $('#learn').onclick = learn; $('#home').onclick = menu;
$('#tips').onclick = () => panel('조작법', HOW, ['알겠어요', () => {}]); $('#pause').onclick = pause; document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
$('#gear').innerHTML = ICON.gear; $('#tips').innerHTML = ICON.help; $('#pause').innerHTML = ICON.pause; $('#full').innerHTML = ICON.full; $('#full').hidden = !document.fullscreenEnabled; $('#full').onclick = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen().then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => { /* 돌려 잠그지 못하는 기기 */ }); };
document.querySelectorAll<HTMLElement>('.back').forEach(b => { b.innerHTML = ICON.back; b.onclick = menu; }); document.addEventListener('click', e => { if ((e.target as HTMLElement).closest('button')) sfx.tap(); });
// 로비와 선수 화면에서 선수를 손가락으로 돌려 본다
for (const q of ['#hero', '#spin']) { const e = $(q); let x = 0; e.addEventListener('pointerdown', v => { e.setPointerCapture(v.pointerId); x = v.clientX; }); e.addEventListener('pointermove', v => { if (!e.hasPointerCapture(v.pointerId)) return; view.turn += (v.clientX - x) * .012; x = v.clientX; }); }
void Promise.all([loadDolls(), loadProps().then(g => { view.scene.add(g); }), document.fonts.load('20px Black', '옥상').catch(() => {})]).then(() => {
  pick = save.step; apply(); last = performance.now(); if (court) { for (const s of SCREENS) $('#' + s).hidden = true; start(false); requestAnimationFrame(frame); return; }
  // 초상 열두 장을 한 장씩 찍으며 막대를 채운다
  let n = 0; const one = () => { if (n < CHARS.length) { if (!sim) start(false); face(CHARS[n++]); $('#load i').style.transform = `scaleX(${n / CHARS.length})`; setTimeout(one); return; } const t = $<HTMLButtonElement>('#title'); view.show(CHARS[save.char]); t.classList.add('ok'); t.disabled = false; $('#tap').textContent = '화면을 눌러 시작'; t.onclick = () => { wake(); menu(); }; requestAnimationFrame(frame); }; one();
}, () => { $('#tap').textContent = '불러오지 못했습니다. 새로 고침해 주세요'; });
if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(r => setTimeout(() => r.active?.postMessage([location.href.split(/[?#]/)[0], ...performance.getEntriesByType('resource').map(e => e.name.split('?')[0]).filter(u => u.startsWith(location.origin))]), 9000)).catch(() => { /* 없어도 된다 */ });
