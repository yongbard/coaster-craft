import { SECTIONS } from '../core/config';
import type { RideResult } from '../core/physics';
import { gradeOf, nextGrade } from '../core/grade';
import { bestPct, type finalScore, type Round } from '../core/round';

const STATUS: Record<string, string> = { pass: '완주', stall: '멈춤', fall: '떨어짐', derail: '탈선' };

export function runResult(root: HTMLElement, round: Round, ride: RideResult & { photo?: string | null }, final: ReturnType<typeof finalScore>, best: number, isBest: boolean): Promise<void> {
  const failed = ride.results.filter((o) => o !== 'pass').length;
  const tag = failed ? `구간 ${failed}개 견인` : '모두 완주';
  const grade = gradeOf(final.total);
  const next = nextGrade(final.total);
  root.innerHTML = `
    <div class="tag">${tag}</div>
    <div class="total">${final.total}</div>
    <div class="grade"><span class="muted">등급 ${grade.rank} / 30</span><b>${grade.title}</b><span class="muted">${next ? `다음 등급 '${next.title}'까지 ${next.need}점` : '더 오를 등급이 없어요'}</span></div>
    ${ride.photo ? `<figure class="photo"><img src="${ride.photo}" alt="시운전 기념사진"><figcaption>${failed ? '으아아… 기념사진' : '최고였어! 기념사진'}</figcaption></figure>` : ''}
    <div class="rows">
      ${round.built
        .map(
          (s, i) =>
            `<span>${SECTIONS[s.type].name} <span class="${ride.results[i] === 'pass' ? 'muted' : 'lose'}">${STATUS[ride.results[i]]}</span></span><span class="muted">완성도 ${s.completeness}%</span><span class="${ride.results[i] === 'pass' ? '' : 'lose'}">${final.sections[i]}</span>`,
        )
        .join('')}
      <span>색</span><span class="muted">목표와 ${bestPct(round)}%</span><span>×${final.multiplier.toFixed(2)}</span>
    </div>
    <div>${isBest ? '<b>최고 기록!</b>' : `최고 ${best}`}</div>
    <button class="cta" id="again">다시 하기</button>`;
  root.hidden = false;
  const btn = root.querySelector<HTMLButtonElement>('#again')!;
  btn.focus();
  return new Promise((resolve) => btn.addEventListener('click', () => resolve(), { once: true }));
}
