import type { Beam } from '../core/assembly';
import type { RGB } from '../core/color';
import type { SkinId } from '../core/extras';
import type { Pt } from '../core/geometry';
import { partialPath, wobblePath } from './sketch';

// 눈금 노트에 연필로 그린 두들. 색은 style.css 의 :root 토큰에서 읽는다
const css = (k: string) => getComputedStyle(document.documentElement).getPropertyValue('--' + k).trim();
const cache = new Map<string, string>();
const tok = (k: string) => cache.get(k) ?? (cache.set(k, css(k)), cache.get(k)!);
export const C = {
  get paper() { return tok('paper'); },
  get grid() { return tok('grid'); },
  get margin() { return tok('margin'); },
  get ink() { return tok('ink'); },
  get steel() { return tok('steel'); },
  get ghost() { return tok('ghost'); },
  get accent() { return tok('accent'); },
  get earth() { return tok('earth'); },
  get good() { return tok('good'); },
  get bad() { return tok('bad'); },
};
export const FONT_DISPLAY = "'Gaegu','Apple SD Gothic Neo','Malgun Gothic',sans-serif";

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

// 캔버스 크기는 CSS 가 정하고, 그리기 해상도만 맞춘다. 그리기는 CSS px 단위
export function fitCanvas(canvas: HTMLCanvasElement) {
  const r = canvas.parentElement!.getBoundingClientRect();
  const d = Math.min(2, devicePixelRatio || 1); // 3배 화면은 칠할 점이 2.25배라 2배로 묶는다 (연필 선이라 차이가 안 보임)
  canvas.width = Math.round(r.width * d);
  canvas.height = Math.round(r.height * d);
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(d, 0, 0, d, 0, 0);
  return { ctx, w: r.width, h: r.height };
}

function polyline(ctx: CanvasRenderingContext2D, pts: Pt[]) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
}

// 연필로 두 번 겹쳐 그은 선
export function sketchStroke(ctx: CanvasRenderingContext2D, pts: Pt[], color: string, width: number) {
  if (pts.length < 2) return;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = width;
  polyline(ctx, pts);
  ctx.stroke();
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = Math.max(0.8, width * 0.55);
  polyline(ctx, pts.map((p, i) => ({ x: p.x + 0.7 * Math.sin(i * 1.7), y: p.y + 0.7 * Math.cos(i * 1.3) })));
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// 연필 끝 그림 (선이 그려지는 자리)
export function drawPencil(ctx: CanvasRenderingContext2D, tip: Pt) {
  ctx.save();
  ctx.translate(tip.x, tip.y);
  ctx.rotate(-0.9);
  ctx.fillStyle = '#e9c99a';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(9, -3.5);
  ctx.lineTo(9, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = C.ink;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(3, -1.2);
  ctx.lineTo(3, 1.2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(9, -3.5, 26, 7);
  ctx.fillStyle = '#e88a9a';
  ctx.fillRect(35, -3.5, 6, 7);
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1;
  ctx.strokeRect(9, -3.5, 32, 7);
  ctx.restore();
}

// 붓 그림 (칠이 끝나는 자리): 물감 묻은 털 + 쇠 테 + 나무 자루
export function drawBrush(ctx: CanvasRenderingContext2D, tip: Pt, color: string) {
  ctx.save();
  ctx.translate(tip.x, tip.y);
  ctx.rotate(-0.9);
  ctx.scale(1.5, 1.5);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(4, -5, 12, -4);
  ctx.lineTo(12, 4);
  ctx.quadraticCurveTo(4, 5, 0, 0);
  ctx.fill();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#b9bec4';
  ctx.fillRect(12, -4, 6, 8);
  ctx.strokeRect(12, -4, 6, 8);
  ctx.fillStyle = '#c98b4f';
  ctx.fillRect(18, -2.5, 26, 5);
  ctx.strokeRect(18, -2.5, 26, 5);
  ctx.restore();
}

// 빗금 칠: clip 안에 비스듬한 선
function hatch(ctx: CanvasRenderingContext2D, w: number, h: number, color: string, spacing: number, width = 1.2) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  for (let x = -h; x < w + h; x += spacing) {
    ctx.moveTo(x, h + 2);
    ctx.lineTo(x + h * 0.6, -2);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// 종이 결: 작은 점을 흩뿌린 96px 무늬를 한 번 만들어 되풀이해 깐다
const grains = new WeakMap<CanvasRenderingContext2D, CanvasPattern | null>();
function grain(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (!grains.has(ctx)) {
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const g = c.getContext('2d')!;
    for (let i = 0; i < 420; i++) {
      g.fillStyle = `rgba(110, 85, 50, ${(Math.random() * 0.08).toFixed(3)})`;
      g.fillRect(Math.random() * 96, Math.random() * 96, 1 + Math.random(), 1 + Math.random());
    }
    grains.set(ctx, ctx.createPattern(c, 'repeat'));
  }
  return grains.get(ctx)!;
}

export function drawPaper(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = C.paper;
  ctx.fillRect(-20, -20, w + 40, h + 40);
  const pat = grain(ctx);
  if (pat) {
    ctx.fillStyle = pat;
    ctx.fillRect(-20, -20, w + 40, h + 40);
  }
  ctx.strokeStyle = C.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 20) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, h); }
  for (let y = 0; y <= h; y += 20) { ctx.moveTo(0, y + 0.5); ctx.lineTo(w, y + 0.5); }
  ctx.stroke();
  ctx.strokeStyle = C.margin;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(22, h);
  ctx.stroke();
}

// 땅(높이 0): 빗금 흙과 손떨림 땅 선. 빗금은 세계에 붙어 있어 카메라가 움직여도 미끄러지지 않는다
export function drawGround(ctx: CanvasRenderingContext2D, v: View, w: number, h: number) {
  const y = v.oy;
  if (y > h) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, y, w, h - y + 20);
  ctx.clip();
  ctx.translate(v.ox % 9, y);
  hatch(ctx, w + 20, h - y + 20, C.earth, 9, 1.4);
  ctx.restore();
  const x0 = Math.floor(-v.ox / 40) * 40;
  sketchStroke(ctx, wobblePath([{ x: x0 + v.ox - 40, y }, { x: x0 + v.ox + w + 80, y }], Math.floor(-v.ox / 40), 1.5), C.ink, 2);
}

