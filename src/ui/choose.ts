import { SECTIONS, type SectionType } from '../core/config';
import { buildCourse } from '../core/geometry';
import type { choiceInfo } from '../core/round';
import { C, fitView, toScreen } from './draw';

type Info = ReturnType<typeof choiceInfo>;

function thumb(canvas: HTMLCanvasElement, t: SectionType) {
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
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => {
    const s = toScreen(v, p);
    if (i) ctx.lineTo(s.x, s.y);
    else ctx.moveTo(s.x, s.y);
  });
  ctx.stroke();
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
  root.querySelectorAll<HTMLButtonElement>('.card').forEach((b) => thumb(b.querySelector('canvas')!, b.dataset.t as SectionType));
  return new Promise((resolve) => {
    root.querySelectorAll<HTMLButtonElement>('.card').forEach((b) =>
      b.addEventListener('click', () => resolve(b.dataset.t as SectionType), { once: true }),
    );
  });
}
