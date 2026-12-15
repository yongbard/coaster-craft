# 낙서 코스터 (rollercoaster_261214)

## JIRA

없음(취미 프로젝트).

## 목적

간단하면서 중독성 있는 휴대폰 웹게임. 한 판 2 ~ 3분 동안 롤러코스터 구간(평지·언덕·급강하·360도)을 세 번 골라 부품을 조립하고(길이 → 방향 → 떨어뜨려 자리 잡기 타이밍), 물감을 섞어 목표 색으로 칠한 뒤, 열차를 물리로 달려 보는 시운전으로 점수를 매긴다. 재미 점수가 높은 구간일수록 짓기 어렵고, 속도가 모자라면 360도를 못 돈다.

## 현재 상태

- 2026-12-14 1단계 완성, 배포: https://yongbard.github.io/coaster-craft/ (공개 레포 https://github.com/yongbard/coaster-craft)
- 설계: docs/2026-12-14-rollercoaster-design.md
- 구현 계획: docs/2026-12-14-rollercoaster-plan.md (작업 8개)
- 게임 이름 "낙서 코스터"(2026-12-15 사용자 결정, 전 이름 코스터 공방). 바꾸려면 src/ui/brand.ts GAME_NAME, src/index.html(title, og:title), src/public/manifest.webmanifest 를 고치고 그림을 다시 만든다(.superpowers/make-art.mjs). 주소(coaster-craft)는 공유된 링크가 깨지므로 그대로 둔다.
- 2026-12-14 견인 방식(실패한 구간만 0점, 다음 구간에서 다시 출발)과 두들 그림 풍(눈금 노트, 연필로 그려지는 연출, Gaegu 글꼴): docs/2026-12-14-doodle-tow-design.md
- 2026-12-14 시운전 볼거리(승객, 효과음 글자, 느린 화면, 구경꾼, 하늘·새, 낙하산, 밀기, 꽃가루, 기념사진): docs/2026-12-14-spectacle-design.md
- 2026-12-15 오늘의 코스(날짜로 정한 출발 높이 + 구간 3개, 무제한 도전, 목표 색은 매번 랜덤)와 오늘 순위표(닉네임, Supabase): docs/2026-12-15-daily-ranking-design.md. 서버에는 supabase/2026-12-15-coaster-daily.sql 을 SQL Editor 로 넣어 둠(12-15). 무료 요금제라 한동안 접속이 없으면 Supabase 가 프로젝트를 멈춘다(대시보드에서 Resume).
- 2026-12-15 퀄리티 6가지(조립 말·콤보·먼지, 시운전 앞 연출 건너뛰기, 자랑하기 카드, 첫 판 안내, 열차 꾸미기·내 기록, 마무리): docs/2026-12-15-polish-design.md
- 2026-12-15 그래픽·디자인 6가지(마스코트·로고·링크 미리보기·앱 아이콘, 노트 넘김, 먼 풍경·하늘 테마, 종이 결, 성적표 도장, 사람 개성): docs/2026-12-15-art-design.md
- 2026-12-15 낙서 풍 디테일(트러스 레일·철골 받침, 세 칸 열차·도는 바퀴·그림자, 울타리·가로등·깃발·매표소, 불꽃·별·폭죽): docs/2026-12-15-detail-design.md
- 2026-12-15 특이한 손님 도감(여덟 손님, 판마다 40%)과 내 놀이공원(코인으로 시설 8개, 시운전 배경에 세워짐), 보기만 바뀌고 점수엔 영향 없음: docs/2026-12-15-park-design.md
- 2026-12-15 디테일 20개(크레인 견인, 손님 내리기, 바퀴 소리·소리 끄기, 색 섞기·결과 연출, 코스 이어 붙이기): docs/2026-12-15-detail-ideas.md
- 2026-12-15 체인 리프트와 출발 게이지(리프트를 오르는 동안 바늘 4번, 맞춘 만큼 첫 속도 0 ~ +8 km/h와 코인 ×2, 점수·순위에 들어감). 고르기 카드는 필요 속도 대신 필요 완성도(넉넉해요 / n% 이상 / 게이지 만점에 n% / 100%여도 무리), 실패하면 이유 한 줄. 게이지 도입에 맞춰 12-15 오늘 순위를 비움.
- 폰에서 직접 해 보고 손맛(빠르기, 오차, 시간 제한)과 한 판 길이를 맞추는 일이 남음.

## 데이터

없음.

## 모델(출처)

없음.

## 폴더 구조

