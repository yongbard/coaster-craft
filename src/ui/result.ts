import { SECTIONS } from '../core/config';
import type { RideResult } from '../core/physics';
import { bestPct, type finalScore, type Round } from '../core/round';

const FAIL: Record<string, string> = { stall: '멈춤', fall: '떨어짐', derail: '탈선' };

export function runResult(root: HTMLElement, round: Round, ride: RideResult, final: ReturnType<typeof finalScore>, best: number, isBest: boolean): Promise<void> {
  const tag = ride.outcome === 'finish' ? '완주' : `구간 ${ride.failedSection! + 1}에서 ${FAIL[ride.outcome]}`;
  root.innerHTML = `
    <div class="tag">${tag}</div>
    <div class="total">${final.total}</div>
    <div class="rows">
      ${round.built
        .map(
          (s, i) =>
            `<span>${SECTIONS[s.type].name}</span><span class="muted">완성도 ${s.completeness}%</span><span class="${final.sections[i] === 0 ? 'lose' : ''}">${final.sections[i]}</span>`,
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
