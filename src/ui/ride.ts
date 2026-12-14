import { DEFECT_BELOW, G, START_H } from '../core/config';
import { buildCourse, sectionExitH, sectionParts, type Pt } from '../core/geometry';
import { simulate, toKmh, type RideFail, type RideResult } from '../core/physics';
import { bestRgb, type Round } from '../core/round';
import type { Hud } from './build';
import { C, drawGround, drawPaper, drawBrush, drawPencil, drawRail, drawTrain, fitCanvas, rgbCss, sketchStroke, toScreen, type View } from './draw';
import { applyShake, beep, buzz, clearFloats, drawFloats, floatText, scratch, shake } from './fx';

const STEP = 0.25;
const RAIL_DRAW = 1.8; // 연필로 빈 레일을 그리는 시간(초)
const PAINT_SEC = 2.4; // 붓으로 칠하는 시간: 앞 80% 동안 칠하고, 뒤 20% 동안 카메라가 출발점으로
const PLAY = 0.6; // 달리기 재생 배속: 실제 시간 그대로는 너무 후딱 지나간다(사용자)
const FAIL_SEC = 1.2; // 실패 연출
const TOW_SEC = 0.7; // 견인 연출

const FAIL_TEXT = { stall: '멈췄어요', fall: '떨어졌어요!', derail: '탈선!' } as const;

