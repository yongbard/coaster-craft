import { SECTIONS, type SectionType } from '../core/config';
import type { RideResult } from '../core/physics';
import { gradeOf, nextGrade } from '../core/grade';
import { bestPct, type finalScore, type Round } from '../core/round';
import { boardHtml, getNickname, hasBoard, loadBoard, recordDay, setNickname, submitScore } from './board';
import { shareResult } from './share';
import { mascotSvg } from './brand';
import { GUESTS, type GuestId } from '../core/park';
import { beep, buzz, reduceMotion } from './fx';
import { dayNumber } from '../core/daily';

const STATUS: Record<string, string> = { pass: '완주', stall: '멈춤', fall: '떨어짐', derail: '탈선' };
// 실패한 구간마다 이유와 고칠 방법 한 줄
const WHY: Record<string, string> = {
  stall: '오르막을 넘을 힘이 모자랐어요. 급강하로 속도를 붙이고 오거나 앞 구간을 더 잘 지어요.',
  fall: '꼭대기에서 너무 느렸어요. 앞 구간을 더 잘 짓거나 출발 게이지를 맞추면 빨라져요.',
  derail: '완성도가 50%보다 낮으면 탈선해요. 점선에 맞춰 차근차근 지어요.',
};

// 성적표 도장: 등급 30개를 6개씩 다섯 단계로
const TIERS = [
  { name: '견습', color: '#3e4247' },
  { name: '기사', color: '#2f9e44' },
  { name: '기술자', color: '#4c6ef5' },
  { name: '장인', color: '#d6336c' },
  { name: '전설', color: '#e4572e' },
];

