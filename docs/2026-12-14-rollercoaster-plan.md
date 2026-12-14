# 롤러코스터 짓기 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (- [ ]) syntax for tracking.

**Goal:** 구간 세 개를 골라 조립하고, 색을 섞어 칠하고, 물리 시운전으로 점수를 내는 휴대폰 웹 롤러코스터 게임을 만든다.

**Architecture:** 규칙·물리·색·점수는 DOM 을 모르는 순수 함수 모듈(src/core/)로 두고 vitest 로 시험한다. 화면은 프레임워크 없이 main.ts 가 장면(고르기·조립·색칠·시운전·결과)을 바꿔 가며 그린다. 조립과 시운전은 캔버스 2D, 고르기·색칠·결과는 DOM.

**Tech Stack:** Vite 5, TypeScript 5(strict), vitest 1. Node 24. 다른 라이브러리 없음.

**Spec:** docs/2026-12-14-rollercoaster-design.md

## Global Constraints

- 프로젝트 경로 C:\Users\USER\Desktop\yongbeom\rollercoaster_261214, 취미, JIRA 없음.
- 도구 설정은 jamo_word_261130 과 같게: package.json 스크립트 dev / build / typecheck / test, tsconfig 같은 옵션, vite root 'src', outDir '../dist', 시험 스레드 최대 10.
- 물리 엔진·게임 엔진·3D 라이브러리를 쓰지 않는다. 의존성은 vite, typescript, vitest, @types/node 만.
- 길이 단위 m, 중력 9.8. 높이는 위로 갈수록 큼(화면 y 와 반대, 변환은 화면 코드만 함).
- 구간 표(재미 점수 / 부품 수 / 속도 배율 / 오차 허용 배율 / 시간): 평지 1/3/1.0/1.2/15초, 언덕 2/4/1.15/1.0/20초, 급강하 3/4/1.3/1.0/20초, 360도 5/5/1.5/0.8/30초. 값은 모두 src/core/config.ts 한 곳에.
- 구간 시작 높이 20 m, 출발 낙하 9 ~ 12 m 무작위, 언덕 8 m, 급강하 8 m, 360도 반지름 6 m.
- 급강하는 내려간 뒤 높이가 2 m 보다 클 때만 고를 수 있다.
- 탈선 기준 완성도 50, 결함 표시 기준 부품 점수 55, 완벽 90.
- 점수: 구간 점수 = round(재미 × 완성도), 색 배율 = 1 + 0.5 × 색% / 100, 최종 = round(지나간 구간 점수 합 × 색 배율). 실패한 구간부터 끝까지 0.
- 색: 물감 red / yellow / blue / white / black, 물감당 0 ~ 5 방울, 합 1 ~ 8, 기회 3번. 색% = max(0, round(100 - 1.5 × ΔE76)).
- 화면 글은 한국어. 저장소 키 'coaster:best'. 저장소 접근은 모두 try/catch, 실패해도 게임은 된다.
- 세로 휴대폰 화면 기준(390×844), 한 손 터치. canvas 에 touch-action: none.
- "동작 줄이기"(prefers-reduced-motion) 면 화면 흔들림 끔.
- md 문서에 인라인 코드·링크 서식을 쓰지 않는다. 커밋 메시지 끝에 "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>".
- git push, GitHub 레포 생성, 게임 이름·레포 이름은 사용자에게 먼저 묻는다(Task 8).

## Review Focus

1. 조립 도중 시간이 끝남(손가락으로 끌거나 누르고 있는 중): 구간이 바로 끝나고 남은 부품은 0점, 누르던 손가락을 떼도 다음 장면에 입력이 넘어가지 않아야 한다. → Task 5 시험 "finishSection 은 모자란 부품을 0점으로 친다", Task 6 확인 단계.
2. 두 번째 손가락, 알림창 끌어내림 같은 pointercancel: 누르기가 풀린 것으로 처리되고 멈춘 채로 남지 않아야 한다. → Task 6 확인 단계.
3. 붉게 표시된(지금 속도로 못 지나가는) 구간을 일부러 고름: 고를 수 있고, 시운전에서 그 구간에서 실패하고 그 뒤는 0점이어야 한다. → Task 3 시험 "첫 구간 360도는 떨어진다", Task 5 시험 "실패 구간부터 0점".
4. 저장소를 못 쓰는 브라우저: 최고 기록만 저장되지 않고 게임은 끝까지 된다. → Task 5 시험 "loadBest / saveBest 는 예외에도 동작".
5. 화면 돌림·창 크기 바뀜·탭 숨김: 캔버스가 다시 맞춰지고 놓은 부품은 제자리(세계 좌표로 저장), 숨긴 동안 시간이 크게 줄지 않아야 한다(프레임 간격 0.1초 상한). → Task 6 확인 단계.

