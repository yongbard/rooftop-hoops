# rooftop_hoops_261229 — 옥상 농구 (가칭)

## JIRA
없음 (취미)

## 목적
혼자 하는 폰·PC 웹 3대3 농구 게임. 심리전, 앵클 브레이커, 블록, 협력 수비가 핵심. 인물·이름·그림·기술은 모두 새로 만든다.

## 현재 상태
열여덟째 판 (2026-12-30): 판정이 화면에서 보이는 자리와 맞게 전체 검토.

열일곱째 판 (2026-12-30): 블록 되는 시간 좁힘, 곁에 선 수비는 늘 방해로 침.

열여섯째 판 (2026-12-30): 속임·돌파로 이기면 잠깐 앞이 빔, 블록·기술 횟수 줄임.

열다섯째 판 (2026-12-30): 돌파 쿨타임 2.5초, 체력 막대.

열넷째 판 (2026-12-30): 돌파 연타 막기, 우리 팀은 밝은 옷·상대는 까만 옷.

열셋째 판 (2026-12-30): 협력 블록 판정, 순간이동, 단추에 가림, 글 겹침 등 화면을 보며 찾은 것 고침.

열두째 판 (2026-12-30): 공이 나는 길과 몸 움직임을 칸마다 재서 고침. 같은 중력의 포물선, 매끄러운 이어 그리기, 슛·골밑 슛·덩크·달리기 자세.

열한째 판 (2026-12-29): 선수 열두 명의 얼굴, 머리카락, 유니폼, 신발을 새로 만듦(docs/2026-12-29-looks.md). 표정 여덟 가지와 눈 깜빡임, 궁극기를 쓸 때 외치는 얼굴.

열째 판 (2026-12-29): 할 거리를 채움. 동료 고르기, 도장 8팀과 밤의 도장 8팀, 옥상컵(세 번 이기면 우승), 오늘의 한 판(날마다 바뀜), 연습 경기(특별 규칙 8, 장소 4), 슛 대결(60초), 과제 31개로 여는 공 6·유니폼 6·장소 4, 기록, 설정(세기, 경기 길이, 소리, 진동, 버튼 크기, 왼손 배치), 경기 뒤 다시 보기, 선수마다 대사, 끝맺음 화면, 인터넷이 끊겨도 열림. 넣은 것 표는 docs/2026-12-29-complete.md. 아홉째 판: 녹음한 소리(공, 그물, 백보드, 운동화, 함성, 농구장 현장음), 옥상 소품 7가지, 로비 팔짱과 결과 화면 춤. 여덟째 판: 모바일 게임 같은 화면 구성(시작, 로비, 선수, 도장, 대전 소개, 경기, 결과). 일곱째 판: 화면 효과(노을에서 밤으로, 젖은 바닥 반사, 빛 번짐, 입자, 불꽃놀이). 선수마다 기술 여섯(공격 둘, 공 없을 때, 수비, 특성, 궁극기). 선수 설정(모습·기술·특성·궁극기)을 docs/players.md 에 확정하고 게임에 맞춤, 배우기 여덟 과제, 폰 가로·세로 화면, 선수 12명, 선수마다 기술·특성·궁극기, 재능 여섯 가지, 버릇이 다른 상대 여덟 팀의 도장 깨기. 바탕은 슛 페이크, 블록, 앵클 브레이커, 버티기, 스틸, 동료의 두 번째 블록.
- 배포: https://yongbard.github.io/rooftop-hoops/ (레포 yongbard/rooftop-hoops, main push → Actions 가 시험·빌드·배포)
- 기록(승패, 재능, 도장)은 그 기기의 브라우저에만 저장된다
- 남음: 실제 폰에서 조작과 프레임 확인, 해 본 느낌으로 타이밍 조정

## 데이터
없음

## 모델(출처)
몸과 기본 동작은 Quaternius(CC0), 점프슛은 카네기멜런 모션 캡처. 농구복·장식·코트는 새로 만듦. 소리는 Freesound, 소품은 Poly Pizza 의 CC0 자료와 코드로 만든 것을 같이 씀. 자세한 출처는 docs/credits.md. 도구: Three.js 0.188, Blender 5.3.1

