import { describe, expect, it } from 'vitest';
import { dailyCourse, dayNumber } from './daily';
import { simulate } from './physics';

describe('오늘의 코스', () => {
  it('같은 날은 같은 코스', () => {
    expect(dailyCourse(20000)).toEqual(dailyCourse(20000));
  });

  it('날마다 코스가 여러 가지로 나온다', () => {
    const all = new Set(Array.from({ length: 30 }, (_, i) => JSON.stringify(dailyCourse(20000 + i))));
    expect(all.size).toBeGreaterThan(5);
  });

  it('구간 3개, 모두 완성도 100 이면 끝까지 완주', () => {
    for (let d = 20000; d < 20060; d++) {
      const c = dailyCourse(d);
      expect(c.types).toHaveLength(3);
      const r = simulate(c.launchH, c.types.map((type) => ({ type, completeness: 100, weakestAt: 0.5 })));
      expect(r.results).toEqual(['pass', 'pass', 'pass']);
    }
  });

  it('날 번호는 한국 시간 0시에 바뀐다', () => {
    const kstMidnight = Date.UTC(2026, 11, 14, 15); // 2026-12-15 00:00 KST
    expect(dayNumber(kstMidnight) - dayNumber(kstMidnight - 1)).toBe(1);
    expect(dayNumber(kstMidnight + 86399999)).toBe(dayNumber(kstMidnight));
  });
});
