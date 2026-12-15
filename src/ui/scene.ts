import type { Pt } from '../core/geometry';
import { C, FONT_DISPLAY, sketchStroke, type View } from './draw';

// 시운전 볼거리 그림: 승객·구경꾼·낙하산·폭발 구름·하늘·새·꽃가루 (모두 화면 px 단위)

export type Mood = 'calm' | 'scream' | 'cheer' | 'scared';
export type Pose = 'stand' | 'cheer' | 'lie' | 'push' | 'chute';

const line = (ctx: CanvasRenderingContext2D, a: Pt, b: Pt, w: number) => sketchStroke(ctx, [a, b], C.ink, w);

function head(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.fillStyle = C.paper;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = Math.max(1.2, r * 0.22);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.fill();
  ctx.stroke();
}

// 막대 인간: (x, y) 는 발, s 는 키(px). 오른쪽을 본다
export function drawPerson(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, pose: Pose, t = 0) {
  const w = Math.max(1.2, s * 0.06);
  ctx.save();
  ctx.translate(x, y);
  if (pose === 'lie') ctx.rotate(-Math.PI / 2);
  if (pose === 'push') ctx.rotate(0.55);
  const hip = { x: 0, y: -s * 0.45 };
  const sh = { x: 0, y: -s * 0.7 };
  line(ctx, hip, { x: 0, y: -s * 0.76 }, w);
  const back = pose === 'push' ? 0.3 : 0.15;
  line(ctx, hip, { x: -s * back, y: 0 }, w);
  line(ctx, hip, { x: s * (pose === 'push' ? 0.1 : 0.15), y: 0 }, w);
  const wave = pose === 'cheer' ? Math.sin(t * 12) * s * 0.08 : 0;
  for (const k of [-1, 1]) {
    const hand =
      pose === 'cheer' || pose === 'chute'
        ? { x: k * s * 0.22, y: -s * 1.0 + k * wave }
        : pose === 'push'
          ? { x: s * 0.32, y: -s * 0.66 + k * s * 0.04 }
          : { x: k * s * 0.18, y: -s * 0.45 };
    line(ctx, sh, hand, w);
  }
  head(ctx, 0, -s * 0.88, s * 0.12);
  ctx.restore();
}

// 열차 위 승객 3명 (drawTrain 과 같은 자리 계산, 열차보다 먼저 그려 몸 아래가 가려진다)
export function drawRiders(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, size: number, mood: Mood, hat: boolean, t: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const w = size * 2.4;
  const top = -size - size * 0.25;
  const r = size * 0.4;
  const lw = Math.max(1, r * 0.2);
  [-w * 0.3, 0, w * 0.3].forEach((hx, i) => {
    const hy = top - r * 0.6;
    const up = mood === 'cheer' || mood === 'scream';
    if (up)
      for (const k of [-1, 1]) {
        const wave = Math.sin(t * 14 + i) * r * 0.3;
        line(ctx, { x: hx + k * r * 0.8, y: top }, { x: hx + k * r * 1.5, y: top - r * 2.4 + wave * k }, lw);
      }
    if (mood === 'scream') for (const k of [-0.5, 0, 0.5]) line(ctx, { x: hx + k * r, y: hy - r * 0.8 }, { x: hx + k * r * 1.6, y: hy - r * 1.9 }, lw);
    head(ctx, hx, hy, r);
    ctx.fillStyle = C.ink;
    const eye = mood === 'scared' ? r * 0.2 : r * 0.12;
    for (const k of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(hx + k * r * 0.35, hy - r * 0.15, eye, 0, 7);
      ctx.fill();
    }
    const my = hy + r * 0.4;
    if (mood === 'scream') {
      ctx.beginPath();
      ctx.ellipse(hx, my, r * 0.22, r * 0.3, 0, 0, 7);
      ctx.fill();
    } else if (mood === 'cheer') {
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(hx, my - r * 0.2, r * 0.35, 0.2, Math.PI - 0.2);
      ctx.stroke();
    } else if (mood === 'scared') {
      sketchStroke(ctx, [-0.4, -0.2, 0, 0.2, 0.4].map((k, j) => ({ x: hx + k * r, y: my + (j % 2 ? -1 : 1) * r * 0.1 })), C.ink, lw);
    } else line(ctx, { x: hx - r * 0.25, y: my }, { x: hx + r * 0.25, y: my }, lw);
    if (hat && i === 2) drawHat(ctx, hx, hy - r * 0.8, 0, r);
  });
  ctx.restore();
}

// 승객 모자: (x, y) 는 챙 가운데
export function drawHat(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, r: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = C.ink;
  ctx.fillRect(-r * 0.45, -r * 0.9, r * 0.9, r * 0.9);
  ctx.fillRect(-r * 0.8, -r * 0.12, r * 1.6, r * 0.24);
  ctx.fillStyle = C.accent;
  ctx.fillRect(-r * 0.45, -r * 0.3, r * 0.9, r * 0.16);
  ctx.restore();
}

