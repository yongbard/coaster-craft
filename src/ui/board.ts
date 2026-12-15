import { addDay, unlocked, type Days, type SkinId } from '../core/extras';
import { newPark, type Park } from '../core/park';

// 오늘의 코스 순위표: Supabase 함수 두 개를 fetch 로 부른다. 주소·키가 없으면 순위표 없이 게임만
export type Board = { top: { nickname: string; score: number }[]; me: { rank: number; score: number } | null; count: number };

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const hasBoard = Boolean(URL_ && KEY);

// localStorage 가 막힌 브라우저는 이번 페이지 동안만 기억한다
const mem: Record<string, string> = {};
function get(k: string): string | null {
  try {
    return localStorage.getItem(k);
  } catch {
    return mem[k] ?? null;
  }
}
function set(k: string, v: string) {
  mem[k] = v;
  try {
    localStorage.setItem(k, v);
  } catch {
    // 이번 페이지 동안만
  }
}

function device(): string {
  let d = get('coaster:device');
  if (!d) set('coaster:device', (d = crypto.randomUUID()));
  return d;
}

export const getNickname = () => get('coaster:nick') ?? '';
export const cleanNickname = (n: string) => n.trim().slice(0, 12);
export const setNickname = (n: string) => set('coaster:nick', cleanNickname(n));

// 내 기록: 오늘의 코스를 올린 날마다 점수·등수 (이 폰에만)
export function loadDays(): Days {
  try {
    return JSON.parse(get('coaster:days') ?? '{}') as Days;
  } catch {
    return {};
  }
}
export const recordDay = (day: number, score: number, rank: number) => set('coaster:days', JSON.stringify(addDay(loadDays(), day, score, rank)));

// 열차 꾸미기: 고른 것이 아직 안 열렸으면(기록을 지운 폰) 기본
export function getSkin(best: number): SkinId {
  const id = get('coaster:skin');
  return unlocked(best).some((s) => s.id === id) ? (id as SkinId) : 'plain';
}
export const setSkin = (id: SkinId) => set('coaster:skin', id);

// 내 놀이공원(코인·산 시설·손님 도감). 깨진 값이면 새 공원
export function loadPark(): Park {
  try {
    const p = JSON.parse(get('coaster:park') ?? 'null') as Park | null;
    return p && typeof p.coins === 'number' && Array.isArray(p.owned) && Array.isArray(p.guests) ? p : newPark();
  } catch {
    return newPark();
  }
}
export const savePark = (p: Park) => set('coaster:park', JSON.stringify(p));

async function rpc(name: string, body: object): Promise<unknown> {
  const res = await fetch(`${URL_}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: KEY!, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${name} ${res.status}`);
  return res.status === 204 ? null : res.json();
}

export async function loadBoard(day: number): Promise<Board | null> {
  if (!hasBoard) return null;
  try {
    return (await rpc('coaster_board', { p_day: day, p_device: device() })) as Board;
  } catch {
    return null;
  }
}

export async function submitScore(day: number, score: number): Promise<boolean> {
  if (!hasBoard || !getNickname()) return false;
  try {
    await rpc('coaster_submit', { p_day: day, p_device: device(), p_nickname: getNickname(), p_score: score });
    return true;
  } catch {
    return false;
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// 순위표 HTML (상위 10, 내가 10 밖이면 아래에 한 줄)
// limit: 첫 화면은 3등까지만 보여 한 화면에 들어오게
export function boardHtml(b: Board | null, limit = 10): string {
  if (!b) return `<p class="muted">${hasBoard ? '순위표를 못 불러왔어요' : '순위표 연결 안 됨'}</p>`;
  if (!b.top.length) return '<p class="muted">아직 오늘 기록이 없어요. 첫 번째가 돼 보세요!</p>';
  const mine = b.me?.rank;
  const rows = b.top.slice(0, limit).map((r, i) => `<li class="${i + 1 === mine ? 'me' : ''}"><span>${i + 1}</span><span>${esc(r.nickname)}</span><span>${r.score}</span></li>`);
  if (b.me && b.me.rank > limit) rows.push(`<li class="me"><span>${b.me.rank}</span><span>${esc(getNickname())}</span><span>${b.me.score}</span></li>`);
  return `<ol class="board">${rows.join('')}</ol><p class="muted">오늘 ${b.count}명 도전</p>`;
}
