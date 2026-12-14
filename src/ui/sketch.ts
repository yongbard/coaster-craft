import type { Pt } from '../core/geometry';

// 손으로 그은 선: DOM 없는 계산만 (시험은 sketch.test.ts)

// 부드러운 값 잡음 [-1, 1]. seed 와 t 가 같으면 늘 같은 값이라 프레임마다 깜빡이지 않는다
export function noise(seed: number, t: number): number {
  const h = (n: number) => {
    const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
    return (x - Math.floor(x)) * 2 - 1;
  };
  const i = Math.floor(t);
  const f = t - i;
  const u = f * f * (3 - 2 * f);
  return h(i) * (1 - u) + h(i + 1) * u;
}

export function pathLength(pts: Pt[]): number {
  let d = 0;
  for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return d;
}

// 선을 step 간격으로 다시 나누고, 진행 방향의 옆으로 amp 안쪽만큼 흔든다
export function wobblePath(pts: Pt[], seed: number, amp: number, step = 6, wave = 40): Pt[] {
  const out: Pt[] = [];
  let dist = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len === 0) continue;
    const nx = -(b.y - a.y) / len;
    const ny = (b.x - a.x) / len;
    const n = Math.max(1, Math.ceil(len / step));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) {
      const t = k / n;
      const off = amp * noise(seed, (dist + len * t) / wave);
      out.push({ x: a.x + (b.x - a.x) * t + nx * off, y: a.y + (b.y - a.y) * t + ny * off });
    }
    dist += len;
  }
  return out;
}

// 길이의 progress 비율까지 자른 선과 그 끝(연필 끝 자리)
export function partialPath(pts: Pt[], progress: number): { pts: Pt[]; tip: Pt } {
  if (progress >= 1) return { pts, tip: pts[pts.length - 1] };
  const goal = pathLength(pts) * Math.max(0, progress);
  const out: Pt[] = [pts[0]];
  let d = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (d + len >= goal) {
      const t = len ? (goal - d) / len : 0;
      const tip = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      if (goal > 0) out.push(tip);
      return { pts: out, tip };
    }
    out.push(b);
    d += len;
  }
  return { pts: out, tip: out[out.length - 1] };
}
