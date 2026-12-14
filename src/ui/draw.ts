import type { Beam } from '../core/assembly';
import type { RGB } from '../core/color';
import type { Pt } from '../core/geometry';

// 색은 style.css 의 :root 토큰에서 읽는다
const css = (k: string) => getComputedStyle(document.documentElement).getPropertyValue('--' + k).trim();
export const C = {
  get paper() { return css('paper'); },
  get grid() { return css('grid'); },
  get ink() { return css('ink'); },
  get steel() { return css('steel'); },
  get ghost() { return css('ghost'); },
  get accent() { return css('accent'); },
  get earth() { return css('earth'); },
  get earthLine() { return css('earth-line'); },
  get good() { return css('good'); },
  get bad() { return css('bad'); },
};
export const FONT_DISPLAY = "'Do Hyeon','Apple SD Gothic Neo','Malgun Gothic',sans-serif";

// 세계(m, y 위쪽) → 화면(px, y 아래쪽)
export type View = { scale: number; ox: number; oy: number };
export const toScreen = (v: View, p: Pt): Pt => ({ x: p.x * v.scale + v.ox, y: v.oy - p.y * v.scale });
export const toWorld = (v: View, p: Pt): Pt => ({ x: (p.x - v.ox) / v.scale, y: (v.oy - p.y) / v.scale });

export function fitView(w: number, h: number, box: { x0: number; x1: number; y0: number; y1: number }, pad: number): View {
  const scale = Math.min((w - 2 * pad) / (box.x1 - box.x0), (h - 2 * pad) / (box.y1 - box.y0));
  return {
    scale,
    ox: (w - (box.x1 - box.x0) * scale) / 2 - box.x0 * scale,
    oy: (h + (box.y1 - box.y0) * scale) / 2 + box.y0 * scale,
  };
}

// 캔버스를 부모 크기에 맞춘다. 그리기는 CSS px 단위
export function fitCanvas(canvas: HTMLCanvasElement) {
  const r = canvas.parentElement!.getBoundingClientRect();
  const d = devicePixelRatio || 1;
  canvas.width = Math.round(r.width * d);
  canvas.height = Math.round(r.height * d);
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(d, 0, 0, d, 0, 0);
  return { ctx, w: r.width, h: r.height };
}

export function drawPaper(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = C.paper;
  ctx.fillRect(-20, -20, w + 40, h + 40);
  ctx.strokeStyle = C.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 20) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, h); }
  for (let y = 0; y <= h; y += 20) { ctx.moveTo(0, y + 0.5); ctx.lineTo(w, y + 0.5); }
  ctx.stroke();
}

// 땅(높이 0) 아래를 흙으로
export function drawGround(ctx: CanvasRenderingContext2D, v: View, w: number, h: number) {
  const y = v.oy;
  if (y > h) return;
  ctx.fillStyle = C.earth;
  ctx.fillRect(0, y, w, h - y + 20);
  ctx.strokeStyle = C.earthLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let yy = y + 14; yy < h; yy += 16) { ctx.moveTo(0, yy); ctx.lineTo(w, yy + 4); }
  ctx.stroke();
}

// 레일: 두 줄 + 일정 간격 받침 기둥
export function drawRail(ctx: CanvasRenderingContext2D, v: View, pts: Pt[], color: string, supports = true) {
  if (pts.length < 2) return;
  const sp = pts.map((p) => toScreen(v, p));
  if (supports) {
    ctx.strokeStyle = C.ghost;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 16) {
      if (pts[i].y <= 0.5) continue;
      ctx.moveTo(sp[i].x, sp[i].y);
      ctx.lineTo(sp[i].x, v.oy);
    }
    ctx.stroke();
  }
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(3, v.scale * 0.35);
  ctx.beginPath();
  sp.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();
  ctx.strokeStyle = C.paper;
  ctx.lineWidth = Math.max(1, v.scale * 0.1);
  ctx.stroke();
}

export function drawBeam(ctx: CanvasRenderingContext2D, b: Beam, fill: string, th: number) {
  ctx.save();
  ctx.translate(b.cx, b.cy);
  ctx.rotate(b.ang);
  ctx.fillStyle = fill;
  ctx.fillRect(-b.len / 2, -th / 2, b.len, th);
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  for (let x = -b.len / 2 + 7; x < b.len / 2 - 3; x += 14) {
    ctx.beginPath();
    ctx.arc(x, 0, 1.6, 0, 7);
    ctx.fill();
  }
  ctx.restore();
}

export function drawGhost(ctx: CanvasRenderingContext2D, b: Beam, color: string, th: number, width: number, dash: number[]) {
  ctx.save();
  ctx.translate(b.cx, b.cy);
  ctx.rotate(b.ang);
  ctx.setLineDash(dash);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.strokeRect(-b.len / 2, -th / 2, b.len, th);
  ctx.restore();
}

// 열차 한 칸: 레일 위(진행 방향 왼쪽이 위)
export function drawTrain(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, color: string, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const w = size * 2.4;
  const h = size;
  ctx.fillStyle = color;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h - size * 0.25, w, h, size * 0.3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.ink;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc((s * w) / 3, -size * 0.2, size * 0.28, 0, 7);
    ctx.fill();
  }
  ctx.restore();
}

export const rgbCss = ([r, g, b]: RGB) => `rgb(${r},${g},${b})`;

export function mixColor(a: string, b: string, t: number) {
  const h = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const A = h(a);
  const B = h(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
}
