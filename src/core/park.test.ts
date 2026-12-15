import { describe, expect, it } from 'vitest';
import { buy, coinsFor, earn, GUESTS, newPark, PARK_ITEMS, pickGuest } from './park';
import { makeRng } from './rng';

describe('공원 코인', () => {
  it('점수 10점마다 1코인', () => {
    expect(coinsFor(0)).toBe(0);
    expect(coinsFor(1234)).toBe(123);
  });
  it('처음 태운 손님은 도감에 들어가고 보너스 30', () => {
    const r1 = earn(newPark(), 500, 'cat');
    expect(r1.gained).toBe(80);
    expect(r1.newGuest).toBe(true);
    expect(r1.park.guests).toEqual(['cat']);
    const r2 = earn(r1.park, 500, 'cat');
    expect(r2.gained).toBe(50);
    expect(r2.newGuest).toBe(false);
    expect(r2.park.coins).toBe(130);
  });
  it('손님 없는 판', () => {
    expect(earn(newPark(), 300, null).gained).toBe(30);
  });
});

describe('시설 사기', () => {
  it('코인이 모자라거나 이미 있으면 못 산다', () => {
    const item = PARK_ITEMS[0];
    expect(buy(newPark(), item.id)).toBeNull();
    const rich = { ...newPark(), coins: item.price };
    const after = buy(rich, item.id)!;
    expect(after.coins).toBe(0);
    expect(after.owned).toEqual([item.id]);
    expect(buy({ ...after, coins: 99999 }, item.id)).toBeNull();
  });
});

describe('손님 고르기', () => {
  it('대략 40% 판에 특이한 손님 하나, 아홉 자리 중 하나', () => {
    const rng = makeRng(7);
    const picks = Array.from({ length: 1000 }, () => pickGuest(rng));
    const n = picks.filter(Boolean).length;
    expect(n).toBeGreaterThan(330);
    expect(n).toBeLessThan(470);
    for (const p of picks) if (p) {
      expect(GUESTS.some((g) => g.id === p.id)).toBe(true);
      expect(p.seat).toBeGreaterThanOrEqual(0);
      expect(p.seat).toBeLessThan(9);
    }
  });
});
