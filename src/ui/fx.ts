import { FONT_DISPLAY } from './draw';

let ac: AudioContext | undefined;

// 소리는 첫 탭 뒤에만 난다 (시작 버튼에서 unlockAudio)
export function unlockAudio() {
  try {
    ac = ac || new AudioContext();
    void ac.resume();
  } catch {
    // 소리 없이 진행
  }
}

export function beep(freq: number, dur = 0.08, type: OscillatorType = 'triangle', vol = 0.15) {
  if (!ac) return;
  try {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.connect(g).connect(ac.destination);
    o.start();
    o.stop(ac.currentTime + dur);
  } catch {
    // 무시
  }
}

// 연필 사각거림: 걸러 낸 잡음을 짧게
let noiseBuf: AudioBuffer | undefined;
export function scratch(dur = 0.2, vol = 0.05) {
  if (!ac) return;
  try {
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * Math.sin(i / 90));
    }
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3200;
    bp.Q.value = 0.8;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    src.connect(bp).connect(g).connect(ac.destination);
    src.start(0, Math.random() * 0.5, dur);
  } catch {
    // 무시
  }
}

export function buzz(p: number | number[]) {
  try {
    navigator.vibrate?.(p);
  } catch {
    // 진동 못 하는 폰
  }
}

export const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let shakeAmt = 0;
export function shake(px: number) {
  if (!reduceMotion()) shakeAmt = Math.max(shakeAmt, px);
}
export function applyShake(ctx: CanvasRenderingContext2D) {
  if (shakeAmt <= 0) return;
  ctx.translate((Math.random() * 2 - 1) * shakeAmt, (Math.random() * 2 - 1) * shakeAmt);
  shakeAmt *= 0.86;
  if (shakeAmt < 0.3) shakeAmt = 0;
}

type Float = { x: number; y: number; text: string; color: string; t0: number; size: number };
let floats: Float[] = [];
export function floatText(x: number, y: number, text: string, color: string, delayMs = 0, size = 22) {
  floats.push({ x, y, text, color, t0: performance.now() + delayMs, size });
}
export function clearFloats() {
  floats = [];
  puffs = [];
}

// 부품이 자리에 붙을 때 이는 먼지
type Puff = { x: number; y: number; dx: number; t0: number };
let puffs: Puff[] = [];
export function puff(x: number, y: number) {
  const t0 = performance.now();
  for (let i = 0; i < 4; i++) puffs.push({ x, y, dx: (i - 1.5) * 7, t0 });
}

export function drawFloats(ctx: CanvasRenderingContext2D, now: number) {
  puffs = puffs.filter((p) => {
    const k = (now - p.t0) / 450;
    if (k > 1) return false;
    ctx.globalAlpha = 0.5 * (1 - k);
    ctx.fillStyle = '#9a9a9a';
    ctx.beginPath();
    ctx.arc(p.x + p.dx * k * 2, p.y - k * 8, 3 + k * 6, 0, 7);
    ctx.fill();
    ctx.globalAlpha = 1;
    return true;
  });
  ctx.textAlign = 'center';
  floats = floats.filter((f) => {
    const k = (now - f.t0) / 900;
    if (k > 1) return false;
    if (k < 0) return true;
    ctx.font = `700 ${f.size}px ${FONT_DISPLAY}`;
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y - k * 30);
    ctx.globalAlpha = 1;
    return true;
  });
}