## 파일 구조

```
rollercoaster_261214/
├── README.md, HISTORY.md, package.json, tsconfig.json, vite.config.ts, .gitignore
├── .github/workflows/pages.yml     배포 (Task 8)
├── docs/, conversations/, archive/
└── src/
    ├── index.html, main.ts, style.css   장면 전환, 화면 틀 (Task 7)
    ├── core/
    │   ├── config.ts      조정 값 전부 (Task 1)
    │   ├── rng.ts         시드 난수 (Task 1)
    │   ├── color.ts       물감 섞기, 색% , 목표 색 (Task 1)
    │   ├── geometry.ts    구간 모양, 부품 목표, 코스 길 (Task 2)
    │   ├── physics.ts     시운전 계산, 필요 속도 (Task 3)
    │   ├── assembly.ts    부품 점수, 길이·각도 흔들림 (Task 4)
    │   ├── round.ts       한 판 진행 상태, 점수, 최고 기록 (Task 5)
    └── ui/
        ├── draw.ts        설계 용지·땅·레일·막대·열차 그리기 (Task 6)
        ├── fx.ts          소리·진동·흔들림·떠오르는 글씨 (Task 6)
        ├── build.ts       조립 장면 (Task 6)
        ├── choose.ts      고르기 장면 (Task 7)
        ├── paint.ts       색칠 장면 (Task 7)
        ├── ride.ts        시운전 장면 (Task 7)
        └── result.ts      결과 장면 (Task 7)
```
시험은 각 core 모듈 옆 {이름}.test.ts.

---

### Task 1: 뼈대, 조정 값, 난수, 색

**Files:**
- Create: package.json, tsconfig.json, vite.config.ts, .gitignore, src/index.html(빈 틀), src/main.ts(빈 틀)
- Create: src/core/config.ts, src/core/rng.ts, src/core/color.ts
- Test: src/core/color.test.ts

**Interfaces:**
- Produces:
  - config.ts: type SectionType = 'flat' | 'hill' | 'drop' | 'loop'; SECTIONS: Record<SectionType, { name: string; fun: number; parts: number; speed: number; tolerance: number; seconds: number }> (name 은 '평지' '언덕' '급강하' '360도'); G = 9.8; START_H = 20; LAUNCH_MIN = 9; LAUNCH_MAX = 12; HILL_H = 8; DROP_H = 8; LOOP_R = 6; DROP_FLOOR = 2; DERAIL_BELOW = 50; DEFECT_BELOW = 55; PERFECT = 90; BASE_LOSS, DEFECT_LOSS(Task 3 에서 정함); COLOR_K = 1.5; MAX_DROPS_EACH = 5; MAX_DROPS = 8; PAINT_TRIES = 3.
  - rng.ts: type Rng = () => number (0 이상 1 미만); makeRng(seed: number): Rng (mulberry32).
  - color.ts: type Paint = 'red' | 'yellow' | 'blue' | 'white' | 'black'; type Drops = Record<Paint, number>; type RGB = [number, number, number] (0 ~ 255 정수); mixPaint(d: Drops): RGB; closeness(a: RGB, b: RGB): number (0 ~ 100 정수); randomRecipe(rng: Rng): Drops; emptyDrops(): Drops.

- [ ] **Step 1: 뼈대**

jamo_word_261130 의 package.json(name 'rollercoaster', supabase·hyparquet·pglite·tsx 빼고), tsconfig.json, vite.config.ts(plugins·define·envDir 빼고, base 는 Task 8 에서 정함), .gitignore(node_modules, dist, .superpowers, conversations/raw/, .vite/) 를 본떠 만든다. npm install. git init, 브랜치 main 에 뼈대와 기존 docs·README·HISTORY·archive 를 첫 커밋, 그 뒤 브랜치 feat/game.

Run: npm run typecheck
Expected: 오류 없음

- [ ] **Step 2: 실패하는 시험 color.test.ts**

