import { angleAt, beamOf, comboBonus, DROP_FROM, dropAt, lengthAt, partScore, partSpeed, type Beam } from '../core/assembly';
import { DEFECT_BELOW, PERFECT, SECTIONS, type SectionType } from '../core/config';
import { buildCourse, sectionExitH, sectionParts, sectionWidth, type Part, type Pt } from '../core/geometry';
import { C, drawBeam, drawGhost, FONT_DISPLAY, drawGround, drawPaper, drawPencil, drawRail, fitCanvas, fitView, mixColor, toScreen, toWorld, type View } from './draw';
import { applyShake, beep, buzz, clearFloats, drawFloats, floatText, puff, scratch, shake } from './fx';

export type Hud = { timer: HTMLElement; hint: HTMLElement; part: HTMLElement };

// 완벽 콤보는 한 판(구간 3개) 동안 이어진다
let combo = 0;
export const resetCombo = () => {
  combo = 0;
};

// 구간을 다 지으면 화면이 물러나 지금까지 지은 코스를 보여 주고, 새 구간이 연필로 이어 붙는다
export function showCourse(canvas: HTMLCanvasElement, launchH: number, types: SectionType[], ms: number): Promise<void> {
  const { ctx, w, h } = fitCanvas(canvas);
  const { path } = buildCourse(launchH, types);
  const last = types.length - 1;
  const a = path.findIndex((p) => p.section === last);
  const b = a + path.filter((p) => p.section === last).length - 1;
  const old = path.slice(0, a);
  const neu = path.slice(a - 1, b + 1);
  const xs = path.slice(0, b + 1).map((p) => p.x);
  const v = fitView(w, h, { x0: Math.min(...xs), x1: Math.max(...xs), y0: 0, y1: Math.max(...path.map((p) => p.y)) + 2 }, 24);
  scratch(ms * 0.0005);
  const t0 = performance.now();
  return new Promise((resolve) => {
    const frame = (now: number) => {
      const k = Math.min(1, (now - t0) / (ms * 0.5));
      drawPaper(ctx, w, h);
      drawGround(ctx, v, w, h);
      drawRail(ctx, v, old, C.ghost, true);
      const tip = drawRail(ctx, v, neu, C.accent, true, k, k);
      if (tip) drawPencil(ctx, tip);
      if (now - t0 < ms) requestAnimationFrame(frame);
      else resolve();
    };
    requestAnimationFrame(frame);
  });
}

// 처음 하는 사람: 첫 부품에서만 "지금!" 을 알려 준다
const TUT_KEY = 'coaster:tutorial';
const tutorialDone = () => {
  try {
    return localStorage.getItem(TUT_KEY) === '1';
  } catch {
    return true;
  }
};
const finishTutorial = () => {
  try {
    localStorage.setItem(TUT_KEY, '1');
  } catch {
    // 다음에도 안내가 나와도 괜찮다
  }
};

// 세계 좌표로 저장한 막대 (화면 크기가 바뀌어도 제자리)
type WorldBeam = { c: Pt; len: number; ang: number; score: number; drawT: number };

const INTRO_EACH = 0.15; // 목표 점선이 차례로 그려지는 간격(초)
const INTRO_DRAW = 0.35; // 점선 하나 그리는 시간(초)
const BEAM_DRAW = 250; // 고정한 막대가 그어지는 시간(ms)

