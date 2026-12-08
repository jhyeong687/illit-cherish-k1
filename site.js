"use strict";

const evidence = window.CHERISH_EVIDENCE;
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
    const index = Math.max(0, Math.min(config.points.length - 1, Math.floor(time * config.fps + .001)));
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
  const caption = byId("chorus-variant");
  const error = byId("chorus-error");
  const toggle = byId("show-chorus-pose");
  const canvas = byId("chorus-pose");
  const status = byId("chorus-pose-status");
  const paint = makePosePainter(canvas);
  const buttons = Array.from(document.querySelectorAll("[data-chorus-src]"));
  const hasVideoFrames = typeof video.requestVideoFrameCallback === "function";
  let config;
  let poseRequest;
  let scheduled = null;
  let pending = null;

  function syncPose(time = video.currentTime) {
    canvas.hidden = !toggle.checked || !config || !!pending || !!video.error;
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

  toggle.addEventListener("change", async () => {
    if (!toggle.checked) {
      status.hidden = true;
      cancelPose();
      syncPose();
      return;
    }
    if (!config) {
      status.textContent = "ViTPose 관절점 불러오는 중…";
      status.hidden = false;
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
          status.textContent = "ViTPose 관절점을 불러오지 못했어요. 다시 체크해 주세요.";
        }
        return;
      }
    }
    status.hidden = true;
    syncPose();
    schedulePose();
  });

  for (const button of buttons) {
    button.addEventListener("click", () => {
      if (pending || button.getAttribute("aria-pressed") === "true") return;
      pending = { button, time: video.currentTime };
      video.pause();
      video.removeAttribute("poster");
      error.hidden = true;
      video.preload = "auto";
      video.src = button.dataset.chorusSrc;
      syncPose();
    });
  }
  video.addEventListener("loadedmetadata", () => {
    if (!pending) return;
    const { button, time } = pending;
    pending = null;
    video.currentTime = Math.min(time, video.duration);
    caption.textContent = `오른쪽 · K1 ${button.textContent}`;
    buttons.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
  });
  for (const event of ["loadeddata", "seeked", "pause", "ended"]) {
    video.addEventListener(event, () => {
      if (video.paused || video.ended) cancelPose();
      if (!video.seeking) syncPose();
    });
  }
  video.addEventListener("play", schedulePose);
  video.addEventListener("error", () => {
    pending = null;
    buttons.forEach(item => item.setAttribute("aria-pressed", "false"));
    caption.textContent = "오른쪽 · K1 참조";
    error.hidden = false;
    cancelPose();
    syncPose();
  });
}

function mountFrameSelector(frames) {
  const list = byId("frame-select");
  const source = byId("source-frame");
  const pose = byId("pose-frame");
  const status = byId("frame-status");
  const buttons = frames.map((frame, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = frame.time.toFixed(2) + "s";
    button.setAttribute("aria-pressed", String(index === 0));
    button.addEventListener("click", () => select(index));
    return button;
  });

  function select(index) {
    const frame = frames[index];
    buttons.forEach((button, j) => button.setAttribute("aria-pressed", String(index === j)));
    source.src = frame.source;
    source.alt = `첨부 영상 ${frame.time.toFixed(2)}초의 실제 안무 프레임`;
    pose.src = frame.pose;
    pose.alt = `첨부 영상 ${frame.time.toFixed(2)}초의 실제 ViTPose 관절점`;
    status.textContent = `첨부 영상 ${frame.time.toFixed(2)}초 · 추출 프레임 ${frame.index}`;
  }

  list.append(...buttons);
  select(0);
}

