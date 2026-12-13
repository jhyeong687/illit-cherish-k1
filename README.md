# CHERISH / ROBOTIS K1 전신 모션 추종

이진형 · 2026년 12월 · Isaac Lab 시뮬레이션

[프로젝트 페이지](https://jhyeong687.github.io/illit-cherish-k1/) · [동작 비교](https://jhyeong687.github.io/illit-cherish-k1/#chorus) · [PPO 학습 과정](https://jhyeong687.github.io/illit-cherish-k1/#overview) · [실패 분석](https://jhyeong687.github.io/illit-cherish-k1/#failure) · [3D 학습 재생](https://jhyeong687.github.io/illit-cherish-k1/#ppo-replay)

ILLIT 〈Cherish (My Love)〉의 15초 안무를 K1 Rev.1의 23개 관절에 옮겼다. 무릎 속도와 팔의 자기 관통을 보정한 뒤, ROBOTIS Cyclo Lab의 BeyondMimic 환경에서 RSL-RL의 PPO로 정책을 학습했다. 2,048개 병렬 환경에서 5,000회 업데이트했다.

최종 정책은 32회 중 31회가 14.96초를 완주했다. 시행별 관절 평균 절대 오차의 중앙값은 0.140 rad였다. 다섯 번째 시행은 3.68초에 조기 종료됐다. 킥 구간의 왼쪽 발목 최고 높이는 참조 동작에서 30.9 cm였고 완주한 31회의 중앙값은 8.3 cm였다.

한 동작과 한 쌍의 학습·평가 시드에서 얻은 시뮬레이션 결과다. 실물 K1에서는 검증하지 않았다.

- [실험 기록](experiment.md) · [연구 보고서 PDF](assets/cherish-k1-ppo-report.pdf) · [중간 평가 PDF](assets/cherish-k1-ppo-interim.pdf)
- [모션 보정과 평가 코드, 그래프 재계산](analysis/) · [평가 수치](assets/k1-ppo-evaluation.json) · [학습 설정](assets/k1-ppo-settings.json)

정적 HTML, CSS, JavaScript로 구성했다. 로컬에서 영상을 탐색하려면 HTTP 바이트 범위 요청을 지원하는 정적 서버가 필요하다.

안무와 원본 영상 · [ILLIT 공식 고정캠](https://www.youtube.com/watch?v=bD9aJN48kuE) · [시각화 출처](ppo-replay/NOTICE.md)