// 레일을 연필로 그리고 열차를 달린다. 실패한 구간은 연출 뒤 견인해서 다음 구간에서 이어 달린다
export function runRide(canvas: HTMLCanvasElement, round: Round, hud: Hud): Promise<RideResult> {
  const sim = simulate(round.launchH, round.built);
  const { path, sectionStart } = buildCourse(round.launchH, round.built.map((s) => s.type));
  const color = rgbCss(bestRgb(round));
  const frames = sim.frames;
  const failAt = new Map<number, RideFail>(sim.fails.map((f) => [f.frame, f]));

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

  let mode: 'draw' | 'paint' | 'run' | 'fail' | 'tow' | 'end' = 'draw';
  let modeT = 0;
  let cam = { x: path[0].x, y: path[0].y };
  let fi = 0;
  let speedup = 1;
  let last = performance.now();
  let fail: RideFail | null = null;
  let fly: { p: Pt; v: Pt; ang: number; spin: number } | null = null;
  clearFloats();
  scratch(RAIL_DRAW, 0.06);
  hud.part.textContent = '시운전';
  hud.hint.innerHTML = '레일을 그리는 중<small>화면을 탭하면 2배 빨리</small>';
  const tap = () => {
    speedup = speedup === 1 ? 2 : 1;
  };
  canvas.addEventListener('pointerdown', tap);

  const at = (f: number) => {
    const i = Math.min(frames.length - 1, Math.floor(f));
    const j = Math.min(frames.length - 1, i + 1);
    const t = frames[j].tow ? 0 : f - i; // 견인 점으로는 미끄러지지 않는다
    return { x: frames[i].x + (frames[j].x - frames[i].x) * t, y: frames[i].y + (frames[j].y - frames[i].y) * t, v: frames[i].v, i };
  };
  const tangent = (i: number): Pt => {
    const a = frames[Math.max(0, i - 1)];
    const b = frames[Math.min(frames.length - 1, i + 1)];
    const ok = !b.tow && b !== a;
    const p = ok ? a : frames[Math.max(0, i - 2)];
    const q = ok ? b : frames[i];
    const d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    return { x: (q.x - p.x) / d, y: (q.y - p.y) / d };
  };
  const angOf = (i: number) => {
    const tg = tangent(i);
    return -Math.atan2(tg.y, tg.x);
  };
  const view = (): View => {
    const sc = Math.min(cw / 26, 18);
    return { scale: sc, ox: cw * 0.4 - cam.x * sc, oy: ch * 0.55 + cam.y * sc };
  };
  const say = (p: Pt, text: string, color: string) => {
    const s = toScreen(view(), p);
    floatText(s.x, s.y - 34, text, color, 0, 34);
  };

  // 카메라가 레일의 p 비율 자리를 따라가다가, back 만큼 출발점으로 돌아온다
  const follow = (p: number, back: number) => {
    const pt = path[Math.floor(Math.min(1, p) * (path.length - 1))];
    const b = Math.max(0, Math.min(1, back));
    const goal = { x: pt.x + (path[0].x - pt.x) * b, y: pt.y + (path[0].y - pt.y) * b };
    cam = { x: cam.x + (goal.x - cam.x) * 0.25, y: cam.y + (goal.y - cam.y) * 0.25 };
  };

  return new Promise((resolve) => {
    function frame(now: number) {
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)) * speedup;
      last = now;
      modeT += dt;
      let pos: Pt = at(fi);
      let ang = angOf(at(fi).i);
      let v = 0;
      let railProgress = 1;
      let paintProgress = 1;

      if (mode === 'draw') {
        railProgress = Math.min(1, modeT / RAIL_DRAW);
        paintProgress = 0;
        follow(railProgress, 0);
        if (modeT >= RAIL_DRAW) {
          mode = 'paint';
          modeT = 0;
          scratch(PAINT_SEC * 0.8, 0.03);
          hud.hint.innerHTML = '색을 칠하는 중<small>화면을 탭하면 2배 빨리</small>';
        }
      } else if (mode === 'paint') {
        paintProgress = Math.min(1, modeT / (PAINT_SEC * 0.8));
        follow(paintProgress, (modeT - PAINT_SEC * 0.8) / (PAINT_SEC * 0.2));
        if (modeT >= PAINT_SEC) {
          mode = 'run';
          modeT = 0;
          hud.hint.innerHTML = '열차가 달려요<small>화면을 탭하면 2배 빨리</small>';
        }
      } else if (mode === 'run') {
        const before = Math.floor(fi);
        fi += (Math.max(at(fi).v, 1) * dt * PLAY) / STEP;
        // 이번 프레임에 실패 점을 지났으면 거기서 멈춘다
        for (let k = before + 1; k <= Math.min(Math.floor(fi), frames.length - 1); k++) {
          if (failAt.has(k)) {
            fi = k;
            fail = failAt.get(k)!;
            break;
          }
        }
        const cur = at(fi);
        pos = cur;
        v = cur.v;
        ang = angOf(cur.i);
        for (const d of defects)
          if (!d.hit && Math.hypot(d.p.x - pos.x, d.p.y - pos.y) < 1.2) {
            d.hit = true;
            beep(110, 0.12, 'square', 0.1);
            shake(4);
            buzz(20);
          }
        if (fail) {
          mode = 'fail';
          modeT = 0;
          const tg = tangent(fail.frame);
          const fv = Math.max(frames[fail.frame - 1]?.v ?? 0, 1);
          if (fail.outcome === 'fall') fly = { p: pos, v: { x: tg.x * fv, y: tg.y * fv }, ang, spin: 2 };
          else if (fail.outcome === 'derail') fly = { p: pos, v: { x: tg.x * fv, y: tg.y * fv + 5 }, ang, spin: 6 };
          else fly = null;
          say(pos, FAIL_TEXT[fail.outcome], C.bad);
          beep(80, 0.4, 'sawtooth', 0.12);
          shake(9);
          buzz([60, 40, 60]);
        } else if (fi >= frames.length - 1) {
          mode = 'end';
          modeT = 0;
          say(pos, '도착!', C.good);
          beep(660, 0.2);
        }
      } else if (mode === 'fail') {
        if (fly) {
          fly.v.y -= G * dt;
          fly.p = { x: fly.p.x + fly.v.x * dt, y: fly.p.y + fly.v.y * dt };
          fly.ang += fly.spin * dt;
          pos = fly.p;
          ang = fly.ang;
        } else {
          const back = at(Math.max(0, fail!.frame - Math.min(1, modeT) * (2 / STEP))); // 뒤로 조금 굴러 멈춤
          pos = back;
          ang = angOf(back.i);
        }
        if (modeT > FAIL_SEC) {
          mode = 'tow';
          modeT = 0;
          fi = fail!.frame + 1;
          say(at(fi), '견인 중', C.steel);
          scratch(0.3);
        }
      } else if (mode === 'tow') {
        pos = at(fi);
        ang = angOf(at(fi).i);
        v = at(fi).v;
        if (modeT > TOW_SEC) {
          mode = 'run';
          modeT = 0;
          fail = null;
          fly = null;
        }
      } else {
        pos = at(frames.length - 1);
        if (modeT > 0.7) {
          canvas.removeEventListener('pointerdown', tap);
          ro.disconnect();
          return resolve(sim);
        }
      }

      hud.timer.textContent = String(toKmh(v));
      const intro = mode === 'draw' || mode === 'paint';
      if (!intro) cam = { x: cam.x + (pos.x - cam.x) * 0.15, y: cam.y + (pos.y - cam.y) * 0.15 };

      ctx.save();
      applyShake(ctx);
      drawPaper(ctx, cw, ch);
      const vw = view();
      drawGround(ctx, vw, cw, ch);
      const tip = drawRail(ctx, vw, path, color, true, railProgress, paintProgress);
      if (!intro)
        for (const d of defects) {
          const s = toScreen(vw, d.p);
          const r = Math.max(4, vw.scale * 0.35);
          sketchStroke(ctx, [{ x: s.x - r, y: s.y - r }, { x: s.x + r, y: s.y + r }], C.bad, 2);
          sketchStroke(ctx, [{ x: s.x + r, y: s.y - r }, { x: s.x - r, y: s.y + r }], C.bad, 2);
        }
      if (mode === 'tow') ctx.globalAlpha = Math.min(1, modeT / TOW_SEC);
      if (!intro) {
        const s = toScreen(vw, pos);
        drawTrain(ctx, s.x, s.y, ang, color, Math.max(8, vw.scale * 0.9));
      }
      ctx.globalAlpha = 1;
      if (tip) mode === 'paint' ? drawBrush(ctx, tip, color) : drawPencil(ctx, tip);
      drawFloats(ctx, now);
      ctx.restore();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
}
