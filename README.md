# CHERISH / K1

ILLIT 〈Cherish (My Love)〉의 영상 모션캡처와 ROBOTIS AI Sapiens K1 Rev.1 리타게팅을 기록한 독립 시뮬레이션 프로젝트.

- [프로젝트 페이지](https://jhyeong687.github.io/illit-cherish-k1/)
- [모델, 추출 조건, 실패 및 해결 기록](experiment.md)
- [공식 Cyclo MJLab 로더 검사](assets/loader-check.json)

왼쪽 안무 영상과 오른쪽 MuJoCo 참조 재생은 공통 타임라인을 사용한다. 관절점은 같은 원본 프레임에서 실제 ViTPose가 반환한 좌표와 신뢰도다. 현재 단계는 참조 모션 준비와 로컬 재생이다. CYCLO Studio의 모션 생성 및 GPU 학습은 준비 단계에 있다.

프로젝트는 정적 HTML/CSS/JavaScript를 사용한다. 로컬에서는 저장소 루트에서 `python3 -m http.server 8769`로 열 수 있다.

안무와 원본 영상 · [ILLIT 공식 고정캠](https://www.youtube.com/watch?v=bD9aJN48kuE). ILLIT 마크 · [ILLIT JAPAN OFFICIAL SITE](https://illit-official.jp/). 시각적 레퍼런스 · [For GLLIT 팬 페이지](https://ngmanh2509.github.io/For-gllit/).
