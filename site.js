"use strict";

const byId = id => document.getElementById(id);

function makePosePainter(canvas) {
  const ctx = canvas.getContext("2d");
  let lastFrame = -1;

  return (config, time) => {
    if (!config) {
      lastFrame = -1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    // The composite starts at step 1 (20 ms), sampled at the center of a 50 Hz frame.
    const index = Math.max(0, Math.min(config.points.length - 1, Math.floor((time + .03) * config.fps + .001)));
    if (index === lastFrame) return;
    lastFrame = index;
    const points = config.points[index];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#f6a5d7";
    ctx.fillStyle = "#fff8e8";
    ctx.lineCap = "round";
    for (const [a, b] of config.edges) {
      if (points[a][2] < .30 || points[b][2] < .30) continue;
      ctx.beginPath();
      ctx.moveTo(points[a][0], points[a][1]);
      ctx.lineTo(points[b][0], points[b][1]);
      ctx.stroke();
    }
    for (const [x, y, confidence] of points) {
      if (confidence < .30) continue;
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, 2 * Math.PI);
      ctx.fill();
    }
  };
}

function mountChorusComparison() {
  const video = byId("chorus-video");
  const toggle = byId("show-chorus-pose");
  const canvas = byId("chorus-pose");
  const status = byId("chorus-pose-status");
  const paint = makePosePainter(canvas);
  const hasVideoFrames = typeof video.requestVideoFrameCallback === "function";
  let config;
  let poseRequest;
  let scheduled = null;

  function syncPose(time = video.currentTime) {
    canvas.hidden = !toggle.checked || !config || video.seeking || video.readyState < 2 || !!video.error;
    if (!canvas.hidden) paint(config, time);
  }

  function schedulePose() {
    if (scheduled !== null || !toggle.checked || !config || video.paused || video.ended) return;
    const tick = (_, frame) => {
      scheduled = null;
      if (!video.seeking) syncPose(frame?.mediaTime);
      schedulePose();
    };
    scheduled = hasVideoFrames ? video.requestVideoFrameCallback(tick) : requestAnimationFrame(tick);
  }

  function cancelPose() {
    if (scheduled === null) return;
    if (hasVideoFrames) video.cancelVideoFrameCallback(scheduled);
    else cancelAnimationFrame(scheduled);
    scheduled = null;
  }

  async function updatePose() {
    if (!toggle.checked) {
      status.hidden = true;
      cancelPose();
      syncPose();
      return;
    }
    status.hidden = true;
    if (!config) {
      poseRequest ??= fetch("assets/chorus15-pose.json").then(response => {
        if (!response.ok) throw new Error("Pose data unavailable");
        return response.json();
      });
      try {
        config = await poseRequest;
      } catch {
        poseRequest = null;
        if (toggle.checked) {
          toggle.checked = false;
          status.textContent = "ViTPose를 불러오지 못했습니다.";
          status.hidden = false;
        }
        return;
      }
    }
    syncPose();
    schedulePose();
  }

  toggle.addEventListener("change", updatePose);
  for (const event of ["loadeddata", "seeking", "seeked", "pause", "ended"]) {
    video.addEventListener(event, () => {
      if (video.paused || video.ended) cancelPose();
      syncPose();
    });
  }
  video.addEventListener("play", schedulePose);
  video.addEventListener("error", () => {
    cancelPose();
    canvas.hidden = true;
  }, true);
  updatePose();
}

mountChorusComparison();

// The first post-step pose in both recordings corresponds to t = 1/50 s.
function mountPlayer(id, name) {
  const video = byId(id + "-video");
  const controls = byId(id + "-controls");
  const play = controls.querySelector(".play");
  const slider = controls.querySelector("input");
  const speed = controls.querySelector("select");
  const clock = controls.querySelector("output");
  const expand = controls.querySelector(".expand");
  const max = Number(slider.max);
  let current = Number(slider.value);
  let onStep = () => {};
  let frameHandle;
  let requested = current;

  function show(step) {
    current = Math.min(max, Math.max(1, step));
    slider.value = current;
    clock.value = (current / 50).toFixed(2) + " / " + (max / 50).toFixed(2) + " s";
    slider.setAttribute("aria-valuetext", (current / 50).toFixed(2) + "초");
    onStep(current);
  }

  // Loading metadata can finish after a play click. Apply the pending time without pausing.
  function applySeek() {
    if (requested === null || video.readyState < 1) return;
    video.currentTime = (requested - 1) / 50;
    requested = null;
  }

  function seek(step) {
    video.pause();
    requested = step;
    applySeek();
    show(step);
  }

  function update() {
    if (video.seeking || requested !== null) return;
    const step = Math.floor(video.currentTime * 50 + .0001) + 1;
    if (current !== step) show(step);
  }

  function tick() {
    update();
    if (!video.paused) frameHandle = requestAnimationFrame(tick);
  }

  function label() {
    const text = video.paused ? "재생" : "일시정지";
    play.textContent = text;
    play.setAttribute("aria-label", name + " " + text);
  }

  async function start() {
    if (current === max) seek(1);
    video.playbackRate = Number(speed.value);
    try { await video.play(); } catch (err) {
      if (err.name !== "AbortError") video.controls = true;
    }
  }

  play.addEventListener("click", () => video.paused ? start() : video.pause());
  slider.addEventListener("input", () => seek(Number(slider.value)));
  speed.addEventListener("change", () => { video.playbackRate = Number(speed.value); });
  video.addEventListener("play", () => {
    for (const other of document.querySelectorAll("video")) if (video !== other) other.pause();
    label();
    cancelAnimationFrame(frameHandle);
    tick();
  });
  video.addEventListener("pause", () => { cancelAnimationFrame(frameHandle); label(); update(); });
  video.addEventListener("seeked", update);
  video.addEventListener("ended", () => show(max));
  show(current);
  if (video.readyState >= 1) applySeek();
  else video.addEventListener("loadedmetadata", applySeek, {once:true});
  if (!document.fullscreenEnabled && !video.webkitEnterFullscreen) expand.hidden = true;
  expand.addEventListener("click", async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.fullscreenEnabled) await byId(id).requestFullscreen();
    else video.webkitEnterFullscreen();
  });
  document.addEventListener("fullscreenchange", () => {
    const text = document.fullscreenElement === byId(id) ? "전체 화면 닫기" : "전체 화면";
    expand.title = text;
    expand.setAttribute("aria-label", name + " " + text);
  });
  video.controls = false;
  controls.hidden = false;
  function unavailable() {
    controls.hidden = true;
    byId(id + "-error").hidden = false;
  }
  video.addEventListener("error", unavailable, true);
  if (video.error || video.networkState === video.NETWORK_NO_SOURCE) unavailable();
  return {
    start,
    observe(fn) { onStep = fn; onStep(current); },
    jump(step, slow) {
      seek(step);
      if (slow) {
        speed.value = ".25";
        start();
      }
    }
  };
}

