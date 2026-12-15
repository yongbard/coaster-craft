import type { GuestId, ItemId } from '../core/park';
import { mascotSvg } from './brand';
import { C, sketchStroke, type View } from './draw';

// 특이한 손님 얼굴과 공원 시설 그림 (연필 두들)

const INK = () => C.ink;

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, lw = Math.max(1.2, r * 0.2)) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK();
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.fill();
  ctx.stroke();
}
function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill = INK()) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.fill();
}
function poly(ctx: CanvasRenderingContext2D, pts: [number, number][], fill: string, lw = 1.2) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK();
  ctx.lineWidth = lw;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

// 손님 머리: (x, y) 가운데, r 은 보통 승객 머리 반지름. scream 이면 입을 벌린다
export function drawGuestHead(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, id: GuestId, scream: boolean, t: number) {
  const lw = Math.max(1, r * 0.2);
  const eyes = (dy = -0.15, er = 0.13, spread = 0.35) => {
    dot(ctx, x - r * spread, y + r * dy, r * er);
    dot(ctx, x + r * spread, y + r * dy, r * er);
  };
  const mouth = () => {
    if (scream) {
      ctx.fillStyle = INK();
      ctx.beginPath();
      ctx.ellipse(x, y + r * 0.42, r * 0.2, r * 0.28, 0, 0, 7);
      ctx.fill();
    } else sketchStroke(ctx, [{ x: x - r * 0.25, y: y + r * 0.38 }, { x, y: y + r * 0.5 }, { x: x + r * 0.25, y: y + r * 0.38 }], INK(), lw);
  };
  switch (id) {
    case 'cat':
      for (const s of [-1, 1]) poly(ctx, [[x + s * r * 0.9, y - r * 0.3], [x + s * r * 0.75, y - r * 1.35], [x + s * r * 0.2, y - r * 0.85]], '#f2a65a', lw);
      circle(ctx, x, y, r, '#f2a65a', lw);
      eyes();
      for (const s of [-1, 1]) for (const k of [-0.1, 0.12]) sketchStroke(ctx, [{ x: x + s * r * 0.3, y: y + r * (0.25 + k) }, { x: x + s * r * 1.2, y: y + r * (0.15 + k * 2) }], INK(), lw * 0.5);
      dot(ctx, x, y + r * 0.18, r * 0.1, '#e88a9a');
      mouth();
      break;
    case 'grandma':
      circle(ctx, x, y - r * 0.95, r * 0.45, '#c9ccd1', lw);
      circle(ctx, x, y, r, C.paper, lw);
      ctx.strokeStyle = INK();
      ctx.lineWidth = lw * 0.6;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(x + s * r * 0.38, y - r * 0.12, r * 0.24, 0, 7);
        ctx.stroke();
      }
      eyes(-0.12, 0.08, 0.38);
      mouth();
      break;
    case 'dino':
      for (let k = -1; k <= 1; k++) poly(ctx, [[x + k * r * 0.55 - r * 0.25, y - r * 0.8], [x + k * r * 0.55, y - r * 1.45], [x + k * r * 0.55 + r * 0.25, y - r * 0.8]], '#2f9e44', lw * 0.8);
      circle(ctx, x, y, r * 1.1, '#6fbf73', lw);
      eyes(-0.25, 0.14, 0.4);
      ctx.fillStyle = '#fff';
      for (const s of [-1, 1]) poly(ctx, [[x + s * r * 0.35, y + r * 0.3], [x + s * r * 0.2, y + r * 0.6], [x + s * r * 0.05, y + r * 0.3]], '#fff', lw * 0.5);
      if (scream) mouth();
      break;
    case 'astronaut':
      circle(ctx, x, y, r * 1.3, '#f4f6f8', lw);
      ctx.fillStyle = '#2b3a67';
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.95, r * 0.7, 0, 0, 7);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.ellipse(x - r * 0.4, y - r * 0.25, r * 0.22, r * 0.12, -0.5, 0, 7);
      ctx.fill();
      dot(ctx, x + r * 0.9, y - r * 1.15, r * 0.18, '#e4572e');
      break;
    case 'ghost': {
      ctx.globalAlpha *= 0.85;
      const wob = Math.sin(t * 6) * r * 0.08;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = INK();
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.05, Math.PI, 0);
      for (let k = 0; k <= 4; k++) ctx.lineTo(x + r * 1.05 - (k * r * 2.1) / 4, y + r * 1.1 + (k % 2 ? -r * 0.3 : 0) + wob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha /= 0.85;
      ctx.fillStyle = INK();
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(x + s * r * 0.35, y - r * 0.1, r * 0.13, r * 0.22, 0, 0, 7);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.ellipse(x, y + r * 0.45, r * 0.15, r * (scream ? 0.25 : 0.12), 0, 0, 7);
      ctx.fill();
      break;
    }
    case 'robot':
      sketchStroke(ctx, [{ x, y: y - r }, { x, y: y - r * 1.5 }], INK(), lw);
      dot(ctx, x, y - r * 1.55, r * 0.2, Math.sin(t * 8) > 0 ? '#e4572e' : '#ffe066');
      poly(ctx, [[x - r, y - r], [x + r, y - r], [x + r, y + r * 0.9], [x - r, y + r * 0.9]], '#b9bec4', lw);
      ctx.fillStyle = '#4dabf7';
      ctx.fillRect(x - r * 0.65, y - r * 0.45, r * 0.45, r * 0.3);
      ctx.fillRect(x + r * 0.2, y - r * 0.45, r * 0.45, r * 0.3);
      ctx.strokeStyle = INK();
      ctx.lineWidth = lw * 0.6;
      ctx.strokeRect(x - r * 0.5, y + r * 0.25, r, r * 0.35);
      for (let k = 1; k < 4; k++) {
        ctx.beginPath();
        ctx.moveTo(x - r * 0.5 + (k * r) / 4, y + r * 0.25);
        ctx.lineTo(x - r * 0.5 + (k * r) / 4, y + r * 0.6);
        ctx.stroke();
      }
      break;
    case 'baby':
      circle(ctx, x, y, r * 0.95, '#ffe3d3', lw);
      ctx.strokeStyle = INK();
      ctx.lineWidth = lw * 0.7;
      ctx.beginPath();
      ctx.arc(x + r * 0.1, y - r * 1.05, r * 0.22, Math.PI * 0.2, Math.PI * 1.6);
      ctx.stroke();
      eyes(-0.1, 0.1, 0.3);
      if (scream) mouth();
      else circle(ctx, x, y + r * 0.45, r * 0.22, '#f783ac', lw * 0.6);
      break;
    case 'bear':
      for (const s of [-1, 1]) circle(ctx, x + s * r * 0.75, y - r * 0.75, r * 0.35, '#a0703c', lw);
      circle(ctx, x, y, r, '#a0703c', lw);
      circle(ctx, x, y + r * 0.3, r * 0.42, '#e2c29b', lw * 0.6);
      eyes(-0.25, 0.12, 0.35);
      dot(ctx, x, y + r * 0.18, r * 0.12);
      if (scream) mouth();
      break;
  }
}

