import { SECTIONS, type SectionType } from '../core/config';
import type { RideResult } from '../core/physics';
import { gradeOf, nextGrade } from '../core/grade';
import { bestPct, type finalScore, type Round } from '../core/round';
import { boardHtml, getNickname, hasBoard, loadBoard, recordDay, setNickname, submitScore } from './board';
import { shareResult } from './share';

const STATUS: Record<string, string> = { pass: '완주', stall: '멈춤', fall: '떨어짐', derail: '탈선' };

export function runResult(
  root: HTMLElement,
  round: Round,
  ride: RideResult & { photo?: string | null },
  final: ReturnType<typeof finalScore>,
  best: number,
  isBest: boolean,
  daily: { day: number; types: SectionType[] } | null,
): Promise<'again' | 'home'> {
  const failed = ride.results.filter((o) => o !== 'pass').length;
  const tag = failed ? `구간 ${failed}개 견인` : '모두 완주';
  const grade = gradeOf(final.total);
  const next = nextGrade(final.total);
  let rank: number | null = null;
  // 다시 하기 버튼을 위에 두어, 같은 코스를 여러 번 할 때 내리지 않아도 되게
  root.innerHTML = `
    <div class="tag">${tag}</div>
    <div class="total">${final.total}</div>
    <div class="grade"><span class="muted">등급 ${grade.rank} / 30</span><b>${grade.title}</b><span class="muted">${next ? `다음 등급 '${next.title}'까지 ${next.need}점` : '더 오를 등급이 없어요'}</span></div>
    <div class="actions">
      ${daily ? '<button class="cta" id="again">다시 도전</button><button class="cta ghost" id="home">처음으로</button>' : '<button class="cta" id="home">다시 하기</button>'}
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
    <div>${isBest ? '<b>최고 기록!</b>' : `최고 ${best}`}</div>`;
  root.hidden = false;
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