```ts
const d = (p: Partial<Drops>) => ({ ...emptyDrops(), ...p });
test('빨강만이면 빨강', () => expect(mixPaint(d({ red: 2 }))).toEqual([255, 0, 0]));
test('빨강 + 파랑 은 보라 쪽', () => { const [r, g, b] = mixPaint(d({ red: 1, blue: 1 })); expect(r).toBeGreaterThan(g); expect(b).toBeGreaterThan(g); });
test('노랑 + 파랑 은 초록 쪽', () => { const [r, g, b] = mixPaint(d({ yellow: 1, blue: 1 })); expect(g).toBeGreaterThan(r); expect(g).toBeGreaterThan(b); });
test('흰색 + 검정 은 회색', () => { const [r, g, b] = mixPaint(d({ white: 1, black: 1 })); expect(r).toBe(g); expect(g).toBe(b); expect(r).toBeGreaterThan(100); expect(r).toBeLessThan(160); });
test('같은 색은 100', () => expect(closeness([10, 200, 30], [10, 200, 30])).toBe(100));
test('검정과 흰색은 0', () => expect(closeness([0, 0, 0], [255, 255, 255])).toBe(0));
test('목표 조합은 2 ~ 5 방울, 물감당 5 이하, 섞으면 100', () => {
  const rng = makeRng(7);
  for (let i = 0; i < 200; i++) {
    const r = randomRecipe(rng); const n = Object.values(r).reduce((a, b) => a + b, 0);
    expect(n).toBeGreaterThanOrEqual(2); expect(n).toBeLessThanOrEqual(5);
    expect(closeness(mixPaint(r), mixPaint(r))).toBe(100);
  }
});
```

Run: npm test
Expected: FAIL (color.ts 없음)

- [ ] **Step 3: config.ts, rng.ts, color.ts 구현**

mixPaint 방법(설계 7절):
```
N = 전체 방울 수
rgbFromRyb: r, y, b = 각 방울 / (빨·노·파 중 가장 큰 방울 수) 로 0 ~ 1
  정육면체 꼭짓점(Gossett·Chen) 사이 삼중 선형 보간:
  000 흰 (1,1,1) / 100 빨 (1,0,0) / 010 노 (1,1,0) / 001 파 (0.163,0.373,0.6)
  110 주황 (1,0.5,0) / 101 보라 (0.5,0,0.5) / 011 초록 (0,0.66,0.2) / 111 검 (0.2,0.094,0)
결과 = rgbFromRyb × (빨·노·파 방울 / N) + 흰 (1,1,1) × (흰 / N) + 검 (0,0,0) × (검 / N), ×255 반올림
```
closeness 는 sRGB → 선형 → XYZ(D65) → Lab, ΔE76, max(0, round(100 - COLOR_K × ΔE)).

Run: npm test
Expected: PASS 7개

- [ ] **Step 4: 커밋**

```bash
git add -A && git commit -m "뼈대, 조정 값, 물감 섞기"
```

### Task 2: 구간 모양과 코스 길

**Files:**
- Create: src/core/geometry.ts
- Test: src/core/geometry.test.ts

**Interfaces:**
- Consumes: SectionType, SECTIONS, 높이 상수 (Task 1)
- Produces:
  - type Pt = { x: number; y: number } (m, y 위쪽)
  - type Part = { a: Pt; b: Pt } (부품 목표: 곧은 막대 양 끝)
  - sectionWidth(t: SectionType): number
  - sectionExitH(t: SectionType, h: number): number
  - sectionParts(t: SectionType, x0: number, h: number): Part[] (길이 = SECTIONS[t].parts)
  - type PathPt = { x: number; y: number; s: number; section: number; loopTop?: boolean } (s = 출발부터 레일 길이, section = -1 이면 미리 지어진 곳, 0 ~ 2 는 구간 순서)
  - buildCourse(launchH: number, types: SectionType[]): { path: PathPt[]; sectionStart: number[] (구간마다 시작 x); stationX: number }
  - canChooseDrop(h: number): boolean

모양(설계 4절, x 는 구간 안에서 0 부터):
- 평지: 너비 20, 높이 h 직선. 부품 끝점 x = 0, 7, 14, 20.
- 언덕: 너비 24, y = h + 8 × sin²(π x / 24). 부품은 x = 0, 6, 12, 18, 24 에서 곡선 위 점을 잇는 막대.
- 급강하: 너비 20, y = h - 8 × smoothstep(x / 20). 부품 끝점 x = 0, 5, 10, 15, 20.
- 360도: 너비 12. x 0 ~ 6 직선, x = 6 에서 반지름 6 원을 반시계로 한 바퀴(점 = (6 + 6 sin θ, h + 6 (1 - cos θ)), θ 0 → 2π), 다시 x 6 ~ 12 직선. θ = π 인 점에 loopTop. 부품은 θ = 0, 72, 144, 216, 288, 360도 점을 잇는 막대 5개(직선 부분은 부품 아님).
- 코스: 체인 리프트 꼭대기 (0, START_H + launchH) → 출발 낙하 smoothstep 으로 x 16 에서 높이 START_H → 구간들 → 끝에 승강장 직선 10 m. 레일 점 간격 0.25 m.

