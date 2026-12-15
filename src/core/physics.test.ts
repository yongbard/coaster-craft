import { simulate, entrySpeed, liftSpeed, requiredSpeed, toKmh, type BuiltSection } from './physics';
import type { SectionType } from './config';

const S = (type: SectionType, completeness = 100, weakestAt = 0.5): BuiltSection => ({ type, completeness, weakestAt });
const G = 9.8;

test('출발 낙하 뒤 속력은 에너지 보존 값에 가깝다 (마찰로 2% 안쪽만 줄어듦)', () => {
  const ideal = Math.sqrt(4 + 2 * G * 10);
  expect(entrySpeed(10, [])).toBeGreaterThan(0.98 * ideal);
  expect(entrySpeed(10, [])).toBeLessThan(ideal);
});
test('완성도가 낮으면 더 느리다', () => expect(entrySpeed(10, [S('flat', 60)])).toBeLessThan(entrySpeed(10, [S('flat', 100)])));
test('완성도 50 아래면 그 구간만 탈선, 뒤는 지나간다', () => {
  const r = simulate(12, [S('flat', 40), S('flat'), S('flat')]);
  expect(r.results).toEqual(['derail', 'pass', 'pass']);
  expect(r.fails).toHaveLength(1);
  expect(r.fails[0]).toMatchObject({ section: 0, outcome: 'derail' });
});
test('360도 필요 속력은 약 17 m/s', () => {
  const v = requiredSpeed('loop', 20);
  expect(v).toBeGreaterThan(17);
  expect(v).toBeLessThan(18.5);
});
test('toKmh', () => expect(toKmh(17.15)).toBe(62));
test('끝까지 가면 구간마다 나갈 속력이 있다', () => {
  const r = simulate(12, [S('flat'), S('flat'), S('flat')]);
  expect(r.results).toEqual(['pass', 'pass', 'pass']);
  expect(r.fails).toEqual([]);
  expect(r.exitSpeeds).toHaveLength(3);
});
test('구간이 없으면 entrySpeed 는 출발 낙하 끝 속력', () => {
  const r = simulate(10, [S('flat')]);
  const i = r.frames.findIndex((f) => f.section === 0);
  expect(entrySpeed(10, [])).toBeCloseTo(r.frames[i - 1].v, 6);
});

// 견인
test('360도에서 떨어지면 들어갈 때 속력 그대로 다음 구간에서 다시 출발', () => {
  const r = simulate(12, [S('loop'), S('flat'), S('flat')]);
  const f = r.fails[0];
  expect(r.frames[f.frame + 1].tow).toBe(true);
  expect(r.frames[f.frame + 1].v).toBeCloseTo(entrySpeed(12, []), 6);
  expect(entrySpeed(12, [S('loop')])).toBeCloseTo(entrySpeed(12, []), 6);
});
test('급강하에서 탈선하면 내려간 높이만큼 빨라져서 다시 출발', () => {
  const vin = entrySpeed(10, []);
  expect(entrySpeed(10, [S('drop', 40)])).toBeCloseTo(Math.sqrt(vin * vin + 2 * G * 8), 6);
});

// 조정 목표 (설계 6절 표)
test('첫 구간 360도는 출발 12 m 여도 떨어진다', () => expect(simulate(12, [S('loop'), S('flat'), S('flat')]).results).toEqual(['fall', 'pass', 'pass']));
test('첫 구간 언덕: 12 m 는 넘고, 9 m 에 완성도 60 이면 멈춘다', () => {
  expect(simulate(12, [S('hill'), S('flat'), S('flat')]).results[0]).toBe('pass');
  expect(simulate(9, [S('hill', 60), S('flat'), S('flat')]).results[0]).toBe('stall');
});
test('급강하 → 360도 는 출발 9 m 에 완성도 70 이어도 돈다', () =>
  expect(simulate(9, [S('drop'), S('loop', 70), S('flat')]).results).toEqual(['pass', 'pass', 'pass']));
test('급강하 → 360도 → 360도: 출발 9 m 기준 100 이면 돌고, 70 이면 두 번째에서 떨어진다', () => {
  expect(simulate(9, [S('drop'), S('loop'), S('loop')]).results).toEqual(['pass', 'pass', 'pass']);
  expect(simulate(9, [S('drop'), S('loop', 70), S('loop', 70)]).results).toEqual(['pass', 'pass', 'fall']);
});
test('급강하 → 급강하 → 360도 는 완성도 60 이어도 돈다', () =>
  expect(simulate(9, [S('drop', 60), S('drop', 60), S('loop', 60)]).results).toEqual(['pass', 'pass', 'pass']));

// 출발 게이지 보너스
test('liftSpeed: 첫 낙하 바닥 속도가 보너스만큼 오른다', () => {
  const base = simulate(10, []).frames;
  const fast = simulate(10, [], liftSpeed(10, 8)).frames;
  const bottom = base.findIndex((f) => f.x >= 16);
  expect(toKmh(fast[bottom].v) - toKmh(base[bottom].v)).toBeGreaterThanOrEqual(7);
  expect(toKmh(fast[bottom].v) - toKmh(base[bottom].v)).toBeLessThanOrEqual(9);
  expect(liftSpeed(10, 0)).toBeCloseTo(2, 6);
});
test('보너스로 아슬아슬한 360도를 넘는다', () => {
  const built = [S('drop'), S('loop', 70), S('loop', 70)];
  expect(simulate(9, built).results[2]).toBe('fall');
  expect(simulate(9, built, liftSpeed(9, 8)).results[2]).toBe('pass');
});
