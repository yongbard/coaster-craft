import { buy, GUESTS, PARK_ITEMS, type ItemId } from '../core/park';
import { loadPark, savePark } from './board';
import { C } from './draw';
import { beep, buzz } from './fx';
import { drawGuestHead, drawParkItem, whenArtReady } from './park-art';

// 시설 그림 크기(m): 카드 안에 맞추는 데 쓴다
const SIZE: Record<ItemId, [number, number]> = {
  flowers: [3.4, 1], balloons: [1.8, 3.2], candy: [2.6, 3.4], fountain: [3.2, 2.8],
  carousel: [4.6, 4.5], statue: [2.4, 3.6], tower: [2, 9.5], castle: [6, 6.8],
};

function paint(canvas: HTMLCanvasElement, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const d = Math.min(2, devicePixelRatio || 1);
  const w = canvas.clientWidth || 100;
  const h = canvas.clientHeight || 72;
  canvas.width = w * d;
  canvas.height = h * d;
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(d, 0, 0, d, 0, 0);
  draw(ctx, w, h);
}

// 공원 꾸미기와 손님 도감. 돌아가기를 누르면 끝난다
export function runParkScreen(root: HTMLElement): Promise<void> {
  return new Promise((resolve) => {
    const render = () => {
      const park = loadPark();
      root.innerHTML = `
        <div class="tag">내 놀이공원</div>
        <h2>공원 꾸미기</h2>
        <div class="coins"><span class="coin"></span>코인 <b>${park.coins}</b><span class="muted">한 판 점수 10점마다 1코인, 새 손님은 +30</span></div>
        <p class="muted">산 시설은 시운전 배경에 세워져요.</p>
        <div class="shop">${PARK_ITEMS.map((it) => {
          const owned = park.owned.includes(it.id);
          return `<div class="item${owned ? ' owned' : ''}"><canvas data-item="${it.id}"></canvas><span>${it.name}</span>${
            owned ? '<b class="muted">세움</b>' : `<button data-buy="${it.id}" ${park.coins < it.price ? 'disabled' : ''}>${it.price} 코인</button>`
          }</div>`;
        }).join('')}</div>
        <h2>손님 도감 ${park.guests.length} / ${GUESTS.length}</h2>
        <p class="muted">가끔 특별한 손님이 열차에 타요. 처음 태우면 도감에 올라가요.</p>
        <div class="dex">${GUESTS.map((g) => {
          const met = park.guests.includes(g.id);
          return `<div class="guest${met ? '' : ' unknown'}"><canvas data-guest="${g.id}"></canvas><span>${met ? g.name : '???'}</span></div>`;
        }).join('')}</div>
        <button class="cta" id="back">돌아가기</button>`;
      root.hidden = false;
      const items = () => root.querySelectorAll<HTMLCanvasElement>('[data-item]').forEach((cv) =>
        paint(cv, (ctx, w, h) => {
          const id = cv.dataset.item as ItemId;
          const [iw, ih] = SIZE[id];
          const m = Math.min((w - 12) / iw, (h - 10) / ih);
          ctx.strokeStyle = C.earth;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(4, h - 4);
          ctx.lineTo(w - 4, h - 4);
          ctx.stroke();
          drawParkItem(ctx, id, w / 2, h - 4, m, 0.6);
        }),
      );
      items();
      void whenArtReady().then(() => root.querySelector('[data-item]') && items());
      root.querySelectorAll<HTMLCanvasElement>('[data-guest]').forEach((cv) =>
        paint(cv, (ctx, w, h) => {
          const met = park.guests.includes(cv.dataset.guest as never);
          if (met) drawGuestHead(ctx, w / 2, h / 2 + 4, Math.min(w, h) * 0.24, cv.dataset.guest as never, false, 0);
          else {
            ctx.fillStyle = C.ghost;
            ctx.beginPath();
            ctx.arc(w / 2, h / 2 + 4, Math.min(w, h) * 0.26, 0, 7);
            ctx.fill();
            ctx.fillStyle = C.paper;
            ctx.font = `700 ${Math.round(h * 0.34)}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('?', w / 2, h / 2 + 5);
          }
        }),
      );
      root.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach((b) =>
        b.addEventListener('click', () => {
          const next = buy(loadPark(), b.dataset.buy as ItemId);
          if (!next) return;
          savePark(next);
          beep(660, 0.1);
          setTimeout(() => beep(990, 0.15), 90);
          buzz(20);
          render();
        }),
      );
      root.querySelector('#back')!.addEventListener('click', () => resolve(), { once: true });
    };
    render();
  });
}
