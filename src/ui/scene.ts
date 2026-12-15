import type { Pt } from '../core/geometry';
import type { GuestId } from '../core/park';
import { C, FONT_DISPLAY, sketchStroke, type View } from './draw';
import { drawGuestHead } from './park-art';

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
export function drawPerson(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, pose: Pose, t = 0, look = 0) {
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
  const k = look % 4;
  if (k === 1) {
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.arc(-s * 0.04, -s * 1.02, s * 0.06, 0, 7);
    ctx.fill();
  } else if (k === 2) {
    ctx.fillStyle = PALETTE[look % PALETTE.length];
    ctx.fillRect(-s * 0.12, -s * 1.03, s * 0.24, s * 0.08);
    ctx.fillRect(0, -s * 0.97, s * 0.2, s * 0.03);
  } else if (k === 3 && (pose === 'stand' || pose === 'cheer')) {
    const bx = s * 0.3 + Math.sin(t * 2) * s * 0.04;
    const by = -s * 1.45;
    line(ctx, { x: s * 0.18, y: pose === 'cheer' ? -s * 1.0 : -s * 0.45 }, { x: bx, y: by + s * 0.13 }, 0.8);
    ctx.fillStyle = PALETTE[(look >> 2) % PALETTE.length];
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(bx, by, s * 0.11, s * 0.13, 0, 0, 7);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
const PALETTE = ['#e4572e', '#4c6ef5', '#2f9e44', '#f2c14e', '#d6336c'];

// 열차 위 승객 3명 (drawTrain 과 같은 자리 계산, 열차보다 먼저 그려 몸 아래가 가려진다)
export function drawRiders(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, size: number, mood: Mood, hat: boolean, t: number, seat = 0, guest: { i: number; id: GuestId } | null = null) {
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
    // 특이한 손님 자리는 그 손님 얼굴만
    if (guest && guest.i === i) return drawGuestHead(ctx, hx, hy, r, guest.id, mood === 'scream' || mood === 'scared', t);
    if (mood === 'scream') for (const k of [-0.5, 0, 0.5]) line(ctx, { x: hx + k * r, y: hy - r * 0.8 }, { x: hx + k * r * 1.6, y: hy - r * 1.9 }, lw);
    head(ctx, hx, hy, r);
    ctx.fillStyle = C.ink;
    const style = (i + seat) % 4;
    if (style === 0)
      for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(hx + k * r * 1.05, hy - r * 0.2, r * 0.32, 0, 7);
        ctx.fill();
      }
    if (style === 1)
      for (const k of [-0.5, 0, 0.5]) {
        ctx.beginPath();
        ctx.arc(hx + k * r, hy - r * 0.85, r * 0.3, 0, 7);
        ctx.fill();
      }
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

export type Theme = 'day' | 'sunset' | 'night';
export const THEMES: Theme[] = ['day', 'sunset', 'night'];

// 하늘: 테마 색 + 화면에 붙은 해(밤에는 달·별) + 카메라보다 느리게 흐르는 구름
export function drawSky(ctx: CanvasRenderingContext2D, v: View, cw: number, ch: number, t: number, theme: Theme = 'day') {
  if (theme === 'night') {
    ctx.fillStyle = 'rgba(28, 38, 86, 0.3)';
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = '#fff6c9';
    for (let i = 0; i < 28; i++) {
      const x = (i * 137.5) % cw;
      const y = (i * 61.3) % Math.max(60, Math.min(ch, v.oy) - 40);
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 2 + i);
      ctx.fillRect(x, y, 2.2, 2.2);
    }
    ctx.globalAlpha = 1;
  } else if (theme === 'sunset') {
    const g = ctx.createLinearGradient(0, 0, 0, Math.max(1, v.oy));
    g.addColorStop(0, 'rgba(255, 140, 70, 0.3)');
    g.addColorStop(1, 'rgba(255, 205, 130, 0.08)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cw, Math.min(ch, v.oy));
  }
  const sx = cw - 48;
  const sy = theme === 'sunset' ? 96 : 48;
  if (theme === 'night') {
    ctx.fillStyle = '#fff6c9';
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, 16, 0, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (const [dx, dy, r] of [[-5, -3, 3.5], [5, 4, 2.5], [2, -8, 2]]) {
      ctx.beginPath();
      ctx.arc(sx + dx, sy + dy, r, 0, 7);
      ctx.fill();
    }
  } else drawSun(ctx, sx, sy, t, theme === 'sunset' ? '#ff8c42' : '#ffd43b');
  drawClouds(ctx, v, cw, theme);
}

function drawSun(ctx: CanvasRenderingContext2D, sx: number, sy: number, t: number, color: string) {
  ctx.fillStyle = color;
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
}

function drawClouds(ctx: CanvasRenderingContext2D, v: View, cw: number, theme: Theme) {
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
        ctx.fillStyle = theme === 'sunset' ? '#ffe6d6' : theme === 'night' ? '#cfd6ea' : '#ffffff';
        ctx.fill();
      }
    }
  }
}