## 폴더 구조
```
rooftop_hoops_261229/
├── README.md, HISTORY.md, package.json, vite.config.ts, tsconfig.json, .gitignore
├── .github/workflows/pages.yml   main push → 시험·빌드 → GitHub Pages
├── docs/                         설계, 1단계 계획, players.md(선수 설정, sheet.mjs 가 만듦), credits.md
├── src/                          Vite 루트
│   ├── index.html, style.css     화면
│   ├── main.ts                   메뉴, 경기 진행, 점수판, 알림
│   ├── core/chars.ts             선수 12명의 값과 기술·궁극기 설명, 재능
│   ├── core/sim.ts               경기 규칙·판정·확률 (화면을 모름)
│   ├── core/ai.ts                동료와 상대의 판단
│   ├── core/sheet.ts             선수 설정: 번호, 모습, 기술·특성 설명
│   ├── core/moves.ts             둘째 공격·공 없을 때·수비 기술 36개(이름, 설명, 조건, 하는 일, AI 가 쓰는 때)
│   ├── ui.ts                     아이콘 그림, 능력치 도형
│   ├── title.woff2               제목 글꼴(Black Han Sans)
│   ├── game/poses.ts             초상과 버튼 그림을 찍을 때의 자세
│   ├── game/post.ts              그린 화면에 덧입히는 효과
│   ├── game/world.ts             하늘, 도시, 조명탑, 옥상 소품
│   ├── game/sparks.ts            입자, 빛 띠, 바닥 고리, 궁극기 불길
│   ├── core/ladder.ts            도장 깨기 상대 여덟 팀
│   ├── core/lesson.ts            배우기 과제
│   ├── core/save.ts              저장 읽기, 재능 점수, 기록 쌓기
│   ├── core/modes.ts             특별 규칙, 장소, 세기, 경기 길이, 옥상컵 대진, 오늘의 한 판
│   ├── core/goals.ts             과제와 여는 것(공, 유니폼)
│   ├── core/words.ts             선수와 상대 팀의 대사
│   ├── core/shootout.ts          슛 대결
│   ├── core/replay.ts            다시 보기 장면 적어 두기
│   ├── pages.ts                  과제·기록·설정·연습·옥상컵·오늘의 한 판·끝맺음 화면
│   ├── core/sim.test.ts, more.test.ts, modes.test.ts  규칙, 궁극기·새 선수·재능·저장 시험
│   ├── core/balance.test.ts      AI 끼리 경기로 승률·블록 수·도장 세기 확인
│   ├── game/                     view(코트·카메라), doll(선수 몸·동작·손과 공 맞추기), controls(터치·키보드), sound
│   ├── public/                   male.glb, female.glb (몸), heads.bin·face_m.webp·face_f.webp·hair.webp (얼굴과 머리카락), clips.json (동작 묶음), snd/(소리), props/(소품), 아이콘, manifest.webmanifest, sw.js(끊겼을 때 열기)
│   └── tools/                    body.sh·body.py(몸에 농구복), heads.sh·heads.py·faces.py(얼굴과 머리카락), faces.mjs(열두 명 얼굴 모아 찍기), peek.mjs(화면마다 한 장), versus.mjs(두 주소 속도 비교), flow.mjs(슛과 달리기를 옆에서 칸마다 찍고 재기), review.mjs(진짜 경기 화면에서 이상한 순간 찾아 찍기), judder.mjs(움직임이 끊기는 칸 세기), clips.mjs·bvh.mjs(동작 옮기기), scan-bvh.mjs(모션 훑기), play.mjs(자동 플레이), learn.mjs(배우기 끝까지), who.mjs(선수 보기 앞뒤), sheet.mjs(docs/players.md 만들기), looks.mjs(효과 장면), speed.mjs(단계별 그리는 시간), moves.mjs(둘째 기술 버튼 열두 명), sounds.sh(녹음 자르기), extras.mjs(소리·소품·동작 확인), modes.mjs(과제·기록·설정·대회·장소·슛 대결 눌러 보기), offline.mjs(끊긴 채 열기, 점수 합 확인), screens.mjs(메뉴·도장·재능·궁극기 확인), balance.sh(밸런스 많이), close.mjs·moments.mjs·strip.mjs(자세·장면 사진), sizes.mjs(화면 크기별 잘림 확인)
├── data/                         git 에 안 넣음: mocap(받은 모션), gen(만든 몸), snd(받은 녹음과 출처), props(받은 소품과 출처), shots(확인 그림)
└── conversations/                대화 기록 (git 에 안 넣음)
```

## 실행
게임: npm run dev (http://localhost:5177), 시험: npm test, 형 검사: npm run typecheck, 빌드: npm run build
브라우저 확인: npx vite preview --port 4177 을 켠 뒤 node src/tools/play.mjs
얼굴과 머리카락 다시 만들기: bash src/tools/heads.sh (data/vroid 필요, 받은 곳은 docs/credits.md)

몸 다시 만들기: bash src/tools/body.sh → data/gen 의 Male.glb, Female.glb 를 src/public 에 male.glb, female.glb 로 복사 → node src/tools/clips.mjs (party_rpg_261116/data/quaternius 필요)
소리 다시 만들기 (data/snd 필요): bash src/tools/sounds.sh
밸런스 많이 돌리기 (Git Bash, 프로세스 8개, 1분쯤): bash src/tools/balance.sh 90

## 경로
로컬: C:\Users\USER\Desktop\yongbeom\rooftop_hoops_261229

레포: github.com/yongbard/rooftop-hoops (main)