export function runResult(
  root: HTMLElement,
  round: Round,
  ride: RideResult & { photo?: string | null },
  final: ReturnType<typeof finalScore>,
  best: number,
  isBest: boolean,
  daily: { day: number; types: SectionType[] } | null,
  reward: { gained: number; coins: number; newGuest: GuestId | null },
): Promise<'again' | 'home'> {
  const failed = ride.results.filter((o) => o !== 'pass').length;
  const tag = failed ? `구간 ${failed}개 견인` : '모두 완주';
  const grade = gradeOf(final.total);
  const next = nextGrade(final.total);
  let rank: number | null = null;
  // 다시 하기 버튼을 위에 두어, 같은 코스를 여러 번 할 때 내리지 않아도 되게
  const tier = TIERS[Math.min(TIERS.length - 1, Math.floor((grade.rank - 1) / 6))];
  const date = new Date((daily?.day ?? dayNumber(Date.now())) * 86400000).toISOString().slice(0, 10).replaceAll('-', '. ');
  root.innerHTML = `
    <div class="report"><span>롤러코스터 설계 성적표</span><span>${date}</span></div>
    <div class="tag">${tag}${isBest ? ' <b class="newbest">최고 기록!</b>' : ''}</div>
    <div class="scoreline">
      <div class="total">${final.total}</div>
      <div class="stamp" style="--c:${tier.color}"><b>${tier.name}</b><span>${grade.rank}등급</span></div>
      <div class="cheer">${mascotSvg(52, failed ? 'sad' : 'smile')}<span class="bubble">${failed ? '다음엔 꼭!' : grade.rank >= 19 ? '대단해요!' : '멋져요!'}</span></div>
    </div>
    <div class="grade"><span class="muted">등급 ${grade.rank} / 30</span><b>${grade.title}</b><span class="muted">${next ? `다음 등급 '${next.title}'까지 ${next.need}점` : '더 오를 등급이 없어요'}</span></div>
    <div class="reward"><span class="coin"></span><b>+${reward.gained} 코인</b><span class="muted">모두 ${reward.coins}</span>${reward.newGuest ? `<b class="newguest">새 손님 도감 등록: ${GUESTS.find((g) => g.id === reward.newGuest)!.name}!</b>` : ''}</div>
    <div class="actions">
      <button class="cta" id="again">${daily ? '다시 도전' : '다시 짓기'}</button><button class="cta ghost" id="home">처음으로</button>
      <button class="cta ghost" id="share">자랑하기</button>
    </div>
    ${daily ? `<section class="day" id="rank">${hasBoard ? '' : boardHtml(null)}</section>` : ''}
    ${ride.photo ? `<figure class="photo"><img src="${ride.photo}" alt="시운전 기념사진"><figcaption>${failed ? '으아아… 기념사진' : '최고였어! 기념사진'}</figcaption></figure>` : ''}
    <div class="rows">
      ${round.built
        .map(
          (s, i) =>
            `<span>${SECTIONS[s.type].name} <span class="${ride.results[i] === 'pass' ? 'muted' : 'lose'}">${STATUS[ride.results[i]]}</span></span><span class="muted">완성도 ${s.completeness}%</span><span class="${ride.results[i] === 'pass' ? '' : 'lose'}">${final.sections[i]}</span>`,
        )
        .join('')}
      <span>색</span><span class="muted">목표와 ${bestPct(round)}%</span><span>×${final.multiplier.toFixed(2)}</span>
    </div>
    ${round.built.map((s, i) => (ride.results[i] === 'pass' ? '' : `<p class="why"><b>${SECTIONS[s.type].name} ${STATUS[ride.results[i]]}</b> ${WHY[ride.results[i]]}</p>`)).join('')}
    ${isBest ? '' : `<div>최고 ${best}</div>`}`;
  root.hidden = false;
  // 총점이 0 에서 올라가고(0.7초), 구간 줄이 차례로 써진 뒤 도장이 쾅(애니메이션 0.8 + 0.2초)
  const totalEl = root.querySelector<HTMLElement>('.scoreline .total')!;
  if (!reduceMotion()) {
    const t0 = performance.now();
    const count = (now: number) => {
      const k = Math.min(1, (now - t0) / 700);
      totalEl.textContent = String(Math.round(final.total * k * (2 - k)));
      if (k < 1) requestAnimationFrame(count);
    };
    requestAnimationFrame(count);
    root.querySelectorAll<HTMLElement>('.rows > span').forEach((e, i) => (e.style.animationDelay = `${0.1 + Math.floor(i / 3) * 0.15}s`));
  }
  setTimeout(() => {
    beep(110, 0.18, 'square', 0.1);
    buzz(30);
    if (isBest) [660, 880, 1320].forEach((f, i) => setTimeout(() => beep(f, 0.14, 'triangle', 0.1), 200 + i * 110));
  }, 1000);
  if (daily && hasBoard) void showRank(root.querySelector('#rank')!, daily.day, final.total).then((r) => (rank = r));
  const share = root.querySelector<HTMLButtonElement>('#share')!;
  share.addEventListener('click', async () => {
    share.disabled = true;
    await shareResult({ photo: ride.photo ?? null, total: final.total, grade: grade.title, rank, day: daily?.day ?? null, course: (daily?.types ?? round.built.map((s) => s.type)).map((t) => SECTIONS[t].name).join(' → '), failed: failed > 0 });
    share.disabled = false;
  });
  root.querySelector<HTMLButtonElement>('#again, #home')!.focus();
  return new Promise((resolve) => {
    for (const id of ['again', 'home'] as const) root.querySelector(`#${id}`)?.addEventListener('click', () => resolve(id), { once: true });
  });
}

// 닉네임이 있으면 바로 올리고, 없으면 적게 한 뒤 올린다. 올린 뒤 오늘 순위를 보여 주고 돌려준다
async function showRank(el: HTMLElement, day: number, score: number): Promise<number | null> {
  if (!getNickname()) {
    el.innerHTML = `<p>닉네임을 적으면 오늘 순위표에 올라가요</p>
      <div class="nickrow"><input id="nickIn" maxlength="12" placeholder="닉네임" aria-label="닉네임"><button id="send">올리기</button></div>`;
    const input = el.querySelector<HTMLInputElement>('#nickIn')!;
    await new Promise<void>((resolve) =>
      el.querySelector('#send')!.addEventListener('click', () => {
        setNickname(input.value);
        if (getNickname()) resolve();
        else input.focus();
      }),
    );
  }
  el.innerHTML = '<p class="muted">순위표에 올리는 중…</p>';
  const sent = await submitScore(day, score);
  const b = await loadBoard(day);
  if (sent && b?.me) recordDay(day, b.me.score, b.me.rank);
  const head = !sent
    ? '<p class="muted">기록을 못 올렸어요</p>'
    : b?.me
      ? `<div class="rankline">오늘 <b>${b.me.rank}등</b> <span class="muted">(오늘 내 최고 ${b.me.score})</span></div>`
      : '';
  if (el.isConnected) el.innerHTML = head + boardHtml(b);
  return sent && b?.me ? b.me.rank : null;
}