// 정거장: 레일 x0~x1 (높이 y) 밑에 바닥판과 기둥, 위에 줄무늬 지붕과 간판
export function drawStation(ctx: CanvasRenderingContext2D, v: View, x0: number, x1: number, y: number, label: string, night = false) {
  const sx = (x: number) => v.ox + x * v.scale;
  const sy = (h: number) => v.oy - h * v.scale;
  ctx.save();
  for (const x of [x0 + 0.4, (x0 + x1) / 2, x1 - 0.4]) sketchStroke(ctx, [{ x: sx(x), y: sy(y - 0.9) }, { x: sx(x), y: sy(0) }], C.steel, 1.4);
  ctx.fillStyle = C.paper;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.4;
  ctx.fillRect(sx(x0), sy(y - 0.35), (x1 - x0) * v.scale, 0.55 * v.scale);
  ctx.strokeRect(sx(x0), sy(y - 0.35), (x1 - x0) * v.scale, 0.55 * v.scale);
  for (const x of [x0 + 0.3, x1 - 0.3]) sketchStroke(ctx, [{ x: sx(x), y: sy(y - 0.35) }, { x: sx(x), y: sy(y + 3.4) }], C.ink, 1.6);
  const roof = [{ x: sx(x0 - 0.8), y: sy(y + 3.3) }, { x: sx(x1 + 0.8), y: sy(y + 3.3) }, { x: sx(x1), y: sy(y + 4.3) }, { x: sx(x0), y: sy(y + 4.3) }];
  ctx.beginPath();
  roof.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = C.paper;
  ctx.fillRect(sx(x0 - 1), sy(y + 4.4), (x1 - x0 + 2) * v.scale, 1.2 * v.scale);
  ctx.fillStyle = C.accent;
  for (let x = x0 - 1; x < x1 + 1; x += 2) ctx.fillRect(sx(x), sy(y + 4.4), v.scale, 1.2 * v.scale);
  ctx.restore();
  ctx.stroke();
  // 지붕 끝 전구: 밤에는 켜진다
  for (let x = x0 - 0.4; x <= x1 + 0.4; x += 1) {
    ctx.fillStyle = night ? '#ffe066' : C.paper;
    ctx.beginPath();
    ctx.arc(sx(x), sy(y + 3.15), Math.max(2, v.scale * 0.14), 0, 7);
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.stroke();
    if (night) {
      ctx.fillStyle = 'rgba(255, 230, 120, 0.25)';
      ctx.beginPath();
      ctx.arc(sx(x), sy(y + 3.15), v.scale * 0.5, 0, 7);
      ctx.fill();
    }
  }
  ctx.fillStyle = C.ink;
  ctx.font = `700 ${Math.max(12, v.scale * 1.1)}px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(label, sx((x0 + x1) / 2), sy(y + 4.4));
  ctx.restore();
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

// 먼 풍경: 땅선(v.oy) 위에 연한 선으로. 520px 마다 되풀이, 카메라보다 느리게(0.35 배) 흐른다
export function drawFar(ctx: CanvasRenderingContext2D, v: View, cw: number, t: number) {
  const gy = v.oy;
  const TILE = 520;
  const off = ((((v.ox * 0.35) % TILE) + TILE) % TILE) - TILE;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = C.ghost;
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';
  for (let x0 = off; x0 < cw + TILE; x0 += TILE) {
    ctx.beginPath();
    ctx.moveTo(x0, gy);
    ctx.quadraticCurveTo(x0 + 90, gy - 70, x0 + 190, gy - 20);
    ctx.quadraticCurveTo(x0 + 300, gy - 95, x0 + 420, gy - 10);
    ctx.quadraticCurveTo(x0 + 470, gy - 30, x0 + TILE, gy);
    ctx.stroke();
    // 대관람차
    const wx = x0 + 130;
    const wy = gy - 120;
    const R = 62;
    ctx.beginPath();
    ctx.arc(wx, wy, R, 0, 7);
    ctx.moveTo(wx - 34, gy);
    ctx.lineTo(wx, wy);
    ctx.lineTo(wx + 34, gy);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + t * 0.15;
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + Math.cos(a) * R, wy + Math.sin(a) * R);
      ctx.moveTo(wx + Math.cos(a) * R + 5, wy + Math.sin(a) * R + 6);
      ctx.arc(wx + Math.cos(a) * R, wy + Math.sin(a) * R + 6, 5, 0, 7);
    }
    ctx.stroke();
    // 천막
    const tx = x0 + 330;
    ctx.beginPath();
    ctx.moveTo(tx - 40, gy);
    ctx.lineTo(tx - 40, gy - 30);
    ctx.lineTo(tx, gy - 62);
    ctx.lineTo(tx + 40, gy - 30);
    ctx.lineTo(tx + 40, gy);
    ctx.moveTo(tx - 40, gy - 30);
    ctx.lineTo(tx + 40, gy - 30);
    ctx.moveTo(tx, gy - 62);
    ctx.lineTo(tx, gy - 80);
    ctx.lineTo(tx + 14, gy - 75);
    ctx.lineTo(tx, gy - 70);
    for (const k of [-20, 0, 20]) {
      ctx.moveTo(tx + k * 0.5, gy - 62 + Math.abs(k) * 0.4);
      ctx.lineTo(tx + k * 2, gy - 30);
    }
    ctx.stroke();
    // 나무
    for (const nx of [x0 + 440, x0 + 470]) {
      ctx.beginPath();
      ctx.moveTo(nx, gy);
      ctx.lineTo(nx, gy - 22);
      ctx.moveTo(nx + 11, gy - 32);
      ctx.arc(nx, gy - 32, 11, 0, 7);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// 땅에 지는 열차 그림자: 높이 h(m) 가 높을수록 옅고 작다
export function drawShadow(ctx: CanvasRenderingContext2D, x: number, groundY: number, w: number, h: number) {
  const k = Math.min(0.85, Math.max(0, h) / 30);
  ctx.fillStyle = 'rgba(40, 30, 20, 1)';
  ctx.globalAlpha = 0.2 * (1 - k);
  ctx.beginPath();
  ctx.ellipse(x, groundY - 1, (w / 2) * (1 - k * 0.5), 3.5, 0, 0, 7);
  ctx.fill();
  ctx.globalAlpha = 1;
}

// 땅 위 소품(세계 좌표): 울타리, 가로등, 가랜드 깃발, 출발점 매표소. 구경꾼보다 먼저 그린다
export function drawProps(ctx: CanvasRenderingContext2D, v: View, cw: number, x0: number, x1: number, t: number, night: boolean) {
  const sx = (x: number) => v.ox + x * v.scale;
  const sy = (y: number) => v.oy - y * v.scale;
  const left = Math.max(x0, (-40 - v.ox) / v.scale);
  const right = Math.min(x1, (cw + 40 - v.ox) / v.scale);
  if (right <= left) return;
  ctx.save();
  // 울타리: 기둥 1.5 m 마다, 가로대 두 줄
  ctx.strokeStyle = C.steel;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.ceil(left / 1.5) * 1.5; x <= right; x += 1.5) {
    ctx.moveTo(sx(x), sy(0));
    ctx.lineTo(sx(x), sy(0.9));
  }
  for (const y of [0.35, 0.75]) {
    ctx.moveTo(sx(left), sy(y));
    ctx.lineTo(sx(right), sy(y));
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  // 가로등 18 m 마다, 사이에 가랜드
  const LAMP = 18;
  const H = 3.2;
  const first = Math.floor(left / LAMP) * LAMP + 9;
  for (let x = first - LAMP; x <= right + LAMP; x += LAMP) {
    if (x < x0 - LAMP || x > x1 + LAMP) continue;
    sketchStroke(ctx, [{ x: sx(x), y: sy(0) }, { x: sx(x), y: sy(H) }], C.ink, 1.4);
    if (night) {
      const g = ctx.createRadialGradient(sx(x), sy(H), 0, sx(x), sy(H), v.scale * 1.6);
      g.addColorStop(0, 'rgba(255, 230, 120, 0.55)');
      g.addColorStop(1, 'rgba(255, 230, 120, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx(x), sy(H), v.scale * 1.6, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = '#ffe066';
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(sx(x), sy(H), Math.max(3, v.scale * 0.22), 0, 7);
    ctx.fill();
    ctx.stroke();
    // 가랜드: 다음 가로등까지 늘어진 줄에 세모 깃발
    const a = { x: sx(x), y: sy(H - 0.2) };
    const b = { x: sx(x + LAMP), y: sy(H - 0.2) };
    const sag = v.scale * 0.9;
    const N = 12;
    ctx.strokeStyle = C.steel;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const px = a.x + (b.x - a.x) * u;
      const py = a.y + sag * 4 * u * (1 - u);
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.stroke();
    const fs = Math.max(3, v.scale * 0.3);
    for (let i = 1; i < N; i++) {
      const u = i / N;
      const px = a.x + (b.x - a.x) * u;
      const py = a.y + sag * 4 * u * (1 - u);
      const sw = Math.sin(t * 3 + i + x) * fs * 0.15;
      ctx.fillStyle = BUNTING[(i + Math.round(x)) % BUNTING.length];
      ctx.beginPath();
      ctx.moveTo(px - fs * 0.5, py);
      ctx.lineTo(px + fs * 0.5, py);
      ctx.lineTo(px + sw, py + fs);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
  // 매표소: 출발점 왼쪽
  const bx = -3.5;
  if (bx > left - 4 && bx < right + 4) {
    const w = 2.4;
    const h = 2.4;
    ctx.fillStyle = C.paper;
    ctx.fillRect(sx(bx - w / 2), sy(h), w * v.scale, h * v.scale);
    sketchStroke(ctx, [{ x: sx(bx - w / 2), y: sy(0) }, { x: sx(bx - w / 2), y: sy(h) }, { x: sx(bx + w / 2), y: sy(h) }, { x: sx(bx + w / 2), y: sy(0) }], C.ink, 1.4);
    // 줄무늬 차양
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? C.paper : '#e4572e';
      ctx.beginPath();
      ctx.moveTo(sx(bx - w / 2 - 0.2 + (i * (w + 0.4)) / 4), sy(h));
      ctx.lineTo(sx(bx - w / 2 - 0.2 + ((i + 1) * (w + 0.4)) / 4), sy(h));
      ctx.lineTo(sx(bx - w / 2 - 0.2 + ((i + 1) * (w + 0.4)) / 4), sy(h + 0.5));
      ctx.lineTo(sx(bx - w / 2 - 0.2 + (i * (w + 0.4)) / 4), sy(h + 0.5));
      ctx.closePath();
      ctx.fill();
    }
    sketchStroke(ctx, [{ x: sx(bx - w / 2 - 0.2), y: sy(h) }, { x: sx(bx + w / 2 + 0.2), y: sy(h) }, { x: sx(bx + w / 2 + 0.2), y: sy(h + 0.5) }, { x: sx(bx - w / 2 - 0.2), y: sy(h + 0.5) }, { x: sx(bx - w / 2 - 0.2), y: sy(h) }], C.ink, 1.2);
    // 창구와 간판
    sketchStroke(ctx, [{ x: sx(bx - 0.6), y: sy(1.0) }, { x: sx(bx - 0.6), y: sy(1.8) }, { x: sx(bx + 0.6), y: sy(1.8) }, { x: sx(bx + 0.6), y: sy(1.0) }, { x: sx(bx - 0.6), y: sy(1.0) }], C.ink, 1.1);
    ctx.fillStyle = C.ink;
    ctx.font = `700 ${Math.max(9, v.scale * 0.5)}px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.fillText('표 사는 곳', sx(bx), sy(h + 0.75));
  }
}
const BUNTING = ['#e4572e', '#f2c14e', '#4c6ef5', '#2f9e44', '#d6336c'];

