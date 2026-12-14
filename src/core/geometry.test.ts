import { sectionParts, sectionExitH, canChooseDrop, buildCourse } from './geometry';
import { SECTIONS } from './config';

test('구간마다 부품 수', () =>
  (['flat', 'hill', 'drop', 'loop'] as const).forEach((t) => expect(sectionParts(t, 0, 20)).toHaveLength(SECTIONS[t].parts)));
test('급강하는 8 m 내려가고 나머지는 그대로', () => {
  expect(sectionExitH('drop', 20)).toBe(12);
  expect(sectionExitH('loop', 20)).toBe(20);
  expect(sectionExitH('hill', 12)).toBe(12);
});
test('급강하는 두 번까지', () => {
  expect(canChooseDrop(20)).toBe(true);
  expect(canChooseDrop(12)).toBe(true);
  expect(canChooseDrop(4)).toBe(false);
});
test('360도 꼭대기는 들어온 높이 + 12', () => {
  const { path } = buildCourse(10, ['loop', 'flat', 'flat']);
  const top = path.find((p) => p.loopTop)!;
  expect(top.y).toBeCloseTo(32, 1);
  expect(top.section).toBe(0);
});
test('부품 끝은 이어진다', () => {
  const ps = sectionParts('hill', 0, 20);
  for (let i = 1; i < ps.length; i++) expect(ps[i].a).toEqual(ps[i - 1].b);
});
test('레일 길이 s 는 늘어나기만 한다', () => {
  const { path } = buildCourse(9, ['drop', 'loop', 'hill']);
  for (let i = 1; i < path.length; i++) expect(path[i].s).toBeGreaterThan(path[i - 1].s);
});
