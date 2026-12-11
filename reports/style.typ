#let ink = rgb("#25212b")
#let muted = rgb("#5c5261")
#let accent = rgb("#6d3d59")
#let tint = rgb("#f3ecf3")
#let hairline = rgb("#ded3df")
#let project = "https://jhyeong687.github.io/illit-cherish-k1/"

#let layout(title, body) = {
  set document(title: title, author: "Lee Jin Hyeong")
  set text(font: ("Apple SD Gothic Neo", "Libertinus Serif"), lang: "ko", size: 11pt, fill: ink)
  set par(leading: .59em, spacing: .88em, justify: false)
  set heading(numbering: none)
  show heading.where(level: 1): set text(size: 25pt, weight: "bold")
  show heading.where(level: 2): set text(size: 14pt, weight: "bold")
  show math.equation.where(block: true): set text(size: 13pt)
  show link: set text(fill: accent)
  show link: underline
  set page(
    paper: "a4",
    margin: (left: 21mm, right: 21mm, top: 19mm, bottom: 19mm),
    footer: context [
      #set text(size: 8.5pt, fill: muted)
      #line(length: 100%, stroke: .5pt + hairline)
      CHERISH / K1 #h(1fr) #counter(page).display()
    ],
  )
  body
}

#let kicker(content) = text(size: 9.5pt, fill: accent, weight: "bold", tracking: .03em, content)
#let caption(content) = block(above: 2mm, below: 3mm, text(size: 9pt, fill: muted, content))
#let metric(value, label) = block(
  width: 100%, inset: 3.4mm, fill: tint,
  stroke: (top: 1.3pt + accent),
  [
    #text(size: 21pt, fill: accent, weight: "bold", value)
    #parbreak()
    #text(size: 9pt, fill: muted, label)
  ],
)

#let result-table(rows) = table(
  columns: (1.55fr, .75fr, 1.05fr, 1.1fr, 1.05fr),
  align: (left, right, right, right, right),
  fill: (x, y) => if y == 0 { tint },
  stroke: (left: none, right: none, top: none, bottom: .6pt + hairline),
  inset: (x: 2.3mm, y: 2.2mm),
  table.header([*체크포인트*], [*완주*], [*킥까지 도달*], [*발목 이동*], [*관절 MAE*]),
  ..rows,
)

#let checkpoint-row(name, completed, reached, ankle, mae) = (raw(name), completed, reached, ankle, mae)