const TH = 9; // 막대 두께 px
const BOTTOM = 24; // 아래 여유 px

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
    view = fitView(cw, ch - BOTTOM, box, 28);
  };
  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(canvas.parentElement!);

  const placed: WorldBeam[] = [];
  let idx = 0;
  // 부품마다: 길이(누르기) → 방향(탭) → 떨어뜨리기(탭해서 그 자리에 고정)
  let phase: 'len' | 'ang' | 'drop' | 'wait' = 'len';
  let cur: Beam | null = null;
  let holding: number | null = null; // 누르고 있는 손가락 id
  let ignoreUpId: number | null = null; // 각도를 고정한 손가락의 pointerup 만 무시
  let holdT = 0;
  let phaseT = 0;
  let swingPhi = 0;
  let dropT = 0;
  let dropY0 = 0;
  let timeLeft = spec.seconds;
  let last = performance.now();
  let raf = 0;
  let done = false;
  const introT = performance.now();
  let tutorial = !tutorialDone();
  clearFloats();
  scratch(0.6);

  const target = (i: number): Beam => beamOf(toScreen(view, parts[i].a), toScreen(view, parts[i].b));

  const setHint = () => {
    const next = idx + 1 < parts.length ? ' · 다음 부품 있음' : ' · 마지막 부품';
    hud.part.textContent = `${spec.name} ${Math.min(idx + 1, parts.length)}/${parts.length}`;
    hud.hint.innerHTML =
      (phase === 'len'
        ? '<b>누르고 있으면</b> 길어져요. 점선 길이에서 떼세요'
        : phase === 'ang'
          ? '흔들리는 부품을 <b>탭해서</b> 방향을 맞추세요'
          : '떨어지는 부품을 <b>탭해서</b> 점선 자리에 세우세요') + `<small>${spec.name}${next}</small>`;
  };

  return new Promise((resolve) => {
    const nextPart = () => {
      if (idx >= parts.length) return finish();
      const t = target(idx);
      // 정답 x 에, 정답보다 DROP_FROM 위에서 시작 (화면 위로 나가지 않게)
      cur = { cx: t.cx, cy: Math.max(16, t.cy - DROP_FROM), len: lengthAt(t.len, 0, 1), ang: 0 };
      phase = 'len';
      holding = null;
      setHint();
    };

    function finish() {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      resolve(placed.map((p) => p.score));
    }

    function fix() {
      const t = target(idx);
      const sc = partScore(cur!, t, spec.tolerance);
      const good = sc.total >= PERFECT;
      if (!good && combo >= 3) floatText(cur!.cx, cur!.cy - 46, `콤보 끝 ×${combo}`, C.steel, 150, 18);
      combo = good ? combo + 1 : 0;
      const bonus = comboBonus(combo);
      const score = Math.min(100, sc.total + bonus);
      placed.push({ c: toWorld(view, { x: cur!.cx, y: cur!.cy }), len: cur!.len / view.scale, ang: -cur!.ang, score, drawT: performance.now() });
      scratch(0.25);
      const word = good ? '완벽!' : sc.total >= 75 ? '좋아!' : sc.total >= DEFECT_BELOW ? '아깝다' : '';
      floatText(cur!.cx, cur!.cy - 18, `${word} ${score}`.trim(), good ? C.good : sc.total < DEFECT_BELOW ? C.bad : sc.total >= 75 ? C.ink : C.steel, 0, good ? 28 : 22);
      if (bonus) floatText(cur!.cx, cur!.cy - 46, `콤보 ×${combo} +${bonus}`, C.accent, 150, 20);
      hud.hint.innerHTML = `위치 ${sc.pos} · 길이 ${sc.len} · 각도 ${sc.ang}`;
      // 부품 양 끝에서 먼지
      for (const s of [-1, 1]) puff(cur!.cx + (Math.cos(cur!.ang) * cur!.len * s) / 2, cur!.cy + (Math.sin(cur!.ang) * cur!.len * s) / 2);
      beep(220 + sc.total * 6, 0.1);
      if (good) setTimeout(() => beep(660 + combo * 60, 0.12, 'sine', 0.12), 90);
      if (tutorial) {
        tutorial = false;
        finishTutorial();
      }
      if (sc.total < DEFECT_BELOW) {
        shake(7);
        floatText(cur!.cx, cur!.cy + 16, '삐걱! 느려져요', C.bad, 120);
        buzz([30, 40, 30]);
        beep(90, 0.25, 'sawtooth', 0.08);
      } else buzz(15);
      idx++;
      cur = null;
      phase = 'wait';
      setTimeout(() => !done && nextPart(), idx >= parts.length ? 600 : 400);
    }

    function down(e: PointerEvent) {
      if (!cur || holding !== null) return; // 두 번째 손가락은 무시
      if (phase === 'ang') {
        ignoreUpId = e.pointerId;
        phase = 'drop';
        dropT = performance.now();
        dropY0 = cur.cy;
        beep(390, 0.05);
        setHint();
        return;
      }
      if (phase === 'drop') {
        ignoreUpId = e.pointerId;
        fix();
        return;
      }
      if (phase !== 'len') return;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // 이미 뗀 손가락이면 잡지 못함, 그대로 진행
      }
      holding = e.pointerId;
      holdT = performance.now();
    }
    function up(e: PointerEvent) {
      if (ignoreUpId === e.pointerId) {
        ignoreUpId = null;
        return;
      }
      if (holding !== e.pointerId) return;
      holding = null;
      if (phase === 'len') {
        phase = 'ang';
        phaseT = performance.now();
        swingPhi = (1 + Math.random() * 1.2) * (Math.random() < 0.5 ? -1 : 1);
        beep(390, 0.05);
      }
      setHint();
    }
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);

    let lastSec = 0;
    function frame(now: number) {
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); // 탭을 숨겼다 돌아와도 크게 안 줄게
      last = now;
      timeLeft = Math.max(0, timeLeft - dt);
      if (timeLeft < 5 && Math.ceil(timeLeft) !== lastSec) beep(Math.ceil(timeLeft) <= 3 ? 1250 : 1000, 0.03, 'square', 0.05);
      lastSec = Math.ceil(timeLeft);
      hud.timer.textContent = timeLeft.toFixed(1);
      hud.timer.classList.toggle('low', timeLeft < 5);
      if (timeLeft <= 0) {
        hud.hint.innerHTML = '<b>시간 끝</b>';
        return finish();
      }
      const speed = partSpeed(type, idx);
      if (cur && phase === 'len' && holding !== null) cur.len = lengthAt(target(idx).len, (now - holdT) / 1000, speed);
      if (cur && phase === 'ang') cur.ang = angleAt(target(idx).ang, (now - phaseT) / 1000, speed, swingPhi);
      if (cur && phase === 'drop') {
        cur.cy = dropAt(dropY0, (now - dropT) / 1000, speed);
        if (cur.cy > ch + 10) fix(); // 끝까지 놓치면 화면 아래에서 고정(위치 0점)
      }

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
        drawBeam(ctx, cur, C.steel, TH, 1 + idx);
        ctx.fillStyle = C.accent;
        ctx.beginPath();
        ctx.arc(cur.cx, cur.cy, 3.4, 0, 7);
        ctx.fill();
      }
      if (tip) drawPencil(ctx, tip);
      if (tutorial && cur && phase !== 'wait') {
        const t = target(idx);
        let da = (cur.ang - t.ang) % Math.PI;
        if (da > Math.PI / 2) da -= Math.PI;
        if (da < -Math.PI / 2) da += Math.PI;
        const say =
          phase === 'len'
            ? holding === null
              ? '화면을 꾹 누르고 있어요'
              : Math.abs(cur.len - t.len) < t.len * 0.08
                ? '지금 떼요!'
                : '점선 길이까지…'
            : phase === 'ang'
              ? Math.abs(da) < 0.1
                ? '지금 탭!'
                : '점선과 같은 방향일 때…'
              : Math.abs(cur.cy - t.cy) < 12
                ? '지금 탭!'
                : '점선 자리에 올 때…';
        const go = say.startsWith('지금');
        ctx.strokeStyle = go ? C.accent : C.ink;
        ctx.lineWidth = go ? 4 : 2;
        ctx.beginPath();
        ctx.arc(cur.cx, cur.cy, 22 + 6 * Math.sin(now / 140), 0, 7);
        ctx.stroke();
        ctx.font = `700 ${go ? 34 : 26}px ${FONT_DISPLAY}`;
        ctx.textAlign = 'center';
        ctx.fillStyle = go ? C.accent : C.ink;
        ctx.fillText(say, cw / 2, 44);
      }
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
