import { DEFECT_BELOW, G, START_H } from '../core/config';
import { buildCourse, sectionExitH, sectionParts, type Pt } from '../core/geometry';
import { simulate, toKmh, type RideFail, type RideResult } from '../core/physics';
import { bestRgb, type Round } from '../core/round';
import type { SkinId } from '../core/extras';
import { GUESTS, type GuestId, type ItemId } from '../core/park';
import { drawPark, drawTeeth } from './park-art';
import type { Hud } from './build';
import { C, drawGround, drawPaper, drawBrush, drawPencil, drawRail, drawTrain, fitCanvas, rgbCss, sketchStroke, toScreen, toWorld, type View } from './draw';
import { rideEvents } from './events';
import { applyShake, beep, buzz, clearFloats, drawFloats, floatText, reduceMotion, rumble, scratch, shake } from './fx';
import { clearConfetti, drawBird, drawBurst, drawChute, drawConfetti, drawHat, drawPerson, drawRiders, drawFar, drawProps, drawShadow, drawSky, drawSparks, drawStation, drawSpeedLines, clearSparks, spawnConfetti, spawnFirework, spawnSparks, spawnStars, type Mood, type Theme } from './scene';

const STEP = 0.25;
const RAIL_DRAW = 1.8; // 연필로 빈 레일을 그리는 시간(초)
const PAINT_SEC = 2.4; // 붓으로 칠하는 시간: 앞 80% 동안 칠하고, 뒤 20% 동안 카메라가 출발점으로
const PLAY = 0.6; // 달리기 재생 배속: 실제 시간 그대로는 너무 후딱 지나간다(사용자)
const SLOW = 0.9; // 급강하·360도 꼭대기 느린 화면 길이(초)
const SLOW_RATE = 0.3;
const FAIL_SEC = 1.6; // 실패 연출 (낙하산·밀기가 보이게)
const TOW_SEC = 1.3; // 견인 연출: 크레인이 열차를 다음 구간 앞에 내려놓는다
const CRANE_H = 10; // 크레인이 열차를 들고 내려오기 시작하는 높이(m)
const END_SEC = 3.2; // 도착 꽃가루·폭죽, 손님이 내려 걸어 나감
const GET_OFF = 0.6; // 멈추고 손님이 내리기 시작할 때(초)
const DEPART = 1; // 출발역에서 서 있다가 떠나는 시간(초)
const CARS = 3; // 열차 칸 수
const PERSON_H = 1.7; // 사람 키(m)

export type RideShow = RideResult & { photo: string | null };

const FAIL_TEXT = { stall: '멈췄어요', fall: '떨어졌어요!', derail: '탈선!' } as const;

