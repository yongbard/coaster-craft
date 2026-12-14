import { partScore, lengthAt, angleAt, partSpeed, beamOf, dropAt, DROP_FROM, type Beam } from './assembly';

const T: Beam = { cx: 100, cy: 100, len: 80, ang: 0 };
test('딱 맞으면 100', () => expect(partScore(T, T, 1).total).toBe(100));
test('180도 돌린 막대도 100', () => expect(partScore({ ...T, ang: Math.PI }, T, 1).ang).toBe(100));
test('위치 20 어긋나면 위치 50', () => expect(partScore({ ...T, cx: 120 }, T, 1).pos).toBe(50));
test('오차 허용이 크면 점수가 높다', () => expect(partScore({ ...T, cx: 120 }, T, 1.2).pos).toBeGreaterThan(50));
test('각도 30도 넘게 틀리면 각도 0', () => expect(partScore({ ...T, ang: Math.PI / 5 }, T, 1).ang).toBe(0));
test('길이는 0.25 배에서 시작해 1.5 배까지', () => {
  expect(lengthAt(80, 0, 1)).toBeCloseTo(20);
  expect(lengthAt(80, 1.1, 1)).toBeCloseTo(120);
  expect(lengthAt(80, 2.2, 1)).toBeCloseTo(20);
});
test('각도는 목표 ±55도 안에서 흔들린다', () => {
  for (let s = 0; s < 5; s += 0.1) expect(Math.abs(angleAt(0.3, s, 1.5, 1) - 0.3)).toBeLessThanOrEqual((55 * Math.PI) / 180 + 1e-9);
});
test('뒤 부품일수록 빠르다', () => expect(partSpeed('loop', 4)).toBeCloseTo(1.5 * 1.4));
test('beamOf 는 가운데·길이·각도', () => {
  const b = beamOf({ x: 0, y: 0 }, { x: 0, y: 10 });
  expect(b).toMatchObject({ cx: 0, cy: 5, len: 10 });
  expect(b.ang).toBeCloseTo(Math.PI / 2);
});
test('떨어뜨리기: 시작 높이에서 140 px/초 × 빠르기로 내려온다', () => {
  expect(dropAt(100, 0, 1)).toBe(100);
  expect(dropAt(100, 0.5, 1)).toBeCloseTo(170);
  expect(dropAt(100, 0.5, 2)).toBeCloseTo(240);
});
test('부품은 정답보다 100 px 위에서 떨어지기 시작', () => expect(DROP_FROM).toBe(100));