- [ ] **Step 1: 실패하는 시험**

```ts
test('구간마다 부품 수', () => (['flat','hill','drop','loop'] as const).forEach(t => expect(sectionParts(t, 0, 20)).toHaveLength(SECTIONS[t].parts)));
test('급강하는 8 m 내려가고 나머지는 그대로', () => { expect(sectionExitH('drop', 20)).toBe(12); expect(sectionExitH('loop', 20)).toBe(20); expect(sectionExitH('hill', 12)).toBe(12); });
test('급강하는 두 번까지', () => { expect(canChooseDrop(20)).toBe(true); expect(canChooseDrop(12)).toBe(true); expect(canChooseDrop(4)).toBe(false); });
test('360도 꼭대기는 들어온 높이 + 12', () => { const { path } = buildCourse(10, ['loop','flat','flat']); const top = path.find(p => p.loopTop)!; expect(top.y).toBeCloseTo(32, 1); expect(top.section).toBe(0); });
test('부품 끝은 이어진다', () => { const ps = sectionParts('hill', 0, 20); for (let i = 1; i < ps.length; i++) expect(ps[i].a).toEqual(ps[i - 1].b); });
test('레일 길이 s 는 늘어나기만 한다', () => { const { path } = buildCourse(9, ['drop','loop','hill']); for (let i = 1; i < path.length; i++) expect(path[i].s).toBeGreaterThan(path[i - 1].s); });
```

Run: npm test -- geometry
Expected: FAIL

- [ ] **Step 2: geometry.ts 구현**

- [ ] **Step 3: 시험 통과 확인**

Run: npm test
Expected: PASS

- [ ] **Step 4: 커밋** "구간 모양과 코스 길"

### Task 3: 시운전 물리와 조정

**Files:**
- Create: src/core/physics.ts
- Modify: src/core/config.ts (BASE_LOSS, DEFECT_LOSS 값)
- Test: src/core/physics.test.ts

**Interfaces:**
- Consumes: buildCourse, PathPt (Task 2), 상수 (Task 1)
- Produces:
  - type Outcome = 'finish' | 'stall' | 'fall' | 'derail'
  - type BuiltSection = { type: SectionType; completeness: number (0 ~ 100); weakestAt: number (0 ~ 1, 가장 낮은 점수 부품의 구간 안 위치) }
  - type RideFrame = { x: number; y: number; v: number; section: number }
  - simulate(launchH: number, sections: BuiltSection[]): { frames: RideFrame[] (레일 점마다); outcome: Outcome; failedSection: number | null; exitSpeeds: number[] (구간마다 나갈 때 속력, 실패 뒤는 없음) }
  - entrySpeed(launchH: number, built: BuiltSection[]): number (다음 구간에 들어갈 때 속력 m/s; built 가 비면 출발 낙하 뒤 속력)
  - requiredSpeed(t: SectionType, h: number): number (완성도 100 으로 그 구간을 지나는 데 필요한 최소 진입 속력 m/s, 이분 탐색 0.05 m/s 까지)
  - toKmh(v: number): number (반올림 정수)

계산(설계 6절):
```
출발: 체인 리프트 꼭대기에서 v = 2 m/s
레일 점 i → i+1:  v² ← v² + 2·G·(y_i - y_{i+1}) - 2·loss·(s_{i+1} - s_i)
  loss = BASE_LOSS + (그 점이 구간이면 DEFECT_LOSS × (1 - 완성도/100), 아니면 0)
v² ≤ 0                               → 'stall', 그 구간 실패
loopTop 점에서 v² < G × LOOP_R          → 'fall'
완성도 < DERAIL_BELOW 인 구간에서 구간 안 위치가 weakestAt 을 지날 때 → 'derail'
승강장 끝까지 가면 'finish'
```
실패 위치 뒤의 frames 는 시운전 장면이 연출을 만들므로 넣지 않는다.

- [ ] **Step 1: 실패하는 시험 (물리)**

