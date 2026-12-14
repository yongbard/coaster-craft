import { describe, expect, it } from 'vitest';
import { simulate } from '../core/physics';
import { rideEvents } from './events';

const sec = (type: 'flat' | 'hill' | 'drop' | 'loop', completeness = 100) => ({ type, completeness, weakestAt: 0.5 });

describe('rideEvents', () => {
  it('급강하는 그 구간 첫 프레임', () => {
    const sim = simulate(10, [sec('flat'), sec('drop'), sec('flat')]);
    const ev = rideEvents(sim, ['flat', 'drop', 'flat']);
    expect(ev.drops).toHaveLength(1);
    expect(ev.drops[0]).toBe(sim.frames.findIndex((f) => f.section === 1));
  });

  it('360도 꼭대기는 완주한 360도 구간에서 가장 높은 프레임', () => {
    const sim = simulate(12, [sec('drop'), sec('loop')]);
    expect(sim.results[1]).toBe('pass');
    const ev = rideEvents(sim, ['drop', 'loop']);
    const ys = sim.frames.filter((f) => f.section === 1).map((f) => f.y);
    expect(ev.loopTops).toHaveLength(1);
    expect(sim.frames[ev.loopTops[0]].y).toBe(Math.max(...ys));
  });

  it('실패한 360도에는 꼭대기 장면이 없다', () => {
    const sim = simulate(10, [sec('loop', 30)]);
    expect(sim.results[0]).not.toBe('pass');
    expect(rideEvents(sim, ['loop']).loopTops).toEqual([]);
  });

  it('사진은 견인 프레임이 아닌 가장 빠른 프레임', () => {
    const sim = simulate(10, [sec('hill', 30), sec('drop')]);
    const ev = rideEvents(sim, ['hill', 'drop']);
    const fast = Math.max(...sim.frames.filter((f) => !f.tow).map((f) => f.v));
    expect(sim.frames[ev.photo].tow).toBeFalsy();
    expect(sim.frames[ev.photo].v).toBe(fast);
  });
});
