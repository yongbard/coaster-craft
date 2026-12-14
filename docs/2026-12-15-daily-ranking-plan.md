# 오늘의 코스와 순위 구현 계획

설계: docs/2026-12-15-daily-ranking-design.md

목표: 날짜로 정한 코스(출발 높이 + 구간 3개)를 무제한 도전하고, 닉네임으로 오늘 순위표에 최고 점수를 올린다.

방식: 코스 계산은 core/daily.ts(DOM 없음, 시험). 서버는 Supabase 함수 두 개, 브라우저는 fetch 로 부른다(ui/board.ts). main.ts 가 모드 둘(오늘의 코스, 자유 짓기)을 나누고 result.ts 가 순위를 보여 준다.

## 지킬 것

- 같은 Supabase 프로젝트에 단어 게임 함수 app_now, server_day 가 이미 있다. 이 게임 것은 모두 coaster_ 로 시작한다.
- 날 번호는 양쪽 같은 식: floor((유닉스 초 + 32400) / 86400) (한국 시간 날짜).
- 새 표는 anon 에 자동으로 열리지 않는다. 함수에 grant execute to anon 을 적는다.
- device 값은 순위 응답에 넣지 않는다.
- CRLF 파일은 CRLF 로 둔다.

## 놓치기 쉬운 경우

1. 서버 주소가 없거나 연결이 안 됨 → 게임은 되고 순위 자리에 "순위표 연결 안 됨".
2. 닉네임이 비었거나 13자 이상, 앞뒤 공백 → 다듬고, 비면 못 올림.
3. 자정 직전에 시작해 자정 뒤에 끝난 도전 → 시작한 날 번호로 올리고, 서버는 어제까지 받는다.
4. 낮은 점수를 다시 올림 → 순위 점수는 그대로, 닉네임만 바뀜.
5. localStorage 가 막힌 브라우저 → device 를 그 판 동안만 쓰는 임시 값으로.

## 작업

### 1. core/daily.ts 오늘의 코스

- dayNumber(ms: number): number
- dailyCourse(day: number): { launchH: number; types: SectionType[] }
  - makeRng(day * 7919 + 17) 로 launchH 를 newRound 와 같은 식으로, 구간은 단계마다 완성도 100 으로 가정한 choiceInfo 에서 enabled && !tooSlow 인 것 중 평지 아닌 것을 고르고, 없으면 평지.
- 시험 src/core/daily.test.ts: 같은 날 같은 코스, 날이 다르면 30일 중 서로 다른 코스가 여럿, 3개, 모두 완성도 100 이면 시운전 통과(simulate), dayNumber 가 한국 시간 0시에 바뀜.
- newRound(rng, launchH?) 로 출발 높이를 받을 수 있게.

### 2. Supabase SQL

- supabase/2026-12-15-coaster-daily.sql: coaster_day(), 표 coaster_daily, coaster_submit, coaster_board, grant.
- PGlite(jamo_word 의 node_modules 를 빌림)로 일회 확인 스크립트 .superpowers/check-sql.mjs: 올리기, 더 낮은 점수, 상위 10, 내 순위, 잘못된 닉네임·점수·날 거절, 직접 select 불가.

### 3. ui/board.ts 서버 부르기와 닉네임

- submitScore(day, nickname, score): Promise<void>, loadBoard(day): Promise<Board | null>
- Board = { top: { nickname: string; score: number }[]; me: { rank: number; score: number } | null }
- getNickname(), setNickname(n), device() (localStorage coaster:device, coaster:nick)
- VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY 가 없으면 loadBoard 는 null.

### 4. 화면

- main.ts brief: 오늘 코스 줄, 순위표(비동기로 채움), 닉네임(누르면 바꿈), 버튼 "오늘의 코스 도전"·"자유 짓기".
- 오늘의 코스는 runChoose 를 건너뛰고 types[step] 사용.
- result.ts: 오늘의 코스면 닉네임 없을 때 입력 칸, 올린 뒤 "오늘 N등" + 상위 10, 버튼 "다시 도전"·"처음으로".
- 확인: npm test, typecheck, 헤드리스 크롬 한 판(서버 없이와 있이).

### 5. 배포

- gh variable set 으로 coaster-craft 레포에 VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY (단어 게임과 같은 값), pages.yml build 단계 env.
- README, HISTORY, conversations 갱신, 커밋, main push.
- 사용자가 SQL Editor 에 SQL 붙여 넣기.
