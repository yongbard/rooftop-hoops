import { CHARS, type Char } from './core/chars.ts';
import { BALLS, GOALS, KITS, count } from './core/goals.ts';
import { LADDER } from './core/ladder.ts';
import { LENGTHS, LEVELS, PLACES, RULES, bracket, today } from './core/modes.ts';
import { COUNTS, total, type Save } from './core/save.ts';
import { ICON } from './ui.ts';

export const hex = (c: Char) => '#' + c.color.toString(16).padStart(6, '0');
type Face = (c: Char, team?: 0 | 1) => string;
const pic = (c: Char, face: Face, team: 0 | 1 = 0) => `<figure style="--c:${hex(c)}"><img src="${face(c, team)}" alt=""><figcaption>${c.name}</figcaption></figure>`;
/** 고르는 줄: 이름표를 단 단추 여럿 가운데 하나 */
const pickRow = (key: string, name: string, tip: string, list: string[], at: number, off: (i: number) => boolean = () => false) => `<div class="opt"><span>${name}<small>${tip}</small></span><div role="radiogroup" aria-label="${name}">${list.map((v, i) => `<button role="radio" data-k="${key}" data-v="${i}" aria-checked="${i === at}" ${off(i) ? 'disabled' : ''}>${v}</button>`).join('')}</div></div>`;

