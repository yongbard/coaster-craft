import { GRADES, gradeOf, nextGrade } from './grade';

test('등급은 30개, 점수 기준이 오름차순', () => {
  expect(GRADES).toHaveLength(30);
  for (let i = 1; i < GRADES.length; i++) expect(GRADES[i].min).toBeGreaterThan(GRADES[i - 1].min);
  expect(GRADES[0].min).toBe(0);
});
test('0점은 1등급, 최고점 1950 은 30등급', () => {
  expect(gradeOf(0).rank).toBe(1);
  expect(gradeOf(1950).rank).toBe(30);
  expect(gradeOf(1950).title).toBe('우주 최강 천재 설계사');
});
test('경계: 기준 점수부터 그 등급', () => {
  expect(gradeOf(GRADES[10].min - 1).rank).toBe(10);
  expect(gradeOf(GRADES[10].min).rank).toBe(11);
});
test('다음 등급까지 남은 점수, 맨 위 등급이면 없음', () => {
  expect(nextGrade(1004)).toEqual({ title: '각도기를 몸에 내장한 자', need: 96 });
  expect(nextGrade(0)).toEqual({ title: '종이컵 탑 견습생', need: 50 });
  expect(nextGrade(1900)).toBeNull();
});
