#!/bin/bash
# AI 끼리 많이 돌려 승률을 모은다(프로세스 8개). bash src/tools/balance.sh {한 프로세스의 경기 수}
G=${1:-80}; for i in 0 1 2 3 4 5 6 7; do GAMES=$G FROM=$((i*G)) npx vitest run core/balance.test.ts --silent=false --reporter=verbose 2>&1 </dev/null & done | node -e "
const L=require('fs').readFileSync(0,'utf8').split('\n'),m={},add=l=>{for(const [,n,v] of l.matchAll(/([가-힣][가-힣 ]*?) (\d+)%/g))(m[n.replace(/^승률 |^도장 상대가 이긴 비율 /,'')]??=[]).push(+v)};
for(const l of L){if(/승률|이긴 비율/.test(l))add(l);const k=l.match(/^\s+(ankle|block|block2|ult|intercept|steal|violation|screen): ([\d.]+)/);if(k)(m[k[1]]??=[]).push(+k[2]);const t=l.match(/점수 합 ([\d.]+)/);if(t)(m.점수합??=[]).push(+t[1]);if(/FAIL|Error:/.test(l))console.log(l)}
for(const k in m)console.log(k,(m[k].reduce((a,b)=>a+b)/m[k].length).toFixed(1))"
