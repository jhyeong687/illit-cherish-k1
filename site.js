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
  const error = byId("chorus-error");
  const toggle = byId("show-chorus-pose");
  const canvas = byId("chorus-pose");
  const status = byId("chorus-pose-status");
  const paint = makePosePainter(canvas);
  const hasVideoFrames = typeof video.requestVideoFrameCallback === "function";
  let config;
  let poseRequest;
  let scheduled = null;

  function syncPose(time = video.currentTime) {
    canvas.hidden = !toggle.checked || !config || !!video.error;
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

  for (const event of ["loadeddata", "seeked", "pause", "ended"]) {
    video.addEventListener(event, () => {
      if (video.paused || video.ended) cancelPose();
      if (!video.seeking) syncPose();
    });
  }
  video.addEventListener("play", schedulePose);
  video.addEventListener("error", () => {
    error.hidden = false;
    cancelPose();
    syncPose();
  });
}

mountChorusComparison();