```ts
const S = (type: SectionType, completeness = 100, weakestAt = 0.5): BuiltSection => ({ type, completeness, weakestAt });
test('출발 낙하 뒤 속력은 에너지 보존 값에 가깝다 (마찰로 2% 안쪽만 줄어듦)', () => { expect(entrySpeed(10, [])).toBeGreaterThan(0.98 * Math.sqrt(4 + 2 * 9.8 * 10)); });
test('완성도가 낮으면 더 느리다', () => expect(entrySpeed(10, [S('flat', 60)])).toBeLessThan(entrySpeed(10, [S('flat', 100)])));
test('완성도 50 아래면 탈선', () => { const r = simulate(12, [S('flat', 40), S('flat'), S('flat')]); expect(r.outcome).toBe('derail'); expect(r.failedSection).toBe(0); });
test('360도 필요 속력은 약 17 m/s', () => { const v = requiredSpeed('loop', 20); expect(v).toBeGreaterThan(17); expect(v).toBeLessThan(18.5); });
test('toKmh', () => expect(toKmh(17.15)).toBe(62));
```

- [ ] **Step 2: 실패하는 시험 (조정 목표, 설계 6절 표)**

```ts
test('첫 구간 360도는 출발 12 m 여도 떨어진다', () => expect(simulate(12, [S('loop'), S('flat'), S('flat')]).outcome).toBe('fall'));
test('첫 구간 언덕: 12 m 는 넘고, 9 m 에 완성도 60 이면 멈춘다', () => {
  expect(simulate(12, [S('hill'), S('flat'), S('flat')]).outcome).toBe('finish');
  expect(simulate(9, [S('hill', 60), S('flat'), S('flat')]).outcome).toBe('stall');
});
test('급강하 → 360도 는 출발 9 m 에 완성도 70 이어도 돈다', () => expect(simulate(9, [S('drop'), S('loop', 70), S('flat')]).outcome).toBe('finish'));
test('급강하 → 360도 → 360도: 출발 9 m 기준 100 이면 돌고, 70 이면 두 번째에서 떨어진다', () => {
  expect(simulate(9, [S('drop'), S('loop'), S('loop')]).outcome).toBe('finish');
  const r = simulate(9, [S('drop'), S('loop', 70), S('loop', 70)]); expect(r.outcome).toBe('fall'); expect(r.failedSection).toBe(2);
});
test('급강하 → 급강하 → 360도 는 완성도 60 이어도 돈다', () => expect(simulate(9, [S('drop', 60), S('drop', 60), S('loop', 60)]).outcome).toBe('finish'));
```

Run: npm test -- physics
Expected: FAIL

- [ ] **Step 3: physics.ts 구현, BASE_LOSS·DEFECT_LOSS 조정**

BASE_LOSS 0.05, DEFECT_LOSS 2.0 부터 시작해(손 계산으로 다섯 목표가 모두 성립하는 값. 급강하 → 360도 70% 는 꼭대기 여유가 작으니 레일 길이가 계산과 다르면 여기부터 깨진다) 조정 목표 시험 5개가 모두 통과할 때까지 바꾼다. 두 값만 바꾸고 시험은 고치지 않는다. 어떤 값으로도 안 되면 멈추고 사용자에게 어느 목표를 늦출지 묻는다.

- [ ] **Step 4: 시험 통과 확인**

Run: npm test
Expected: PASS

- [ ] **Step 5: 커밋** "시운전 물리와 조정 값"

### Task 4: 부품 점수와 흔들림

**Files:**
- Create: src/core/assembly.ts
- Test: src/core/assembly.test.ts

**Interfaces:**
- Produces (모두 화면 px 단위, 조립 장면이 세계 → 화면으로 바꿔 넘긴다):
  - type Beam = { cx: number; cy: number; len: number; ang: number (라디안) }
  - beamOf(a: Pt, b: Pt): Beam
  - partScore(placed: Beam, target: Beam, tolerance: number): { pos: number; len: number; ang: number; total: number } (모두 0 ~ 100 정수)
    위치 0 점 거리 40 × tolerance, 길이 0 점 오차 목표 × 0.35 × tolerance, 각도 0 점 30도 × tolerance. 막대는 180도 돌려도 같은 각도. total = 세 점수 평균 반올림.
  - lengthAt(target: number, heldSec: number, speed: number): number — 목표 × 0.25 에서 시작해 목표 × 1.5 까지 갔다 돌아오기를 되풀이(삼각파), 한 방향 1.1 / speed 초.
  - angleAt(target: number, sec: number, speed: number, phase: number): number — target + 55도 × sin(2.6 × speed × sec + phase).
  - partSpeed(t: SectionType, partIndex: number): number = SECTIONS[t].speed × (1 + 0.1 × partIndex)