// 레일을 연필로 그리고 열차를 달린다. 실패한 구간은 연출 뒤 견인해서 다음 구간에서 이어 달린다
export function runRide(canvas: HTMLCanvasElement, round: Round, hud: Hud, { skin = 'plain', theme = 'day', guest = null, park = [] }: { skin?: SkinId; theme?: Theme; guest?: { id: GuestId; seat: number } | null; park?: ItemId[] } = {}): Promise<RideShow> {
  const types = round.built.map((s) => s.type);
  const sim = simulate(round.launchH, round.built);
  const { path, sectionStart, stationX } = buildCourse(round.launchH, types);
  const ev = rideEvents(sim, types);
  const photoMood: Mood = sim.fails.length ? 'scared' : 'cheer';
  const color = rgbCss(bestRgb(round));
  // 도착역에서는 브레이크로 서서히 선다 (보여 주기만, 점수는 sim 그대로)
  const brakeAt = sim.frames.findIndex((f) => f.x > stationX);
  const endX = path[path.length - 1].x;
  const vIn = sim.frames[brakeAt - 1].v;
  const frames = sim.frames.map((f, i) => (i >= brakeAt ? { ...f, v: vIn * Math.sqrt((endX - f.x) / (endX - stationX)) } : f));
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

  // 구경꾼(땅 위)과 새(레일 위)
  const railY = (x: number) => Math.max(0, ...path.filter((p) => Math.abs(p.x - x) < 0.3).map((p) => p.y));
  const crowd: { x: number; faint: boolean; look: number }[] = [];
  for (let x = 6; x < endX - 2; x += 8) crowd.push({ x, faint: false, look: crowd.length * 3 + 1 });
  const birds: { x: number; y: number; fly: number }[] = [];
  for (let x = 12; x < endX - 4; x += 21) birds.push({ x, y: railY(x) + 3.5, fly: -1 });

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
  let skip = false; // 그리기·칠하기 건너뛰기
  let last = performance.now();
  let fail: RideFail | null = null;
  let fly: { p: Pt; v: Pt; ang: number; spin: number } | null = null;
  let ridersOn = true;
  let hatOn = true;
  let hat: { p: Pt; v: Pt; a: number } | null = null;
  let teeth: { p: Pt; v: Pt; a: number } | null = null;
  const guestInfo = guest && GUESTS.find((g) => g.id === guest.id)!;
  let guestDrop = false;
  let guestLoop = false;
  const chutes: { p: Pt; v: Pt; t: number }[] = [];
  let burst: Pt | null = null;
  let pushAt: number | null = null;
  let heave = false;
  let slow = 0;
  let zoom = 1;
  let clock = 0;
  let lastWhoosh = -9;
  let flash = 0;
  let snap = false;
  let photo: string | null = null;
  clearFloats();
  clearConfetti();
  clearSparks();
  let fireworks = 0;
  let clack = false;
  let spin = 0;
  const towAt = frames.flatMap((f, i) => (f.tow ? [i] : []));
  // 출발점 뒤로 레일을 평평하게 늘여 둔다: 뒤 칸들이 출발역 바닥판 위에 서게
  const t0 = { x: 1, y: 0 };
  const lead: Pt[] = Array.from({ length: 41 }, (_, i) => ({ x: frames[0].x - t0.x * (10 - i * 0.25), y: frames[0].y - t0.y * (10 - i * 0.25) }));
  scratch(RAIL_DRAW, 0.06);
  hud.part.textContent = '시운전';
  hud.hint.innerHTML = '레일을 그리는 중<small>화면을 탭하면 건너뛰기</small>';
  const tap = () => {
    if (mode === 'draw' || mode === 'paint') skip = true;
    else {
      speedup = speedup === 1 ? 2 : 1;
      hud.part.textContent = speedup === 2 ? '시운전 ×2' : '시운전';
      beep(speedup === 2 ? 880 : 660, 0.05);
    }
  };
  canvas.addEventListener('pointerdown', tap);
  const rum = rumble();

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
    const sc = Math.min(cw / 26, 18) * zoom;
    return { scale: sc, ox: cw * 0.4 - cam.x * sc, oy: ch * 0.42 + cam.y * sc }; // 열차를 조금 위에 두어 땅(구경꾼)이 더 보이게
  };
  const say = (p: Pt, text: string, color: string, dy = -34, size = 34) => {
    const s = toScreen(view(), p);
    floatText(s.x, s.y + dy, text, color, 0, size);
  };
  const moodAt = (i: number): Mood => {
    const a = frames[i];
    const b = frames[i + 1];
    if (types[a.section] === 'loop') return 'cheer';
    return b && !b.tow && b.y < a.y - 0.05 && a.v > 5 ? 'scream' : 'calm';
  };
  // 프레임 k 를 지날 때 일어나는 장면
  const trigger = (k: number) => {
    const p = frames[k];
    if (ev.drops.includes(k) && ridersOn && guestInfo && !guestDrop) {
      guestDrop = true;
      say(p, guestInfo.drop, C.good, -74, 28);
      if (guestInfo.id === 'grandma') teeth = { p: { x: p.x, y: p.y + 2 }, v: { x: -3, y: 6 }, a: 0 };
    }
    if (ev.loopTops.includes(k) && ridersOn && guestInfo && !guestLoop) {
      guestLoop = true;
      say(p, guestInfo.loop, C.good, -74, 28);
    }
    if (ev.drops.includes(k)) {
      slow = SLOW;
      buzz(40);
      if (ridersOn) {
        say(p, '꺄아악!', C.accent);
        beep(880, 0.35, 'sawtooth', 0.04);
      }
      if (hatOn && ridersOn) {
        hatOn = false;
        hat = { p: { x: p.x, y: p.y + 2 }, v: { x: -2, y: 5 }, a: 0 };
      }
    }
    if (ev.loopTops.includes(k)) {
      slow = SLOW;
      buzz(40);
      say(p, '우와아~', C.accent);
      const s = toScreen(view(), p);
      spawnStars(s.x, s.y);
      const fan = crowd.reduce((a, b) => (Math.abs(b.x - p.x) < Math.abs(a.x - p.x) ? b : a));
      if (!fan.faint) {
        fan.faint = true;
        say({ x: fan.x, y: PERSON_H }, '털썩', C.steel, -20, 24);
      }
    }
    if (k === ev.photo) snap = true;
    if (k === brakeAt) {
      say(p, '끼이익', C.steel, -40, 26);
      beep(1500, 0.5, 'sawtooth', 0.02);
      buzz([20, 30, 20, 30, 20]);
    }
  };
  // 기념사진: 열차 둘레를 4:3 으로 잘라 낸다
  const capture = (c: Pt): string | null => {
    const W = Math.min(180, cw);
    const H = Math.min(135, ch);
    const sx = Math.max(0, Math.min(cw - W, c.x - W / 2));
    const sy = Math.max(0, Math.min(ch - H, c.y - H * 0.55));
    const d = canvas.width / cw;
    const off = document.createElement('canvas');
    off.width = 480;
    off.height = 360;
    try {
      off.getContext('2d')!.drawImage(canvas, sx * d, sy * d, W * d, H * d, 0, 0, 480, 360);
      return off.toDataURL('image/jpeg', 0.85);
    } catch {
      return null;
    }
  };

  // 카메라가 레일의 p 비율 자리를 따라가다가, back 만큼 출발점으로 돌아온다
  const follow = (p: number, back: number) => {
    const pt = path[Math.floor(Math.min(1, p) * (path.length - 1))];
    const b = Math.max(0, Math.min(1, back));
    const goal = { x: pt.x + (path[0].x - pt.x) * b, y: pt.y + (path[0].y - pt.y) * b };
    cam = { x: cam.x + (goal.x - cam.x) * 0.25, y: cam.y + (goal.y - cam.y) * 0.25 };
  };

  return new Promise((resolve) => {
    if (import.meta.env.DEV) (window as unknown as { __ride: unknown }).__ride = { mode: () => mode, modeT: () => modeT, zoom: () => zoom };
    function frame(now: number) {
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)) * speedup;
      last = now;
      modeT += dt;
      clock += dt;
      slow = Math.max(0, slow - dt);
      zoom += ((slow > 0 ? 1.5 : 1) - zoom) * 0.12;
      let pos: Pt = at(fi);
      let ang = angOf(at(fi).i);
      let v = 0;
      let railProgress = 1;
      let paintProgress = 1;

      if (skip) {
        skip = false;
        mode = 'paint';
        modeT = PAINT_SEC;
        cam = { x: path[0].x, y: path[0].y };
      }
      if (mode === 'draw') {
        railProgress = Math.min(1, modeT / RAIL_DRAW);
        paintProgress = 0;
        follow(railProgress, 0);
        if (modeT >= RAIL_DRAW) {
          mode = 'paint';
          modeT = 0;
          scratch(PAINT_SEC * 0.8, 0.03);
          hud.hint.innerHTML = '색을 칠하는 중<small>화면을 탭하면 건너뛰기</small>';
        }
      } else if (mode === 'paint') {
        paintProgress = Math.min(1, modeT / (PAINT_SEC * 0.8));
        follow(paintProgress, (modeT - PAINT_SEC * 0.8) / (PAINT_SEC * 0.2));
        if (modeT >= PAINT_SEC) {
          mode = 'run';
          modeT = -DEPART;
          hud.hint.innerHTML = '열차가 달려요<small>화면을 탭하면 2배 빨리</small>';
          say(frames[0], '출발!', C.accent, -110);
          beep(1320, 0.08, 'triangle', 0.08);
          setTimeout(() => beep(1320, 0.08, 'triangle', 0.08), 180);
          if (guestInfo) say(frames[0], `특별 손님 ${guestInfo.name} 탑승!`, C.good, -150, 26);
        }
      } else if (mode === 'run') {
        const before = Math.floor(fi);
        if (modeT >= 0) fi += (Math.max(at(fi).v, 1) * dt * PLAY * (slow > 0 ? SLOW_RATE : 1)) / STEP;
        // 이번 프레임에 지난 장면을 일으키고, 실패 점을 지났으면 거기서 멈춘다
        for (let k = before + 1; k <= Math.min(Math.floor(fi), frames.length - 1); k++) {
          trigger(k);
          if (failAt.has(k)) {
            fi = k;
            fail = failAt.get(k)!;
            break;
          }
        }
        if (modeT > -DEPART / 2 && !clack) {
          clack = true;
          say(frames[0], '철컥', C.steel, -60, 22);
          beep(180, 0.06, 'square', 0.1);
        }
        const cur = at(fi);
        pos = cur;
        v = modeT < 0 ? 0 : cur.v;
        ang = angOf(cur.i);
        if (v >= 14 && slow === 0 && clock - lastWhoosh > 2) {
          lastWhoosh = clock;
          say(pos, '슈우웅', C.steel, 48, 26);
        }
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
          ridersOn = false;
          hatOn = false;
          if (fail.outcome !== 'stall') {
            burst = pos;
            for (let j = -1; j <= 1; j++) chutes.push({ p: { x: pos.x + j * 0.6, y: pos.y + 0.8 }, v: { x: j * 1.5 + Math.random() - 0.5, y: 6 + Math.random() * 2 }, t: 0 });
          }
          say(pos, FAIL_TEXT[fail.outcome], C.bad);
          beep(80, 0.4, 'sawtooth', 0.12);
          shake(9);
          buzz([60, 40, 60]);
        } else if (fi >= frames.length - 1) {
          mode = 'end';
          modeT = 0;
          say(pos, '도착!', C.good, -110);
          const s = toScreen(view(), pos);
          spawnConfetti(s.x, s.y);
          if (!photo) snap = true;
          beep(660, 0.2);
          setTimeout(() => beep(880, 0.25), 150);
        }
      } else if (mode === 'fail') {
        if (fly) {
          fly.v.y -= G * dt;
          fly.p = { x: fly.p.x + fly.v.x * dt, y: fly.p.y + fly.v.y * dt };
          fly.ang += fly.spin * dt;
          pos = fly.p;
          ang = fly.ang;
        } else {
          pushAt = Math.max(0, fail!.frame - Math.min(1, modeT) * (2 / STEP)); // 뒤로 조금 굴러 멈춤
          const back = at(pushAt);
          pos = back;
          ang = angOf(back.i);
          if (modeT > 0.35 && !heave) {
            heave = true;
            say(back, '영차 영차', C.steel, -40, 26);
          }
        }
        if (modeT > FAIL_SEC) {
          mode = 'tow';
          modeT = 0;
          fi = fail!.frame + 1;
          say(at(fi), '크레인 출동!', C.steel, -110);
          scratch(0.3);
          ridersOn = !chutes.length; // 낙하산으로 내린 손님은 돌아오지 않는다
          burst = null;
          pushAt = null;
          heave = false;
        }
      } else if (mode === 'tow') {
        pos = at(fi);
        ang = angOf(at(fi).i + 1); // 견인 점의 기울기는 실패한 곳을 따라가서, 다음 점 기울기로 매단다
        v = at(fi).v;
        if (modeT > TOW_SEC) {
          mode = 'run';
          modeT = 0;
          fail = null;
          fly = null;
          beep(120, 0.12, 'square', 0.08);
          shake(3);
        }
      } else {
        pos = at(frames.length - 1);
        while (fireworks < 3 && modeT > fireworks * 0.4) {
          spawnFirework(cw * (0.25 + 0.25 * fireworks), ch * (0.16 + 0.08 * (fireworks % 2)));
          beep(300 + fireworks * 120, 0.12, 'triangle', 0.08);
          fireworks++;
        }
        if (modeT > END_SEC) {
          rum.stop();
          canvas.removeEventListener('pointerdown', tap);
          ro.disconnect();
          return resolve({ ...sim, photo });
        }
      }

      hud.timer.textContent = String(toKmh(v));
      rum.set(mode === 'run' || mode === 'tow' ? v : 0);
      const intro = mode === 'draw' || mode === 'paint';
      for (const c of chutes) {
        c.t += dt;
        if (c.p.y <= 0) continue;
        c.v.y = c.t < 0.5 ? c.v.y - G * dt : Math.max(c.v.y - G * dt, -1.5);
        c.v.x *= 1 - dt;
        c.p = { x: c.p.x + c.v.x * dt, y: Math.max(0, c.p.y + c.v.y * dt) };
      }
      if (hat) {
        hat.v.y -= G * 0.4 * dt;
        hat.p = { x: hat.p.x + hat.v.x * dt, y: hat.p.y + hat.v.y * dt };
        hat.a += 6 * dt;
        if (hat.p.y < -5) hat = null;
      }
      if (teeth) {
        teeth.v.y -= G * 0.5 * dt;
        teeth.p = { x: teeth.p.x + teeth.v.x * dt, y: teeth.p.y + teeth.v.y * dt };
        teeth.a += 9 * dt;
        if (teeth.p.y < -5) teeth = null;
      }
      for (const b of birds) {
        if (b.fly < 0 && !intro && Math.hypot(b.x - pos.x, b.y - pos.y) < 6) b.fly = 0;
        if (b.fly >= 0) b.fly += dt;
      }
      if (!intro) cam = { x: cam.x + (pos.x - cam.x) * 0.15, y: cam.y + (pos.y - cam.y) * 0.15 };

      ctx.save();
      applyShake(ctx);
      drawPaper(ctx, cw, ch);
      const vw = view();
      drawSky(ctx, vw, cw, ch, clock, theme);
      drawFar(ctx, vw, cw, clock);
      drawGround(ctx, vw, cw, ch);
      drawProps(ctx, vw, cw, -8, endX + 8, clock, theme === 'night');
      drawPark(ctx, vw, cw, park, clock);
      const size = Math.max(10, vw.scale * 1.2);
      // 칸 위치: 레일을 따라 뒤로 gapF 프레임씩. 떨어져 날아가는 중이거나 사이에 견인이 끼면 앞칸에 붙여 일렬로
      const gapPx = size * 2.95;
      const gapF = gapPx / vw.scale / STEP;
      const ts = toScreen(vw, pos);
      const leadF = mode === 'run' || mode === 'tow' ? fi : mode === 'end' ? frames.length - 1 : mode === 'fail' && !fly ? (pushAt ?? fi) : null;
      const cars: { s: Pt; a: number; w: Pt }[] = [];
      for (let k = 0; k < CARS; k++) {
        const f = leadF === null ? -1 : leadF - k * gapF;
        if (leadF !== null && k > 0 && !towAt.some((t) => t > f && t <= leadF)) {
          let w: Pt;
          let a: number;
          if (f >= 0) {
            w = at(f);
            a = angOf(at(f).i);
          } else {
            w = { x: frames[0].x + t0.x * f * STEP, y: frames[0].y + t0.y * f * STEP };
            a = -Math.atan2(t0.y, t0.x);
          }
          cars.push({ s: toScreen(vw, w), a, w });
        } else {
          const s = { x: ts.x - k * gapPx * Math.cos(ang), y: ts.y - k * gapPx * Math.sin(ang) };
          cars.push({ s, a: ang, w: k ? toWorld(vw, s) : pos });
        }
      }
      // 크레인: 매달린 열차가 위에서 내려온다. 도착: 멈출 때 앞으로 살짝 쏠렸다 돌아온다
      const lift = mode === 'tow' ? CRANE_H * (1 - Math.min(1, modeT / (TOW_SEC * 0.8))) ** 2 : 0;
      const lurch = mode === 'end' ? 0.1 * Math.sin(Math.min(1, modeT / 0.35) * Math.PI) : 0;
      for (const c of cars) {
        c.s.y -= lift * vw.scale;
        c.w = { x: c.w.x, y: c.w.y + lift };
        c.a += lurch;
      }
      if (leadF !== null) spin = (leadF * STEP) / ((size * 0.3) / vw.scale);
      else spin += dt * 12;
      if (!(mode === 'draw' || mode === 'paint')) for (const c of cars) drawShadow(ctx, c.s.x, vw.oy, size * 2.4, c.w.y);
      drawStation(ctx, vw, frames[0].x - 9.5, frames[0].x + 1.5, frames[0].y, '출발', theme === 'night');
      drawStation(ctx, vw, stationX, endX + 5.6, frames[frames.length - 1].y, '도착', theme === 'night'); // 앞쪽은 내리는 곳
      drawRail(ctx, vw, lead, color, true, railProgress > 0 ? 1 : 0, paintProgress > 0 ? 1 : 0);
      const tip = drawRail(ctx, vw, path, color, true, railProgress, paintProgress);
      const px = Math.max(10, vw.scale * PERSON_H);
      for (const f of crowd) {
        const s = toScreen(vw, { x: f.x, y: 0 });
        if (s.x < -30 || s.x > cw + 30) continue;
        drawPerson(ctx, s.x, s.y, px, f.faint ? 'lie' : !intro && Math.abs(f.x - pos.x) < 9 ? 'cheer' : 'stand', clock + f.x, f.look);
      }
      for (const b of birds) {
        if (b.fly > 4) continue;
        const k = Math.max(0, b.fly);
        const s = toScreen(vw, { x: b.x + 4 * k, y: b.y + 3 * k });
        drawBird(ctx, s.x, s.y, Math.max(5, vw.scale * 0.4), Math.sin(clock * (b.fly >= 0 ? 18 : 5) + b.x));
      }
      if (!intro)
        for (const d of defects) {
          const s = toScreen(vw, d.p);
          const r = Math.max(4, vw.scale * 0.35);
          sketchStroke(ctx, [{ x: s.x - r, y: s.y - r }, { x: s.x + r, y: s.y + r }], C.bad, 2);
          sketchStroke(ctx, [{ x: s.x + r, y: s.y - r }, { x: s.x - r, y: s.y + r }], C.bad, 2);
        }
      if (mode === 'tow') {
        // 크레인 줄과 갈고리, 칸마다 내려가는 줄
        const mid = cars[1].s;
        const top = mid.y - size * 2.6;
        sketchStroke(ctx, [{ x: mid.x, y: -20 }, { x: mid.x, y: top }], C.ink, 2);
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(mid.x, top + size * 0.25, size * 0.25, -Math.PI / 2, Math.PI);
        ctx.stroke();
        for (const c of cars) sketchStroke(ctx, [{ x: mid.x, y: top + size * 0.4 }, { x: c.s.x, y: c.s.y - size * 1.25 }], C.steel, 1.4);
      }
      if (!intro) {
        const tail = cars[CARS - 1];
        // 밤에는 앞 칸 전조등
        if (theme === 'night') {
          const c = cars[0];
          ctx.save();
          ctx.translate(c.s.x, c.s.y);
          ctx.rotate(c.a);
          const g = ctx.createLinearGradient(size * 1.2, 0, size * 8, 0);
          g.addColorStop(0, 'rgba(255, 236, 150, 0.45)');
          g.addColorStop(1, 'rgba(255, 236, 150, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(size * 1.2, -size * 0.75);
          ctx.lineTo(size * 8, -size * 2.4);
          ctx.lineTo(size * 8, size * 0.9);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        // 도착역 브레이크: 바퀴 밑에서 불꽃
        if (mode === 'run' && fi >= brakeAt && v > 2 && Math.random() < 0.5) {
          const c = cars[Math.floor(Math.random() * CARS)];
          spawnSparks(c.s.x, c.s.y, 1, 0);
        }
        if (mode === 'run' && v > 12) {
          const tg = tangent(at(fi).i);
          drawSpeedLines(ctx, tail.s.x, tail.s.y, tg.x, -tg.y, size, clock);
          // 빠른 내리막에서는 바퀴에서 불꽃
          if (v > 15 && slow === 0 && moodAt(at(fi).i) === 'scream' && Math.random() < 0.6) {
            const c = cars[Math.floor(Math.random() * CARS)];
            spawnSparks(c.s.x - Math.cos(c.a) * size * 0.8 + Math.sin(c.a) * size * 0.2, c.s.y - Math.sin(c.a) * size * 0.8 - Math.cos(c.a) * size * 0.2, tg.x, -tg.y);
          }
        }
        const mood: Mood = snap ? photoMood : mode === 'run' ? moodAt(at(fi).i) : mode === 'end' ? 'cheer' : 'calm';
        // 뒤 칸부터 그려 앞 칸이 위에 온다
        for (let k = CARS - 1; k >= 0; k--) {
          const c = cars[k];
          if (k < CARS - 1) {
            const b = cars[k + 1];
            sketchStroke(ctx, [{ x: b.s.x + Math.cos(b.a) * size * 1.2, y: b.s.y + Math.sin(b.a) * size * 1.2 - size * 0.4 }, { x: c.s.x - Math.cos(c.a) * size * 1.2, y: c.s.y - Math.sin(c.a) * size * 1.2 - size * 0.4 }], C.ink, 2);
          }
          if (ridersOn && !(mode === 'end' && modeT > GET_OFF)) drawRiders(ctx, c.s.x, c.s.y, c.a, size, mood, hatOn && k === 0, clock + k, k * 3, guest && Math.floor(guest.seat / 3) === k ? { i: guest.seat % 3, id: guest.id } : null);
          drawTrain(ctx, c.s.x, c.s.y, c.a, color, size, skin, { front: k === 0, spin });
          if (ridersOn && !(mode === 'end' && modeT > GET_OFF)) {
            const down = mode === 'run' && modeT < 0 ? Math.max(0, Math.min(1, (modeT + DEPART / 2) / 0.15)) : 1;
            ctx.save();
            ctx.translate(c.s.x, c.s.y);
            ctx.rotate(c.a);
            const by = -size * (1.35 + 0.8 * (1 - down));
            sketchStroke(ctx, [{ x: -size * 0.95, y: by }, { x: size * 0.95, y: by }], C.ink, Math.max(2, size * 0.12));
            ctx.restore();
          }
        }
      }
      ctx.globalAlpha = 1;
      // 도착: 손님이 내려 열차 앞 내리는 곳으로 줄지어 걸어가 만세 (앞 칸 손님부터 앞자리)
      if (mode === 'end' && ridersOn && modeT > GET_OFF) {
        const wt = modeT - GET_OFF;
        cars.forEach((c, k) =>
          [-0.7, 0, 0.7].forEach((dx, j) => {
            const n = k * 3 + 2 - j;
            const goal = endX + 4.8 - n * 0.4;
            const x = Math.min(goal, c.w.x + dx + wt * 4);
            const s = toScreen(vw, { x, y: frames[frames.length - 1].y - 0.35 });
            drawPerson(ctx, s.x, s.y - (x < goal ? Math.abs(Math.sin(wt * 9 + n)) * 3 : 0), px * 0.75, x < goal ? 'stand' : 'cheer', clock + n, n);
          }),
        );
      }
      // 낙하산으로 내린 손님은 도착역 아래에서 기다린다
      if (!ridersOn && chutes.length && (mode === 'run' || mode === 'end'))
        for (let i = 0; i < 3; i++) {
          const s = toScreen(vw, { x: endX - 2 - i * 1.6, y: 0 });
          drawPerson(ctx, s.x, s.y, px, mode === 'end' ? 'cheer' : 'stand', clock + i, i * 2);
        }
      if (mode === 'fail' && pushAt !== null && modeT > 0.35)
        for (const back of [7 + (CARS - 1) * (size * 2.95) / vw.scale / STEP, 11 + (CARS - 1) * (size * 2.95) / vw.scale / STEP]) {
          const s = toScreen(vw, at(Math.max(0, pushAt - back)));
          drawPerson(ctx, s.x, s.y + Math.sin(clock * 10 + back), px, 'push');
        }
      chutes.forEach((c, i) => {
        const s = toScreen(vw, c.p);
        drawChute(ctx, s.x, s.y, px, c.t >= 0.5 && c.p.y > 0, clock + i);
      });
      if (hat) {
        const s = toScreen(vw, hat.p);
        drawHat(ctx, s.x, s.y, hat.a, size * 0.4);
      }
      if (teeth) {
        const s = toScreen(vw, teeth.p);
        drawTeeth(ctx, s.x, s.y, teeth.a, size * 0.3);
      }
      if (burst && mode === 'fail') {
        const s = toScreen(vw, burst);
        drawBurst(ctx, s.x, s.y, Math.max(30, vw.scale * 2.5), modeT / FAIL_SEC);
      }
      if (tip) mode === 'paint' ? drawBrush(ctx, tip, color) : drawPencil(ctx, tip);
      if (snap) {
        snap = false;
        photo = capture(ts) ?? photo;
        flash = reduceMotion() ? 0 : 1;
        say(pos, '찰칵!', C.ink, -60, 28);
        beep(1400, 0.04, 'square', 0.08);
      }
      drawSparks(ctx, dt);
      drawConfetti(ctx, dt, ch);
      drawFloats(ctx, now);
      if (flash > 0) {
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = flash * 0.85;
        ctx.fillRect(-20, -20, cw + 40, ch + 40);
        ctx.globalAlpha = 1;
        flash = Math.max(0, flash - dt * 3);
      }
      ctx.restore();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
}
