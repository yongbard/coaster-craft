import { GAME_NAME } from './brand';
import { C, FONT_DISPLAY } from './draw';

type Card = { photo: string | null; total: number; grade: string; rank: number | null; day: number | null; course: string; failed: boolean };

const URL_ = 'https://yongbard.github.io/coaster-craft/';

const load = (src: string) =>
  new Promise<HTMLImageElement | null>((res) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = src;
  });

// 자랑 카드: 눈금 노트에 기념사진, 점수, 등급, 오늘 등수
async function drawCard(c: Card): Promise<HTMLCanvasElement> {
  await document.fonts?.ready;
  const W = 720;
  const H = 960;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;
  g.fillStyle = C.paper;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = C.grid;
  g.lineWidth = 1;
  for (let x = 0; x < W; x += 30) g.strokeRect(x, -1, 0, H + 2);
  for (let y = 0; y < H; y += 30) g.strokeRect(-1, y, W + 2, 0);
  g.fillStyle = C.margin;
  g.fillRect(58, 0, 3, H);
  const text = (s: string, y: number, size: number, color: string) => {
    g.font = `700 ${size}px ${FONT_DISPLAY}`;
    g.fillStyle = color;
    g.textAlign = 'center';
    g.fillText(s, W / 2, y);
  };
  const date = c.day === null ? '' : new Date(c.day * 86400000).toISOString().slice(5, 10).replace('-', '월 ').replace(/^0/, '') + '일';
  text(GAME_NAME, 86, 60, C.ink);
  text(c.day === null ? c.course : `오늘의 코스 · ${date}`, 136, 30, C.steel);
  if (c.day !== null) text(c.course, 176, 30, C.steel);
  const img = c.photo ? await load(c.photo) : null;
  if (img) {
    g.save();
    g.translate(W / 2, 410);
    g.rotate(-0.035);
    g.fillStyle = '#fff';
    g.fillRect(-270, -200, 540, 430);
    g.strokeStyle = C.ink;
    g.lineWidth = 3;
    g.strokeRect(-270, -200, 540, 430);
    g.drawImage(img, -255, -185, 510, 382);
    g.font = `700 26px ${FONT_DISPLAY}`;
    g.fillStyle = C.ink;
    g.textAlign = 'center';
    g.fillText(c.failed ? '으아아… 기념사진' : '최고였어! 기념사진', 0, 222);
    g.restore();
  }
  const y0 = img ? 720 : 400;
  text(String(c.total), y0, 120, C.accent);
  text(c.grade, y0 + 66, 40, C.ink);
  if (c.rank !== null) text(`오늘 ${c.rank}등!`, y0 + 126, 46, C.ink);
  text(URL_.replace('https://', ''), H - 30, 24, C.steel);
  return cv;
}

// 폰 공유(사진 첨부) → 글만 공유 → 그림 내려받기 순으로 되는 것을 쓴다
export async function shareResult(c: Card): Promise<void> {
  const text = `${GAME_NAME} ${c.total}점 · ${c.grade}${c.rank !== null ? ` · 오늘 ${c.rank}등` : ''}`;
  try {
    const cv = await drawCard(c);
    const blob = await new Promise<Blob | null>((res) => cv.toBlob(res, 'image/png'));
    const file = blob && new File([blob], 'coaster.png', { type: 'image/png' });
    if (file && navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], text, url: URL_ });
    if (navigator.share) return await navigator.share({ text, url: URL_ });
    if (blob) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'coaster.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
  } catch {
    // 사용자가 공유 창을 닫음
  }
}
