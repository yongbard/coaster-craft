# HISTORY

## 2026-12-14 아이디어 정리·시험판·설계

- 한 일: 간단하고 중독성 있는 게임 아이디어를 여러 번 추천(사용자가 대부분 별로라고 함). 사용자 아이디어(조립물 짓기: 형태 만들기 + 색 섞기 + 하나 더)로 정함. 다리 조립 시험판을 만들어 사용자가 해 봄 → 롤러코스터로 바꾸고 구간 고르기(재미 점수, 360도는 어렵게), 평지 추가, 한 판에 구간 세 번, 속도가 결과에 영향, 물리 엔진 없이 직접 계산으로 정함.
- 데이터: 없음.
- 모델·설정: 시험판은 HTML 하나 + 2D 캔버스, 부품 6개 아치 다리, 60초.
- 결과 파일: docs/2026-12-14-rollercoaster-design.md (확인 대기), archive/2026-12-14-bridge-spike.html (시험판, 비공개 링크 https://claude.ai/artifact/FEVwyNHQrxVRNs5p3UCY3u)

## 2026-12-14 구현 계획

- 한 일: 사용자가 설계를 확인함. 구현 계획(작업 8개: 뼈대·색 / 구간 모양 / 물리·조정 / 부품 점수 / 한 판 진행 / 조립 장면 / 나머지 장면 / 배포 준비)을 씀. 마찰 시작값을 손 계산으로 정함(BASE_LOSS 0.05, DEFECT_LOSS 2.0).
- 결과 파일: docs/2026-12-14-rollercoaster-plan.md

## 2026-12-14 구현 (브랜치 feat/game, 직접 실행)

- 사용자: 직접 실행, 이 프로젝트는 push 를 묻지 않아도 됨. 게임 이름은 임시 "코스터 공방", 레포 yongbard/coaster-craft 로 정함(제 판단, 바꿀 수 있음).
- Task 1 ~ 5 계산(시험 45개): 물감 섞기, 구간 모양, 시운전 물리(마찰 BASE_LOSS 0.05 / DEFECT_LOSS 2.0 으로 조정 목표 5줄 통과), 부품 점수, 한 판 진행.
- Task 6 ~ 7 화면: 조립, 고르기, 색칠, 시운전, 결과. 헤드리스 크롬(390×844) 확인: 평지·평지·평지 완주 277, 360도 먼저 → 구간 1 떨어짐 0점, 급강하·360도·평지 완주 876, 언덕·급강하·360도 완주 923, 길이를 누른 채 시간 끝 → 오류 없음.
- Task 8 배포: Vite base /coaster-craft/, .github/workflows/pages.yml.
- 결과: https://yongbard.github.io/coaster-craft/

## 2026-12-14 최종 검토·배포

- 새 검토자(opus) 전체 검토 뒤 고침: 저장소가 막힌 브라우저에서 게임이 시작 안 되던 문제, 두 손가락을 쓰면 조립 입력이 잠기던 문제(헤드리스 크롬 확인 .superpowers/check-fingers.mjs). 시험 46개.
- 미룬 작은 과제: 길이·각도 단계 중 화면 회전 시 부품 어긋남, 360도 탈선 지점이 붉은 이음새와 다름, 앞 구간 탈선 확정 시 고르기 화면 이유 표시 없음, vite.config.ts 중복 base.
- main 합침(fast-forward), 공개 레포 yongbard/coaster-craft 생성·push, Pages(GitHub Actions) 켬. Actions 성공, https://yongbard.github.io/coaster-craft/ 응답 200, 헤드리스 크롬으로 고르기 화면까지 확인.
