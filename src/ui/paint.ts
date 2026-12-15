import { MAX_DROPS, MAX_DROPS_EACH, PAINT_TRIES } from '../core/config';
import { emptyDrops, mixPaint, PAINTS, type Paint } from '../core/color';
import { bestPct, paintTry, type Round } from '../core/round';
import type { Hud } from './build';
import { rgbCss } from './draw';
import { beep, buzz, reduceMotion } from './fx';

const NAME: Record<Paint, string> = { red: '빨강', yellow: '노랑', blue: '파랑', white: '흰색', black: '검정' };

export function runPaint(root: HTMLElement, round: Round, hud: Hud): Promise<Round> {
  let r = round;
  const drops = emptyDrops();
  root.hidden = false;
  hud.hint.innerHTML = `물감을 골라 섞으세요. 기회 ${PAINT_TRIES}번<small>가장 가까웠던 색으로 칠해요</small>`;

  return new Promise((resolve) => {
    const render = () => {
      const total = PAINTS.reduce((a, p) => a + drops[p], 0);
      const lastTry = r.tries[r.tries.length - 1];
      const done = r.tries.length >= PAINT_TRIES;
      hud.timer.textContent = r.tries.length ? `${bestPct(r)}%` : '-';
      const pick = r.tries.findIndex((t) => t.pct === bestPct(r)); // bestRgb 와 같은 것(같은 % 면 먼저 것)
      root.innerHTML = `
        <div class="tag">색칠 · 기회 ${PAINT_TRIES - r.tries.length}번 남음</div>
        <h2>목표 색을 맞춰 섞으세요</h2>
        <div class="compare">
          <div><span class="swatch" style="background:${rgbCss(r.target)}"></span><div class="muted">목표</div></div>
          <div><span class="swatch" style="background:${lastTry ? rgbCss(lastTry.rgb) : 'transparent'}"></span><div class="muted">방금 섞은 색</div></div>
          <div class="total" style="font-size:44px">${lastTry ? lastTry.pct + '%' : '-'}</div>
        </div>
        <div class="paints">${PAINTS.map(
          (p) => `
          <div class="paint">
            <span class="dot" style="background:${rgbCss(mixPaint({ ...emptyDrops(), [p]: 1 }))}"></span>
            <span>${NAME[p]}</span>
            <button data-p="${p}" data-d="-1" aria-label="${NAME[p]} 빼기" ${drops[p] === 0 || done ? 'disabled' : ''}>−</button>
            <b>${drops[p]}</b>
            <button data-p="${p}" data-d="1" aria-label="${NAME[p]} 넣기" ${drops[p] >= MAX_DROPS_EACH || total >= MAX_DROPS || done ? 'disabled' : ''}>+</button>
          </div>`,
        ).join('')}</div>
        <div class="muted">${total} / ${MAX_DROPS} 방울</div>
        <div class="tries">${r.tries
          .map((t, i) => `<div class="try${i === pick ? ' pick' : ''}"><span class="swatch" style="background:${rgbCss(t.rgb)}"></span><span>${i + 1}번째</span><b>${t.pct}%</b>${i === pick ? '<span class="pickmark">이 색으로 칠해요</span>' : ''}</div>`)
          .join('')}</div>
        ${done ? '<button class="cta" id="go">시운전</button>' : `<button class="cta" id="mix" ${total === 0 ? 'disabled' : ''}>섞기</button>`}`;
      root.querySelectorAll<HTMLButtonElement>('[data-p]').forEach((b) =>
        b.addEventListener('click', () => {
          drops[b.dataset.p as Paint] += Number(b.dataset.d);
          beep(500 + drops[b.dataset.p as Paint] * 40, 0.04);
          render();
        }),
      );
      root.querySelector('#mix')?.addEventListener('click', () => {
        const used = PAINTS.flatMap((p) => Array<string>(drops[p]).fill(rgbCss(mixPaint({ ...emptyDrops(), [p]: 1 }))));
        r = paintTry(r, drops);
        const t = r.tries[r.tries.length - 1];
        render();
        const reveal = () => {
          beep(300 + t.pct * 6, 0.15);
          buzz(t.pct >= 90 ? [20, 40, 20] : 15);
        };
        if (reduceMotion()) return reveal();
        // 넣은 방울이 빙글 섞이고 % 가 올라가며 나온다
        const sw = root.querySelectorAll<HTMLElement>('.compare .swatch')[1];
        const tot = root.querySelector<HTMLElement>('.compare .total')!;
        sw.style.background = `conic-gradient(${[...used, used[0]].join(', ')})`;
        sw.classList.add('swirl');
        const t0 = performance.now();
        const step = (now: number) => {
          const k = Math.min(1, (now - t0) / 600);
          tot.textContent = `${Math.round(t.pct * k)}%`;
          if (k < 1) return void requestAnimationFrame(step);
          sw.style.background = rgbCss(t.rgb);
          sw.classList.remove('swirl');
          reveal();
        };
        requestAnimationFrame(step);
      });
      root.querySelector('#go')?.addEventListener('click', () => resolve(r));
    };
    render();
  });
}
