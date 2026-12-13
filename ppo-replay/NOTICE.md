# 학습 화면 재생 출처

K1 외형의 원본은 ROBOTIS의 [ai_sapiens](https://github.com/ROBOTIS-GIT/ai_sapiens/tree/0f1ca21e657c27aacd8a84d9ad3f1c7284c1aa03) 저장소에 있는 K1 Rev.1 시각화 메시다. 모델의 삼각형 수를 거리별로 줄이고, 브라우저 재생용으로 좌표계와 링크별 배치를 변환했다. [ROBOTIS Apache 2.0 라이선스](ROBOTIS-LICENSE.txt)

브라우저의 3D 재생기는 [Three.js 0.183.0](https://github.com/mrdoob/three.js/tree/r183)을 사용한다. [Three.js MIT 라이선스](vendor/THREE-LICENSE.txt)

재생 데이터는 학습 시드 42로 실행한 Isaac Sim PhysX 훈련에서 각 병렬 환경의 몸체 중심 14개를 샘플링한 결과다. 브라우저는 샘플링된 좌표에 K1 외형을 맞춰 자세를 표시한다. 세부 관절 회전은 이 좌표로부터 근사한다.

표지와 동작 비교 영상에는 같은 ROBOTIS K1 모델과 메시를 사용했다. 표지는 완주한 첫 시행의 1.06초, 2.68초, 6.80초 자세를 한 화면에 재배치한 장면이다. 동작 비교와 조기 종료 영상에서는 Isaac Sim에 기록된 몸통 위치·회전과 관절각 23개를 MuJoCo에 적용해 렌더링했다. 참조 모션과 최종 정책은 골반의 수평 위치를 따라가며, 두 평가 시행을 비교하는 영상은 고정 카메라를 사용한다.

[팔 보정 전후 이미지](../assets/k1-arm-pair.webp)는 같은 모델로 학습 전 참조 자세를 MuJoCo에서 렌더링했다. 오른손을 쉽게 찾을 수 있도록 분홍색으로 표시했다.