const comparison = mountPlayer("chorus", "동작 비교");
const failure = mountPlayer("early", "실패 비교");
document.querySelector("[data-play]").addEventListener("click", () => comparison.start());
for (const action of document.querySelectorAll("[data-step]")) {
  action.addEventListener("click", () => comparison.jump(Number(action.dataset.step), action.hasAttribute("data-slow")));
}

// Draw the two measured time series in one coordinate frame. The cursor follows playback.
function chart(target, description, series, ticks, times, labels) {
  const x = i => 41 + i * 398 / (series[0].length - 1);
  const y = v => 145 - (v - ticks[0]) / (ticks.at(-1) - ticks[0]) * 131;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 460 185");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", description);
  const add = (tag, attrs, text) => {
    const el = document.createElementNS(svg.namespaceURI, tag);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    if (text !== undefined) el.textContent = text;
    svg.append(el);
    return el;
  };
  for (const tick of ticks) {
    add("line", {x1:41, x2:439, y1:y(tick), y2:y(tick), stroke:"#d5d1de"});
    add("text", {x:34, y:y(tick)+4, "text-anchor":"end"}, tick);
  }
  times.forEach((index,i) => add("text", {x:x(index), y:170, "text-anchor":"middle"}, labels[i]));
  const colors = ["#ae326d", "#405c9e"];
  series.forEach((values, k) => {
    const points = values.map((value, i) => x(i).toFixed(2) + "," + y(value).toFixed(2)).join(" ");
    add("polyline", {points, fill:"none", stroke:colors[k], "stroke-width":2.6,
      "stroke-dasharray": k ? "6 4" : "none", "stroke-linejoin":"round"});
  });
  const cursor = add("line", {y1:9,y2:146,stroke:"#71677f","stroke-width":1.2});
  const dots = colors.map(fill => add("circle", {fill, r:4.2,stroke:"white","stroke-width":1.5}));
  target.querySelector(".chart").replaceChildren(svg);
  return i => {
    cursor.setAttribute("x1", x(i));
    cursor.setAttribute("x2", x(i));
    dots.forEach((dot,k) => {
      dot.setAttribute("cx", x(i));
      dot.setAttribute("cy", y(series[k][i]));
    });
  };
}

async function diagnostics() {
  const response = await fetch("assets/k1-diagnostics.json");
  if (!response.ok) throw Error("Missing diagnostics");
  const {kick, early_end:early} = await response.json();
  const point = chart(byId("kick-chart"), "13.00~13.60초의 왼쪽 발목 높이. 참조 동작과 완주 31회의 시점별 중앙값을 비교한다.",
    [kick.reference_cm, kick.complete_median_cm], [0, 10, 20, 30, 40],
    [0,10,20,30], ["13.0","13.2","13.4","13.6 s"]);
  comparison.observe(step => point(step >= 650 && step <= 680 ? step - 650 : 18));

  const panel = byId("failure-chart");
  const values = panel.querySelectorAll("b");
  const buttons = panel.querySelectorAll("[data-metric]");
  function select(metric) {
    const height = metric === "pelvis_cm";
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.metric === metric));
    const series = [early[metric].early, early[metric].complete_median];
    const mark = chart(panel, height ? "3.66초에 골반 높이 66.6 cm와 완주 중앙값 78.4 cm" :
      "3.66초에 관절 평균 절대 오차 0.248 rad와 완주 중앙값 0.158 rad",
      series, height ? [65,70,75,80,85,90] : [0,.1,.2,.3],
      [0,49,99,149,182], ["0.02","1","2","3","3.66 s"]);
    failure.observe(step => {
      mark(step - 1);
      values.forEach((el,k) => {
        el.textContent = series[k][step - 1].toFixed(height ? 1 : 3) + (height ? " cm" : " rad");
      });
    });
  }
  for (const button of buttons) button.addEventListener("click", () => select(button.dataset.metric));
  select("pelvis_cm");
}
diagnostics().catch(() => {
  for (const plot of document.querySelectorAll(".plot")) {
    plot.textContent = "그래프를 불러올 수 없습니다. 아래 분석 자료에서 측정값을 확인할 수 있습니다.";
  }
});