// 할머니 틀니 (날아가는 소품)
export function drawTeeth(ctx: CanvasRenderingContext2D, x: number, y: number, a: number, r: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.fillStyle = '#f783ac';
  ctx.strokeStyle = INK();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-r, -r * 0.45, r * 2, r * 0.9, r * 0.4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff';
  for (let k = 0; k < 4; k++) ctx.fillRect(-r * 0.8 + k * r * 0.42, -r * 0.25, r * 0.34, r * 0.5);
  ctx.restore();
}

// 시설 자리(세계 x, m). 출발점 가까이부터 놓아 처음에도 보이게
export const ITEM_X: Record<ItemId, number> = { flowers: -8, balloons: 3, candy: 10, fountain: 17, carousel: 25, statue: 33, tower: 42, castle: 54 };

let statueImg: HTMLImageElement | null = null;
function statue(): HTMLImageElement | null {
  if (!statueImg && typeof Image !== 'undefined') {
    statueImg = new Image();
    statueImg.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(mascotSvg(120, 'smile', false).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
  }
  return statueImg?.complete ? statueImg : null;
}
// 동상 그림(SVG)이 늦게 읽히므로, 한 번만 그리는 화면은 이것을 기다렸다가 다시 그린다
export const whenArtReady = (): Promise<void> =>
  statue() ? Promise.resolve() : new Promise((res) => statueImg?.addEventListener('load', () => res(), { once: true }));

const BRIGHT = ['#e4572e', '#f2c14e', '#4c6ef5', '#2f9e44', '#d6336c', '#845ef7'];

// 시설 하나: (bx, by) 는 땅 위 가운데 화면 px, m 는 1 m 의 px
export function drawParkItem(ctx: CanvasRenderingContext2D, id: ItemId, bx: number, by: number, m: number, t: number) {
  const X = (dx: number) => bx + dx * m;
  const Y = (dy: number) => by - dy * m;
  const lw = Math.max(1, m * 0.08);
  switch (id) {
    case 'flowers':
      for (let i = 0; i < 6; i++) {
        const fx = X(-1.5 + i * 0.6);
        const h = 0.5 + (i % 3) * 0.15;
        sketchStroke(ctx, [{ x: fx, y: Y(0) }, { x: fx, y: Y(h) }], '#2f9e44', lw);
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 + t * 0.5;
          dot(ctx, fx + Math.cos(a) * m * 0.13, Y(h) + Math.sin(a) * m * 0.13, m * 0.1, BRIGHT[(i + 1) % BRIGHT.length]);
        }
        dot(ctx, fx, Y(h), m * 0.07, '#ffe066');
      }
      break;
    case 'balloons':
      poly(ctx, [[X(-0.7), Y(0)], [X(0.7), Y(0)], [X(0.7), Y(1)], [X(-0.7), Y(1)]], '#fff3bf', lw);
      for (let i = 0; i < 5; i++) {
        const tx = X(-0.6 + i * 0.3 + Math.sin(t * 2 + i) * 0.05);
        const ty = Y(2.1 + (i % 2) * 0.4);
        sketchStroke(ctx, [{ x: X(0), y: Y(1) }, { x: tx, y: ty + m * 0.25 }], C.steel, 0.7);
        ctx.fillStyle = BRIGHT[i];
        ctx.strokeStyle = INK();
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(tx, ty, m * 0.2, m * 0.26, 0, 0, 7);
        ctx.fill();
        ctx.stroke();
      }
      break;
    case 'candy':
      poly(ctx, [[X(-1), Y(0)], [X(1), Y(0)], [X(1), Y(1.4)], [X(-1), Y(1.4)]], C.paper, lw);
      for (let i = 0; i < 5; i++) poly(ctx, [[X(-1.2 + i * 0.48), Y(1.4)], [X(-0.72 + i * 0.48), Y(1.4)], [X(-0.72 + i * 0.48), Y(1.8)], [X(-1.2 + i * 0.48), Y(1.8)]], i % 2 ? '#fff' : '#f783ac', lw * 0.7);
      sketchStroke(ctx, [{ x: X(0.6), y: Y(1.8) }, { x: X(0.6), y: Y(2.6) }], C.steel, lw);
      for (const [dx, dy, r] of [[0.45, 2.8, 0.3], [0.75, 2.85, 0.28], [0.6, 3.05, 0.3]] as const) circle(ctx, X(dx), Y(dy), m * r, '#fcc2d7', lw * 0.6);
      break;
    case 'fountain': {
      poly(ctx, [[X(-1.5), Y(0)], [X(1.5), Y(0)], [X(1.3), Y(0.6)], [X(-1.3), Y(0.6)]], '#dee2e6', lw);
      ctx.strokeStyle = '#4dabf7';
      ctx.lineWidth = Math.max(1.2, m * 0.1);
      const p = (t * 1.5) % 1;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(X(0), Y(0.6));
        ctx.quadraticCurveTo(X(s * 0.6), Y(2.6), X(s * 1.1), Y(0.6));
        ctx.stroke();
        dot(ctx, X(s * 1.1 * p), Y(0.6 + 2 * 4 * p * (1 - p) * 0.9), m * 0.07, '#74c0fc');
      }
      sketchStroke(ctx, [{ x: X(0), y: Y(0.6) }, { x: X(0), y: Y(2.2) }], '#4dabf7', lw);
      break;
    }
    case 'carousel': {
      poly(ctx, [[X(-2), Y(0)], [X(2), Y(0)], [X(2), Y(0.3)], [X(-2), Y(0.3)]], '#ffe066', lw);
      for (let i = 0; i < 6; i++) poly(ctx, [[X(-2.2 + i * 0.73), Y(2.6)], [X(-2.2 + (i + 1) * 0.73), Y(2.6)], [X(0), Y(3.8)]], i % 2 ? '#fff' : '#e4572e', lw * 0.7);
      sketchStroke(ctx, [{ x: X(0), y: Y(3.8) }, { x: X(0), y: Y(4.3) }], INK(), lw);
      poly(ctx, [[X(0), Y(4.3)], [X(0.4), Y(4.15)], [X(0), Y(4)]], '#4c6ef5', lw * 0.5);
      for (let i = 0; i < 3; i++) {
        const px = X(-1.4 + i * 1.4);
        sketchStroke(ctx, [{ x: px, y: Y(0.3) }, { x: px, y: Y(2.6) }], C.steel, lw);
        const hy = 1.2 + Math.sin(t * 3 + i * 2) * 0.25;
        ctx.fillStyle = '#fff';
        ctx.strokeStyle = INK();
        ctx.lineWidth = lw * 0.7;
        ctx.beginPath();
        ctx.ellipse(px, Y(hy), m * 0.4, m * 0.2, 0, 0, 7);
        ctx.fill();
        ctx.stroke();
        circle(ctx, px + m * 0.42, Y(hy + 0.2), m * 0.15, '#fff', lw * 0.6);
      }
      break;
    }
    case 'statue': {
      poly(ctx, [[X(-0.7), Y(0)], [X(0.7), Y(0)], [X(0.55), Y(1)], [X(-0.55), Y(1)]], '#ced4da', lw);
      const img = statue();
      if (img) ctx.drawImage(img, X(-0.8), Y(3.4), m * 1.6, m * 2.4);
      for (let k = 0; k < 3; k++) {
        const a = t * 2 + k * 2.1;
        dot(ctx, X(Math.cos(a) * 1.1), Y(2.4 + Math.sin(a) * 1.1), m * 0.06, '#ffd43b');
      }
      break;
    }
    case 'tower': {
      sketchStroke(ctx, [{ x: X(-0.15), y: Y(0) }, { x: X(-0.15), y: Y(9) }], INK(), lw);
      sketchStroke(ctx, [{ x: X(0.15), y: Y(0) }, { x: X(0.15), y: Y(9) }], INK(), lw);
      dot(ctx, X(0), Y(9.2), m * 0.2, Math.sin(t * 6) > 0 ? '#e4572e' : '#ffe066');
      const cyc = (t * 0.35) % 1;
      const gy = cyc < 0.6 ? 1 + 7 * (cyc / 0.6) : 8 - 7 * Math.min(1, ((cyc - 0.6) / 0.15) ** 2);
      poly(ctx, [[X(-0.8), Y(gy)], [X(0.8), Y(gy)], [X(0.8), Y(gy + 0.5)], [X(-0.8), Y(gy + 0.5)]], '#4c6ef5', lw);
      for (const s of [-0.5, 0, 0.5]) dot(ctx, X(s), Y(gy + 0.7), m * 0.13, C.paper);
      break;
    }
    case 'castle': {
      poly(ctx, [[X(-2), Y(0)], [X(2), Y(0)], [X(2), Y(2.6)], [X(-2), Y(2.6)]], '#fff0f6', lw);
      for (const s of [-1, 1]) {
        poly(ctx, [[X(s * 2.3 - 0.5), Y(0)], [X(s * 2.3 + 0.5), Y(0)], [X(s * 2.3 + 0.5), Y(3.6)], [X(s * 2.3 - 0.5), Y(3.6)]], '#fff0f6', lw);
        poly(ctx, [[X(s * 2.3 - 0.65), Y(3.6)], [X(s * 2.3 + 0.65), Y(3.6)], [X(s * 2.3), Y(5)]], '#845ef7', lw);
      }
      poly(ctx, [[X(-0.7), Y(2.6)], [X(0.7), Y(2.6)], [X(0.7), Y(4.2)], [X(-0.7), Y(4.2)]], '#fff0f6', lw);
      poly(ctx, [[X(-0.9), Y(4.2)], [X(0.9), Y(4.2)], [X(0), Y(6)]], '#d6336c', lw);
      sketchStroke(ctx, [{ x: X(0), y: Y(6) }, { x: X(0), y: Y(6.6) }], INK(), lw);
      poly(ctx, [[X(0), Y(6.6)], [X(0.5 + Math.sin(t * 4) * 0.1), Y(6.4)], [X(0), Y(6.25)]], '#ffd43b', lw * 0.5);
      ctx.fillStyle = INK();
      ctx.beginPath();
      ctx.moveTo(X(-0.5), Y(0));
      ctx.lineTo(X(-0.5), Y(0.9));
      ctx.arc(X(0), Y(0.9), m * 0.5, Math.PI, 0);
      ctx.lineTo(X(0.5), Y(0));
      ctx.fill();
      break;
    }
  }
}

// 시운전 배경에 산 시설들을 세계 자리에 그린다
export function drawPark(ctx: CanvasRenderingContext2D, v: View, cw: number, owned: ItemId[], t: number) {
  for (const id of owned) {
    const x = v.ox + ITEM_X[id] * v.scale;
    if (x < -6 * v.scale || x > cw + 6 * v.scale) continue;
    drawParkItem(ctx, id, x, v.oy, v.scale, t);
  }
}
