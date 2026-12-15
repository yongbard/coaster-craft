import { BASE_LOSS, DEFECT_LOSS, DERAIL_BELOW, G, LOOP_R, type SectionType } from './config';
import { buildCourse, LAUNCH_W, type PathPt } from './geometry';

export type Outcome = 'pass' | 'stall' | 'fall' | 'derail';
export type BuiltSection = { type: SectionType; completeness: number; weakestAt: number };
export type RideFrame = { x: number; y: number; v: number; section: number; tow?: boolean };
export type RideFail = { section: number; frame: number; outcome: Exclude<Outcome, 'pass'> };
export type RideResult = { frames: RideFrame[]; results: Outcome[]; fails: RideFail[]; exitSpeeds: number[] };

export const LIFT_V = 2; // 체인 리프트 꼭대기 속력

// 레일 위 점 하나로 본 열차: v² 은 내려간 높이만큼 늘고, 지나간 길이만큼 마찰로 준다.
// 구간에서 실패하면 그 구간만 실패로 적고, 견인해서 다음 구간 첫 점에서 다시 출발한다
// (다시 출발 속력² = 들어갈 때 속력² + 2·G·(들어간 높이 - 나간 높이), 견인 중 마찰 없음)
function ride(path: PathPt[], sections: BuiltSection[], startIdx: number, v0: number): RideResult {
  const first = new Map<number, number>();
  const last = new Map<number, number>();
  path.forEach((p, i) => {
    if (p.section < 0) return;
    if (!first.has(p.section)) first.set(p.section, i);
    last.set(p.section, i);
  });
  let v2 = v0 * v0;
  let vin2 = v2;
  const frames: RideFrame[] = [{ x: path[startIdx].x, y: path[startIdx].y, v: v0, section: path[startIdx].section }];
  const results: Outcome[] = sections.map(() => 'pass');
  const fails: RideFail[] = [];
  const exitSpeeds: number[] = [];
  for (let i = startIdx + 1; i < path.length; i++) {
    const a = path[i - 1];
    const p = path[i];
    const sec = sections[p.section];
    if (sec && i === first.get(p.section)) vin2 = v2;
    const loss = BASE_LOSS + (sec ? DEFECT_LOSS * (1 - sec.completeness / 100) : 0);
    v2 += 2 * G * (a.y - p.y) - 2 * loss * (p.s - a.s);
    let fail: RideFail['outcome'] | null = null;
    if (sec) {
      const f0 = path[first.get(p.section)! - 1].s;
      const f1 = path[last.get(p.section)!].s;
      if (sec.completeness < DERAIL_BELOW && (p.s - f0) / (f1 - f0) >= sec.weakestAt) fail = 'derail';
      else if (v2 <= 0) fail = sec.type === 'loop' ? 'fall' : 'stall';
      else if (p.loopTop && v2 < G * LOOP_R) fail = 'fall';
    } else if (v2 <= 0) v2 = 0.01; // 미리 지어진 곳에서는 멈추지 않는다(지금 값으로는 닿지 않음)
    frames.push({ x: p.x, y: p.y, v: Math.sqrt(Math.max(0, v2)), section: p.section });
    if (fail) {
      fails.push({ section: p.section, frame: frames.length - 1, outcome: fail });
      results[p.section] = fail;
      const end = last.get(p.section)!;
      v2 = vin2 + 2 * G * (path[first.get(p.section)! - 1].y - path[end].y);
      frames.push({ x: path[end].x, y: path[end].y, v: Math.sqrt(v2), section: p.section, tow: true });
      exitSpeeds.push(Math.sqrt(v2));
      i = end;
      continue;
    }
    if (sec && i === last.get(p.section)) exitSpeeds.push(Math.sqrt(v2));
  }
  return { frames, results, fails, exitSpeeds };
}

// v0: 리프트 꼭대기 속력 (출발 게이지를 잘하면 LIFT_V 보다 빠르다)
export function simulate(launchH: number, sections: BuiltSection[], v0 = LIFT_V): RideResult {
  const { path } = buildCourse(launchH, sections.map((s) => s.type));
  return ride(path, sections, 0, v0);
}

// 첫 낙하 바닥 속도를 bonusKmh 만큼 올리는 리프트 꼭대기 속력. 마찰은 속도와 무관해서 v² 차이는 그대로 간다
export function liftSpeed(launchH: number, bonusKmh: number): number {
  const base = entrySpeed(launchH, []);
  return Math.sqrt(LIFT_V * LIFT_V + (base + bonusKmh / 3.6) ** 2 - base * base);
}

export function entrySpeed(launchH: number, built: BuiltSection[]): number {
  const { path } = buildCourse(launchH, built.map((s) => s.type));
  const r = ride(path, built, 0, LIFT_V);
  if (built.length === 0) return r.frames[path.findIndex((p) => p.x >= LAUNCH_W)].v;
  return r.exitSpeeds[built.length - 1];
}

// 완성도 100 으로 그 구간을 지나는 최소 진입 속력 (높이 차이만 중요해서 h 는 결과에 영향 없음)
export function requiredSpeed(t: SectionType, _h: number): number {
  const { path } = buildCourse(0, [t]);
  const start = path.findIndex((p) => p.section === 0) - 1;
  const built = [{ type: t, completeness: 100, weakestAt: 0.5 }];
  let lo = 0;
  let hi = 40;
  while (hi - lo > 0.05) {
    const mid = (lo + hi) / 2;
    if (ride(path, built, start, mid).results[0] === 'pass') hi = mid;
    else lo = mid;
  }
  return hi;
}

export const toKmh = (v: number) => Math.round(v * 3.6);
