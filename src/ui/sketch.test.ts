import { wobblePath, partialPath, pathLength } from './sketch';

const line = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
test('같은 seed 는 같은 떨림, 다른 seed 는 다른 떨림', () => {
  expect(wobblePath(line, 3, 2)).toEqual(wobblePath(line, 3, 2));
  expect(wobblePath(line, 3, 2)).not.toEqual(wobblePath(line, 4, 2));
});
test('떨림은 amp 안쪽', () => wobblePath(line, 7, 2).forEach((p) => expect(Math.abs(p.y)).toBeLessThanOrEqual(2 + 1e-9)));
test('떨려도 양 끝은 원래 자리 가까이', () => {
  const w = wobblePath(line, 9, 2);
  expect(w[0].x).toBeCloseTo(0);
  expect(w[w.length - 1].x).toBeCloseTo(100);
});
test('진행 0.5 는 길이 절반까지, 끝점이 tip', () => {
  const pts = [{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 60, y: 40 }];
  const { pts: half, tip } = partialPath(pts, 0.5);
  expect(pathLength(half)).toBeCloseTo(50);
  expect(tip).toEqual({ x: 50, y: 0 });
  expect(partialPath(pts, 1).pts).toEqual(pts);
  expect(partialPath(pts, 0).pts).toHaveLength(1);
});