// 레일: 세계 좌표 점들을 한 번만 떨게 해 두고(캐시), 프레임마다 화면으로 바꿔 그린다
type Mark = { pts: Pt[]; f: number }; // f = 레일 앞에서부터 비율
type Seg = { a: Pt; b: Pt; f: number };
type RailShape = { rail: Pt[]; ties: Mark[]; bolts: { p: Pt; f: number }[]; spine: Pt[]; zig: Pt[]; legs: Seg[] };
const railCache = new WeakMap<Pt[], RailShape>();
const SPINE = 0.55; // 레일 아래 뼈대까지 거리(m)
function railShape(pts: Pt[]) {
  let c = railCache.get(pts);
  if (!c) {
    const rail = wobblePath(pts, 11, 0.08, 0.4, 3);
    const ties: Mark[] = [];
    const bolts: RailShape['bolts'] = [];
    const spine: Pt[] = [];
    const zig: Pt[] = [];
    const legs: Seg[] = [];
    const legXs: number[] = [];
    let d = 0;
    let nextTie = 0;
    let nextLeg = 2;
    let nextZig = 0;
    let zigUp = false;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      d += Math.hypot(b.x - a.x, b.y - a.y);
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const nx = -(b.y - a.y) / len;
      const ny = (b.x - a.x) / len;
      const f = i / pts.length;
      // 뼈대: 레일 오른쪽 법선(보통 아래, 360도에서는 바깥) 쪽으로 SPINE 만큼, 그 사이를 지그재그 트러스로
      spine.push({ x: b.x - nx * SPINE, y: b.y - ny * SPINE });
      if (d >= nextZig) {
        const k = zigUp ? 0.12 : SPINE;
        zig.push({ x: b.x - nx * k, y: b.y - ny * k });
        zigUp = !zigUp;
        nextZig += 0.45;
      }
      if (d >= nextTie) {
        ties.push({ pts: [{ x: b.x - nx * 0.35, y: b.y - ny * 0.35 }, { x: b.x + nx * 0.1, y: b.y + ny * 0.1 }], f });
        bolts.push({ p: b, f });
        nextTie += 1.2;
      }
      // 받침은 x 로 3 m 넘게 떨어진 곳에만 (360도 고리 아래에 몰리지 않게). A 자 기둥 + X 자 버팀 + 바닥 받침돌
      if (d >= nextLeg && b.y > 0.8 && ny > 0.6 && legXs.every((x) => Math.abs(x - b.x) > 3)) {
        legXs.push(b.x);
        const top = { x: b.x, y: b.y - SPINE };
        const half = 0.45;
        const at = (y: number, s: number) => ({ x: b.x + s * half * (1 - y / top.y), y });
        const seg = (a: Pt, q: Pt) => legs.push({ a, b: q, f });
        seg(top, at(0, -1));
        seg(top, at(0, 1));
        for (let y = 0; y + 1.6 < top.y - 0.4; y += 1.6) {
          seg(at(y, -1), at(y + 1.6, 1));
          seg(at(y, 1), at(y + 1.6, -1));
        }
        for (const s of [-1, 1]) {
          const fx = b.x + s * half;
          seg({ x: fx - 0.25, y: 0 }, { x: fx - 0.25, y: 0.22 });
          seg({ x: fx - 0.25, y: 0.22 }, { x: fx + 0.25, y: 0.22 });
          seg({ x: fx + 0.25, y: 0.22 }, { x: fx + 0.25, y: 0 });
        }
        nextLeg += 4;
      }
    }
    c = { rail, ties, bolts, spine, zig, legs };
    railCache.set(pts, c);
  }
  return c;
}

