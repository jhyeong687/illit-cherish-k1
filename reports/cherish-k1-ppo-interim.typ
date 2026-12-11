#import "style.typ": *

#show: layout.with("Cherish / K1 — 중간 체크포인트 평가")

#kicker[LEE JIN HYEONG · 2026년 12월]

= 중간 체크포인트 평가

영상에서 만든 15초 K1 참조를 따라가도록 학습한 하나의 PPO 정책에서 중간 체크포인트 두 개를 꺼내 평가했다. 최종 결과는 #link(project + "assets/cherish-k1-ppo-report.pdf")[최종 연구 보고서]에 정리했다.

== 평가 설정

평가 시드 901에서 체크포인트별로 초기 상태를 교란한 32회 시행을 실행했다. 참조의 첫 프레임부터 50 Hz로 748스텝을 끝까지 진행하면 완주로 셌다. 관측 노이즈와 구간 중 밀기 외란은 껐다.

#result-table(
  checkpoint-row("model_500.pt", "26/32", "26", "0.03 cm", "0.185 rad") +
  checkpoint-row("model_2000.pt", [*32/32*], "32", "2.84 cm", [*0.159 rad*]),
)
#caption[발목 이동은 킥 구간을 끝까지 지난 시행의 오른쪽 발목 최대 수평 이동량 중앙값이다. 관절 MAE는 각 시행의 종료 전 23관절 평균 절대 오차를 구한 뒤 32회의 중앙값을 냈다.]

#image("../assets/ppo-a-500-evaluation.webp", width: 100%, alt: "실제 안무와 500 체크포인트의 완주 시행")
#caption[왼쪽 원본 안무, 오른쪽 #raw("model_500.pt")의 완주 시행. #link(project + "assets/ppo-a-500-evaluation.mp4")[영상 보기]]

== 두 체크포인트에서 관찰한 변화

완주는 26회에서 32회로, 관절 MAE 중앙값은 0.185 rad에서 0.159 rad로 변했다. 두 체크포인트는 같은 참조와 평가 설정을 사용했다.

#text(size: 9pt)[#link(project + "assets/k1-ppo-evaluation.json")[평가 수치 JSON] · #link(project + "#overview")[프로젝트의 학습 방법]]
