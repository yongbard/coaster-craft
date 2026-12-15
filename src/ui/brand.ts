// 게임 얼굴: 이름과 마스코트(안전모 쓴 연필). 이름을 바꾸면 여기와 index.html, 레포 README 를 고치고 그림을 다시 만든다
export const GAME_NAME = '낙서 코스터';

export type MascotFace = 'smile' | 'wow' | 'sad';

// 마스코트 SVG. 진한 선·밝은 색이라 눈금 노트 위에서 잘 보인다
export function mascotSvg(size = 56, face: MascotFace = 'smile', wave = true): string {
  const mouth =
    face === 'wow'
      ? '<ellipse cx="30" cy="54" rx="3" ry="4" fill="#1f2124"/>'
      : face === 'sad'
        ? '<path d="M24 56 Q30 51 36 56" fill="none" stroke="#1f2124" stroke-width="2.5" stroke-linecap="round"/>'
        : '<path d="M24 52 Q30 58 36 52" fill="none" stroke="#1f2124" stroke-width="2.5" stroke-linecap="round"/>';
  return `<svg class="mascot${wave ? ' wave' : ''}" width="${size * 0.67}" height="${size}" viewBox="0 0 60 90" aria-hidden="true">
  <g stroke="#1f2124" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">
    <path class="arm" d="M40 52 L52 40" fill="none"/>
    <path d="M20 52 L9 60" fill="none"/>
    <rect x="19" y="26" width="22" height="46" rx="2" fill="#f2c14e"/>
    <path d="M26.5 30 V70 M33.5 30 V70" stroke-width="1.2" stroke="#c9952a"/>
    <path d="M19 72 L41 72 L30 88 Z" fill="#f5deb3"/>
    <path d="M26.5 82.5 L33.5 82.5 L30 88 Z" fill="#1f2124"/>
    <path d="M13 29 Q14 10 30 10 Q46 10 47 29 Z" fill="#e4572e"/>
    <path d="M10 29 H50" stroke-width="4"/>
    <path d="M30 11 V22" stroke-width="2" stroke="#fff"/>
  </g>
  <circle cx="25" cy="44" r="2.4" fill="#1f2124"/><circle cx="35" cy="44" r="2.4" fill="#1f2124"/>
  <circle cx="21.5" cy="50" r="2.4" fill="#f4a6a6"/><circle cx="38.5" cy="50" r="2.4" fill="#f4a6a6"/>
  ${mouth}
</svg>`;
}

// 첫 화면 제목: 마스코트 + 이름 + 손으로 그은 물결 밑줄
export function logoHtml(): string {
  return `<h1 class="logo">${mascotSvg(64)}<span>${GAME_NAME}<svg class="squiggle" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true"><path d="M2 8 Q 20 2 38 7 T 74 7 T 110 6 T 146 7 T 198 5" fill="none" stroke="#e4572e" stroke-width="3.5" stroke-linecap="round"/></svg></span></h1>`;
}