// progress 만큼 연필로 그리고, paint 만큼 색을 칠한다(안 칠한 곳은 속이 빈 레일).
// 그리는 중이면 연필 끝, 칠하는 중이면 붓 끝 자리를 돌려준다
export function drawRail(ctx: CanvasRenderingContext2D, v: View, pts: Pt[], color: string, supports = true, progress = 1, paint = 1): Pt | null {
  if (pts.length < 2) return null;
  const shape = railShape(pts);
  const scr = (q: Pt[]) => q.map((p) => toScreen(v, p));
  const n = Math.max(2, Math.ceil(shape.rail.length * Math.min(1, progress)));
  const m = Math.min(n, Math.max(1, Math.ceil(shape.rail.length * Math.min(1, paint))));
  if (supports) {
    // 받침·트러스는 선이 많아서 연필 두 번 긋기 대신 한 번에 긋는다
    ctx.beginPath();
    for (const s of shape.legs) {
      if (s.f > progress) continue;
      const a = toScreen(v, s.a);
      const b = toScreen(v, s.b);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.strokeStyle = C.ghost;
    ctx.lineWidth = 1;
    ctx.stroke();
    const upto = (q: Pt[]) => scr(q.slice(0, Math.ceil(q.length * Math.min(1, progress))));
    const zig = upto(shape.zig);
    ctx.beginPath();
    zig.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.strokeStyle = C.steel;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.globalAlpha = 1;
    sketchStroke(ctx, upto(shape.spine), C.steel, 1.1);
  }
  for (const t of shape.ties) if (t.f <= progress) sketchStroke(ctx, scr(t.pts), C.ink, 1);
  const rail = scr(shape.rail.slice(0, n));
  const w = Math.max(3, v.scale * 0.28);
  if (paint > 0) sketchStroke(ctx, rail.slice(0, m), color, w);
  if (m < n) sketchStroke(ctx, rail.slice(m - 1).map((p) => ({ x: p.x, y: p.y + w / 2 })), C.ink, 1); // 빈 레일 아랫선
  // 칠한 곳에는 볼트
  if (supports && paint > 0) {
    ctx.fillStyle = C.ink;
    const r = Math.max(0.9, v.scale * 0.05);
    for (const bt of shape.bolts) {
      if (bt.f > Math.min(progress, paint)) continue;
      const p = toScreen(v, bt.p);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, 7);
      ctx.fill();
    }
  }
  // 위 주행 레일: 쇠 파이프처럼 진한 선 + 흰 반짝임
  const topRail = rail.map((p) => ({ x: p.x, y: p.y - Math.max(2, v.scale * 0.18) }));
  sketchStroke(ctx, topRail, C.ink, 2);
  if (v.scale > 8) {
    ctx.beginPath();
    topRail.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y - 0.7) : ctx.moveTo(p.x, p.y - 0.7)));
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (progress < 1) return rail[rail.length - 1];
  return paint < 1 ? rail[m - 1] : null;
}

