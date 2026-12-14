// 조정 값은 모두 여기 둔다 (설계 docs/2026-12-14-rollercoaster-design.md 4·6·7·8절)

export type SectionType = 'flat' | 'hill' | 'drop' | 'loop';

export const SECTIONS: Record<SectionType, { name: string; fun: number; parts: number; speed: number; tolerance: number; seconds: number }> = {
  flat: { name: '평지', fun: 1, parts: 3, speed: 1.0, tolerance: 1.2, seconds: 15 },
  hill: { name: '언덕', fun: 2, parts: 4, speed: 1.15, tolerance: 1.0, seconds: 20 },
  drop: { name: '급강하', fun: 3, parts: 4, speed: 1.3, tolerance: 1.0, seconds: 20 },
  loop: { name: '360도', fun: 5, parts: 5, speed: 1.5, tolerance: 0.8, seconds: 30 },
};
export const SECTION_TYPES: SectionType[] = ['flat', 'hill', 'drop', 'loop'];

export const G = 9.8;
export const START_H = 20;
export const LAUNCH_MIN = 9;
export const LAUNCH_MAX = 12;
export const HILL_H = 8;
export const DROP_H = 8;
export const LOOP_R = 6;
export const DROP_FLOOR = 2;

// 미터당 에너지 손실(m/s² 꼴). 결함 손실은 (1 - 완성도) 만큼 더해진다
export const BASE_LOSS = 0.05;
export const DEFECT_LOSS = 2.0;

export const DERAIL_BELOW = 50;
export const DEFECT_BELOW = 55;
export const PERFECT = 90;

export const COLOR_K = 1.5;
export const MAX_DROPS_EACH = 5;
export const MAX_DROPS = 8;
export const PAINT_TRIES = 3;