- [ ] **Step 1: 실패하는 시험**

```ts
const T: Beam = { cx: 100, cy: 100, len: 80, ang: 0 };
test('딱 맞으면 100', () => expect(partScore(T, T, 1).total).toBe(100));
test('180도 돌린 막대도 100', () => expect(partScore({ ...T, ang: Math.PI }, T, 1).ang).toBe(100));
test('위치 20 어긋나면 위치 50', () => expect(partScore({ ...T, cx: 120 }, T, 1).pos).toBe(50));
test('오차 허용이 크면 점수가 높다', () => expect(partScore({ ...T, cx: 120 }, T, 1.2).pos).toBeGreaterThan(50));
test('각도 30도 넘게 틀리면 각도 0', () => expect(partScore({ ...T, ang: Math.PI / 5 }, T, 1).ang).toBe(0));
test('길이는 0.25 배에서 시작해 1.5 배까지', () => { expect(lengthAt(80, 0, 1)).toBeCloseTo(20); expect(lengthAt(80, 1.1, 1)).toBeCloseTo(120); expect(lengthAt(80, 2.2, 1)).toBeCloseTo(20); });
test('뒤 부품일수록 빠르다', () => expect(partSpeed('loop', 4)).toBeCloseTo(1.5 * 1.4));
```

- [ ] **Step 2: 구현, 시험 통과 확인, 커밋** "부품 점수와 흔들림"

### Task 5: 한 판 진행과 점수

**Files:**
- Create: src/core/round.ts
- Test: src/core/round.test.ts

**Interfaces:**
- Consumes: Task 1 ~ 4 전부
- Produces:
  - type Round = { launchH: number; target: RGB; built: BuiltSection[]; partScores: number[][]; tries: { drops: Drops; rgb: RGB; pct: number }[] }
  - newRound(rng: Rng): Round (launchH 는 LAUNCH_MIN ~ LAUNCH_MAX, target = mixPaint(randomRecipe(rng)))
  - currentH(r: Round): number (지금까지 지은 구간 뒤 높이)
  - choiceInfo(r: Round): { type: SectionType; enabled: boolean; reason?: string; needKmh: number; nowKmh: number; tooSlow: boolean }[] (네 구간 모두. 급강하 못 고르면 enabled false, reason '땅이 낮아요')
  - finishSection(r: Round, type: SectionType, scores: number[]): Round (scores 가 모자라면 0 으로 채움, completeness = 평균 반올림, weakestAt = (가장 낮은 점수 부품 순번 + 0.5) / 부품 수)
  - paintTry(r: Round, d: Drops): Round (기회 3번 넘으면 그대로 돌려줌. 방울 규칙 어기면 throw)
  - bestPct(r: Round): number (시도 없으면 0)
  - bestRgb(r: Round): RGB (시도 없으면 회색 [128,128,128])
  - finalScore(r: Round, ride: { failedSection: number | null }): { sections: number[]; multiplier: number; total: number }
  - loadBest(store?: Storage): number, saveBest(n: number, store?: Storage): void (store 기본 localStorage, 예외는 삼킴)

- [ ] **Step 1: 실패하는 시험**

