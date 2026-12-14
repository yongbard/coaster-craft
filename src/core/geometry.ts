import { DROP_FLOOR, DROP_H, HILL_H, LOOP_R, START_H, type SectionType } from './config';

export type Pt = { x: number; y: number };
export type Part = { a: Pt; b: Pt };
export type PathPt = { x: number; y: number; s: number; section: number; loopTop?: boolean };

const STEP = 0.25; // 레일 점 간격(m)
export const LAUNCH_W = 16;
const STATION_W = 10;
const LOOP_IN = 6; // 360도 앞뒤 직선 길이

const smooth = (t: number) => t * t * (3 - 2 * t);

const WIDTH: Record<SectionType, number> = { flat: 20, hill: 24, drop: 20, loop: LOOP_IN * 2 };
export const sectionWidth = (t: SectionType) => WIDTH[t];
export const sectionExitH = (t: SectionType, h: number) => (t === 'drop' ? h - DROP_H : h);
export const canChooseDrop = (h: number) => h - DROP_H > DROP_FLOOR;

// x 로 높이가 정해지는 구간의 높이 (360도 제외)
function heightAt(t: SectionType, h: number, x: number): number {
  if (t === 'hill') return h + HILL_H * Math.sin((Math.PI * x) / WIDTH.hill) ** 2;
  if (t === 'drop') return h - DROP_H * smooth(x / WIDTH.drop);
  return h;
}

const loopPt = (x0: number, h: number, th: number): Pt => ({ x: x0 + LOOP_IN + LOOP_R * Math.sin(th), y: h + LOOP_R * (1 - Math.cos(th)) });

const PART_X: Record<Exclude<SectionType, 'loop'>, number[]> = {
  flat: [0, 7, 14, 20],
  hill: [0, 6, 12, 18, 24],
  drop: [0, 5, 10, 15, 20],
};

export function sectionParts(t: SectionType, x0: number, h: number): Part[] {
  const pts: Pt[] =
    t === 'loop'
      ? [0, 1, 2, 3, 4, 5].map((i) => loopPt(x0, h, (i * 2 * Math.PI) / 5))
      : PART_X[t].map((x) => ({ x: x0 + x, y: heightAt(t, h, x) }));
  return pts.slice(1).map((b, i) => ({ a: pts[i], b }));
}

// 구간 하나의 레일 점 (시작점 제외, 세계 좌표)
function sectionPoints(t: SectionType, x0: number, h: number): { x: number; y: number; loopTop?: boolean }[] {
  const out: { x: number; y: number; loopTop?: boolean }[] = [];
  const line = (from: number, to: number, y: (x: number) => number) => {
    const n = Math.ceil((to - from) / STEP);
    for (let i = 1; i <= n; i++) {
      const x = from + ((to - from) * i) / n;
      out.push({ x: x0 + x, y: y(x) });
    }
  };
  if (t !== 'loop') {
    line(0, WIDTH[t], (x) => heightAt(t, h, x));
    return out;
  }
  line(0, LOOP_IN, () => h);
  const n = 2 * Math.ceil((Math.PI * LOOP_R) / STEP); // 짝수라 n/2 가 꼭 꼭대기
  for (let i = 1; i <= n; i++) out.push({ ...loopPt(x0, h, (2 * Math.PI * i) / n), ...(i === n / 2 ? { loopTop: true } : {}) });
  line(LOOP_IN, LOOP_IN * 2, () => h);
  return out;
}

export function buildCourse(launchH: number, types: SectionType[]): { path: PathPt[]; sectionStart: number[]; stationX: number } {
  const path: PathPt[] = [{ x: 0, y: START_H + launchH, s: 0, section: -1 }];
  const push = (p: { x: number; y: number; loopTop?: boolean }, section: number) => {
    const q = path[path.length - 1];
    path.push({ ...p, s: q.s + Math.hypot(p.x - q.x, p.y - q.y), section });
  };
  const n = Math.ceil(LAUNCH_W / STEP);
  for (let i = 1; i <= n; i++) {
    const x = (LAUNCH_W * i) / n;
    push({ x, y: START_H + launchH * (1 - smooth(x / LAUNCH_W)) }, -1);
  }
  let x0 = LAUNCH_W;
  let h = START_H;
  const sectionStart: number[] = [];
  types.forEach((t, i) => {
    sectionStart.push(x0);
    for (const p of sectionPoints(t, x0, h)) push(p, i);
    x0 += WIDTH[t];
    h = sectionExitH(t, h);
  });
  const m = Math.ceil(STATION_W / STEP);
  for (let i = 1; i <= m; i++) push({ x: x0 + (STATION_W * i) / m, y: h }, -1);
  return { path, sectionStart, stationX: x0 };
}
