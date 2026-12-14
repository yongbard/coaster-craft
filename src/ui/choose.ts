import { SECTIONS, type SectionType } from '../core/config';
import { buildCourse } from '../core/geometry';
import type { choiceInfo } from '../core/round';
import { C, drawPencil, fitView, sketchStroke, toScreen } from './draw';
import { scratch } from './fx';
import { partialPath, wobblePath } from './sketch';

type Info = ReturnType<typeof choiceInfo>;

// 카드 그림: 열릴 때 연필로 0.4초에 그려진다
function thumb(canvas: HTMLCanvasElement, t: SectionType, seed: number) {
  const d = devicePixelRatio || 1;
  const w = canvas.clientWidth || 140;
  const h = 64;
  canvas.width = w * d;
  canvas.height = h * d;
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(d, 0, 0, d, 0, 0);
  const pts = buildCourse(0, [t]).path.filter((p) => p.section === 0);
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const v = fitView(w, h, { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys) - 1, y1: Math.max(...ys) + 1 }, 8);
  const line = wobblePath(pts.map((p) => toScreen(v, p)), seed, 1.2, 4, 18);
  const t0 = performance.now();
  const step = (now: number) => {
    const pr = Math.min(1, (now - t0) / 400);
    ctx.clearRect(0, 0, w, h);
    const { pts: part, tip } = partialPath(line, pr);
    sketchStroke(ctx, part, C.ink, 2.6);
    if (pr < 1) {
      drawPencil(ctx, tip);
      requestAnimationFrame(step);
    }
  };
  requestAnimationFrame(step);
}

export function runChoose(root: HTMLElement, info: Info, step: number): Promise<SectionType> {
  root.innerHTML = `
    <div class="tag">구간 ${step + 1} / 3</div>
    <h2>어떤 구간을 지을까요?</h2>
    <div class="speed">지금 속도 ${info[0].nowKmh} km/h</div>
    <div class="cards">${info
      .map(
        (c) => `
      <button class="card${c.tooSlow ? ' slow' : ''}" data-t="${c.type}" ${c.enabled ? '' : 'disabled'}>
        <canvas></canvas>
        <span class="name">${SECTIONS[c.type].name}</span>
        <span class="row"><span>재미 ${SECTIONS[c.type].fun}</span><span>필요 ${c.needKmh} km/h</span></span>
        <span class="warn">${!c.enabled ? c.reason : c.tooSlow ? '속도 부족' : ''}</span>
      </button>`,
      )
      .join('')}</div>
    <p class="muted">재미 점수 × 완성도가 구간 점수예요. 필요 속도보다 느리면 시운전에서 떨어지거나 멈춰요.</p>`;
  root.hidden = false;
  root.querySelectorAll<HTMLButtonElement>('.card').forEach((b, i) => thumb(b.querySelector('canvas')!, b.dataset.t as SectionType, 30 + i));
  scratch(0.4);
  return new Promise((resolve) => {
    root.querySelectorAll<HTMLButtonElement>('.card').forEach((b) =>
      b.addEventListener('click', () => resolve(b.dataset.t as SectionType), { once: true }),
    );
  });
}