```ts
test('finishSection 은 모자란 부품을 0점으로 친다', () => { const r = finishSection(newRound(makeRng(1)), 'loop', [100, 100]); expect(r.built[0].completeness).toBe(40); expect(r.partScores[0]).toEqual([100, 100, 0, 0, 0]); });
test('급강하 두 번 뒤에는 못 고른다', () => { let r = newRound(makeRng(1)); r = finishSection(r, 'drop', [100,100,100,100]); r = finishSection(r, 'drop', [100,100,100,100]); const d = choiceInfo(r).find(c => c.type === 'drop')!; expect(d.enabled).toBe(false); expect(d.reason).toBe('땅이 낮아요'); });
test('첫 구간에서 360도는 tooSlow', () => expect(choiceInfo(newRound(makeRng(1))).find(c => c.type === 'loop')!.tooSlow).toBe(true));
test('점수: 재미 × 완성도 × 색 배율', () => {
  let r = newRound(makeRng(1));
  r = finishSection(r, 'drop', [80, 80, 80, 80]); r = finishSection(r, 'loop', [90, 90, 90, 90, 90]); r = finishSection(r, 'flat', [100, 100, 100]);
  r = { ...r, tries: [{ drops: emptyDrops(), rgb: [0, 0, 0], pct: 60 }] };
  const f = finalScore(r, { failedSection: null });
  expect(f.sections).toEqual([240, 450, 100]); expect(f.multiplier).toBeCloseTo(1.3); expect(f.total).toBe(1027);
});
test('실패 구간부터 0점', () => { let r = newRound(makeRng(1)); r = finishSection(r, 'flat', [100,100,100]); r = finishSection(r, 'loop', [100,100,100,100,100]); r = finishSection(r, 'flat', [100,100,100]); expect(finalScore(r, { failedSection: 1 }).sections).toEqual([100, 0, 0]); });
test('색 기회는 3번', () => { let r = newRound(makeRng(1)); const d = { ...emptyDrops(), red: 1 }; for (let i = 0; i < 5; i++) r = paintTry(r, d); expect(r.tries).toHaveLength(3); });
test('방울 규칙 어기면 throw', () => { expect(() => paintTry(newRound(makeRng(1)), emptyDrops())).toThrow(); expect(() => paintTry(newRound(makeRng(1)), { ...emptyDrops(), red: 6 })).toThrow(); });
test('loadBest / saveBest 는 예외에도 동작', () => { const bad = { getItem() { throw new Error(); }, setItem() { throw new Error(); } } as unknown as Storage; expect(loadBest(bad)).toBe(0); expect(() => saveBest(5, bad)).not.toThrow(); });
```

- [ ] **Step 2: 구현, 시험 통과 확인, 커밋** "한 판 진행과 점수"

### Task 6: 조립 장면

시험판 archive/2026-12-14-bridge-spike.html 의 그리기·입력 코드를 옮겨 TypeScript 로 나눈다. 디자인(설계 용지, 색 이름, 글꼴 Do Hyeon + IBM Plex Sans KR)은 시험판을 따른다.