// 낙하산 승객: open 이면 위에 덮개와 줄
export function drawChute(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, open: boolean, t: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(t * 2.2) * 0.12);
  if (open) {
    const cy = -s * 1.9;
    const R = s * 0.75;
    ctx.fillStyle = C.accent;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(0, cy, R, Math.PI, 0);
    ctx.fill();
    ctx.globalAlpha = 1;
    const dome: Pt[] = [];
    for (let k = 0; k <= 12; k++) dome.push({ x: -R * Math.cos((k / 12) * Math.PI), y: cy - R * Math.sin((k / 12) * Math.PI) });
    sketchStroke(ctx, [...dome, { x: -R, y: cy }], C.ink, 1.4);
    for (const k of [-1, 1]) line(ctx, { x: k * R, y: cy }, { x: k * s * 0.22, y: -s }, 0.8);
  }
  ctx.restore();
  drawPerson(ctx, x, y, s, open ? 'chute' : 'cheer', t);
}

// 낙서 폭발 구름 "쾅!": k 는 0 → 1 진행
export function drawBurst(ctx: CanvasRenderingContext2D, x: number, y: number, R: number, k: number) {
  const r = R * (0.5 + 0.5 * Math.min(1, k * 5));
  const pts: Pt[] = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const rr = i % 2 ? r * 0.62 : r;
    pts.push({ x: x + Math.cos(a) * rr, y: y + Math.sin(a) * rr });
  }
  ctx.globalAlpha = k > 0.7 ? Math.max(0, (1 - k) / 0.3) : 1;
  ctx.fillStyle = '#ffe066';
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.fill();
  sketchStroke(ctx, pts, C.ink, 2);
  ctx.fillStyle = C.bad;
  ctx.font = `700 ${Math.round(r * 0.55)}px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('쾅!', x, y);
  ctx.textBaseline = 'alphabetic';
  ctx.globalAlpha = 1;
}

// 빠를 때 열차 뒤 속도선. (dx, dy) 는 화면에서 진행 방향 단위 벡터
export function drawSpeedLines(ctx: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number, size: number, t: number) {
  for (let j = -1; j <= 1; j++) {
    const off = j * size * 0.55 - size * 0.6;
    const bx = x - dx * size * 1.6 - dy * off;
    const by = y - dy * size * 1.6 + dx * off;
    const L = size * (1.2 + 0.6 * Math.abs(Math.sin(t * 20 + j)));
    sketchStroke(ctx, [{ x: bx, y: by }, { x: bx - dx * L, y: by - dy * L }], C.steel, 1.2);
  }
}

// 하늘: 화면에 붙은 해 + 카메라보다 느리게 흐르는 구름
export function drawSky(ctx: CanvasRenderingContext2D, v: View, cw: number, t: number) {
  const sx = cw - 48;
  const sy = 48;
  ctx.fillStyle = '#ffd43b';
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  ctx.arc(sx, sy, 17, 0, 7);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + t * 0.3;
    line(ctx, { x: sx + Math.cos(a) * 23, y: sy + Math.sin(a) * 23 }, { x: sx + Math.cos(a) * 31, y: sy + Math.sin(a) * 31 }, 1.3);
  }
  const span = cw + 240;
  for (let k = 0; k < 3; k++) {
    const x = ((((v.ox * 0.3 + k * 190) % span) + span) % span) - 120;
    const y = 60 + k * 38;
    // 테두리를 굵게 먼저 긋고 흰색으로 덮어, 겹친 안쪽 선은 가리고 바깥 선만 남긴다
    for (const pass of ['stroke', 'fill'] as const) {
      ctx.beginPath();
      for (const [dx, dy, r] of [[0, 0, 14], [22, -6, 18], [44, 0, 13]]) {
        ctx.moveTo(x + dx + r, y + dy);
        ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
      }
      if (pass === 'stroke') {
        ctx.strokeStyle = C.ghost;
        ctx.lineWidth = 3;
        ctx.stroke();
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }
    }
  }
}

// 새: 날개 두 획. flap 은 -1 ~ 1
export function drawBird(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, flap: number) {
  flap = 0.4 + 0.6 * flap; // 앉아 있어도 v 자로 보이게
  sketchStroke(ctx, [{ x: x - s, y: y - s * 0.5 * flap }, { x, y }, { x: x + s, y: y - s * 0.5 * flap }], C.ink, 1.4);
}

// 종이 꽃가루 (화면 px)
type Bit = { x: number; y: number; vx: number; vy: number; a: number; va: number; c: string };
let bits: Bit[] = [];
const BIT_COLORS = ['#e4572e', '#f2c14e', '#2f9e44', '#4c6ef5', '#d6336c'];
export function spawnConfetti(x: number, y: number) {
  for (let i = 0; i < 40; i++)
    bits.push({ x, y, vx: (Math.random() - 0.5) * 260, vy: -150 - Math.random() * 260, a: Math.random() * 6, va: (Math.random() - 0.5) * 14, c: BIT_COLORS[i % BIT_COLORS.length] });
}
export function clearConfetti() {
  bits = [];
}
export function drawConfetti(ctx: CanvasRenderingContext2D, dt: number, h: number) {
  bits = bits.filter((b) => {
    b.vy += 420 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.a += b.va * dt;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.a);
    ctx.fillStyle = b.c;
    ctx.fillRect(-4, -2.5, 8, 5);
    ctx.restore();
    return b.y < h + 20;
  });
}
