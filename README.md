# CHERISH / K1

단일 카메라 영상에서 추정한 15초 안무를 로보티즈 K1이 물리 시뮬레이션에서 끝까지 따라갈 수 있을까?

ILLIT 〈Cherish (My Love)〉의 안무에서 하나의 K1 참조 모션을 만들었다. Isaac Lab에서 병렬 환경 2,048개로 PPO를 5,000회 업데이트했다. 최종 정책은 32회 중 31회가 14.96초를 완주했고, 시행별 관절 평균 절대 오차의 중앙값은 0.140 rad였다.

- [프로젝트 페이지](https://jhyeong687.github.io/illit-cherish-k1/) · [병렬 학습 재생기](https://jhyeong687.github.io/illit-cherish-k1/#ppo-replay)
- [실험 기록](experiment.md) · [최종 보고서 PDF](assets/cherish-k1-ppo-report.pdf) · [체크포인트 평가 PDF](assets/cherish-k1-ppo-interim.pdf)
- [평가 수치 JSON](assets/k1-ppo-evaluation.json)

프로젝트는 정적 HTML/CSS/JavaScript를 사용한다. 로컬 영상 탐색에는 HTTP 바이트 범위 요청을 지원하는 정적 서버가 필요하다.

안무와 원본 영상 · [ILLIT 공식 고정캠](https://www.youtube.com/watch?v=bD9aJN48kuE)
