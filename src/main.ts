import { START_H } from './core/config';
import { buildCourse, sectionExitH, sectionParts, type Part } from './core/geometry';
import { entrySpeed, toKmh } from './core/physics';
import { makeRng } from './core/rng';
import { choiceInfo, currentH, finalScore, finishSection, loadBest, newRound, saveBest, type Round } from './core/round';
import { runBuild, type Hud } from './ui/build';
import { runChoose } from './ui/choose';
import { rgbCss } from './ui/draw';
import { unlockAudio } from './ui/fx';
import { runPaint } from './ui/paint';
import { runResult } from './ui/result';
import { runRide } from './ui/ride';

const $ = (id: string) => document.getElementById(id)!;
const canvas = $('cv') as HTMLCanvasElement;
const panel = $('panel');
const hud: Hud = { timer: $('hudTimer'), hint: $('hint'), part: $('hudPart') };
const rng = makeRng(Date.now());

function setHud(part: string, label: string, value: string) {
  hud.part.textContent = part;
  $('timerLabel').textContent = label;
  hud.timer.textContent = value;
  hud.timer.classList.remove('low');
}

function brief(r: Round, best: number): Promise<void> {
  setHud('-', '최고 기록', String(best));
  hud.hint.innerHTML = '';
  panel.innerHTML = `
    <div class="tag">롤러코스터 짓기</div>
    <h1>코스터 공방</h1>
    <ol class="rules">
      <li>구간 3개를 골라 지어요. 360도는 재미 점수가 크지만 빨라야 돌아요.</li>
      <li>부품마다 <b>끌어서</b> 놓고, <b>누르고 있다가</b> 길이에서 떼고, <b>탭해서</b> 각도를 고정해요.</li>
      <li>물감을 섞어 목표 색에 가까울수록 점수가 커져요.</li>
    </ol>
    <div class="brief">
      <span>출발 낙하</span><span>${r.launchH} m (첫 속도 ${toKmh(entrySpeed(r.launchH, []))} km/h)</span>
      <span>목표 색</span><span><span class="swatch" style="background:${rgbCss(r.target)}"></span></span>
    </div>
    <button class="cta" id="start">시작</button>`;
  panel.hidden = false;
  return new Promise((resolve) =>
    $('start').addEventListener(
      'click',
      () => {
        unlockAudio();
        resolve();
      },
      { once: true },
    ),
  );
}

async function play() {
  for (;;) {
    let r = newRound(rng);
    const best = loadBest();
    await brief(r, best);
    for (let step = 0; step < 3; step++) {
      setHud(`구간 ${step + 1}/3`, '남은 시간', '-');
      hud.hint.innerHTML = '';
      const type = await runChoose(panel, choiceInfo(r), step);
      panel.hidden = true;
      // 앞 구간 부품을 흐리게 보여 준다
      const starts = buildCourse(r.launchH, [...r.built.map((s) => s.type), type]).sectionStart;
      const prev: Part[] = [];
      let h = START_H;
      r.built.forEach((s, i) => {
        prev.push(...sectionParts(s.type, starts[i], h));
        h = sectionExitH(s.type, h);
      });
      $('timerLabel').textContent = '남은 시간';
      const scores = await runBuild(canvas, hud, type, starts[step], currentH(r), prev);
      r = finishSection(r, type, scores);
      hud.hint.innerHTML = `완성도 <b>${r.built[step].completeness}%</b>`;
      await new Promise((res) => setTimeout(res, 900));
    }
    setHud('색칠', '기회', '3');
    r = await runPaint(panel, r, hud);
    panel.hidden = true;
    setHud('시운전', 'km/h', '0');
    const ride = await runRide(canvas, r, hud);
    const final = finalScore(r, ride);
    const isBest = final.total > best;
    if (isBest) saveBest(final.total);
    setHud('결과', '최고 기록', String(Math.max(best, final.total)));
    hud.hint.innerHTML = '';
    await runResult(panel, r, ride, final, best, isBest);
  }
}

void play();