// 작은 효과(화면 px): 바퀴 불꽃, 360도 별, 도착 폭죽
type Spark = { x: number; y: number; vx: number; vy: number; age: number; life: number; color: string; kind: 'spark' | 'star' | 'fw'; g: number };
let sparks: Spark[] = [];
export const clearSparks = () => {
  sparks = [];
};
export function spawnSparks(x: number, y: number, dx: number, dy: number) {
  for (let i = 0; i < 2; i++)
    sparks.push({ x, y, vx: -dx * (120 + Math.random() * 80) + (Math.random() - 0.5) * 60, vy: -dy * (120 + Math.random() * 80) - 40 - Math.random() * 60, age: 0, life: 0.35, color: Math.random() < 0.5 ? '#ffb703' : '#ff6b00', kind: 'spark', g: 500 });
}
export function spawnStars(x: number, y: number) {
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    sparks.push({ x, y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, age: 0, life: 0.9, color: BUNTING[i % BUNTING.length], kind: 'star', g: 0 });
  }
}
export function spawnFirework(x: number, y: number) {
  const color = BUNTING[Math.floor(Math.random() * BUNTING.length)];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const s = 110 + Math.random() * 40;
    sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, age: 0, life: 1.2, color, kind: 'fw', g: 90 });
  }
}
export function drawSparks(ctx: CanvasRenderingContext2D, dt: number) {
  sparks = sparks.filter((p) => {
    p.age += dt;
    if (p.age > p.life) return false;
    p.vy += p.g * dt;
    p.vx *= 1 - dt * (p.kind === 'star' ? 2.5 : 0.8);
    p.vy *= p.kind === 'star' ? 1 - dt * 2.5 : 1;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const k = 1 - p.age / p.life;
    ctx.globalAlpha = k;
    ctx.strokeStyle = p.color;
    ctx.fillStyle = p.color;
    if (p.kind === 'star') {
      const r = 5 + 3 * k;
      ctx.beginPath();
      for (let j = 0; j < 10; j++) {
        const a = -Math.PI / 2 + (j * Math.PI) / 5 + p.age * 4;
        const rr = j % 2 ? r * 0.45 : r;
        if (j) ctx.lineTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr);
        else ctx.moveTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.lineWidth = p.kind === 'fw' ? 2 : 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    return true;
  });
}
