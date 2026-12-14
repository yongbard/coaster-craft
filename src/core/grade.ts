// 최종 점수 등급 30개 (최고점 1950 = 급강하·360도·360도 100% × 색 ×1.5)
// 보통 나오는 300 ~ 1000 점은 50 점 간격, 그 위는 100 점 간격. 문구는 여기만 고치면 된다
export const GRADES: { min: number; title: string }[] = [
  { min: 0, title: '레일 대신 국수 깐 사람' },
  { min: 50, title: '종이컵 탑 견습생' },
  { min: 100, title: '블록 놀이 졸업 예정자' },
  { min: 150, title: '레고 설명서 거꾸로 보는 자' },
  { min: 200, title: '미끄럼틀 안전 요원' },
  { min: 250, title: '동네 시소 수리공' },
  { min: 300, title: '회전목마 말 먹이 담당' },
  { min: 350, title: '바이킹 승무원 지망생' },
  { min: 400, title: '범퍼카 정비 3년 차' },
  { min: 450, title: '놀이공원 매표소 실세' },
  { min: 500, title: '자 대신 눈대중 장인' },
  { min: 550, title: '모눈종이 위의 건축가' },
  { min: 600, title: '연필 깎기 달인' },
  { min: 650, title: '지우개 안 쓰는 대담한 설계사' },
  { min: 700, title: '놀이공원 신입 설계사' },
  { min: 750, title: '비명 소리 수집가' },
  { min: 800, title: '롤러코스터 덕후 설계사' },
  { min: 850, title: '중력과 협상하는 자' },
  { min: 900, title: '원심력 조련사' },
  { min: 950, title: '360도 회전 면허 보유자' },
  { min: 1000, title: '놀이공원 수석 설계사' },
  { min: 1100, title: '각도기를 몸에 내장한 자' },
  { min: 1200, title: '뉴턴이 질투하는 설계사' },
  { min: 1300, title: 'AI 안경 보유자' },
  { min: 1400, title: '테마파크 재벌 3세' },
  { min: 1500, title: '물리 법칙 편집 권한 보유자' },
  { min: 1600, title: '달 기지 놀이공원 설계사' },
  { min: 1700, title: '은하계 롤러코스터 협회장' },
  { min: 1800, title: '블랙홀도 태워 본 설계사' },
  { min: 1900, title: '우주 최강 천재 설계사' },
];

export function gradeOf(score: number): { rank: number; title: string } {
  let i = 0;
  while (i + 1 < GRADES.length && score >= GRADES[i + 1].min) i++;
  return { rank: i + 1, title: GRADES[i].title };
}

export function nextGrade(score: number): { title: string; need: number } | null {
  const next = GRADES[gradeOf(score).rank];
  return next ? { title: next.title, need: next.min - score } : null;
}
