import { SECTIONS, START_H, type SectionType } from './core/config';
import { dailyCourse, dayNumber } from './core/daily';
import { myStats, SKINS, type SkinId } from './core/extras';
import { earn, pickGuest, type GuestId } from './core/park';
import { buildCourse, sectionExitH, sectionParts, type Part } from './core/geometry';
import { entrySpeed, toKmh } from './core/physics';
import { makeRng } from './core/rng';
import { choiceInfo, currentH, finalScore, finishSection, loadBest, newRound, saveBest, type Round } from './core/round';
import { boardHtml, getNickname, getSkin, loadBoard, loadDays, loadPark, savePark, setNickname, setSkin } from './ui/board';
import { runParkScreen } from './ui/park';
import { resetCombo, runBuild, showCourse, type Hud } from './ui/build';
import { runChoose } from './ui/choose';
import { logoHtml } from './ui/brand';
import { isMuted, reduceMotion, scratch, setMuted, unlockAudio } from './ui/fx';
import { runPaint } from './ui/paint';
import { runResult } from './ui/result';
import { runRide } from './ui/ride';
import { THEMES } from './ui/scene';

const $ = (id: string) => document.getElementById(id)!;
const canvas = $('cv') as HTMLCanvasElement;
const panel = $('panel');
const hud: Hud = { timer: $('hudTimer'), hint: $('hint'), part: $('hudPart') };
const rng = makeRng(Date.now());
const mute = $('mute');
const showMute = () => mute.setAttribute('aria-pressed', String(isMuted()));
showMute();
mute.addEventListener('click', () => {
  setMuted(!isMuted());
  showMute();
});

function setHud(part: string, label: string, value: string) {
  hud.part.textContent = part;
  $('timerLabel').textContent = label;
  hud.timer.textContent = value;
  hud.timer.classList.remove('low');
}

// 장면이 바뀔 때 빈 노트 한 장이 넘어가며 새 장면을 보여 준다
function turnPage() {
  if (reduceMotion()) return;
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  $('stage').appendChild(sheet);
  sheet.addEventListener('animationend', () => sheet.remove());
  setTimeout(() => sheet.remove(), 1200);
  scratch(0.3, 0.05);
}

type Daily = { day: number; launchH: number; types: SectionType[] };

function todayDaily(): Daily {
  const day = dayNumber(Date.now());
  return { day, ...dailyCourse(day) };
}

function brief(best: number, d: Daily): Promise<'daily' | 'free' | 'park'> {
  setHud('-', '최고 기록', String(best));
  hud.hint.innerHTML = '';
  const mine = myStats(loadDays(), d.day);
  const park = loadPark();
  const skin = getSkin(best);
  const date = new Date(d.day * 86400000).toISOString().slice(5, 10).replace('-', '월 ').replace(/^0/, '') + '일';
  // 스크롤 없이 한 화면에: 순위는 3등까지, 규칙·닉네임은 접어 두고, 목표 색은 색칠 화면에서 보여 준다
  panel.innerHTML = `
    ${logoHtml()}
    <section class="day">
      <h2>오늘의 코스 · ${date}</h2>
      <div class="course">${d.types.map((t) => SECTIONS[t].name).join(' → ')}</div>
      <div class="muted launch">출발 낙하 ${d.launchH} m · 첫 속도 ${toKmh(entrySpeed(d.launchH, []))} km/h</div>
      <button class="cta" id="daily">오늘의 코스 도전</button>
      <div id="board"><p class="muted">순위표 불러오는 중…</p></div>
      ${mine.days ? `<div class="muted mine">내 기록 · 연속 ${mine.streak}일 · 최고 ${mine.bestRank}등 · 참여 ${mine.days}일</div>` : ''}
    </section>
    <div class="actions">
      <button class="cta ghost" id="free">자유 짓기</button>
      <button class="cta ghost" id="park">내 공원 <span class="coin"></span>${park.coins}</button>
    </div>
    <div class="skins"><span class="muted">열차</span>${SKINS.map((s) =>
      best >= s.need
        ? `<button class="chip${s.id === skin ? ' on' : ''}" data-skin="${s.id}" aria-pressed="${s.id === skin}">${s.name}</button>`
        : `<span class="chip locked" title="최고 ${s.need}점이면 열려요">${s.name} ${s.need}</span>`,
    ).join('')}</div>
    <details class="help">
      <summary>어떻게 해요? · 닉네임</summary>
      <ol class="rules">
        <li>구간 3개를 지어요. 360도는 재미 점수가 크지만 빨라야 돌아요.</li>
        <li>부품마다 <b>누르고 있다가</b> 길이에서 떼고, <b>탭해서</b> 방향을 맞추고, 떨어질 때 <b>탭해서</b> 자리에 세워요.</li>
        <li>물감을 섞어 목표 색에 가까울수록 점수가 커져요.</li>
        <li>오늘의 코스는 몇 번이든 도전할 수 있고, 최고 점수가 순위에 올라가요.</li>
      </ol>
      <label class="nickrow">닉네임 <input id="nick" maxlength="12" placeholder="처음 올릴 때 적어도 돼요"></label>
    </details>`;
  panel.hidden = false;
  panel.querySelectorAll<HTMLButtonElement>('[data-skin]').forEach((b) =>
    b.addEventListener('click', () => {
      setSkin(b.dataset.skin as SkinId);
      panel.querySelectorAll<HTMLButtonElement>('[data-skin]').forEach((o) => {
        o.classList.toggle('on', o === b);
        o.setAttribute('aria-pressed', String(o === b));
      });
    }),
  );
  const nick = $('nick') as HTMLInputElement;
  nick.value = getNickname();
  nick.addEventListener('change', () => setNickname(nick.value));
  void loadBoard(d.day).then((b) => {
    const el = document.getElementById('board');
    if (el && panel.contains(el)) el.innerHTML = boardHtml(b, 3);
  });
  return new Promise((resolve) => {
    const go = (m: 'daily' | 'free' | 'park') => () => {
      setNickname(nick.value);
      unlockAudio();
      resolve(m);
    };
    $('daily').addEventListener('click', go('daily'), { once: true });
    $('free').addEventListener('click', go('free'), { once: true });
    $('park').addEventListener('click', go('park'), { once: true });
  });
}

