# Cherish / K1 실험 코드

한 번의 PPO 학습과 그 기록을 분석하는 데 사용한 코드다. 학습 시드 42, 평가 시드 901, K1 Rev.1과 바닥 높이를 맞춘 참조 한 가지를 사용했다. 이 폴더에서 재현할 수 있는 범위는 공개한 측정값으로 두 그래프와 통계를 다시 계산하는 과정이다. 학습 가중치와 전체 자세 기록은 포함하지 않았다.

## 그래프 다시 계산하기

Python 3과 NumPy를 준비한 뒤 저장소 최상위 폴더에서 실행한다.

```sh
python3 analysis/diagnostics.py > diagnostics.json
```

[시행별 측정값](measurements.npz)에서 [페이지의 그래프 데이터](../assets/k1-diagnostics.json)를 계산한다. 모든 배열은 50 Hz 기준이고 시행 번호는 0부터 시작한다. 페이지에는 1부터 표시한다.

| 배열 | 크기 | 의미 |
| --- | --- | --- |
| `completed` | 32 | 최종 정책의 14.96초 완주 여부 |
| `pelvis_cm` | 183 × 32 | 0.02~3.66초 골반 높이 |
| `mae_rad` | 183 × 32 | 같은 시각에 23개 관절에서 측정한 평균 절대 오차 |
| `left_ankle_cm` | 31 × 31 | 13.00~13.60초의 31개 시점과 완주한 31회의 왼쪽 발목 높이 |
| `target_left_cm` | 31 | 같은 구간의 참조 모션 왼쪽 발목 높이 |

첫 번째 시행의 영상은 완주 예시다. 그래프의 완주 곡선은 각 시점에서 완주한 31회의 중앙값이다. 다섯 번째 시행은 3.68초에 종료됐다. 해당 스텝의 자세는 이미 초기화되어 3.66초까지의 값만 사용한다.

킥 높이는 학습 후에 추가로 분석했다. 저장한 골반 위치, 회전과 23개 관절각을 [K1 Rev.1 모델](https://github.com/ROBOTIS-GIT/ai_sapiens/tree/0f1ca21e657c27aacd8a84d9ad3f1c7284c1aa03)에 적용하고 MuJoCo 순기구학으로 왼쪽 발목 링크의 원점 높이를 구했다. 각 시행의 최고 높이를 먼저 구한 뒤 31회의 중앙값을 계산한다. 오른쪽 발목은 기록된 좌표와 대조했다. 각 축의 최대 차이는 0.002 mm 미만이었다. 발바닥 간격이나 접촉 여부는 이 높이만으로 판정할 수 없다.

## 구현과 실행 조건

- [무릎 속도 제한](cap_knee_rate.py)과 [팔 자세 보정](refine_arm_clearance.py)은 50 Hz로 변환한 참조 궤적을 입력받는다. NumPy와 SciPy를 사용하며, 팔 보정에는 MuJoCo 모델이 필요하다. 팔 보정 스크립트에는 원래 별도 모듈에서 읽던 자세 로딩 부분을 포함했다.
- [평가 코드](evaluate_policy.py)는 Isaac Lab과 ROBOTIS Cyclo Lab, 학습된 체크포인트, 참조 파일이 필요하다. 리셋 직후 정렬 정보를 채우는 함수는 `initialize_aligned_reference`다.
- [분석 코드](diagnostics.py)의 `--extract` 옵션은 평가 원본 NPZ, 학습 참조 NPZ와 K1 모델의 scene.xml을 받아 측정값을 추출한다. 기본 실행에는 이 파일들이 필요 없다.
- [학습 설정 발췌](../assets/k1-ppo-settings.json)와 [5,000회 학습 기록](../assets/k1-learning.csv)에서 입력 크기, 관절별 스케일, 보상 가중치와 에피소드 길이를 확인할 수 있다.

[프로젝트 페이지](https://jhyeong687.github.io/illit-cherish-k1/) · [실험 기록](../experiment.md) · [재생 자료 출처](../ppo-replay/NOTICE.md)