```
rollercoaster_261214/
├── README.md, HISTORY.md
├── package.json, tsconfig.json, vite.config.ts   (base /coaster-craft/)
├── .github/workflows/pages.yml   main push → 타입 검사·시험·빌드 → GitHub Pages
├── docs/                         설계·계획
├── supabase/                     순위표 SQL (Supabase SQL Editor 에 붙여 넣음)
├── conversations/                대화 기록 (raw/ 는 git 제외)
├── archive/2026-12-14-bridge-spike.html   처음 시험판(다리 조립, HTML 하나)
└── src/
    ├── public/               링크 미리보기 og.png, 앱 아이콘, manifest (빌드 때 그대로 복사)
    ├── tools/art.html, art.ts   미리보기·아이콘 그리는 쪽(배포 안 됨, dev 서버에서 열어 봄)
    ├── index.html, main.ts, style.css   화면 틀, 한 판 흐름(시작 → 고르기·조립 ×3 → 색칠 → 시운전 → 결과)
    ├── core/                 DOM 을 모르는 계산 (옆에 {이름}.test.ts)
    │   ├── config.ts         조정 값 전부 (구간 표, 높이, 마찰, 점수 기준, 물감 규칙)
    │   ├── rng.ts            시드 난수
    │   ├── color.ts          물감 섞기(RYB 정육면체), 색 % (Lab ΔE76), 목표 조합
    │   ├── geometry.ts       구간 모양, 부품 목표 막대, 코스 레일 점
    │   ├── physics.ts        시운전(에너지 + 마찰, 멈춤·떨어짐·탈선, 실패하면 견인해서 다음 구간부터), 진입 속도, 필요 속도
    │   ├── assembly.ts       부품 점수, 길이·각도 흔들림, 떨어뜨리기
    │   ├── grade.ts          최종 점수 등급 30개(이름 문구는 여기서 고침)
    │   ├── extras.ts         열차 꾸미기 해금표, 내 기록(날마다 점수·등수, 연속 일수)
    │   ├── park.ts           내 놀이공원: 손님 목록·시설 값·코인 계산·손님 고르기(park.test.ts)
    │   ├── daily.ts          오늘의 코스(한국 시간 날 번호 → 출발 높이·구간 3개)
    │   └── round.ts          한 판 상태, 고르기 정보, 최종 점수(실패한 구간만 0점), 최고 기록(localStorage coaster:best)
    └── ui/
        ├── draw.ts           눈금 노트·땅·레일·막대·열차를 연필 두들로 그리기, 연필 끝 그림, 세계 ↔ 화면 좌표
        ├── board.ts          오늘 순위표: Supabase 함수 coaster_board·coaster_submit 을 fetch 로, 닉네임·폰 id(localStorage)
        ├── brand.ts          게임 이름(GAME_NAME), 마스코트 SVG, 제목 로고
        ├── park.ts           내 공원 화면(시설 사기, 손님 도감)
        ├── park-art.ts       손님 얼굴 여덟 가지, 시설 여덟 가지 그림, 할머니 틀니
        ├── share.ts          자랑하기 카드 그림과 폰 공유
        ├── events.ts         시운전 장면 시점(급강하·360도 꼭대기·사진) 계산(events.test.ts)
        ├── scene.ts          시운전 볼거리 그림(승객·구경꾼·낙하산·하늘·꽃가루)
        ├── sketch.ts         손떨림 선·부분 선 계산(DOM 없음, sketch.test.ts)
        ├── fx.ts             소리(연필 사각거림 포함)·진동·흔들림·떠오르는 글씨
        ├── build.ts          조립 장면 (개발 모드에서만 window.__build 확인용 고리)
        ├── choose.ts         구간 고르기 카드
        ├── paint.ts          색칠
        ├── ride.ts           시운전 연출
        └── result.ts         결과
```

## 실행

Node 24 + npm (conda env 안 씀).

```
npm install
npm run dev         개발 서버 (http://localhost:5173/coaster-craft/)
npm test            시험
npm run typecheck   타입 검사
npm run build       dist/ 로 빌드
```

- 화면 확인 스크립트(git 제외, .superpowers/): check-round.mjs {구간,구간,구간}(자유 짓기 한 판, 스크린숏 .superpowers/r-*.png), check-daily.mjs [fake](오늘의 코스 한 판, fake 면 가짜 순위 서버를 쓰므로 dev 서버를 VITE_SUPABASE_URL=https://fake.test VITE_SUPABASE_ANON_KEY=x 로 띄움), check-sql.mjs(순위 SQL 을 PGlite 로 시험, jamo_word_261130 의 PGlite 를 빌림), check-fingers.mjs(두 손가락), check-live.mjs(배포 주소). dev 서버를 5181 포트로 띄운 뒤 node 로 실행. puppeteer-core 는 village_case_261123/node_modules 것을 빌려 씀.
- 조정은 src/core/config.ts 만 고친다. 마찰값을 바꾸면 src/core/physics.test.ts 의 조정 목표 시험이 지켜 준다.

## 경로

- 로컬: C:\Users\USER\Desktop\yongbeom\rollercoaster_261214
- 서버: Supabase 프로젝트(단어 게임 jamo_word_261130 과 같은 것, https://cbydwawdmoboopstzijv.supabase.co). 이 게임 것은 이름이 coaster_ 로 시작. 로컬은 .env.local(git 제외), 배포는 GitHub 레포 변수 VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
- 배포: https://yongbard.github.io/coaster-craft/ (main push 시 Actions 가 자동 배포)
