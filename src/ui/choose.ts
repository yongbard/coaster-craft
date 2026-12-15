import { SECTIONS, type SectionType } from '../core/config';
import { buildCourse } from '../core/geometry';
import { liftSpeed } from '../core/physics';
import { choiceInfo, needCompleteness, type Round } from '../core/round';
import { C, drawPencil, fitView, sketchStroke, toScreen } from './draw';
import { scratch } from './fx';
import { partialPath, wobblePath } from './sketch';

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

// 필요 완성도로 말해 준다: 플레이어가 움직일 수 있는 건 속도가 아니라 완성도
function needLabel(need: number | null, needMax: number | null): { cls: string; text: string } {
  if (need === null) return needMax === null ? { cls: 'bad', text: '100%여도 무리' } : { cls: 'warn', text: `게이지 만점에 ${needMax}% 이상` };
  if (need <= 60) return { cls: 'good', text: '넉넉해요' };
  return { cls: 'warn', text: `${need}% 이상 지어야 해요` };
}

export function runChoose(root: HTMLElement, r: Round, step: number): Promise<SectionType> {
  const info = choiceInfo(r).map((c) => {
    const need = c.enabled ? needCompleteness(r, c.type) : null;
    // 보너스 없이 안 되면, 출발 게이지 만점(+8 km/h)이면 되는지
    const needMax = c.enabled && need === null ? needCompleteness(r, c.type, liftSpeed(r.launchH, 8)) : null;
    return { ...c, need, needMax, label: needLabel(need, needMax) };
  });
  root.innerHTML = `
    <div class="tag">구간 ${step + 1} / 3</div>
    <h2>어떤 구간을 지을까요?</h2>
    <div class="speed">지금 속도 ${info[0].nowKmh} km/h</div>
    <div class="cards">${info
      .map(
        (c) => `
      <button class="card${c.enabled && c.need === null ? ' slow' : ''}" data-t="${c.type}" ${c.enabled ? '' : 'disabled'}>
        <canvas></canvas>
        <span class="name">${SECTIONS[c.type].name}</span>
        <span class="row"><span>재미 ${SECTIONS[c.type].fun}</span><span class="muted">필요 ${c.needKmh} km/h</span></span>
        ${c.enabled ? `<span class="need ${c.label.cls}">${c.label.text}</span>` : `<span class="need bad">${c.reason}</span>`}
      </button>`,
      )
      .join('')}</div>
    <p class="muted">높이 내려올수록 빨라지고, 잘 지을수록 덜 느려져요. 카드에 적힌 완성도보다 잘 지으면 통과해요. 출발 게이지를 맞추면 더 넉넉해져요.</p>`;
  root.hidden = false;
  root.querySelectorAll<HTMLButtonElement>('.card').forEach((b, i) => thumb(b.querySelector('canvas')!, b.dataset.t as SectionType, 30 + i));
  scratch(0.4);
  return new Promise((resolve) => {
    root.querySelectorAll<HTMLButtonElement>('.card').forEach((b) =>
      b.addEventListener('click', () => resolve(b.dataset.t as SectionType), { once: true }),
    );
  });
}