export function goalsPage(s: Save) {
  const n = count(s), item = (k: 'ball' | 'kit', i: number, name: string, need: number, art: string) => `<button role="radio" data-k="${k}" data-v="${i}" aria-checked="${s[k] === i}" ${n < need ? 'disabled' : ''}>${art}<b>${name}</b><small>${n < need ? `과제 ${need}개` : s[k] === i ? '쓰는 중' : '고르기'}</small></button>`;
  return `<div class="goalbar"><b>${n}</b> / ${GOALS.length} 과제 <i><u style="width:${n / GOALS.length * 100}%"></u></i></div>
  <h3>공</h3><div class="items" role="radiogroup" aria-label="공">${BALLS.map((b, i) => item('ball', i, b.name, b.need, `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" fill="${b.c[0]}"/><path d="M3 20h34M20 3v34M8 8c7 7 7 17 0 24M32 8c-7 7-7 17 0 24" fill="none" stroke="${b.c[1]}" stroke-width="2"/></svg>`)).join('')}</div>
  <h3>유니폼</h3><div class="items" role="radiogroup" aria-label="유니폼">${KITS.map((b, i) => { const c = b.c.map(v => '#' + v.toString(16).padStart(6, '0')); return item('kit', i, b.name, b.need, `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M12 3c1 6 15 6 16 0l5 2-2 8 1 11H8l1-11-2-8z" fill="${c[0]}"/><path d="M8 25h24l2 12H22l-2-6-2 6H6z" fill="${c[1]}"/><text x="20" y="20" text-anchor="middle" font-size="10" font-weight="900" fill="${c[2]}">7</text></svg>`); }).join('')}</div>
  <h3>과제</h3><ul class="goals">${GOALS.map(g => { const [a, b] = g.at(s), ok = s.done.includes(g.id); return `<li class="${ok ? 'ok' : ''}"><span><b>${g.name}</b><small>${g.tip}</small></span><em>${ok ? ICON.check : `${Math.min(a, b)}/${b}`}</em></li>`; }).join('')}</ul>`;
}
export function recordPage(s: Save, face: Face) {
  const games = s.win + s.lose, rows = CHARS.filter(c => s.stat[c.id]?.[0]).sort((a, b) => s.stat[b.id][0] - s.stat[a.id][0]);
  return `<div class="nums">${[['경기', games], ['승률', games ? Math.round(s.win / games * 100) + '%' : '-'], ['이어 이김', s.maxRun], ['우승컵', s.cups], ['오늘의 한 판', s.days], ['슛 대결', s.shoot]].map(([k, v]) => `<div><b>${v}</b><small>${k}</small></div>`).join('')}</div>
  <h3>모두 합친 것과 한 경기 최고</h3><div class="wide"><table><thead><tr><th></th>${COUNTS.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody><tr><th scope="row">합계</th>${COUNTS.map((_, i) => `<td>${total(s, i)}</td>`).join('')}</tr><tr><th scope="row">최고</th>${s.best.map(v => `<td>${v}</td>`).join('')}</tr></tbody></table></div>
  ${rows.length ? `<h3>선수마다</h3><div class="wide"><table><thead><tr><th></th><th scope="col">경기</th><th scope="col">승</th>${COUNTS.slice(0, 6).map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${rows.map(c => `<tr><th scope="row"><img src="${face(c)}" alt="">${c.name}</th>${s.stat[c.id].slice(0, 8).map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p>아직 경기 기록이 없습니다. 한 판 하고 오세요.</p>'}
  ${s.log.length ? `<h3>최근 경기</h3><ul class="log">${s.log.map(l => `<li class="${l.us > l.them ? 'ok' : ''}"><b>${l.us > l.them ? '승' : '패'}</b><span>${CHARS[l.char].name} · ${l.foe}</span><em>${l.us} : ${l.them}</em></li>`).join('')}</ul>` : ''}`;
}
const VOL = ['끔', '1', '2', '3', '4'];
export const settingsPage = (s: Save) => pickRow('level', '세기', '상대가 얼마나 잘하는지', LEVELS.map(l => l.name), s.set.level) + pickRow('len', '경기 길이', '오늘의 한 판에는 해당 없음', LENGTHS.map(l => l / 60 + '분'), s.set.len) + pickRow('fx', '효과음', '공, 함성, 버튼', VOL, s.set.fx) + pickRow('music', '음악', '배경 박자', VOL, s.set.music) + pickRow('amb', '현장음', '농구장 소리, 빗소리', VOL, s.set.amb)
  + pickRow('buzz', '진동', '아이폰은 되지 않음', ['끔', '켬'], +s.set.buzz) + pickRow('size', '버튼 크기', '경기 화면', ['작게', '보통', '크게'], s.set.size) + pickRow('left', '손 배치', '이동 막대가 있는 쪽', ['왼쪽', '오른쪽'], +s.set.left) + pickRow('lite', '화면 효과', '폰이 뜨겁거나 느리면 가볍게', ['자동', '가볍게'], +s.set.lite) + '<button id="wipeall">기록 모두 지우기</button>';
export function freePage(s: Save, rule: number) {
  const n = count(s); return `<h3>특별 규칙</h3><div class="rules" role="radiogroup" aria-label="특별 규칙">${RULES.map((r, i) => `<button role="radio" data-k="rule" data-v="${i}" aria-checked="${i === rule}"><b>${r.name}</b><small>${r.tip}</small></button>`).join('')}</div>
  <h3>장소</h3><div class="rules" role="radiogroup" aria-label="장소">${[{ name: '아무 데나', tip: '열린 곳 가운데서', need: 0 }, ...PLACES].map((p, i) => `<button role="radio" data-k="place" data-v="${i}" aria-checked="${i === s.place}" ${n < p.need ? 'disabled' : ''}><b>${p.name}</b><small>${n < p.need ? `과제 ${p.need}개를 하면 열림` : p.tip}</small></button>`).join('')}</div><button id="start" class="main">시작</button>`;
}
export function cupPage(s: Save, face: Face) {
  const c = s.cup, b = c && bracket(c.seed), cap = (t: number) => t ? CHARS.find(q => q.id === LADDER[t - 1].who[0])! : CHARS[s.char], cell = (t: number | undefined, out: boolean) => t === undefined ? '<div class="slot">?</div>' : `<div class="slot ${t ? '' : 'mine'} ${out ? 'out' : ''}"><img src="${face(cap(t), t ? 1 : 0)}" style="--c:${hex(cap(t))}" alt=""><span>${t ? LADDER[t - 1].name : '우리 팀'}</span></div>`;
  return `<p>여덟 팀이 붙어 세 번 이기면 우승합니다. 한 번 지면 끝입니다. 위로 갈수록 상대가 셉니다.${s.cups ? ` 지금까지 우승 <b>${s.cups}번</b>` : ''}</p>${b ? `<div class="cup">${b.slice(0, 3).map((l, r) => `<div><h4>${['첫 경기', '준결승', '결승'][r]}</h4>${l.map(t => r <= c!.round ? cell(t, r < c!.round && !b[r + 1].includes(t)) : cell(undefined, false)).join('')}</div>`).join('')}</div>` : `<div class="trophy">${ICON.cup}</div>`}<button id="start" class="main">${c ? `${['첫 경기', '준결승', '결승'][c.round]} 시작<small>상대는 ${LADDER[b![c.round][1] - 1].name}</small>` : '대회 나가기'}</button>`;
}
export function dayPage(s: Save, day: string, face: Face) {
  const d = today(day), won = s.day === day; return `<p>날마다 선수, 상대, 규칙, 장소가 바뀝니다. 오늘 나온 선수로만 합니다.</p><div class="dayrow"><div><h4>오늘의 팀</h4><div class="cast">${d.team.map(i => pic(CHARS[i], face)).join('')}</div><small>${CHARS[d.team[0]].name}를 직접 움직입니다</small></div><div class="dayrule"><h4>${RULES[d.rule].name}</h4><p>${RULES[d.rule].tip}</p><h4>상대 ${LADDER[d.foe].name}</h4><p>${LADDER[d.foe].habit}</p><h4>${PLACES[d.place].name}</h4></div></div><button id="start" class="main">${won ? '이겼습니다. 다시 하기' : '붙어 보자'}<small>${won ? '내일 새 경기가 나옵니다' : '이기면 재능 +3'}</small></button>`;
}
export const endingPage = (night: boolean, face: Face) => `<div class="cast all">${CHARS.map(c => pic(c, face)).join('')}</div><h3>${night ? '밤이 다 지나갔다' : '옥상의 주인이 바뀌었다'}</h3><p>${night ? '마지막 공이 그물을 지나자 멀리서 첫차 소리가 들렸다. 열두 명은 아무도 집에 가자고 하지 않았다. 누군가 공을 튀겼고, 또 한 판이 시작됐다.' : '여덟 팀을 모두 이기고 나니 해가 완전히 져 있었다. 빨래도 걷었고 배달도 끝났는데, 아무도 내려가지 않는다. 야간반이 불을 켜며 말했다. "낮에만 이긴 거잖아?"'}</p>${night ? '<p class="thanks">옥상 농구를 끝까지 해 주셔서 고맙습니다.<br>얼굴 VRoid Project · 몸과 동작 Quaternius · 점프슛 카네기멜런대학교 모션 캡처 · 소품 Quaternius, iPoly3D, Kenney · 소리 Freesound 의 CC0 녹음 · 글꼴 Black Han Sans</p>' : '<p><b>밤의 도장</b>이 열렸습니다. 같은 팀들이 더 세져서 기다립니다.</p>'}<button id="start" class="main">${night ? '로비로' : '밤의 도장 보기'}</button>`;
