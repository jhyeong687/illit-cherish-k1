# CHERISH / K1

ILLIT 〈Cherish (My Love)〉의 영상 모션캡처와 ROBOTIS AI Sapiens K1 Rev.1 리타게팅을 기록한 독립 시뮬레이션 프로젝트.

- [프로젝트 페이지](https://jhyeong687.github.io/illit-cherish-k1/)
- [공식 고정캠 39.5초에서 시작하는 15초 후렴 비교](https://jhyeong687.github.io/illit-cherish-k1/#chorus)
- [실험 안내와 모션캡처·강화학습 원리](https://jhyeong687.github.io/illit-cherish-k1/#overview)
- [선행 사례, 프로젝트의 기여와 다음 검증](https://jhyeong687.github.io/illit-cherish-k1/#research)
- [모델, 추출 조건, 실패 및 해결 기록](experiment.md)
- [공식 Cyclo MJLab 로더 검사](assets/loader-check.json)
- [지지 발 보정 측정](assets/contact-refinement.json)
- [공식 K1 Rev.1 학습 설정 사전 검증](assets/training-preflight.json)
- [CYCLO 학습과 실제 화면 기록](https://jhyeong687.github.io/illit-cherish-k1/#training)
- [CYCLO 학습 설정과 중간 지표](assets/studio-training-snapshot.json)
- [CYCLO 최종 학습 지표](assets/studio-training-result.json)

왼쪽 안무 영상과 오른쪽 MuJoCo 참조 재생은 공통 타임라인을 사용한다. 오른쪽에서 바닥 높이만 정렬한 참조와 지지 발을 보정한 참조를 바꿔 볼 수 있다. 관절점은 같은 원본 프레임에서 실제 ViTPose가 반환한 좌표와 신뢰도다. 전체 8초는 로컬 참조이며, 첫 CYCLO Studio Mimic은 생성 검사에 통과한 2.4초 킥 구간을 사용한다.

프로젝트는 정적 HTML/CSS/JavaScript를 사용한다. 영상 전환과 탐색까지 로컬로 확인할 때는 GitHub Pages와 같이 HTTP 바이트 범위 요청을 지원하는 정적 서버를 사용한다.

안무와 원본 영상 · [ILLIT 공식 고정캠](https://www.youtube.com/watch?v=bD9aJN48kuE). ILLIT 마크 · [ILLIT JAPAN OFFICIAL SITE](https://illit-official.jp/). 시각적 레퍼런스 · [For GLLIT 팬 페이지](https://ngmanh2509.github.io/For-gllit/).