**Files:**
- Create: src/ui/draw.ts, src/ui/fx.ts, src/ui/build.ts
- Modify: src/index.html, src/main.ts, src/style.css (조립 장면만 띄우는 임시 진입: 출발 12 m, 첫 구간 고른 구간을 주소 #flat / #hill / #drop / #loop 로)

**Interfaces:**
- Consumes: sectionParts, sectionWidth (Task 2), beamOf, partScore, lengthAt, angleAt, partSpeed (Task 4), SECTIONS, DEFECT_BELOW, PERFECT
- Produces:
  - draw.ts: type View = { scale: number; ox: number; oy: number } (세계 m → 화면 px: x·scale + ox, oy - y·scale); fitView(canvas, worldBox): View; drawPaper(ctx, w, h); drawGround(ctx, view, course 일부); drawBeam(ctx, b: Beam, fill: string, th: number); drawGhost(ctx, b: Beam, color, dash); drawTrain(ctx, x, y, ang, color)
  - fx.ts: beep(freq, dur, type?, vol?), buzz(pattern), shake(px) / applyShake(ctx), floatText(x, y, text, color), drawFloats(ctx, now)
  - build.ts: runBuild(canvas: HTMLCanvasElement, hud: { timer: HTMLElement; hint: HTMLElement; part: HTMLElement }, type: SectionType, x0: number, h: number, prev: Part[] (이미 지은 구간 막대, 흐리게)): Promise<number[]> (부품 점수, 시간 끝나면 그때까지)

- [ ] **Step 1: 그리기·효과 옮기기** (시험판의 beam, ghost, mixColor, 떠오르는 점수, 흔들림, beep, buzz)
- [ ] **Step 2: runBuild 구현**: 끌기 → 길이 → 각도 세 단계(시험판 pointer 처리 그대로: 끌 때 손가락보다 50 px 위, 각도는 pointerdown 에서 고정하고 그 pointerup 무시, pointercancel 은 pointerup 과 같게). 놓은 부품은 세계 좌표로 저장, 화면 크기가 바뀌면 fitView 다시. 시간은 SECTIONS[type].seconds, 프레임 간격 0.1초 상한. 점수 55 아래면 삐걱 연출, 90 이상이면 '완벽'.
- [ ] **Step 3: 확인**

Run: npm run typecheck && npm test && npm run dev
확인: 크롬 개발자 도구 390×844 터치 모드에서 #flat, #loop 각각 한 판. (1) 세 동작이 시험판처럼 됨 (2) 360도는 눈에 띄게 빠름 (3) 길이를 누른 채 시간이 끝나도 다음 입력이 남지 않음 (4) 조립 중 창 크기를 바꿔도 놓은 부품이 제자리 (5) 두 번째 손가락을 대도 멈춘 채로 남지 않음.

- [ ] **Step 4: 커밋** "조립 장면"

### Task 7: 고르기·색칠·시운전·결과, 한 판 연결

**Files:**
- Create: src/ui/choose.ts, src/ui/paint.ts, src/ui/ride.ts, src/ui/result.ts
- Modify: src/main.ts (임시 진입 지우고 한 판 흐름), src/index.html, src/style.css

**Interfaces:**
- Consumes: Round 함수 전부 (Task 5), simulate (Task 3), runBuild (Task 6), draw/fx (Task 6)
- Produces:
  - runChoose(root: HTMLElement, info: ReturnType<typeof choiceInfo>, step: number): Promise<SectionType> — 카드 4장(캔버스 선 그림, 이름, 재미 점수, 필요 속도 km/h). 위에 지금 속도 km/h. tooSlow 카드는 붉은 테두리 + '속도 부족', 고를 수는 있음. enabled false 는 흐리게 + reason, 못 고름.
  - runPaint(root: HTMLElement, round: Round): Promise<Round> — 목표 색 칸, 물감 5개 + / − (0 ~ 5, 합 8 넘으면 + 막음), '섞기' 버튼(합 0 이면 막음). 섞을 때마다 결과 색 칸과 '목표와 NN%' 를 시도 목록에 쌓음. 3번 뒤 '시운전' 버튼.
  - runRide(canvas, round: Round): Promise<ReturnType<typeof simulate>> — 카메라가 열차를 따라감, 속도계 km/h, 칠한 색으로 열차·레일, 결함 이음새(부품 점수 55 아래)를 지날 때 덜컹. 실패하면 stall(뒤로 조금 굴러 멈춤) / fall(꼭대기에서 떨어짐) / derail(포물선으로 튕겨 나감) 연출 1초 남짓. 화면 탭하면 빨리 감기(2배).
  - runResult(root, round, final, best, isBest): Promise<void> — 구간별 이름·완성도·점수, 색%, 배율, 최종 점수, '최고 기록!' 또는 '최고 N', '다시 하기'.
- main.ts 흐름: 시작 화면(규칙 3줄 + '시작', 소리 켜기) → newRound → 의뢰 화면(출발 높이, 목표 색 칸) → [runChoose → runBuild → finishSection] × 3 → runPaint → runRide → finalScore, saveBest → runResult → 다시 newRound.

- [ ] **Step 1: 장면 4개와 흐름 구현**
- [ ] **Step 2: 확인**

Run: npm run typecheck && npm test && npm run dev
확인: 390×844 에서 세 판. (1) 평지·평지·평지 → 끝까지 감 (2) 첫 구간 360도(붉은 카드) → 시운전에서 첫 구간 떨어지고 결과가 0, 0, 0 (3) 급강하 → 360도 → 평지 → 끝까지 감, 점수가 재미 × 완성도와 맞음. 한 판이 3분을 넘지 않음. 화면 가로 스크롤 없음.

- [ ] **Step 3: 커밋** "한 판 연결"

### Task 8: 배포 준비와 기록

**Files:**
- Create: .github/workflows/pages.yml (jamo_word_261130 것에서 env 줄 빼고 그대로)
- Modify: vite.config.ts (base), src/index.html (title, 공유용 meta description), README.md, HISTORY.md

- [ ] **Step 1: 사용자에게 게임 이름과 레포 이름을 묻는다** (임시 '코스터 공방'). 답으로 index.html title, vite base '/{레포}/' 를 정한다.
- [ ] **Step 2: 확인**

Run: npm run typecheck && npm test && npm run build
Expected: 오류 없음, dist/index.html 생김

- [ ] **Step 3: README(현재 상태, 폴더 구조 파일별 설명, 실행 명령, 경로), HISTORY 날짜 항목, 대화 요약 덧붙이기. projects.xlsx 취미 탭 rollercoaster_261214 줄의 비고 고치기.**
- [ ] **Step 4: 커밋** "배포 설정과 기록"
- [ ] **Step 5: main 에 합치고, 레포 만들기와 push 는 사용자에게 묻는다.** 묻기 전에 알려 줄 것: 레포 yongbard/{레포} 를 공개로 만들고 main 을 올리면 Actions 가 시험·빌드 후 Pages 에 자동 배포됨. 승인받으면 gh repo create, push, Pages 소스를 GitHub Actions 로 설정, 배포 주소 응답 200 확인.
