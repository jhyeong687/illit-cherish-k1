# ILLIT 〈Cherish (My Love)〉 K1 시뮬레이션 준비 기록

2026년 12월 7일 · 영상 추출, 로컬 검증 및 CYCLO Studio 실행 기록

## 입력 영상과 구간 선택

원본은 사용자가 올린 카카오톡 화면 녹화 파일이다. 30fps, 1,226개 영상 프레임, 약 40.87초다. 저장 프레임은 886×1920이고 회전 메타데이터를 적용하면 1920×886 가로 영상으로 보인다. 1.5배속 표시가 보이는 도입과 휴대폰 제어 화면이 들어간 후반부를 뺐다. **이 기록의 타임코드는 첨부 파일 기준**이다. [공식 고정캠](https://www.youtube.com/watch?v=bD9aJN48kuE)

| 용도 | 첨부 파일 구간 | 처리 |
| --- | --- | --- |
| 로컬 모션캡처 | 13.20초부터 27.40초 직전 | 회전을 실제 픽셀에 적용한 1280×590, 30fps, 426프레임. 오디오 제거 |
| Studio 영상 입력 | 19.40초부터 27.40초 직전 | 고정된 384×502 전신 크롭, 30fps, 240프레임. H.264 MP4, 무음 |

화면 오른쪽 회색 바지 멤버를 대상으로 선택했다. 짧은 영상은 옆 멤버와 몸통이 겹치는 구간을 줄이면서 팔 포즈, 방향 변화, 한 발로 버티며 다른 발을 드는 동작을 남겼다. 왼쪽 가장자리에 다른 멤버의 손이나 신발 일부가 보이는 프레임이 있다. K1에서 손가락 모양의 재현보다 팔꿈치와 양 손목의 위치 관계, 스텝 방향, 차는 발과 지지 발의 구분을 확인한다.

## 모델 및 변환 설정

- **2D** · ViTPose SOMA 77점 ONNX. ONNX Runtime 1.32.0의 CoreML 및 CPU 실행 프로바이더. 고정 바운딩 박스 `[845, 90, 1152, 550]`과 기존 정규화 스케일 1.1을 사용했다. 픽셀 좌표는 1280×590 영상 기준이다. 좌우 뒤집기를 함께 추론해 평균하는 기존 코드를 사용했다.
- **3D** · ROBOTIS GEM-X `db9443389c48b247b7939dea72c9ec60fbb219a2`. NVIDIA 가중치의 고정 리비전 `5b9a69d5ed4713ac4ba2a63b335e66db87279a3e`, 정지 카메라, ONNX denoiser와 CPU 디코딩. 카메라가 고정된 구간만 입력에 포함했다.
- **리타게팅** · ROBOTIS SOMA Retargeter `8728323fddeff1e2da1dd12dbd2e566ebe5cb3f1`. 기존 macOS 프레임 복사 수정이 적용된 Newton/Warp CPU 경로와 K1 Rev.1 설정을 재사용했다.
- **로컬 검증** · 23관절의 K1 Rev.1 MuJoCo 모델, Python 3.12.13, MuJoCo 3.5.0. 원본 30Hz SOMA CSV를 Cyclo MJLab의 50Hz 참조 형식으로 변환했다. Rev.2 외란 실험 모델과 관절·체크포인트 호환성을 가정하지 않는다.

[ROBOTIS GEM-X](https://docs.robotis.com/docs/systems/aisapiens/motion_generation/gem-x/) · [SOMA Retargeter](https://docs.robotis.com/docs/systems/aisapiens/motion_generation_retargeting/soma_retargeter/) · [공식 모션 준비 안내](https://docs.robotis.com/docs/systems/aisapiens/reinforcement_learning/motion_preparation/)

## 중간 문제와 처리

1. 공식 링크는 브라우저에서 재생됐지만 영상 파일 요청은 HTTP 403이었다. 첨부 파일을 로컬 원본으로 사용해 해결했다.
2. 업로드 영상은 회전 플래그, 배속 전환, 휴대폰 제어 화면이 있었다. 화면 회전을 내보낸 픽셀에 적용하고 안정적인 후렴 구간만 잘랐다.
3. 단독 크롭을 넓게 잡으면 옆 무용수의 몸 일부가 들어왔다. Studio용 영상은 짧은 후렴 구간과 고정된 오른쪽 크롭으로 줄였다. 모델 추론에는 더 넓은 전체 프레임과 명시적인 대상 박스를 제공했다.
4. 공식 로더를 검사하는 첫 Python 환경에 PyTorch가 없었다. PyTorch 및 MuJoCo가 설치된 기존 GEM-X 환경으로 로더를 확인했다. 정지 자세만 반복하는 예전 대조군이 검사에서 걸리는 것과 정상 모션 대조군이 통과하는 것을 확인했다.
5. 원본 K1 CSV의 루트 높이 기준이 MuJoCo 바닥과 달라 발바닥이 내려갔다. 사람이 발을 차는 동안에도 한 발이 받치는 이 구간에서는 더 낮은 쪽 발바닥을 지지 기준으로 삼아, 골반 높이만 시간 방향으로 매끈하게 정렬했다. 수평 루트 이동, 몸통 회전, 관절 각도는 유지했다. 이 보정은 구간 내 지지 가정이 들어간 기구학 조정이다.
6. 보정 CSV로 재변환할 때 원본 SOMA 변환기는 하이픈 옵션을 지원했으나, 범용 CSV 변환기는 밑줄 옵션을 사용했다. 범용 변환기의 실제 인자에 맞춰 출력까지 재실행했다.
7. 설치된 FFmpeg 빌드에서 WebP 스틸을 쓸 때 인코더 선택 오류가 났다. 이미 H.264로 재생을 내보낸 파일에서 OpenCV로 첫 프레임을 읽어 포스터를 생성했다.

## 실제 출력과 검증

ViTPose의 426×77 관절점 전부를 저장했다. 관절점 신뢰도 10·50·90 분위수는 약 **0.675·0.886·0.959**였다. 왼쪽·오른쪽 손목의 중앙값은 0.888·0.908, 발목은 0.905·0.907이었다. 이는 모델 점수다. 좌표 정답과 비교한 오차로 해석하지 않는다. 첨부 영상 16·20·24·26초에서 같은 사람의 실제 원본과 추출선을 대조했다. 2D 처리까지 458.57초, 3D 저장까지 462.76초가 걸렸다.

| 같은 8초 50Hz 참조 · 첫 검증 | 원본 리타게팅 | 바닥 높이 정렬 후 |
| --- | ---: | ---: |
| 샘플 수 | 399 | 399 |
| 최저 발바닥 높이 | −84.07cm | +0.041cm |
| 2cm 초과 바닥 관통 | 399/399 | 0/399 |
| 0.01rad 초과 관절 한계 위반 | 0/399 | 0/399 |
| MuJoCo 단순 PD에서 골반 45cm 미만 첫 시점 | 0.02초 | 1.10초 |

바닥 정렬에 사용한 루트 높이 보정은 70.89~84.29cm였다. 정렬 후 399개 관절 자세가 모두 달랐고, 공식 BeyondMimic `ReferenceTrajectory` 로더가 50Hz·23관절·25개 로봇 링크의 참조를 읽었다. 원본 8초 영상과 로봇 확대 재생은 둘 다 8.00초로 내보냈다. 로봇 영상은 보정한 참조 자세를 MuJoCo 모델에 적용한 화면이다. 단순 관절 PD는 골반의 목표 경로를 계속 추종하는 제어기가 아니다. PD 낙상은 학습 정책 평가의 비교 기준으로 기록한다.

프로젝트 페이지의 왼쪽 원본 영상과 오른쪽 MuJoCo 영상은 한 타임라인을 쓴다. 왼쪽 ViTPose 오버레이는 30fps 원본의 프레임 번호에 맞춰 저장된 좌표를 그린다. 스틸 비교는 같은 시간의 원본과 추출좌표를 쌍으로 표시한다.

### 재실행 순서

기존 맥 K1 실험 환경과 같은 모델·가중치를 설치한 상태에서, 작업 폴더의 `mocap_local.py`에 1280×590 정규화 영상과 대상 박스를 넣는다. `retarget_reference.sh`는 저장된 `hpe_results.pt`를 K1 CSV로 내보내고 원본 50Hz 파일을 검사한다. `check_short_variants.sh`는 SOMA CSV의 187~426번 행을 취해 8초 원본과 지지 발 정렬 버전을 비교한다. 이전 K1 실험의 `motion_qc.py`와 공식 변환기 및 모델 경로를 재사용한다. [이전 K1 실험의 실행 환경](https://github.com/jhyeong687/k1-tripathy-motion-imitation)

재현 ZIP의 `motions`에는 최종 50Hz 참조 CSV·NPZ, 높이 정렬 대조군, 보정 전 50Hz 참조, 원본 SOMA CSV가 들어 있다. `observations`에는 실제 ViTPose 2D와 GEM-X 3D 출력이, `checks`에는 발바닥·관절·PD 및 공식 학습 설정 검사가 들어 있다.

## OH! GYM! 선행 사례와 방법 점검

| 공개 사례 | 우리 프로젝트에서 대조한 부분 |
| --- | --- |
| 1기 서울대 SHAPE | K1으로 ATEEZ 〈Bad〉 안무를 실물에서 시연했다. 공개 영상에서 결과를 확인했고, 공개된 영상만으로 동일한 입력이나 학습 설정을 재현할 수 있는지는 확인하지 못했다. |
| 1기 연세대 RoboIN | 태권도 영상에 GVHMR 또는 GEM-X, GMR 리타게팅, PPO를 사용했다. 잘못된 FPS, 발 높이, 관절 속도를 훈련 전에 검사한 사례를 참고해 Cherish의 50Hz 변환과 발 위치, 좌측 무릎 속도를 확인했다. |
| 로보티즈 CORTIS 〈REDRED〉 | GEM-X → SOMA → K1 23관절 → BeyondMimic. 우리 로컬 추출과 리타게팅은 이 공식 흐름을 따른다. 공식 시연은 학습과 실물까지 완료했고, Cherish는 시뮬레이터 입력을 구성하고 검증했다. |
| OH! GYM! 2기 쇼케이스 | 로보티즈 공식 페이지에 Stray Kids 챌린지, 〈NEON〉 도입부, 아일릿 〈체포하겠어〉 K1 영상이 있다. 아일릿 영상은 〈Cherish〉와 다른 곡이다. 영상에서 학습 설정과 보정 대조 결과는 확인할 수 없었다. |

[OH! GYM! 공식 기록](https://www.robotis.com/ko/project/ohgym.php) · [서울대 SHAPE 안무 영상](https://www.youtube.com/watch?v=bZfO50X7K4s) · [2기 쇼케이스의 아일릿 커버](https://www.youtube.com/shorts/C5OV92MLRmE) · [연세대 RoboIN 코드](https://github.com/verithm/robotis-ohgym-roboin) · [RoboIN 검사 코드](https://github.com/verithm/robotis-ohgym-roboin/blob/b52599ea526c3f6e80ef019f5a3517e1ed86c646/scripts/gate_reference_motion.py) · [로보티즈 REDRED 기술 기록](https://docs.robotis.com/technical-story/ai-sapiens-building-humanoid-skills/)

### 로컬 수정과 다시 확인한 실패

1. **왼쪽 무릎 순간 속도.** 50Hz 중앙차분 기준으로 클립 4.12초에서 12.27rad/s를 기록했다. RoboIN이 사용한 Rev.1 기준은 11.519rad/s다. 양옆 두 샘플을 각각 0.995° 조정해 최대 11.43rad/s로 낮췄다. 바닥 높이를 다시 계산했으며, 두 비교 입력에 이 변경을 동일하게 적용했다. 최종 23관절은 모두 같은 속도 기준 이내이고 ±π에 고정된 프레임은 0개다.
2. **킥 지지 발의 수평 이동.** 발바닥이 바닥 1.5cm 이내에 있고, 원본 ViTPose 발목의 신뢰도가 0.5 이상이며, 앞뒤 0.10초 창에서 좌표 변화가 각 축 10px 이내인 경우를 지지 후보로 삼았다. 8프레임 이상 연속한 후보 17개를 얻었다. 후보에 연속한 발 위치 차이와 골반 이동·속도·가속도의 비용을 함께 최소화해 골반 X·Y만 바꿨다. 최종 변환 후 두 입력의 관절 각·관절 속도·링크 높이가 동일함을 검사했다.
3. **움직이는 발을 지지로 오인하는 문제.** 로봇 발이 바닥에 가깝다는 기준 하나만 쓰면 클립 2.8초 부근처럼 원본에서 실제로 옮기는 발도 묶인다. 원본 영상에서 발목이 거의 멈춘 구간을 추가 조건으로 사용했다. 이 조건은 픽셀 움직임을 이용한 근사이며, 발의 하중이나 지면 반력은 측정하지 않았다.
4. **보정 과다.** 가중치 256은 표의 킥 이동량을 0.58cm까지 낮췄지만, 골반 수평 속도 99분위수를 1.08m/s까지 높였다. 발을 덜 미끄러뜨리면서 골반 경로 변화도 제한한 중간 가중치 64를 선택했다. 중간값의 최대 수평 보정은 10.74cm였다.

| 0.20초 구간의 발 수평 이동 및 골반 경로 | 높이 정렬 | 가중치 16 | 가중치 64 | 가중치 256 |
| --- | ---: | ---: | ---: | ---: |
| 킥 중 오른발, 재생 6.32~6.52초 | 16.50cm | 6.06cm | 2.20cm | 0.58cm |
| 영상 지지 후보 창 156개의 중앙값 | 4.08cm | 1.56cm | 0.87cm | 0.53cm |
| 낮은 발 창 401개의 중앙값 | 5.63cm | 3.52cm | 2.80cm | 2.48cm |
| 골반 수평 속도 99분위수 | 0.73m/s | 0.75m/s | 0.93m/s | 1.08m/s |

킥 구간은 첨부 영상 25.72~25.92초이며, 공개 페이지의 오른쪽 영상을 전환해 같은 시점에서 볼 수 있다. 구간 창에는 같은 발과 시간이 겹치는 표본이 있으므로 독립 시행으로 집계하지 않는다. 두 입력의 단순 PD는 골반 45cm 미만에 모두 1.10초에 도달했다. 같은 MuJoCo 기준으로 로보티즈 공식 Dance1 참조를 넣은 PD는 1.24초에 같은 낙상 기준에 도달했고, 제공된 정책 ONNX는 6.00초 시뮬레이션을 해당 기준 위에서 끝냈다. 이 대조는 낙상 검사의 작동을 확인하는 용도이며 Cherish의 학습 성공률은 아직 측정하지 않았다.

### 지원서에서 검증할 질문

**영상에서 추정한 지지 발 구간으로 참조의 수평 경로를 보정하면, K1이 한 발 킥과 박자를 유지하면서 8초를 끝까지 수행할 확률이 높아질까?**

높이 정렬만 한 입력 A와 지지 발을 추가 보정한 입력 B를 K1 Rev.1의 동일한 BeyondMimic PPO 프리셋에서 학습한다. 각 조건에 같은 세 가지 시드, 보상, 반복 수와 평가 초기 상태를 사용한다. 평가용 안무 구간은 학습된 정책을 보기 전에 원본 영상에서 별도로 표시한다. 8초 완주율, 낙상 시점, 킥과 팔 동작의 타이밍 오차, 지지 발 이동량을 함께 기록한다. 무외란 결과를 먼저 얻은 뒤 동일한 외란에서 두 정책을 비교한다. 이번 8초에서 얻는 결과의 범위는 해당 클립과 모의 조건까지다. 일반화는 다른 클립으로 따로 시험한다. [BeyondMimic 논문](https://arxiv.org/abs/2508.08241)

## CYCLO에서 이어가는 위치

브라우저에서 **시뮬레이션 → Sapiens K1 → 동작 생성 → 영상**을 연다. 함께 제공된 무음 8초 MP4가 이 경로의 첫 입력이었다. 공식 조건은 MP4, 2초~5분, 500MiB 이하다. 최초 로컬 준비 단계에서는 공식 로더 검사를 끝내고 클라우드 학습은 실행 전에 멈췄다. 로그인한 Studio에서 진행한 작업은 아래 실행 기록에 남겼다.

Studio에서 MP4로 새 참조를 만들면, 이 페이지에서 검증한 보정본과 다른 입력이 생성된다. 재생 6.32초 부근의 킥과 지지 발을 미리보기에서 확인하고, 통과하면 Studio의 기본 Mimic 설정을 첫 동작 데모에 사용한다. **정확히 같은 보정본을 비교하는 실험은 로컬 형식 NPZ 두 개를 Cyclo MJLab에 넣는 경로**로 준비했다. Studio의 **Training → Upload file**에는 CYCLO 호환 형식 ZIP이 필요하다. 재현 ZIP은 일반 실험 묶음으로 제공한다. [CYCLO Studio Simulation](https://docs.robotis.com/docs/software/cyclo/studio/simulation/) · [Cyclo MJLab 공식 학습 안내](https://docs.robotis.com/docs/systems/aisapiens/reinforcement_learning/cyclo_mjlab/mimic/)

### 정확한 참조를 쓰는 로컬 설정

공식 `Cyclo-BeyondMimic-K1-Rev1-Dance1` 프리셋을 읽고 내장 Rev.1 모델을 컴파일했다. 학습 명령이 사용하는 공식 로더가 A와 B 모두를 50Hz·399프레임·23관절로 읽었고, 로봇 링크 25개 중 프리셋의 추종 링크 14개를 확인했다. 물리 200Hz, 정책 50Hz다. 설치된 Cyclo MJLab 스냅샷 `29bdd9715bb47e1eec538a37de88491a4ee1b42e`의 기본값은 병렬 환경 4,096개, PPO 반복 30,000회, 시드 42다. 이 수치는 macOS에서 실행한 성능이나 Studio의 서버 프리셋을 나타내지 않는다. 학습 환경이나 러너를 시작하지 않았다.

아래는 공식 Cyclo MJLab 작업 폴더에서 사용하는 실행 형식이다. 비교 조건을 바꿀 때는 `--motion-file`을 `illit_cherish_k1_rev1_floor_only.npz`로 바꾼다. 전체 규모는 CUDA 환경에서 결정하며 맥에서 확인한 범위는 추출, 참조 생성, 렌더, PD 및 로더 검사다.

```bash
python scripts/reinforcement_learning/train.py Cyclo-BeyondMimic-K1-Rev1-Dance1 \
  --motion-file /absolute/path/to/illit_cherish_k1_rev1_50hz.npz
```

### 재현 ZIP에서 같은 비교 입력 만들기

ZIP을 풀고 K1 Rev.1 MuJoCo `scene.xml` 경로를 `k1_scene`에 지정한다. `converter`는 공식 `csv_to_npz.py` 경로이며 `PYTHONPATH`에는 `motion_qc.py`가 있는 이전 K1 실험 폴더를 둔다. 첨부 영상 구간으로 추출한 실제 발목 좌표는 `observations/source_ankles_19p40_27p40.npy`에 들어 있다. 열 순서는 왼발·오른발이고 마지막 축은 x·y·신뢰도다.

```bash
python scripts/check_joint_rates.py motions/illit_cherish_k1_rev1_raw.npz \
  --canonical-csv motions/illit_cherish_k1_rev1_raw.csv \
  --apply-cherish-correction rate.csv
python "$converter" -f rate.csv --model "$k1_scene" \
  --input_fps 50 --output_fps 50 --output_name rate_raw.npz
python scripts/phase_height.py rate_raw.csv rate_raw.npz "$k1_scene" \
  floor_input.csv --source-start 19.4
python "$converter" -f floor_input.csv --model "$k1_scene" \
  --input_fps 50 --output_fps 50 --output_name floor.npz
python scripts/contact_refine.py "$k1_scene" floor.npz floor.csv \
  observations/source_ankles_19p40_27p40.npy contact_input.csv --contact-weight 64
python "$converter" -f contact_input.csv --model "$k1_scene" \
  --input_fps 50 --output_fps 50 --output_name contact.npz
python scripts/check_training_config.py /path/to/cyclo_mjlab floor.npz contact.npz
```

## CYCLO Studio 실행 기록

프로젝트는 `ILLIT Cherish · K1 Mimic`이며, 첫 클라우드 작업 전 잔액은 모션 생성 5시간과 학습 10시간이었다. 영상 생성의 기본 시드 1을 유지했다.

| 입력 | Studio 결과 | 다음에 바꾼 점 |
| --- | --- | --- |
| 원본 8.0초, 30fps, 240프레임 | 업로드 검증 후 영상 추적과 K1 리타게팅까지 진행했다. 마지막에 `SELF_COLLISION_FAILED`로 중단했다. | 오류 화면에는 충돌 링크와 프레임이 없어서, 로컬 참조를 MuJoCo의 자기 접촉으로 따로 검사했다. |
| 킥까지의 2.4초, 30fps, 72프레임 | 영상 모션 후보 1개를 생성했다. 입력 영상과 K1 기구학 비교 타임라인이 2.4초로 열렸다. | 기존 8초 클립의 4.07~6.47초 구간을 사용했다. 원본 화면 녹화에서는 23.47~25.87초에 해당한다. |
| 로컬에서 자기 충돌을 보정한 8초 ZIP | 오른쪽 학습 화면은 «모션 확인 중»에 머물렀다. Safari 개발자 도구의 네트워크 기록에서 Studio의 모션 가져오기 요청에 HTTP 403을 확인했다. | Studio가 이 ZIP을 학습 입력으로 받아들였는지는 확인되지 않았다. 로컬 Cyclo MJLab에서는 파일 형식과 기구학을 검증했다. |
| 대체 8.0초, 30fps, 240프레임 | 업로드 검증과 영상 추적을 지나 K1 리타게팅 단계에서 `SELF_COLLISION_TIMEOUT`으로 중단했다. | 첨부 영상 17.87~25.87초로 변경했다. 킥은 포함하고 뒤쪽의 큰 손–머리 겹침 후보 구간을 제외했다. |

별도의 로컬 Rev.1 참조에서는 양손, 손과 몸통, 손과 머리의 자기 접촉이 발견됐다. 손과 머리의 깊은 관통 구간은 재생 6.52~6.70초였다. Studio에서 자체 생성한 참조는 별도 파일이므로 이 구간을 서버 오류의 특정 원인으로 단정할 수 없다. 짧은 클립에서 해당 구간을 제외한 뒤 생성이 성공했다.

전체 8초를 살리기 위한 별도 참조는 두 팔 관절만 조정했다. MuJoCo 접촉 기하를 기준으로 팔 자세 변화량과 프레임 간 보정량에 비용을 두고 손의 겹침을 줄였다. 팔의 최대 각도 조정은 11.80°였다. 최종 NPZ에서 0.5mm 넘는 관통이 검출된 프레임은 399개 중 70개에서 0개로 줄었다. 두 발목 경로와 하체 관절 값은 원래 지지 발 보정 참조와 동일했다. 공식 로더는 50Hz, 399프레임, 23관절을 읽었다. 이 검사는 로컬 기구학 검증이며 학습이나 물리 완주 결과는 이전과 동일하게 별도의 검증 항목이다.

### 첫 Studio 학습 실행

생성에 성공한 2.4초 참조를 `Cherish · 2.4s Kick Mimic`에 선택했다. 기본 보상과 5,000회 목표를 사용하고, 무료 학습 잔액의 L4 프로필에서 시작했다. Studio에 작업이 생성됐고 학습 공간 준비 상태에서 L4 기준 약 5시간의 예약이 표시됐다. 예약은 학습이 끝났다는 뜻이 아니며 실제 소요 시간은 학습 기록을 따라 확인한다. 결과는 CYCLO Studio 3D Play에서 시뮬레이션으로 평가한다. 2.4초 결과로 전체 8초 완주율을 판단하지 않는다.

### 화면 속에서 하는 학습

`Cyclo-Mimic-K1-Rev1-Custom`은 2.4초 영상에서 만든 50 Hz·119프레임의 K1 참조를 사용한다. 매 20 ms마다 정책에 참조 모션 명령, 몸 기준 방향과 각속도, 관절 위치·속도, 직전 제어 명령을 포함한 124개 값이 들어간다. 정책은 23개 관절의 위치 목표를 출력한다. 물리 엔진은 5 ms마다 움직이므로 관절 목표 한 번에 물리 스텝 네 번이 진행된다.

L4에서 4,096개 환경을 병렬로 실행하고, 대시보드에는 16대가 표시된다. 공식 재생 패키지의 `agent.yaml`에서 PPO, 시드 1, 환경당 반복 한 번에 24스텝, 목표 5,000회, 500회 저장 주기를 확인했다. 몸 위치·회전·선속도·각속도의 참조 추종을 보상하며 관절 토크, 명령의 변화, 의도하지 않은 접촉에는 비용을 둔다. 화면에 표시되는 리워드는 이 보상 함수의 학습 집계다. 안무를 끝까지 따라가는지와 지지 발이 얼마나 밀리는지는 별도의 물리 재생에서 확인한다.

### 2026년 12월 8일 00:05:05 KST 관측

Studio 대시보드는 학습 중, **1,251 / 5,000회 (25.02%)**, 최근 평균 리워드 **6.78**, 평균 에피소드 길이 **119스텝**을 표시했다. 이 시점의 예상 잔여는 약 129분이었다. 500회와 1,000회 체크포인트는 둘 다 3D Play에서 테스트 가능한 상태였고, 각 원본 체크포인트와 재생 패키지의 출처 해시를 대조해 로컬에 보관했다.

| Studio 체크포인트 카드 | 500회 | 1,000회 |
| --- | ---: | ---: |
| 평균 보상 | 5.20 | 6.55 |
| 평균 에피소드 길이 | 117.56스텝 | 119스텝 |
| 시간 제한 종료 비율 | 97% | 99% |

프로젝트 페이지의 두 영상은 12월 7일 23:50 KST에 실제 Studio에서 캡처했다. 첫 영상은 클라우드 훈련 중 표시된 로봇과 대시보드다. 두 번째 영상은 입력 안무와 참조 자세를 함께 재생한 미리보기다. 학습 정책의 3D Play 평가는 이 기록 시점에 아직 진행 전이다.

[실제 학습 대시보드 MP4](assets/studio-training.mp4) · [원본과 K1 미리보기 MP4](assets/studio-kick-preview.mp4) · [학습 설정과 관측값 JSON](assets/studio-training-snapshot.json)