function mountPlayer(config) {
  const source = byId("source-video");
  const robot = byId("reference-video");
  const play = byId("play-pair");
  const seek = byId("seek-pair");
  const clock = byId("pair-clock");
  const overlay = byId("show-pose");
  const error = byId("player-error");
  const canvas = byId("pose-overlay");
  const kick = byId("jump-kick");
  const caption = byId("robot-caption");
  const variants = Array.from(document.querySelectorAll("[data-robot-src]"));
  const paintPose = makePosePainter(canvas);
  let deadline = 0;
  let animation = 0;
  let starting = false;
  let pendingVariant = null;

  function updateMetadata() {
    if (!Number.isFinite(source.duration) || !Number.isFinite(robot.duration)) return;
    if (pendingVariant && robot.readyState < 2) return;
    deadline = Math.min(source.duration, robot.duration);
    seek.max = String(deadline);
    play.disabled = false;
    seek.disabled = false;
    kick.disabled = false;
    if (pendingVariant) {
      const { time, button } = pendingVariant;
      pendingVariant = null;
      variants.forEach(item => {
        item.disabled = false;
        item.setAttribute("aria-pressed", String(item === button));
      });
      caption.textContent = button.dataset.caption;
      jump(time);
    }
    paint();
  }

  function jump(time) {
    const target = Math.max(0, Math.min(time, deadline));
    source.currentTime = target;
    robot.currentTime = target;
    paint();
  }

  function paint() {
    const time = Math.min(source.currentTime, deadline);
    seek.value = String(time);
    clock.textContent = `${time.toFixed(2)} / ${deadline.toFixed(2)}초`;
    if (overlay.checked) paintPose(config, source.currentTime);
  }

  function pausePair() {
    source.pause();
    robot.pause();
    cancelAnimationFrame(animation);
    play.textContent = "재생";
    paint();
  }

  function sync() {
    if (source.paused) return;
    if (source.currentTime >= deadline - .014) {
      pausePair();
      jump(deadline);
      return;
    }
    if (robot.readyState >= 2 && Math.abs(robot.currentTime - source.currentTime) > .085) {
      robot.currentTime = source.currentTime;
    }
    paint();
    animation = requestAnimationFrame(sync);
  }

  play.addEventListener("click", async () => {
    if (starting) return;
    if (!source.paused) {
      pausePair();
      return;
    }
    if (source.currentTime >= deadline - .014) jump(0);
    starting = true;
    error.hidden = true;
    try {
      await Promise.all([source.play(), robot.play()]);
      play.textContent = "일시정지";
      animation = requestAnimationFrame(sync);
    } catch {
      pausePair();
      error.hidden = false;
    } finally {
      starting = false;
    }
  });
  seek.addEventListener("input", () => jump(Number(seek.value)));
  kick.addEventListener("click", () => jump(6.32));
  for (const button of variants) {
    button.addEventListener("click", () => {
      const url = new URL(button.dataset.robotSrc, document.baseURI).href;
      if (starting || pendingVariant || robot.currentSrc === url) return;
      pendingVariant = { time: source.currentTime, button };
      pausePair();
      play.disabled = seek.disabled = kick.disabled = true;
      variants.forEach(item => { item.disabled = true; });
      error.hidden = true;
      robot.removeAttribute("poster");
      robot.preload = "auto";
      robot.src = url;
    });
  }
  overlay.addEventListener("change", () => {
    canvas.hidden = !overlay.checked;
    paintPose(overlay.checked ? config : null, source.currentTime);
  });
  source.addEventListener("seeked", paint);
  source.addEventListener("ended", pausePair);
  robot.addEventListener("loadeddata", updateMetadata);
  for (const video of [source, robot]) {
    video.addEventListener("loadedmetadata", updateMetadata);
    video.addEventListener("error", () => {
      if (video === robot && pendingVariant) {
        pendingVariant = null;
        variants.forEach(item => { item.disabled = false; });
      }
      error.hidden = false;
    });
  }
  updateMetadata();
}

mountChorusComparison();

if (evidence) {
  mountFrameSelector(evidence.frames);
  mountPlayer(evidence.overlay);
  for (const element of document.querySelectorAll("[data-metric]")) {
    element.textContent = evidence.metrics[element.dataset.metric] ?? "";
  }
}
