import { DEFECT_BELOW, G, START_H } from '../core/config';
import { buildCourse, sectionExitH, sectionParts, type Pt } from '../core/geometry';
import { simulate, toKmh, type RideResult } from '../core/physics';
import { bestRgb, type Round } from '../core/round';
import { C, drawGround, drawPaper, drawRail, drawTrain, fitCanvas, rgbCss, toScreen, type View } from './draw';
import type { Hud } from './build';
import { applyShake, beep, buzz, clearFloats, drawFloats, floatText, shake } from './fx';

const STEP = 0.25;
const END_SEC = 1.4; // 실패 연출 길이

const FAIL_TEXT = { stall: '멈췄어요', fall: '떨어졌어요!', derail: '탈선!' } as const;

// 열차가 코스를 달린다. 실패하면 멈춤 / 떨어짐 / 튕겨 나감 연출 뒤 끝낸다
export function runRide(canvas: HTMLCanvasElement, round: Round, hud: Hud): Promise<RideResult> {
  const sim = simulate(round.launchH, round.built);
  const { path, sectionStart } = buildCourse(round.launchH, round.built.map((s) => s.type));
  const color = rgbCss(bestRgb(round));

  // 결함 이음새: 점수 55 아래 부품의 가운데
  const defects: { p: Pt; hit: boolean }[] = [];
  let h = START_H;
  round.built.forEach((s, i) => {
    sectionParts(s.type, sectionStart[i], h).forEach((part, k) => {
      if (round.partScores[i][k] < DEFECT_BELOW) defects.push({ p: { x: (part.a.x + part.b.x) / 2, y: (part.a.y + part.b.y) / 2 }, hit: false });
    });
    h = sectionExitH(s.type, h);
  });

  let ctx: CanvasRenderingContext2D;
  let cw = 0;
  let ch = 0;
  const fit = () => ({ ctx, w: cw, h: ch } = fitCanvas(canvas));
  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(canvas.parentElement!);

  const scale = () => Math.min(cw / 26, 18);
  let cam = { x: path[0].x, y: path[0].y };
  let fi = 0;
  let speedup = 1;
  let last = performance.now();
  let endT = -1;
  let fly: { p: Pt; v: Pt; ang: number; spin: number } | null = null;
  const frames = sim.frames;
  clearFloats();
  hud.part.textContent = '시운전';
  hud.hint.innerHTML = '열차가 달려요<small>화면을 탭하면 2배 빨리</small>';
  const tap = () => {
    speedup = speedup === 1 ? 2 : 1;
  };
  canvas.addEventListener('pointerdown', tap);

  const at = (f: number) => {
    const i = Math.min(frames.length - 1, Math.floor(f));
    const j = Math.min(frames.length - 1, i + 1);
    const t = f - i;
    return { x: frames[i].x + (frames[j].x - frames[i].x) * t, y: frames[i].y + (frames[j].y - frames[i].y) * t, v: frames[i].v, i };
  };
  const tangent = (i: number): Pt => {
    const a = frames[Math.max(0, i - 1)];
    const b = frames[Math.min(frames.length - 1, i + 1)];
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
  };

  return new Promise((resolve) => {
    function frame(now: number) {
      const dt = Math.min(0.1, (now - last) / 1000) * speedup;
      last = now;
      let pos: Pt;
      let ang: number;
      let v = 0;
      if (endT < 0) {
        const cur = at(fi);
        fi += (Math.max(cur.v, 1) * dt) / STEP;
        const now2 = at(fi);
        pos = now2;
        v = now2.v;
        const tg = tangent(now2.i);
        ang = -Math.atan2(tg.y, tg.x);
        for (const d of defects)
          if (!d.hit && Math.hypot(d.p.x - pos.x, d.p.y - pos.y) < 1.2) {
            d.hit = true;
            beep(110, 0.12, 'square', 0.1);
            shake(4);
            buzz(20);
          }
        if (fi >= frames.length - 1) {
          endT = 0;
          const tg2 = tangent(frames.length - 1);
          const lastV = frames[frames.length - 1].v;
          if (sim.outcome === 'fall') fly = { p: pos, v: { x: tg2.x * lastV, y: tg2.y * lastV }, ang, spin: 2 };
          if (sim.outcome === 'derail') fly = { p: pos, v: { x: tg2.x * lastV, y: tg2.y * lastV + 5 }, ang, spin: 6 };
          const s = toScreen(view(), pos);
          if (sim.outcome === 'finish') {
            floatText(s.x, s.y - 30, '도착!', C.good, 0, 32);
            beep(660, 0.2);
          } else {
            floatText(s.x, s.y - 30, FAIL_TEXT[sim.outcome], C.bad, 0, 32);
            beep(80, 0.4, 'sawtooth', 0.12);
            shake(9);
            buzz([60, 40, 60]);
          }
        }
      } else {
        endT += dt;
        if (fly) {
          fly.v.y -= G * dt;
          fly.p = { x: fly.p.x + fly.v.x * dt, y: fly.p.y + fly.v.y * dt };
          fly.ang += fly.spin * dt;
          pos = fly.p;
          ang = fly.ang;
        } else if (sim.outcome === 'stall') {
          fi = Math.max(0, fi - (2 * dt) / STEP); // 뒤로 조금 굴러 멈춤
          const back = at(fi);
          pos = back;
          const tg = tangent(back.i);
          ang = -Math.atan2(tg.y, tg.x);
        } else {
          pos = at(fi);
          ang = 0;
        }
        if (endT > (sim.outcome === 'finish' ? 0.6 : END_SEC)) {
          canvas.removeEventListener('pointerdown', tap);
          ro.disconnect();
          return resolve(sim);
        }
      }
      hud.timer.textContent = String(toKmh(v));
      cam = { x: cam.x + (pos.x - cam.x) * 0.15, y: cam.y + (pos.y - cam.y) * 0.15 };

      ctx.save();
      applyShake(ctx);
      drawPaper(ctx, cw, ch);
      const vw = view();
      drawGround(ctx, vw, cw, ch);
      drawRail(ctx, vw, path, color);
      for (const d of defects) {
        const s = toScreen(vw, d.p);
        ctx.fillStyle = C.bad;
        ctx.beginPath();
        ctx.arc(s.x, s.y, Math.max(4, vw.scale * 0.35), 0, 7);
        ctx.fill();
      }
      const s = toScreen(vw, pos);
      drawTrain(ctx, s.x, s.y, ang, color, Math.max(8, vw.scale * 0.9));
      drawFloats(ctx, now);
      ctx.restore();
      requestAnimationFrame(frame);
    }
    function view(): View {
      const sc = scale();
      return { scale: sc, ox: cw * 0.4 - cam.x * sc, oy: ch * 0.55 + cam.y * sc };
    }
    requestAnimationFrame(frame);
  });
}

