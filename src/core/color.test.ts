import { mixPaint, closeness, randomRecipe, emptyDrops, type Drops } from './color';
import { makeRng } from './rng';

const d = (p: Partial<Drops>): Drops => ({ ...emptyDrops(), ...p });

test('빨강만이면 빨강', () => expect(mixPaint(d({ red: 2 }))).toEqual([255, 0, 0]));
test('빨강 + 파랑 은 보라 쪽', () => {
  const [r, g, b] = mixPaint(d({ red: 1, blue: 1 }));
  expect(r).toBeGreaterThan(g);
  expect(b).toBeGreaterThan(g);
});
test('노랑 + 파랑 은 초록 쪽', () => {
  const [r, g, b] = mixPaint(d({ yellow: 1, blue: 1 }));
  expect(g).toBeGreaterThan(r);
  expect(g).toBeGreaterThan(b);
});
test('흰색 + 검정 은 회색', () => {
  const [r, g, b] = mixPaint(d({ white: 1, black: 1 }));
  expect(r).toBe(g);
  expect(g).toBe(b);
  expect(r).toBeGreaterThan(100);
  expect(r).toBeLessThan(160);
});
test('같은 색은 100', () => expect(closeness([10, 200, 30], [10, 200, 30])).toBe(100));
test('검정과 흰색은 0', () => expect(closeness([0, 0, 0], [255, 255, 255])).toBe(0));
test('목표 조합은 2 ~ 5 방울, 물감당 5 이하, 섞으면 100', () => {
  const rng = makeRng(7);
  for (let i = 0; i < 200; i++) {
    const r = randomRecipe(rng);
    const n = Object.values(r).reduce((a, b) => a + b, 0);
    expect(n).toBeGreaterThanOrEqual(2);
    expect(n).toBeLessThanOrEqual(5);
    Object.values(r).forEach((v) => expect(v).toBeLessThanOrEqual(5));
    expect(closeness(mixPaint(r), mixPaint(r))).toBe(100);
  }
});
