import { simulate, entrySpeed, requiredSpeed, toKmh, type BuiltSection } from './physics';
import type { SectionType } from './config';

const S = (type: SectionType, completeness = 100, weakestAt = 0.5): BuiltSection => ({ type, completeness, weakestAt });

test('출발 낙하 뒤 속력은 에너지 보존 값에 가깝다 (마찰로 2% 안쪽만 줄어듦)', () => {
  const ideal = Math.sqrt(4 + 2 * 9.8 * 10);
  expect(entrySpeed(10, [])).toBeGreaterThan(0.98 * ideal);
  expect(entrySpeed(10, [])).toBeLessThan(ideal);
});
test('완성도가 낮으면 더 느리다', () => expect(entrySpeed(10, [S('flat', 60)])).toBeLessThan(entrySpeed(10, [S('flat', 100)])));
test('완성도 50 아래면 탈선', () => {
  const r = simulate(12, [S('flat', 40), S('flat'), S('flat')]);
  expect(r.outcome).toBe('derail');
  expect(r.failedSection).toBe(0);
});
test('360도 필요 속력은 약 17 m/s', () => {
  const v = requiredSpeed('loop', 20);
  expect(v).toBeGreaterThan(17);
  expect(v).toBeLessThan(18.5);
});
test('toKmh', () => expect(toKmh(17.15)).toBe(62));
test('끝까지 가면 구간마다 나갈 속력이 있다', () => {
  const r = simulate(12, [S('flat'), S('flat'), S('flat')]);
  expect(r.outcome).toBe('finish');
  expect(r.failedSection).toBeNull();
  expect(r.exitSpeeds).toHaveLength(3);
});

// 조정 목표 (설계 6절 표)
test('첫 구간 360도는 출발 12 m 여도 떨어진다', () => expect(simulate(12, [S('loop'), S('flat'), S('flat')]).outcome).toBe('fall'));
test('첫 구간 언덕: 12 m 는 넘고, 9 m 에 완성도 60 이면 멈춘다', () => {
  expect(simulate(12, [S('hill'), S('flat'), S('flat')]).outcome).toBe('finish');
  expect(simulate(9, [S('hill', 60), S('flat'), S('flat')]).outcome).toBe('stall');
});
test('급강하 → 360도 는 출발 9 m 에 완성도 70 이어도 돈다', () =>
  expect(simulate(9, [S('drop'), S('loop', 70), S('flat')]).outcome).toBe('finish'));
test('급강하 → 360도 → 360도: 출발 9 m 기준 100 이면 돌고, 70 이면 두 번째에서 떨어진다', () => {
  expect(simulate(9, [S('drop'), S('loop'), S('loop')]).outcome).toBe('finish');
  const r = simulate(9, [S('drop'), S('loop', 70), S('loop', 70)]);
  expect(r.outcome).toBe('fall');
  expect(r.failedSection).toBe(2);
});
test('급강하 → 급강하 → 360도 는 완성도 60 이어도 돈다', () =>
  expect(simulate(9, [S('drop', 60), S('drop', 60), S('loop', 60)]).outcome).toBe('finish'));
test('구간이 없으면 entrySpeed 는 출발 낙하 끝 속력', () => {
  const r = simulate(10, [S('flat')]);
  const i = r.frames.findIndex((f) => f.section === 0);
  expect(entrySpeed(10, [])).toBeCloseTo(r.frames[i - 1].v, 6);
});
