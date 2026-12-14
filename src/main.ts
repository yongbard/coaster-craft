import type { SectionType } from './core/config';
import { runBuild } from './ui/build';

// 임시 진입(Task 6): 주소 #flat / #hill / #drop / #loop 로 조립 장면만
const $ = (id: string) => document.getElementById(id)!;
const type = (location.hash.slice(1) || 'flat') as SectionType;
runBuild($('cv') as HTMLCanvasElement, { timer: $('hudTimer'), hint: $('hint'), part: $('hudPart') }, type, 16, 20, []).then((scores) => {
  $('hint').textContent = '점수: ' + scores.join(', ');
  console.log('[coaster] scores', scores);
});
