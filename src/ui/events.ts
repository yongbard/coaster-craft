import type { SectionType } from '../core/config';
import type { RideResult } from '../core/physics';

// 시운전 연출이 일어나는 프레임 번호: 급강하 시작, 완주한 360도 꼭대기, 기념사진(가장 빠른 순간)
export function rideEvents(sim: RideResult, types: SectionType[]): { drops: number[]; loopTops: number[]; photo: number } {
  const f = sim.frames;
  const drops: number[] = [];
  const loopTops: number[] = [];
  types.forEach((t, s) => {
    const idx = f.map((fr, i) => (fr.section === s && !fr.tow ? i : -1)).filter((i) => i >= 0);
    if (!idx.length) return;
    if (t === 'drop') drops.push(idx[0]);
    if (t === 'loop' && sim.results[s] === 'pass') loopTops.push(idx.reduce((a, b) => (f[b].y > f[a].y ? b : a)));
  });
  let photo = 0;
  f.forEach((fr, i) => {
    if (!fr.tow && fr.v > f[photo].v) photo = i;
  });
  return { drops, loopTops, photo };
}
