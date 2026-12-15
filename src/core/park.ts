import type { Rng } from './rng';

// 내 놀이공원: 판마다 코인을 벌어 시설을 사고(시운전 배경에 세워짐), 특이한 손님을 도감에 모은다.
// 손님과 시설은 보기·반응만 바꾸고 물리·점수에는 영향이 없다(오늘의 코스 순위가 운에 좌우되지 않게)

export type GuestId = 'cat' | 'grandma' | 'dino' | 'astronaut' | 'ghost' | 'robot' | 'baby' | 'bear';
export const GUESTS: { id: GuestId; name: string; drop: string; loop: string }[] = [
  { id: 'cat', name: '고양이', drop: '냐아아앙!', loop: '골골골~' },
  { id: 'grandma', name: '할머니', drop: '아이고 틀니야!', loop: '옛날 생각 나네~' },
  { id: 'dino', name: '공룡', drop: '크아아앙!', loop: '쿠와앙~' },
  { id: 'astronaut', name: '우주인', drop: '지구 중력 최고!', loop: '무중력이다~' },
  { id: 'ghost', name: '유령', drop: '으스스스~', loop: '나 원래 떠다녀~' },
  { id: 'robot', name: '로봇', drop: '삐빅! 공포 감지', loop: '즐거움 100%' },
  { id: 'baby', name: '아기', drop: '까르르르!', loop: '또! 또!' },
  { id: 'bear', name: '곰', drop: '꿀 떨어진다!', loop: '어지러워곰~' },
];

export type ItemId = 'flowers' | 'balloons' | 'candy' | 'fountain' | 'carousel' | 'statue' | 'tower' | 'castle';
export const PARK_ITEMS: { id: ItemId; name: string; price: number }[] = [
  { id: 'flowers', name: '꽃밭', price: 60 },
  { id: 'balloons', name: '풍선 가게', price: 120 },
  { id: 'candy', name: '솜사탕 매점', price: 200 },
  { id: 'fountain', name: '분수', price: 300 },
  { id: 'carousel', name: '회전목마', price: 500 },
  { id: 'statue', name: '연필 동상', price: 700 },
  { id: 'tower', name: '자이로드롭', price: 1000 },
  { id: 'castle', name: '꿈의 성', price: 1500 },
];

export type Park = { coins: number; owned: ItemId[]; guests: GuestId[] };
export const newPark = (): Park => ({ coins: 0, owned: [], guests: [] });

export const coinsFor = (score: number) => Math.floor(score / 10);
const NEW_GUEST_BONUS = 30;

// bonus: 출발 게이지 코인
export function earn(p: Park, score: number, guest: GuestId | null, bonus = 0) {
  const newGuest = guest !== null && !p.guests.includes(guest);
  const gained = coinsFor(score) + (newGuest ? NEW_GUEST_BONUS : 0) + bonus;
  return { park: { ...p, coins: p.coins + gained, guests: newGuest ? [...p.guests, guest] : p.guests }, gained, newGuest };
}

export function buy(p: Park, id: ItemId): Park | null {
  const item = PARK_ITEMS.find((i) => i.id === id);
  if (!item || p.owned.includes(id) || p.coins < item.price) return null;
  return { ...p, coins: p.coins - item.price, owned: [...p.owned, id] };
}

// 판마다 40% 로 특이한 손님 하나가 아홉 자리(세 칸 × 세 명) 중 한 곳에 탄다
export function pickGuest(rng: Rng): { id: GuestId; seat: number } | null {
  if (rng() >= 0.4) return null;
  return { id: GUESTS[Math.floor(rng() * GUESTS.length)].id, seat: Math.floor(rng() * 9) };
}
