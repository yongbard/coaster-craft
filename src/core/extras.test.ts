import { describe, expect, it } from 'vitest';
import { comboBonus } from './assembly';
import { addDay, myStats, SKINS, unlocked } from './extras';

describe('콤보', () => {
  it('완벽 두 번째부터 2점씩 더 붙는다', () => {
    expect([0, 1, 2, 3, 5].map(comboBonus)).toEqual([0, 0, 2, 4, 8]);
  });
  it('보너스는 10점까지', () => {
    expect(comboBonus(20)).toBe(10);
  });
});

describe('열차 꾸미기', () => {
  it('최고 점수로 열린다', () => {
    expect(unlocked(0).map((s) => s.id)).toEqual(['plain']);
    expect(unlocked(SKINS[2].need).length).toBe(3);
    expect(unlocked(99999).length).toBe(SKINS.length);
  });
});

describe('내 기록', () => {
  it('같은 날은 더 좋은 점수와 등수만 남긴다', () => {
    let d = addDay({}, 10, 500, 3);
    d = addDay(d, 10, 400, 5);
    expect(d[10]).toEqual({ score: 500, rank: 3 });
    d = addDay(d, 10, 600, 4);
    expect(d[10]).toEqual({ score: 600, rank: 3 });
  });
  it('연속 일수는 오늘이나 어제에서 끊기지 않은 날 수', () => {
    const d = { 7: { score: 1, rank: 1 }, 8: { score: 1, rank: 9 }, 9: { score: 1, rank: 2 }, 5: { score: 1, rank: 1 } };
    expect(myStats(d, 9)).toEqual({ streak: 3, bestRank: 1, days: 4 });
    expect(myStats(d, 10).streak).toBe(3);
    expect(myStats(d, 11).streak).toBe(0);
    expect(myStats({}, 11)).toEqual({ streak: 0, bestRank: null, days: 0 });
  });
});
