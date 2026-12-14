import { angleAt, beamOf, lengthAt, partScore, partSpeed, type Beam } from '../core/assembly';
import { DEFECT_BELOW, PERFECT, SECTIONS, type SectionType } from '../core/config';
import { sectionExitH, sectionParts, sectionWidth, type Part, type Pt } from '../core/geometry';
import { C, drawBeam, drawGhost, drawGround, drawPaper, drawPencil, drawRail, fitCanvas, fitView, mixColor, sketchStroke, toScreen, toWorld, type View } from './draw';
import { applyShake, beep, buzz, clearFloats, drawFloats, floatText, scratch, shake } from './fx';
import { wobblePath } from './sketch';

export type Hud = { timer: HTMLElement; hint: HTMLElement; part: HTMLElement };

// 세계 좌표로 저장한 막대 (화면 크기가 바뀌어도 제자리)
type WorldBeam = { c: Pt; len: number; ang: number; score: number; drawT: number };

const INTRO_EACH = 0.15; // 목표 점선이 차례로 그려지는 간격(초)
const INTRO_DRAW = 0.35; // 점선 하나 그리는 시간(초)
const BEAM_DRAW = 250; // 고정한 막대가 그어지는 시간(ms)

const TH = 9; // 막대 두께 px
const TRAY = 70; // 아래 부품 받침 높이 px
const LIFT = 50; // 끌 때 손가락보다 위

const toPx = (v: View, b: WorldBeam): Beam => {
  const c = toScreen(v, b.c);
  return { cx: c.x, cy: c.y, len: b.len * v.scale, ang: -b.ang };
};

