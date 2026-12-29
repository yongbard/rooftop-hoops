# rooftop_hoops_261229 — 옥상 농구 (가칭)

## JIRA
없음 (취미)

## 목적
혼자 하는 폰·PC 웹 3대3 농구 게임. 심리전, 앵클 브레이커, 블록, 협력 수비가 핵심. 인물·이름·그림·기술은 모두 새로 만든다.

## 현재 상태
1단계 손맛 판 (2026-12-29): 단순한 인형 6명으로 3대3 경기. 슛 페이크, 블록, 앵클 브레이커, 버티기, 스틸, 동료의 두 번째 블록, 선수마다 기술 하나.
- 배포: https://yongbard.github.io/rooftop-hoops/ (레포 yongbard/rooftop-hoops, main push → Actions 가 시험·빌드·배포)
- 아직 없음: 궁극기, 재능, 나머지 선수 6명, 완성된 선수 그림과 농구 동작
- 남음: 실제 폰에서 조작과 프레임 확인, 해 본 느낌으로 타이밍 조정

## 데이터
없음

## 모델(출처)
받아 쓴 에셋 없음. 선수·코트·동작·소리 모두 코드로 만든다. 도구: Three.js 0.188

## 폴더 구조
```
rooftop_hoops_261229/
├── README.md, HISTORY.md, package.json, vite.config.ts, tsconfig.json, .gitignore
├── .github/workflows/pages.yml   main push → 시험·빌드 → GitHub Pages
├── docs/                         설계, 1단계 계획
├── src/                          Vite 루트
│   ├── index.html, style.css     화면
│   ├── main.ts                   메뉴, 경기 진행, 점수판, 알림
│   ├── core/chars.ts             선수 6명의 값과 기술 설명
│   ├── core/sim.ts               경기 규칙·판정·확률 (화면을 모름)
│   ├── core/ai.ts                동료와 상대의 판단
│   ├── core/sim.test.ts          규칙 시험
│   ├── core/balance.test.ts      AI 끼리 경기로 승률·블록 수 확인
│   ├── game/                     view(코트·카메라), doll(인형·동작), controls(터치·키보드), sound
│   └── tools/play.mjs            브라우저 자동 확인
├── data/shots/                   확인 그림 (git 에 안 넣음)
└── conversations/                대화 기록 (git 에 안 넣음)
```

## 실행
게임: npm run dev (http://localhost:5177), 시험: npm test, 형 검사: npm run typecheck, 빌드: npm run build
브라우저 확인: npx vite preview --port 4177 을 켠 뒤 node src/tools/play.mjs
밸런스 많이 돌리기 (Git Bash): GAMES=100 FROM=0 npx vitest run core/balance.test.ts --silent=false

## 경로
로컬: C:\Users\USER\Desktop\yongbeom\rooftop_hoops_261229

레포: github.com/yongbard/rooftop-hoops (main)
