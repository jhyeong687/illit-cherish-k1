# CHERISH / K1

ILLIT 〈Cherish (My Love)〉의 15초 후렴을 ROBOTIS K1 Rev.1에 옮기고 Isaac Lab에서 추종 정책을 학습한 시뮬레이션 프로젝트.

- [프로젝트 페이지](https://jhyeong687.github.io/illit-cherish-k1/)
- [Isaac Lab 학습 방법](https://jhyeong687.github.io/illit-cherish-k1/#overview) · [2,048대 병렬 학습 재생기](https://jhyeong687.github.io/illit-cherish-k1/#ppo-replay)
- [최종 평가](https://jhyeong687.github.io/illit-cherish-k1/#ppo-a-final) · [보고서 PDF](assets/cherish-k1-ppo-a-final.pdf) · [평가 데이터 JSON](assets/ppo-a-final-results.json)

바닥 높이를 정렬한 참조로 2,048개 병렬 환경에서 PPO 업데이트 5,000회를 진행했다. 최종 정책은 학습 시드 하나와 평가 시드 하나에서 32회 중 31회가 14.96초를 완주했다. 시행별 관절 평균 절대 오차의 중앙값은 0.140 rad였다.

프로젝트는 정적 HTML/CSS/JavaScript를 사용한다. 로컬에서 영상 탐색을 확인하려면 HTTP 바이트 범위 요청을 지원하는 정적 서버를 사용한다.

안무와 원본 영상 · [ILLIT 공식 고정캠](https://www.youtube.com/watch?v=bD9aJN48kuE).
