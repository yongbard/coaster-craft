import { LAUNCH_MAX, LAUNCH_MIN, MAX_DROPS, MAX_DROPS_EACH, PAINT_TRIES, SECTIONS, SECTION_TYPES, START_H, type SectionType } from './config';
import { closeness, mixPaint, PAINTS, randomRecipe, type Drops, type RGB } from './color';
import { canChooseDrop, sectionExitH } from './geometry';
import { entrySpeed, requiredSpeed, simulate, toKmh, type BuiltSection, type Outcome } from './physics';
import type { Rng } from './rng';

export type Round = {
  launchH: number;
  target: RGB;
  built: BuiltSection[];
  partScores: number[][];
  tries: { drops: Drops; rgb: RGB; pct: number }[];
};

export function newRound(rng: Rng): Round {
  const launchH = Math.round((LAUNCH_MIN + rng() * (LAUNCH_MAX - LAUNCH_MIN)) * 10) / 10;
  return { launchH, target: mixPaint(randomRecipe(rng)), built: [], partScores: [], tries: [] };
}

export const currentH = (r: Round) => r.built.reduce((h, s) => sectionExitH(s.type, h), START_H);

export function choiceInfo(r: Round) {
  const h = currentH(r);
  const now = entrySpeed(r.launchH, r.built);
  return SECTION_TYPES.map((type) => {
    const need = requiredSpeed(type, h);
    const enabled = type !== 'drop' || canChooseDrop(h);
    return { type, enabled, ...(enabled ? {} : { reason: '땅이 낮아요' }), needKmh: toKmh(need), nowKmh: toKmh(now), tooSlow: now < need };
  });
}

// 지금 속도로 이 구간을 통과하려면 몇 % 넘게 지어야 하나 (50 ~ 100, 100 이어도 안 되면 null). v0 는 리프트 꼭대기 속력(기본: 게이지 보너스 없음)
export function needCompleteness(r: Round, type: SectionType, v0?: number): number | null {
  const pass = (c: number) => simulate(r.launchH, [...r.built, { type, completeness: c, weakestAt: 0.5 }], v0).results[r.built.length] === 'pass';
  if (!pass(100)) return null;
  let c = 50;
  while (!pass(c)) c++;
  return c;
}

export function finishSection(r: Round, type: SectionType, scores: number[]): Round {
  const n = SECTIONS[type].parts;
  const s = Array.from({ length: n }, (_, i) => scores[i] ?? 0);
  const completeness = Math.round(s.reduce((a, b) => a + b, 0) / n);
  const weakest = s.indexOf(Math.min(...s));
  return {
    ...r,
    built: [...r.built, { type, completeness, weakestAt: (weakest + 0.5) / n }],
    partScores: [...r.partScores, s],
  };
}

export function paintTry(r: Round, d: Drops): Round {
  if (r.tries.length >= PAINT_TRIES) return r;
  const total = PAINTS.reduce((a, p) => a + d[p], 0);
  if (total < 1 || total > MAX_DROPS || PAINTS.some((p) => d[p] < 0 || d[p] > MAX_DROPS_EACH)) throw new Error('물감 방울 수가 규칙에 맞지 않음');
  const rgb = mixPaint(d);
  return { ...r, tries: [...r.tries, { drops: { ...d }, rgb, pct: closeness(rgb, r.target) }] };
}

export const bestPct = (r: Round) => r.tries.reduce((m, t) => Math.max(m, t.pct), 0);

export function bestRgb(r: Round): RGB {
  if (!r.tries.length) return [128, 128, 128];
  return r.tries.reduce((b, t) => (t.pct > b.pct ? t : b)).rgb;
}

// 실패한 구간만 0점 (견인 뒤 구간은 그대로)
export function finalScore(r: Round, ride: { results: Outcome[] }) {
  const sections = r.built.map((s, i) => (ride.results[i] === 'pass' ? Math.round(SECTIONS[s.type].fun * s.completeness) : 0));
  const multiplier = 1 + (0.5 * bestPct(r)) / 100;
  return { sections, multiplier, total: Math.round(sections.reduce((a, b) => a + b, 0) * multiplier) };
}

const BEST_KEY = 'coaster:best';
const defaultStore = () => (typeof localStorage === 'undefined' ? undefined : localStorage);

// 쿠키·사이트 데이터를 막은 브라우저는 localStorage 를 읽기만 해도 예외라서 try 안에서 꺼낸다
export function loadBest(store?: Storage): number {
  try {
    return Number((store ?? defaultStore())?.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(n: number, store?: Storage): void {
  try {
    (store ?? defaultStore())?.setItem(BEST_KEY, String(n));
  } catch {
    // 저장 못 해도 게임은 된다
  }
}