// 부품 막대: 손떨림 테두리 + 색연필 빗금. progress 로 한쪽 끝부터 그어진다
export function drawBeam(ctx: CanvasRenderingContext2D, b: Beam, fill: string, th: number, seed = 1, progress = 1): Pt | null {
  ctx.save();
  ctx.translate(b.cx, b.cy);
  ctx.rotate(b.ang);
  const L = b.len;
  const shown = L * Math.max(0, Math.min(1, progress));
  ctx.save();
  ctx.beginPath();
  ctx.rect(-L / 2, -th / 2, shown, th);
  ctx.clip();
  ctx.translate(-L / 2, -th / 2);
  hatch(ctx, L, th, fill, 3.2, 1.3);
  ctx.restore();
  const top = wobblePath([{ x: -L / 2, y: -th / 2 }, { x: -L / 2 + shown, y: -th / 2 }], seed, 0.8, 5, 25);
  const bot = wobblePath([{ x: -L / 2, y: th / 2 }, { x: -L / 2 + shown, y: th / 2 }], seed + 7, 0.8, 5, 25);
  sketchStroke(ctx, top, C.ink, 1.6);
  sketchStroke(ctx, bot, C.ink, 1.6);
  sketchStroke(ctx, [{ x: -L / 2, y: -th / 2 }, { x: -L / 2 + 0.6, y: th / 2 }], C.ink, 1.6);
  if (progress >= 1) sketchStroke(ctx, [{ x: L / 2, y: -th / 2 }, { x: L / 2 - 0.6, y: th / 2 }], C.ink, 1.6);
  ctx.restore();
  if (progress >= 1) return null;
  const c = Math.cos(b.ang);
  const s = Math.sin(b.ang);
  const lx = -L / 2 + shown;
  return { x: b.cx + c * lx, y: b.cy + s * lx };
}

// 목표 자리: 연필 점선 테두리. progress 로 그려지고 연필 끝 자리를 돌려준다
export function drawGhost(ctx: CanvasRenderingContext2D, b: Beam, color: string, th: number, width: number, dash: number[], seed = 1, progress = 1): Pt | null {
  if (progress <= 0) return null;
  const c = Math.cos(b.ang);
  const s = Math.sin(b.ang);
  const at = (x: number, y: number) => ({ x: b.cx + c * x - s * y, y: b.cy + s * x + c * y });
  const L = b.len / 2;
  const h = th / 2;
  const outline = wobblePath([at(-L, -h), at(L, -h), at(L, h), at(-L, h), at(-L, -h)], seed, 0.9, 5, 20);
  const { pts, tip } = partialPath(outline, progress);
  ctx.setLineDash(dash);
  sketchStroke(ctx, pts, color, width);
  ctx.setLineDash([]);
  return progress < 1 ? tip : null;
}

// 열차 꾸미기 무늬: 상자 왼쪽 위가 (0, 0), 크기 w × h
function drawSkin(ctx: CanvasRenderingContext2D, skin: SkinId, w: number, h: number) {
  ctx.fillStyle = C.paper;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.2;
  if (skin === 'stripe') for (const y of [0.22, 0.62]) ctx.fillRect(0, h * y, w, h * 0.14);
  if (skin === 'dots')
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc((w * (i + 0.5)) / 5, h * (i % 2 ? 0.35 : 0.68), h * 0.13, 0, 7);
      ctx.fill();
      ctx.stroke();
    }
  const shape = (pts: Pt[], fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  if (skin === 'star') {
    const r = h * 0.36;
    shape(Array.from({ length: 10 }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      return { x: w * 0.6 + Math.cos(a) * rr, y: h * 0.5 + Math.sin(a) * rr };
    }), '#ffd43b');
  }
  if (skin === 'bolt')
    shape([{ x: w * 0.3, y: h * 0.12 }, { x: w * 0.62, y: h * 0.12 }, { x: w * 0.5, y: h * 0.42 }, { x: w * 0.72, y: h * 0.42 }, { x: w * 0.36, y: h * 0.92 }, { x: w * 0.44, y: h * 0.55 }, { x: w * 0.24, y: h * 0.55 }], '#ffd43b');
}

