import { SECTIONS, type SectionType } from './config';
import type { Pt } from './geometry';

// 조립 장면은 화면 px 로 계산한다
export type Beam = { cx: number; cy: number; len: number; ang: number };

export const beamOf = (a: Pt, b: Pt): Beam => ({
  cx: (a.x + b.x) / 2,
  cy: (a.y + b.y) / 2,
  len: Math.hypot(b.x - a.x, b.y - a.y),
  ang: Math.atan2(b.y - a.y, b.x - a.x),
});

const DEG = Math.PI / 180;

export function partScore(placed: Beam, target: Beam, tolerance: number) {
  const pos = Math.max(0, 1 - Math.hypot(placed.cx - target.cx, placed.cy - target.cy) / (40 * tolerance));
  const len = Math.max(0, 1 - Math.abs(placed.len - target.len) / (target.len * 0.35 * tolerance));
  let da = (placed.ang - target.ang) % Math.PI; // 막대는 180도 돌려도 같은 모양
  if (da > Math.PI / 2) da -= Math.PI;
  if (da < -Math.PI / 2) da += Math.PI;
  const ang = Math.max(0, 1 - Math.abs(da) / (30 * DEG * tolerance));
  return {
    pos: Math.round(pos * 100),
    len: Math.round(len * 100),
    ang: Math.round(ang * 100),
    total: Math.round((100 * (pos + len + ang)) / 3),
  };
}

// 0.25 배 → 1.5 배 → 0.25 배 … 삼각파, 한 방향 1.1 / speed 초
export function lengthAt(target: number, heldSec: number, speed: number): number {
  const u = heldSec / (1.1 / speed);
  const tri = 1 - Math.abs((u % 2) - 1);
  return target * (0.25 + 1.25 * tri);
}

export const angleAt = (target: number, sec: number, speed: number, phase: number) => target + 55 * DEG * Math.sin(2.6 * speed * sec + phase);

export const partSpeed = (t: SectionType, partIndex: number) => SECTIONS[t].speed * (1 + 0.1 * partIndex);

// 떨어뜨리기: 정답보다 DROP_FROM px 위에서 시작해 일정한 속도로 내려온다
export const DROP_FROM = 100;
export const dropAt = (startY: number, sec: number, speed: number) => startY + 140 * speed * sec;

// 완벽을 이어 가면 두 번째부터 2점씩, 10점까지 더한다 (부품 점수는 100 을 넘지 않음)
export const comboBonus = (combo: number) => Math.min(10, Math.max(0, combo - 1) * 2);