async function play() {
  let again = false;
  let pick: 'daily' | 'free' | 'park' = 'daily'; // 다시 하기는 방금 한 것(오늘의 코스·자유 짓기) 그대로
  for (;;) {
    let r = newRound(rng);
    const best = loadBest();
    // 다시 도전은 그때 날짜로 (자정을 넘기면 새 코스)
    if (!again) while ((pick = await brief(best, todayDaily())) === 'park') await runParkScreen(panel);
    const daily: Daily | null = pick === 'daily' ? todayDaily() : null;
    // 특별 손님은 판마다 40% 로 한 명 (보기와 반응만, 점수에는 영향 없음)
    // 개발 모드에서만: ?guest=dino 로 손님을 앞 칸에 태워 확인
    const forced = import.meta.env.DEV ? (new URLSearchParams(location.search).get('guest') as GuestId | null) : null;
    const guest = forced ? { id: forced, seat: 2 } : pickGuest(rng);
    if (daily) r = { ...r, launchH: daily.launchH };
    resetCombo();
    // 하늘은 오늘의 코스면 날짜로, 자유 짓기면 판마다
    const theme = THEMES[daily ? daily.day % THEMES.length : Math.floor(rng() * THEMES.length)];
    for (let step = 0; step < 3; step++) {
      setHud(`구간 ${step + 1}/3`, '남은 시간', '-');
      hud.hint.innerHTML = '';
      turnPage();
      const type = daily ? daily.types[step] : await runChoose(panel, choiceInfo(r), step);
      if (!daily) turnPage();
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
      await showCourse(canvas, r.launchH, r.built.map((s) => s.type), 1300);
    }
    turnPage();
    setHud('색칠', '가장 가까운 색', '-');
    r = await runPaint(panel, r, hud);
    panel.hidden = true;
    turnPage();
    setHud('시운전', 'km/h', '0');
    const ride = await runRide(canvas, r, hud, { skin: getSkin(best), theme, guest, park: loadPark().owned });
    const final = finalScore(r, ride);
    const isBest = final.total > best;
    if (isBest) saveBest(final.total);
    const reward = earn(loadPark(), final.total, guest?.id ?? null);
    savePark(reward.park);
    setHud('결과', '최고 기록', String(Math.max(best, final.total)));
    hud.hint.innerHTML = '';
    turnPage();
    again = (await runResult(panel, r, ride, final, best, isBest, daily, { gained: reward.gained, coins: reward.park.coins, newGuest: reward.newGuest ? guest!.id : null })) === 'again';
  }
}

void play();
