// 게임 안의 선수 설정으로 docs/players.md 를 만든다. node --experimental-transform-types src/tools/sheet.mjs
import { writeFileSync } from 'node:fs';
import { CHARS } from '../core/chars.ts';
import { MOVES } from '../core/moves.ts';
import { BARS, SHEET, bar } from '../core/sheet.ts';
const hex = n => '#' + n.toString(16).padStart(6, '0');
writeFileSync('docs/players.md', `# 선수 설정

이 문서는 src/core/chars.ts, src/core/moves.ts, src/core/sheet.ts 에서 만든다. 고칠 때는 그 파일들을 고치고 node --experimental-transform-types src/tools/sheet.mjs 를 돌린다.
이름, 모습, 기술은 모두 이 게임을 위해 새로 지었다.

## 한눈에

| 번호 | 이름 | 포지션 | 키 | 난이도 | 공격 1 | 공격 2 | 공 없을 때 | 수비 | 특성 | 궁극기 |
|---|---|---|---|---|---|---|---|---|---|---|
${CHARS.map(c => `| ${SHEET[c.id].num} | ${c.name} | ${c.pos} | ${Math.round(c.height * 100)}cm | ${c.hard} | ${c.skillName} | ${MOVES[c.id].two.name} | ${MOVES[c.id].off.name} | ${MOVES[c.id].def.name} | ${SHEET[c.id].trait[0]} | ${c.ult} |`).join('\n')}

## 능력치 (다섯 칸 기준)

| 이름 | ${BARS.map(b => b[0]).join(' | ')} |
|---|${BARS.map(() => '---|').join('')}
${CHARS.map(c => `| ${c.name} | ${BARS.map(b => bar(b[1](c))).join(' | ')} |`).join('\n')}

## 선수별
${CHARS.map(c => { const s = SHEET[c.id]; return `
### ${s.num}번 ${c.name}

- 어떤 사람: ${s.who}
- 모습: ${s.look}. 신발과 장식 색 ${hex(c.color)}, 머리 ${hex(c.hair)}, 피부 ${hex(c.skin)}
- 공격 1 「${c.skillName}」: ${s.skill}
${[['two', '공격 2'], ['off', '공 없을 때'], ['def', '수비']].map(([k, n]) => `- ${n} 「${MOVES[c.id][k].name}」 (다시 쓰기까지 ${MOVES[c.id][k].cd}초): ${MOVES[c.id][k].tip}`).join('\n')}
- 특성 「${s.trait[0]}」: ${s.trait[1]}
- 궁극기 「${c.ult}」 (${c.ultDur}초): ${c.ultTip}
- 약점: ${s.weak}
`; }).join('')}`);
