import type { SectionType } from './config';
import { makeRng } from './rng';
import { choiceInfo, finishSection, newRound } from './round';

// 한국 시간 날짜 번호 (서버 coaster_day() 와 같은 식)
export const dayNumber = (ms: number) => Math.floor((ms / 1000 + 32400) / 86400);

// 날짜로 정한 출발 높이와 구간 3개. 완성도 100 이면 통과하는 구간 중 평지가 아닌 것을 고르고, 없을 때만 평지
export function dailyCourse(day: number): { launchH: number; types: SectionType[] } {
  const rng = makeRng(day * 7919 + 17);
  let r = newRound(rng);
  for (let i = 0; i < 3; i++) {
    const ok = choiceInfo(r).filter((c) => c.enabled && !c.tooSlow && c.type !== 'flat');
    const type = ok.length ? ok[Math.floor(rng() * ok.length)].type : 'flat';
    r = finishSection(r, type, [100, 100, 100, 100, 100]);
  }
  return { launchH: r.launchH, types: r.built.map((s) => s.type) };
}
