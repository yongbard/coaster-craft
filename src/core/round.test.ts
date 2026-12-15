import { newRound, finishSection, needCompleteness, choiceInfo, paintTry, finalScore, loadBest, saveBest, bestPct, currentH } from './round';
import { emptyDrops } from './color';
import { makeRng } from './rng';

test('newRound 출발 높이는 9 ~ 12', () => {
  const rng = makeRng(3);
  for (let i = 0; i < 50; i++) {
    const r = newRound(rng);
    expect(r.launchH).toBeGreaterThanOrEqual(9);
    expect(r.launchH).toBeLessThanOrEqual(12);
  }
});
test('finishSection 은 모자란 부품을 0점으로 친다', () => {
  const r = finishSection(newRound(makeRng(1)), 'loop', [100, 100]);
  expect(r.built[0].completeness).toBe(40);
  expect(r.partScores[0]).toEqual([100, 100, 0, 0, 0]);
});
test('weakestAt 은 가장 낮은 부품 자리', () => {
  const r = finishSection(newRound(makeRng(1)), 'hill', [90, 30, 80, 70]);
  expect(r.built[0].weakestAt).toBeCloseTo(1.5 / 4);
});
test('급강하 두 번 뒤에는 못 고른다', () => {
  let r = newRound(makeRng(1));
  r = finishSection(r, 'drop', [100, 100, 100, 100]);
  r = finishSection(r, 'drop', [100, 100, 100, 100]);
  expect(currentH(r)).toBe(4);
  const d = choiceInfo(r).find((c) => c.type === 'drop')!;
  expect(d.enabled).toBe(false);
  expect(d.reason).toBe('땅이 낮아요');
});
test('첫 구간에서 360도는 tooSlow, 평지는 아님', () => {
  const info = choiceInfo(newRound(makeRng(1)));
  expect(info.find((c) => c.type === 'loop')!.tooSlow).toBe(true);
  expect(info.find((c) => c.type === 'flat')!.tooSlow).toBe(false);
});
test('점수: 재미 × 완성도 × 색 배율', () => {
  let r = newRound(makeRng(1));
  r = finishSection(r, 'drop', [80, 80, 80, 80]);
  r = finishSection(r, 'loop', [90, 90, 90, 90, 90]);
  r = finishSection(r, 'flat', [100, 100, 100]);
  r = { ...r, tries: [{ drops: emptyDrops(), rgb: [0, 0, 0], pct: 60 }] };
  const f = finalScore(r, { results: ['pass', 'pass', 'pass'] });
  expect(f.sections).toEqual([240, 450, 100]);
  expect(f.multiplier).toBeCloseTo(1.3);
  expect(f.total).toBe(1027);
});
test('실패한 구간만 0점 (견인 뒤 구간은 점수)', () => {
  let r = newRound(makeRng(1));
  r = finishSection(r, 'flat', [100, 100, 100]);
  r = finishSection(r, 'loop', [100, 100, 100, 100, 100]);
  r = finishSection(r, 'flat', [100, 100, 100]);
  expect(finalScore(r, { results: ['pass', 'fall', 'pass'] }).sections).toEqual([100, 0, 100]);
});
test('색 기회는 3번, 가장 높은 % 를 쓴다', () => {
  let r = newRound(makeRng(1));
  const d = { ...emptyDrops(), red: 1 };
  for (let i = 0; i < 5; i++) r = paintTry(r, d);
  expect(r.tries).toHaveLength(3);
  expect(bestPct(r)).toBe(Math.max(...r.tries.map((t) => t.pct)));
});
test('방울 규칙 어기면 throw', () => {
  expect(() => paintTry(newRound(makeRng(1)), emptyDrops())).toThrow();
  expect(() => paintTry(newRound(makeRng(1)), { ...emptyDrops(), red: 6 })).toThrow();
  expect(() => paintTry(newRound(makeRng(1)), { ...emptyDrops(), red: 5, blue: 4 })).toThrow();
});
test('loadBest / saveBest 는 예외에도 동작', () => {
  const bad = { getItem() { throw new Error(); }, setItem() { throw new Error(); } } as unknown as Storage;
  expect(loadBest(bad)).toBe(0);
  expect(() => saveBest(5, bad)).not.toThrow();
});
test('loadBest / saveBest 는 저장한 값을 돌려준다', () => {
  const m = new Map<string, string>();
  const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } as unknown as Storage;
  saveBest(812, store);
  expect(loadBest(store)).toBe(812);
});
test('localStorage 를 읽기만 해도 예외가 나는 브라우저에서 loadBest / saveBest 기본값', () => {
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } });
  try {
    expect(loadBest()).toBe(0);
    expect(() => saveBest(3)).not.toThrow();
  } finally {
    if (desc) Object.defineProperty(globalThis, 'localStorage', desc);
    else delete (globalThis as { localStorage?: unknown }).localStorage;
  }
});

describe('needCompleteness', () => {
  it('넉넉하면 50, 빠듯하면 더 높게, 100 이어도 안 되면 null', () => {
    const r = { ...newRound(makeRng(1)), launchH: 9 };
    const afterDrop = finishSection(r, 'drop', [100, 100, 100, 100]);
    expect(needCompleteness(r, 'flat')).toBe(50);
    expect(needCompleteness(r, 'loop')).toBeNull();
    const n = needCompleteness(afterDrop, 'loop')!;
    expect(n).toBeGreaterThan(50);
    expect(n).toBeLessThanOrEqual(70);
  });
});