// 열차 한 칸: 손떨림 상자 + 칠한 색 빗금 + 바퀴. 진행 방향 왼쪽이 위
export function drawTrain(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, color: string, size: number, skin: SkinId = 'plain', { front = true, spin = 0 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const w = size * 2.4;
  const h = size;
  const top = -h - size * 0.25;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-w / 2, top, w, h, size * 0.3);
  ctx.clip();
  ctx.fillStyle = C.paper;
  ctx.fillRect(-w / 2, top, w, h);
  ctx.translate(-w / 2, top);
  // 크레용처럼: 옅게 한 번 깔고 빗금을 덧칠
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;
  hatch(ctx, w, h, color, 2.6, 1.8);
  drawSkin(ctx, skin, w, h);
  // 연필 그림자: 아래 3분의 1을 촘촘한 먹 빗금으로
  ctx.beginPath();
  ctx.rect(0, h * 0.66, w, h * 0.34);
  ctx.clip();
  ctx.translate(0, h * 0.66);
  ctx.globalAlpha = 0.35;
  hatch(ctx, w, h * 0.34, C.ink, 2.2, 0.8);
  ctx.globalAlpha = 1;
  ctx.restore();
  const box = wobblePath([{ x: -w / 2, y: top }, { x: w / 2, y: top }, { x: w / 2, y: top + h }, { x: -w / 2, y: top + h }, { x: -w / 2, y: top }], 5, 0.7, 4, 12);
  sketchStroke(ctx, box, C.ink, 1.8);
  sketchStroke(ctx, [{ x: -w / 2 + size * 0.4, y: top + h * 0.35 }, { x: -w / 2 + size * 1.1, y: top + h * 0.35 }], C.ink, 1.2);
  // 리벳
  ctx.fillStyle = C.ink;
  for (let i = 1; i < 7; i++) {
    ctx.beginPath();
    ctx.arc(-w / 2 + (w * i) / 7, top + h * 0.86, Math.max(0.8, size * 0.05), 0, 7);
    ctx.fill();
  }
  // 안전바: 위 가장자리 위로 둥근 손잡이
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(1.2, size * 0.1);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-w * 0.42, top);
  ctx.quadraticCurveTo(-w * 0.42, top - size * 0.35, -w * 0.3, top - size * 0.35);
  ctx.lineTo(w * 0.3, top - size * 0.35);
  ctx.quadraticCurveTo(w * 0.42, top - size * 0.35, w * 0.42, top);
  ctx.stroke();
  if (front) {
    // 앞코와 전조등
    const nose = [{ x: w / 2, y: top + h * 0.15 }, { x: w / 2 + size * 0.45, y: top + h * 0.55 }, { x: w / 2 + size * 0.35, y: top + h }, { x: w / 2, y: top + h }];
    ctx.fillStyle = color;
    ctx.beginPath();
    nose.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fill();
    sketchStroke(ctx, [...nose, nose[0]], C.ink, 1.6);
    ctx.fillStyle = '#ffe066';
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(w / 2 + size * 0.22, top + h * 0.5, size * 0.13, 0, 7);
    ctx.fill();
    ctx.stroke();
  }
  // 바퀴: 바퀴살이 spin 만큼 돈다
  for (const sx of [-1, 1]) {
    const cx = (sx * w) / 3;
    const cy = -size * 0.2;
    const r = size * 0.3;
    ctx.fillStyle = C.paper;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, 7);
    ctx.fill();
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let k = 0; k < 3; k++) {
      const a = spin + (k * Math.PI * 2) / 3;
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * r * 0.85, cy + Math.sin(a) * r * 0.85);
    }
    ctx.stroke();
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.22, 0, 7);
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
