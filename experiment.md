# 영상 기반 K1 동작 추종 실험

## 연구 질문

단일 카메라 영상에서 추정한 15초 안무를 ROBOTIS K1 Rev.1이 물리 시뮬레이션에서 끝까지 추종할 수 있을까? 영상에서 만든 하나의 참조로 PPO 정책을 학습하고, 같은 학습에서 저장한 체크포인트를 공통 평가 설정으로 비교했다.

## 학습 참조

ILLIT 〈Cherish (My Love)〉 고정캠의 15초 후렴에서 한 사람을 추적했다. 30 fps 입력에서 ViTPose가 인체 관절점 77개의 화면 좌표와 신뢰도를 추정했다. GEM-X의 고정 카메라 설정으로 3D 자세와 몸통 경로를 복원했고, SOMA Retargeter에서 K1 Rev.1의 23개 관절로 옮겼다. 관절 속도와 팔의 자기 관통을 점검한 뒤 바닥 높이를 정렬했다. 최종 학습 참조는 `floor_only.npz`이며 50 Hz, 749프레임이다. [원본 영상과 K1 참조 나란히 보기](https://jhyeong687.github.io/illit-cherish-k1/#chorus)

## PPO 학습

| 항목 | 설정 |
| --- | --- |
| 시뮬레이터 | Isaac Sim 6.2.0 PhysX, Isaac Lab 3.0.0 |
| 프리셋 | Cyclo Lab `ab57a0a1c`의 BeyondMimic K1 Rev.1 |
| 계산 환경 | RTX 4090, PhysX 병렬 환경 2,048개 |
| 제어 주기 | 정책 50 Hz, 물리 200 Hz |
| PPO | 환경마다 24스텝 수집 후 업데이트, 클리핑 폭 0.2 |
| 학습 | 시드 42, PPO 업데이트 5,000회 |

정책은 참조와 현재 몸통·관절 상태를 관측한다. 정책 출력은 관절별 스케일을 적용한 뒤 기본 관절 위치에 더해 위치 목표로 사용한다. 보상은 몸통과 링크의 자세·속도 추종을 평가하고, 급격한 명령 변화와 관절 한계 위반에 비용을 준다.

`model_500.pt`의 정책과 옵티마이저를 복원해 같은 학습을 이어갔다. 시뮬레이터 상태와 참조 시작 프레임 샘플러는 재개 시 초기화했다. [학습 보상과 에피소드 길이](assets/k1-ppo-learning.png)

전체 3D와 3D 근접 영상은 PhysX에서 저장한 14개 링크 위치에 K1 외형을 맞춘 재생이다. 선택한 9대의 저장 관절·몸통 자세는 Isaac Sim 장면으로 따로 렌더링했다. [2,048대 재생기](https://jhyeong687.github.io/illit-cherish-k1/#ppo-replay) · [재생 자료 출처](ppo-replay/NOTICE.md)

## 체크포인트 평가

시드 901에서 체크포인트마다 초기 상태를 교란한 32회 시행을 실행했다. 참조의 첫 프레임에서 시작하고 평가 중 관측 노이즈와 밀기 외란을 껐다. 50 Hz로 748스텝을 실행해 14.96초까지 종료 조건이 발생하지 않으면 완주로 집계했다.

| 체크포인트 | 완주 | 킥 구간 도달 | 오른쪽 발목 이동 중앙값 | 관절 MAE 중앙값 |
| --- | ---: | ---: | ---: | ---: |
| `model_500.pt` | 26/32 | 26 | 0.03 cm | 0.185 rad |
| `model_2000.pt` | 32/32 | 32 | 2.84 cm | 0.159 rad |
| `model_4999.pt` | **31/32** | **31** | **1.46 cm** | **0.140 rad** |

관절 오차는 종료 전 스텝과 23개 관절에 대해 절대 오차를 시행별로 평균한 뒤 32회의 중앙값을 계산했다. 오른쪽 발목 이동은 킥 구간 13.12-13.32초를 끝까지 지난 시행에서, 구간 시작점 대비 최대 수평 이동량을 시행별로 계산한 뒤 중앙값을 냈다.

관절 오차 중앙값은 학습이 진행되며 줄었다. 완주는 중간 체크포인트에서 32회, 최종 체크포인트에서 31회였다. 이 결과는 하나의 참조 동작, 한 학습 시드와 한 평가 시드에서 얻은 시뮬레이션 결과다.

[최종 연구 보고서](assets/cherish-k1-ppo-report.pdf) · [중간 체크포인트 평가](assets/cherish-k1-ppo-interim.pdf) · [평가 수치 JSON](assets/k1-ppo-evaluation.json) · [최종 정책 영상](https://jhyeong687.github.io/illit-cherish-k1/#ppo-a-final)

[원본 안무](https://www.youtube.com/watch?v=bD9aJN48kuE) · [ROBOTIS Cyclo Lab](https://docs.robotis.com/docs/systems/aisapiens/reinforcement_learning/cyclo_lab/mimic/) · [BeyondMimic](https://arxiv.org/abs/2508.08241) · [PPO](https://arxiv.org/abs/1707.06347)
