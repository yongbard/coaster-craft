// 공유 미리보기(1200×630)와 앱 아이콘(512×512). 개발 서버에서 /coaster-craft/tools/art.html 로 열어 본다
import { buildCourse } from '../core/geometry';
import { GAME_NAME, mascotSvg } from '../ui/brand';
import { C, drawGround, drawPaper, drawRail, drawTrain, fitView, FONT_DISPLAY, toScreen } from '../ui/draw';
import { drawFar, drawRiders, drawSky } from '../ui/scene';

const svgImage = (svg: string) =>
  new Promise<HTMLImageElement>((res) => {
    const img = new Image();
    img.onload = () => res(img);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
  });

function scene(ctx: CanvasRenderingContext2D, w: number, h: number, box: { x0: number; x1: number; y0: number; y1: number }, trainAt: number, size: number) {
  const { path } = buildCourse(10, ['drop', 'loop', 'hill']);
  const v = fitView(w, h, box, 0);
  drawPaper(ctx, w, h);
  drawSky(ctx, v, w, h, 0, 'day');
  drawFar(ctx, v, w, 0);
  drawGround(ctx, v, w, h);
  drawRail(ctx, v, path, C.accent, true);
  const i = path.findIndex((p) => p.x >= trainAt);
  const a = toScreen(v, path[i - 2]);
  const b = toScreen(v, path[i + 2]);
  const p = toScreen(v, path[i]);
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  drawRiders(ctx, p.x, p.y, ang, size, 'cheer', true, 0.3);
  drawTrain(ctx, p.x, p.y, ang, '#4c6ef5', size, 'star');
}

async function og() {
  const cv = document.getElementById('og') as HTMLCanvasElement;
  const ctx = cv.getContext('2d')!;
  scene(ctx, 1200, 630, { x0: 2, x1: 62, y0: -2, y1: 29 }, 31, 34);
  const m = await svgImage(mascotSvg(220, 'smile', false));
  ctx.drawImage(m, 60, 330, 147, 220);
  ctx.textAlign = 'left';
  ctx.font = `700 120px ${FONT_DISPLAY}`;
  ctx.lineWidth = 14;
  ctx.strokeStyle = C.paper;
  ctx.lineJoin = 'round';
  ctx.strokeText(GAME_NAME, 60, 150);
  ctx.fillStyle = C.ink;
  ctx.fillText(GAME_NAME, 60, 150);
  ctx.font = `700 46px ${FONT_DISPLAY}`;
  ctx.strokeText('짓고, 칠하고, 달려라!', 66, 220);
  ctx.fillStyle = C.accent;
  ctx.fillText('짓고, 칠하고, 달려라!', 66, 220);
}

// 아이콘: 작게 봐도 알아보게 360도 고리 하나와 그 안의 마스코트
async function icon() {
  const cv = document.getElementById('icon') as HTMLCanvasElement;
  const ctx = cv.getContext('2d')!;
  const { path } = buildCourse(10, ['drop', 'loop', 'hill']);
  const loop = path.filter((p) => p.section === 1);
  const xs = loop.map((p) => p.x);
  const ys = loop.map((p) => p.y);
  const box = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  const v = fitView(512, 512, box, 70);
  drawPaper(ctx, 512, 512);
  const rail = path.filter((p) => p.x > box.x0 - 8 && p.x < box.x1 + 8);
  ctx.lineWidth = 1;
  drawRail(ctx, v, rail, C.accent, false);
  // 레일을 굵게 한 번 더: 작은 아이콘에서도 고리가 보이게
  ctx.strokeStyle = C.accent;
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  rail.forEach((p, i) => {
    const q = toScreen(v, p);
    if (i) ctx.lineTo(q.x, q.y);
    else ctx.moveTo(q.x, q.y);
  });
  ctx.stroke();
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 4;
  ctx.stroke();
  const m = await svgImage(mascotSvg(250, 'smile', false));
  ctx.drawImage(m, 256 - 84, 120, 167, 250);
}

await document.fonts.load(`700 40px ${FONT_DISPLAY}`);
await og();
await icon();
document.body.dataset.ready = '1';
