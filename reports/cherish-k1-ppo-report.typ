#import "style.typ": *

#show: layout.with("Cherish / K1 — 영상 기반 동작 추종 실험")

#kicker[LEE JIN HYEONG · 2026년 12월]

= 영상 기반 K1 동작 추종

#text(size: 15pt, weight: "bold", fill: accent)[
  영상에서 추정한 15초 안무를 \
  K1이 물리 시뮬레이션에서 끝까지 따라갈 수 있을까?
]

ILLIT 〈Cherish (My Love)〉에서 한 사람을 추적해 ROBOTIS K1 Rev.1의 참조 모션을 만들었다. 이 참조를 따라가도록 Isaac Lab에서 PPO 정책을 한 번 학습하고, 같은 학습에서 저장한 중간·최종 체크포인트를 공통 기준으로 평가했다.

#v(2mm)
#grid(
  columns: (1fr, 1fr, 1fr),
  gutter: 3mm,
  metric("2,048", [병렬 학습 환경]),
  metric("5,000", [PPO 업데이트]),
  metric("31/32", [최종 정책 완주]),
)
#v(4mm)

#image("../assets/chorus15-floor-poster.webp", width: 100%, alt: "원본 안무와 K1 학습 참조")
#caption[왼쪽은 입력 영상, 오른쪽은 K1에 옮긴 학습 참조다. #link(project + "#chorus")[ViTPose가 표시된 비교 영상]]

== 영상에서 학습 참조까지

30 fps 영상에서 ViTPose로 관절점 77개를 추정했다. GEM-X로 사람의 3D 자세와 몸통 경로를 복원한 뒤 SOMA Retargeter로 K1의 23개 관절에 옮겼다. 관절 속도와 팔의 자기 관통을 점검하고 바닥 높이를 정렬했다. 학습에 사용한 참조는 50 Hz, 749프레임이다.

#pagebreak()

#kicker[정책]

= 로봇은 매 순간 무엇을 결정하나

*정책*은 지금의 관측을 받아 다음 관절 명령을 내는 신경망이다. 참조의 같은 킥 동작을 따라가더라도, 실제 몸통이 더 기울어 있으면 정책에 들어가는 관측이 달라진다. 현재 상태를 보고 관절 목표를 매번 새로 계산한다.

== 입력 · 관측

참조 관절 각도·속도와 참조 몸통 방향, 현재 몸통 각속도, 관절 각도·속도, 직전 행동을 입력했다. 정책을 담당하는 *Actor*는 은닉층 크기가 512, 256, 128인 MLP를 사용한다.

== 출력 · 23개의 관절 목표

학습 중 Actor는 가우시안 분포에서 23개 행동값을 샘플링한다. 실행기는 각 값을 $[-10, 10]$ 범위로 제한한 뒤 관절별 스케일을 적용해 기본 관절 각도에 더했다. 아래에서 $bold(a)_t$는 제한을 적용한 행동, $bold(s)$는 관절별 스케일, $bold(q)_0$는 기본 관절 위치다.

$ bold(q)_t^"cmd" = bold(q)_0 + bold(s) ⊙ bold(a)_t $

예를 들어 기본 각도가 0.40 rad, 스케일이 0.25이고 행동값이 0.40이면 목표 각도는 0.50 rad다. 이 숫자는 변환 방식을 보여주는 예시다.

== 물리 계산 · 20 ms마다 반복

정책은 50 Hz로 목표를 갱신한다. 그 사이 PhysX는 200 Hz로 네 번 진행하면서 관절, 중력, 바닥 접촉을 계산한다. 그 결과로 얻은 로봇 상태가 다음 정책 입력이 된다.

#v(3mm)
#grid(
  columns: (1fr, 6mm, 1fr, 6mm, 1fr, 6mm, 1fr),
  align: center + horizon,
  ..(([참조·현재 상태], [Actor], [관절 목표 23개], [PhysX 계산]).intersperse([→])),
  fill: (x, y) => if calc.even(x) { tint },
  inset: (x: 0mm, y: 3mm),
)
#caption[#align(center)[물리 계산 후 갱신된 상태를 다음 정책 입력으로 사용한다.]]

#v(2mm)
#block(width: 100%, fill: tint, inset: 4mm)[
  *설명할 때* · “참조 모션은 K1이 따라갈 목표고, 정책은 로봇의 현재 상태를 보면서 다음 관절 목표를 정하는 신경망입니다.”
]

#pagebreak()

#kicker[PPO 학습]

= 어떤 행동을 더 자주 선택하도록 학습했나

