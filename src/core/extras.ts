// 오래 하게 만드는 것: 열차 꾸미기(최고 점수로 열림)와 오늘의 코스 내 기록

export type SkinId = 'plain' | 'stripe' | 'dots' | 'star' | 'bolt';
export const SKINS: { id: SkinId; name: string; need: number }[] = [
  { id: 'plain', name: '기본', need: 0 },
  { id: 'stripe', name: '줄무늬', need: 300 },
  { id: 'dots', name: '물방울', need: 600 },
  { id: 'star', name: '별', need: 900 },
  { id: 'bolt', name: '번개', need: 1200 },
];
export const unlocked = (best: number) => SKINS.filter((s) => best >= s.need);

export type Days = Record<number, { score: number; rank: number }>;

// 그날 가장 좋은 점수와 가장 좋은 등수를 따로 남긴다
export function addDay(d: Days, day: number, score: number, rank: number): Days {
  const o = d[day];
  return { ...d, [day]: o ? { score: Math.max(o.score, score), rank: Math.min(o.rank, rank) } : { score, rank } };
}

// 연속 일수: 오늘(없으면 어제)부터 거꾸로 끊기지 않은 날 수
export function myStats(d: Days, today: number) {
  let k = d[today] ? today : today - 1;
  let streak = 0;
  while (d[k]) {
    streak++;
    k--;
  }
  const ranks = Object.values(d).map((x) => x.rank);
  return { streak, bestRank: ranks.length ? Math.min(...ranks) : null, days: ranks.length };
}
