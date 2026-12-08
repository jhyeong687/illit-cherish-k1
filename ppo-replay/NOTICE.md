# 학습 화면 재생 출처

K1 외형의 원본은 ROBOTIS의 [ai_sapiens](https://github.com/ROBOTIS-GIT/ai_sapiens/tree/0f1ca21e657c27aacd8a84d9ad3f1c7284c1aa03) 저장소에 있는 K1 Rev.1 시각화 메시다. 모델의 삼각형 수를 거리별로 줄이고, 브라우저 재생용으로 좌표계와 링크별 배치를 변환했다. [ROBOTIS Apache 2.0 라이선스](ROBOTIS-LICENSE.txt)

이 페이지의 렌더링은 [Three.js 0.183.0](https://github.com/mrdoob/three.js/tree/r183)을 사용한다. [Three.js MIT 라이선스](vendor/THREE-LICENSE.txt)

재생 데이터는 조건 A, 학습 시드 42의 Isaac Sim PhysX 훈련에서 각 병렬 환경의 몸체 중심 14개를 샘플링한 결과다. 브라우저는 샘플링된 좌표에 K1 외형을 맞춰 자세를 표시한다. 세부 관절 회전은 이 좌표로부터 근사한다.