1. *경험 수집.* 같은 정책을 병렬 환경 2,048개에서 실행해 환경마다 24스텝씩 모았다. 한 업데이트에 사용하는 관측·행동·보상 기록은 49,152스텝이다.
2. *보상과 어드밴티지.* 목표 몸통과 링크의 위치·회전·속도를 잘 추종하면 보상을 준다. 행동이 급격히 바뀌거나 관절 한계를 위반하면 비용을 준다. *Critic*은 앞으로 받을 할인 누적 보상을 추정한다. PPO는 그 기대보다 행동 결과가 얼마나 좋았는지 어드밴티지 $hat(A)_t$로 추정한다.
3. *업데이트.* 관측 $o_t$에서 샘플링한 행동 $u_t$의 새 정책 확률 밀도를 이전 정책의 확률 밀도로 나눈 값이 $r_t$다. PPO는 기대보다 좋았던 행동의 확률을 높이되, 클리핑으로 한 번의 업데이트에서 확률이 지나치게 바뀔 유인을 줄인다.

$ r_t = frac(pi_theta (u_t | o_t), pi_"old" (u_t | o_t)) $
$ L_"clip" = bb(E)_t [min (r_t hat(A)_t, upright("clip")(r_t, 1 - epsilon, 1 + epsilon) hat(A)_t)] quad epsilon = 0.2 $

RTX 4090에서 Cyclo Lab의 BeyondMimic 환경과 RSL-RL의 PPO 구현을 사용했다. 할인율은 0.99, GAE 계수는 0.95로 설정했다. `model_500.pt`에서 정책과 옵티마이저를 복원해 총 5,000회까지 같은 학습을 이어갔다.

#image("../assets/k1-ppo-learning.png", width: 100%, alt: "PPO 학습 보상과 에피소드 길이")
#caption[학습 중 평균 에피소드 보상과 길이. 실선은 31개 업데이트의 이동 중앙값이고 점선은 학습을 재개한 위치다.]

#pagebreak()

#kicker[체크포인트 평가]

= 끝까지 따라갔는지 어떻게 확인했나

초기 상태를 교란한 32회 시행을 체크포인트별로 실행했다. 참조의 첫 프레임에서 시작해 748스텝(14.96초) 동안 종료 조건에 도달하지 않으면 완주로 기록했다. 평가 중에는 관측 노이즈와 밀기 외란을 껐다.

#result-table(
  checkpoint-row("model_500.pt", "26/32", "26", "0.03 cm", "0.185 rad") +
  checkpoint-row("model_2000.pt", "32/32", "32", "2.84 cm", "0.159 rad") +
  checkpoint-row("model_4999.pt", [*31/32*], [*31*], [*1.46 cm*], [*0.140 rad*]),
)
#caption[발목 이동은 13.12-13.32초 킥 구간을 끝까지 지난 시행별 오른쪽 발목의 최대 수평 이동량 중앙값이다.]

시행 $i$의 관절 MAE는 종료 전까지 기록한 $T_i$스텝의 23관절 평균 절대 오차다. 표에는 32회 시행의 중앙값을 적었다.

$ upright("MAE")_i = frac(1, 23 T_i) sum_(t=1)^(T_i) sum_(j=1)^23 abs(q_(i,t,j) - q_(t,j)^"ref") $

관절 오차 중앙값은 0.185 rad에서 0.140 rad로 줄었다. 완주는 중간 체크포인트에서 32회, 최종 체크포인트에서 31회였다. 결과의 범위는 안무 한 구간, 한 학습 시드(42)와 한 평가 시드(901), Isaac Sim 시뮬레이션이다.

#image("../assets/ppo-final-a.webp", width: 100%, alt: "원본 안무와 최종 정책 완주 시행")
#caption[왼쪽 원본 안무, 오른쪽 최종 정책의 완주 시행. #link(project + "#ppo-a-final")[최종 평가 영상] · #link(project + "assets/k1-ppo-evaluation.json")[평가 데이터]]

== 30초로 설명하기

“영상에서 사람의 자세를 추정해 K1의 목표 동작을 만들었습니다. 정책은 목표와 현재 상태를 보고 23개 관절의 다음 목표를 계산합니다. Isaac Lab에서 PPO로 이 정책을 학습했고, 최종 평가에서는 32회 중 31회가 14.96초를 완주했습니다. 완주와 함께 관절 오차도 측정해 동작을 얼마나 가깝게 따라갔는지 확인했습니다.”

#text(size: 8.5pt)[#link("https://arxiv.org/abs/1707.06347")[PPO] · #link("https://arxiv.org/abs/2508.08241")[BeyondMimic] · #link("https://docs.robotis.com/docs/systems/aisapiens/reinforcement_learning/cyclo_lab/mimic/")[ROBOTIS Cyclo Lab]]