// 고른 구간을 부품으로 짓는다. 시간이 끝나면 그때까지의 점수만 돌려준다
export function runBuild(canvas: HTMLCanvasElement, hud: Hud, type: SectionType, x0: number, h: number, prev: Part[]): Promise<number[]> {
  const spec = SECTIONS[type];
  const parts = sectionParts(type, x0, h);
  const w = sectionWidth(type);
  const ys = parts.flatMap((p) => [p.a.y, p.b.y]);
  const box = { x0: x0 - 3, x1: x0 + w + 3, y0: Math.min(...ys) - 3, y1: Math.max(...ys) + 3 };

  let ctx: CanvasRenderingContext2D;
  let cw = 0;
  let ch = 0;
  let view: View;
  const fit = () => {
    ({ ctx, w: cw, h: ch } = fitCanvas(canvas));
    view = fitView(cw, ch - TRAY, box, 28);
  };
  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(canvas.parentElement!);

  const placed: WorldBeam[] = [];
  let idx = 0;
  let phase: 'drag' | 'len' | 'ang' | 'wait' = 'drag';
  let cur: Beam | null = null;
  let holding: number | null = null; // 누르고 있는 손가락 id
  let ignoreUpId: number | null = null; // 각도를 고정한 손가락의 pointerup 만 무시
  let holdT = 0;
  let phaseT = 0;
  let swingPhi = 0;
  let timeLeft = spec.seconds;
  let last = performance.now();
  let raf = 0;
  let done = false;
  const introT = performance.now();
  clearFloats();
  scratch(0.6);

  const target = (i: number): Beam => beamOf(toScreen(view, parts[i].a), toScreen(view, parts[i].b));

  const setHint = () => {
    const next = idx + 1 < parts.length ? ' · 다음 부품 있음' : ' · 마지막 부품';
    hud.part.textContent = `${spec.name} ${Math.min(idx + 1, parts.length)}/${parts.length}`;
    hud.hint.innerHTML =
      (phase === 'drag'
        ? '끌어서 <b>주황 점선 자리</b>에 놓으세요'
        : phase === 'len'
          ? '<b>누르고 있으면</b> 길어져요. 점선 길이에서 떼세요'
          : '흔들리는 부품을 <b>탭해서</b> 각도를 고정하세요') + `<small>${spec.name}${next}</small>`;
  };

  return new Promise((resolve) => {
    const nextPart = () => {
      if (idx >= parts.length) return finish();
      const t = target(idx);
      cur = { cx: cw / 2, cy: ch - TRAY / 2, len: Math.min(56, t.len * 0.5), ang: 0 };
      phase = 'drag';
      holding = null;
      setHint();
    };

    function finish() {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      resolve(placed.map((p) => p.score));
    }

    function fix() {
      const t = target(idx);
      const sc = partScore(cur!, t, spec.tolerance);
      placed.push({ c: toWorld(view, { x: cur!.cx, y: cur!.cy }), len: cur!.len / view.scale, ang: -cur!.ang, score: sc.total, drawT: performance.now() });
      scratch(0.25);
      const good = sc.total >= PERFECT;
      floatText(cur!.cx, cur!.cy - 18, good ? `완벽 ${sc.total}` : `${sc.total}`, good ? C.good : sc.total < DEFECT_BELOW ? C.bad : C.ink);
      hud.hint.innerHTML = `위치 ${sc.pos} · 길이 ${sc.len} · 각도 ${sc.ang}`;
      beep(220 + sc.total * 6, 0.1);
      if (sc.total < DEFECT_BELOW) {
        shake(7);
        floatText(cur!.cx, cur!.cy + 16, '삐걱!', C.bad, 120);
        buzz([30, 40, 30]);
        beep(90, 0.25, 'sawtooth', 0.08);
      } else buzz(15);
      idx++;
      cur = null;
      phase = 'wait';
      setTimeout(() => !done && nextPart(), idx >= parts.length ? 600 : 400);
    }

    const pt = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    function down(e: PointerEvent) {
      if (!cur || holding !== null) return; // 두 번째 손가락은 무시
      if (phase === 'ang') {
        ignoreUpId = e.pointerId;
        fix();
        return;
      }
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // 이미 뗀 손가락이면 잡지 못함, 그대로 진행
      }
      holding = e.pointerId;
      if (phase === 'drag') {
        const p = pt(e);
        cur.cx = p.x;
        cur.cy = p.y - LIFT;
      } else holdT = performance.now();
    }
    function move(e: PointerEvent) {
      if (phase !== 'drag' || holding !== e.pointerId || !cur) return;
      const p = pt(e);
      cur.cx = Math.max(0, Math.min(cw, p.x));
      cur.cy = Math.max(0, Math.min(ch, p.y - LIFT));
    }
    function up(e: PointerEvent) {
      if (ignoreUpId === e.pointerId) {
        ignoreUpId = null;
        return;
      }
      if (holding !== e.pointerId) return;
      holding = null;
      if (phase === 'drag') {
        phase = 'len';
        beep(330, 0.05);
      } else if (phase === 'len') {
        phase = 'ang';
        phaseT = performance.now();
        swingPhi = (1 + Math.random() * 1.2) * (Math.random() < 0.5 ? -1 : 1);
        beep(390, 0.05);
      }
      setHint();
    }
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);

    function frame(now: number) {
      const dt = Math.min(0.1, (now - last) / 1000); // 탭을 숨겼다 돌아와도 크게 안 줄게
      last = now;
      timeLeft = Math.max(0, timeLeft - dt);
      hud.timer.textContent = timeLeft.toFixed(1);
      hud.timer.classList.toggle('low', timeLeft < 5);
      if (timeLeft <= 0) {
        hud.hint.innerHTML = '<b>시간 끝</b>';
        return finish();
      }
      const speed = partSpeed(type, idx);
      if (cur && phase === 'len' && holding !== null) cur.len = lengthAt(target(idx).len, (now - holdT) / 1000, speed);
      if (cur && phase === 'ang') cur.ang = angleAt(target(idx).ang, (now - phaseT) / 1000, speed, swingPhi);

      ctx.save();
      applyShake(ctx);
      drawPaper(ctx, cw, ch);
      drawGround(ctx, view, cw, ch);
      // 앞 구간과 들어오고 나가는 레일
      drawRail(ctx, view, [{ x: x0 - 30, y: h }, { x: x0, y: h }], C.ghost, false);
      drawRail(ctx, view, [{ x: x0 + w, y: sectionExitH(type, h) }, { x: x0 + w + 30, y: sectionExitH(type, h) }], C.ghost, false);
      prev.forEach((p, i) => drawBeam(ctx, beamOf(toScreen(view, p.a), toScreen(view, p.b)), C.ghost, TH * 0.7, 50 + i));
      // 목표 점선이 연필로 차례로 그려진다
      const introSec = (now - introT) / 1000;
      let tip: Pt | null = null;
      parts.forEach((_, i) => {
        const pr = Math.max(0, Math.min(1, (introSec - i * INTRO_EACH) / INTRO_DRAW));
        const isCur = i === idx && phase !== 'wait';
        tip = drawGhost(ctx, target(i), isCur ? C.accent : C.ghost, TH, isCur ? 2.2 : 1.2, isCur ? [6, 5] : [4, 4], 20 + i, pr) ?? tip;
      });
      placed.forEach((p, i) => {
        const pr = Math.min(1, (now - p.drawT) / BEAM_DRAW);
        tip = drawBeam(ctx, toPx(view, p), mixColor(C.steel, C.bad, Math.min(1, ((100 - p.score) / 100) * 1.6)), TH, 1 + i, pr) ?? tip;
      });
      if (cur) {
        const t = target(idx);
        ctx.fillStyle = C.accent;
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.arc(t.cx + (Math.cos(t.ang) * t.len * s) / 2, t.cy + (Math.sin(t.ang) * t.len * s) / 2, 3.2, 0, 7);
          ctx.fill();
        }
        if (phase === 'drag' && holding === null) {
          const [x1, y1, x2, y2] = [cw / 2 - 80, ch - TRAY + 6, cw / 2 + 80, ch - 8];
          ctx.fillStyle = C.paper;
          ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
          sketchStroke(ctx, wobblePath([{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 }, { x: x1, y: y1 }], 3, 1.2, 6, 20), C.steel, 1.4);
        }
        drawBeam(ctx, cur, C.steel, TH, 1 + idx);
        if (phase !== 'drag') {
          ctx.fillStyle = C.accent;
          ctx.beginPath();
          ctx.arc(cur.cx, cur.cy, 3.4, 0, 7);
          ctx.fill();
        }
      }
      if (tip) drawPencil(ctx, tip);
      drawFloats(ctx, now);
      ctx.restore();
      raf = requestAnimationFrame(frame);
    }
    // 개발 모드에서만: 확인 스크립트가 목표와 지금 부품을 읽는다
    if (import.meta.env.DEV) (window as unknown as { __build: unknown }).__build = { target: () => cur && target(idx), cur: () => cur, phase: () => phase, idx: () => idx };
    nextPart();
    raf = requestAnimationFrame(frame);
  });
}
