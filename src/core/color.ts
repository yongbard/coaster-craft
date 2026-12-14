import { COLOR_K } from './config';
import type { Rng } from './rng';

export type Paint = 'red' | 'yellow' | 'blue' | 'white' | 'black';
export type Drops = Record<Paint, number>;
export type RGB = [number, number, number];

export const PAINTS: Paint[] = ['red', 'yellow', 'blue', 'white', 'black'];
export const emptyDrops = (): Drops => ({ red: 0, yellow: 0, blue: 0, white: 0, black: 0 });

// RYB 정육면체 꼭짓점 (Gossett·Chen). 인덱스 = r·4 + y·2 + b
const CUBE: [number, number, number][] = [
  [1, 1, 1], // 000 흰
  [0.163, 0.373, 0.6], // 001 파
  [1, 1, 0], // 010 노
  [0, 0.66, 0.2], // 011 초록
  [1, 0, 0], // 100 빨
  [0.5, 0, 0.5], // 101 보라
  [1, 0.5, 0], // 110 주황
  [0.2, 0.094, 0], // 111 검
];

function rybToRgb(r: number, y: number, b: number): [number, number, number] {
  const out: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < 8; i++) {
    const w = (i & 4 ? r : 1 - r) * (i & 2 ? y : 1 - y) * (i & 1 ? b : 1 - b);
    for (let k = 0; k < 3; k++) out[k] += w * CUBE[i][k];
  }
  return out;
}

export function mixPaint(d: Drops): RGB {
  const n = d.red + d.yellow + d.blue + d.white + d.black;
  const ryb = d.red + d.yellow + d.blue;
  const max = Math.max(d.red, d.yellow, d.blue);
  const base = max > 0 ? rybToRgb(d.red / max, d.yellow / max, d.blue / max) : [0, 0, 0];
  return base.map((c) => Math.round(255 * ((c * ryb) / n + d.white / n))) as RGB;
}

function toLab([r, g, b]: RGB): [number, number, number] {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const x = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047;
  const y = 0.2126 * R + 0.7152 * G + 0.0722 * B;
  const z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const [fx, fy, fz] = [f(x), f(y), f(z)];
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function closeness(a: RGB, b: RGB): number {
  const [l1, a1, b1] = toLab(a);
  const [l2, a2, b2] = toLab(b);
  const dE = Math.hypot(l1 - l2, a1 - a2, b1 - b2);
  return Math.max(0, Math.round(100 - COLOR_K * dE));
}

export function randomRecipe(rng: Rng): Drops {
  const d = emptyDrops();
  const n = 2 + Math.floor(rng() * 4); // 2 ~ 5 방울
  for (let i = 0; i < n; i++) d[PAINTS[Math.floor(rng() * PAINTS.length)]]++;
  return d;
}
