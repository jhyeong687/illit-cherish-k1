import {bindCameraControls} from './camera-controls.js';

const pane = document.getElementById('ppo-replay');
const find = selector => pane.querySelector(selector);
const viewButtons = [...pane.querySelectorAll('[data-ppo-mode]')];
const poseCanvas = find('#ppo-pose-canvas');
const robotCanvas = find('#ppo-robot-canvas');
const timeSlider = find('#ppo-time');
const timeReadout = find('#ppo-time-readout');
const clipList = find('#ppo-clip');
const playButton = find('#ppo-play');
const resetButton = find('#ppo-camera-reset');
const fullButton = find('#ppo-fullscreen');
const status = find('#ppo-replay-status');
const edges = [[0,1],[1,2],[2,3],[0,4],[4,5],[5,6],[0,7],[7,8],[8,9],[9,10],[7,11],[11,12],[12,13]];
const columns = 64;
const cellWidth = poseCanvas.width / columns;
const cellHeight = poseCanvas.height / 32;
const scale = Math.min(cellWidth, cellHeight) * .0067;
const poseContext = poseCanvas.getContext('2d');
const coordinates = new Float32Array(28);

let clip;
let stage;
let stageTask;
let activeFrame = 0;
let firstFrameTime = null;
let mode = viewButtons.find(button => button.getAttribute('aria-pressed') === 'true').dataset.ppoMode;
let playing = false;
let autoplayPending = true;
let loading = false;
let visible = true;
let redraw = true;
let requestIndex = 0;

function url(path) {
  return new URL(path, import.meta.url);
}

async function readClip(path) {
  const download = await fetch(url(path));
  if (!download.ok || !download.body) throw new Error('HTTP ' + download.status);
  const unpacked = download.body.pipeThrough(new DecompressionStream('gzip'));
  const bytes = await new Response(unpacked).arrayBuffer();
  const header = new DataView(bytes);
  const count = header.getUint32(4,true);
  const frames = header.getUint32(8,true);
  const fps = header.getUint32(12,true);
  const stride = header.getUint32(16,true);
  const stepBytes = 20 + frames * 4;
  const framePoints = count * 14 * 3;
  if (header.getUint32(0) !== 0x434b5231 || count !== 2048 || !frames || !fps || !stride ||
      bytes.byteLength !== stepBytes + frames * framePoints * 2) {
    throw new Error('Unexpected training capture format');
  }
  return {
    count, frames, fps:fps/stride,
    steps:new Uint32Array(bytes,20,frames),
    views:Array.from({length:frames},(_,index) =>
      new Int16Array(bytes,stepBytes + index * framePoints * 2,framePoints)),
  };
}

function joints(positions) {
  poseContext.fillStyle='#1a1723';
  poseContext.fillRect(0,0,poseCanvas.width,poseCanvas.height);
  poseContext.lineCap='round';
  poseContext.lineWidth=1.4;
  poseContext.strokeStyle='#cbd6fb';
  poseContext.beginPath();
  for (let i = 0; i < clip.count; i++) {
    const base = i * 42;
    const centerX = (i % columns + .5) * cellWidth;
    const centerY = (Math.floor(i / columns) + .88) * cellHeight;
    for (let link = 0; link < 14; link++) {
      const index = base + link * 3;
      const x = positions[index]-positions[base];
      const y = positions[index+1]-positions[base+1];
      coordinates[link*2] = centerX + (-y+.28*x) * scale;
      coordinates[link*2+1] = centerY - (positions[index+2]+.22*x) * scale;
    }
    for (const [a,b] of edges) {
      poseContext.moveTo(coordinates[a*2],coordinates[a*2+1]);
      poseContext.lineTo(coordinates[b*2],coordinates[b*2+1]);
    }
  }
  poseContext.stroke();
}

async function loadStage(count) {
  if (stage) return stage;
  stageTask ??= Promise.all([
    import('./stage3d.js'),
    fetch(url('k1-crowd-mesh.json')).then(response => {
      if (!response.ok) throw new Error('K1 asset unavailable');
      return response.json();
    }),
  ]).then(([{createStage},asset]) => createStage(robotCanvas,count,asset));
  stage = await stageTask;
  return stage;
}

function setPlaying(value) {
  playing = value;
  firstFrameTime = value ? performance.now() - 1000 * activeFrame / clip.fps : null;
  playButton.textContent = value ? '일시정지' : '재생';
  playButton.setAttribute('aria-pressed',String(value));
}

function startInitialPlayback() {
  if (autoplayPending && pane.open && !loading && clip) {
    autoplayPending = false;
    setPlaying(true);
  }
}

async function selectMode(next) {
  mode = next;
  for (const button of viewButtons) {
    button.setAttribute('aria-pressed',String(button.dataset.ppoMode === mode));
  }
  robotCanvas.hidden = !clip || mode === 'joints';
  poseCanvas.hidden = !clip || mode !== 'joints';
  robotCanvas.dataset.view = mode;
  robotCanvas.tabIndex = mode === 'close' ? 0 : -1;
  resetButton.hidden = find('#ppo-camera-help').hidden = mode !== 'close';
  if (clip && mode !== 'joints' && !stage) {
    try {
      await loadStage(clip.count);
    } catch (error) {
      console.warn(error);
      viewButtons.filter(button => button.dataset.ppoMode !== 'joints').forEach(button => { button.disabled = true; });
      status.textContent = '이 브라우저에서는 전체 관절 보기를 사용할 수 있습니다. 3D 영상은 아래에 있습니다.';
      await selectMode('joints');
    }
  }
  redraw = true;
}

async function selectClip() {
  const request = ++requestIndex;
  const selected = clipList.selectedOptions[0];
  setPlaying(false);
  loading = true;
  clip = undefined;
  playButton.disabled = timeSlider.disabled = true;
  status.textContent = '저장한 학습 자세를 불러오는 중…';
  try {
    const capture = await readClip(selected.value);
    if (request !== requestIndex) return;
    clip = capture;
    activeFrame = 0;
    timeSlider.max = capture.frames - 1;
    timeSlider.value = 0;
    status.textContent = '';
    await selectMode(mode);
    if (request !== requestIndex) return;
    playButton.disabled = timeSlider.disabled = false;
    redraw = true;
  } catch (error) {
    if (request !== requestIndex) return;
    console.warn(error);
    status.textContent = '학습 기록을 불러오지 못했습니다. 같은 구간은 아래 영상에서 볼 수 있습니다.';
  } finally {
    if (request === requestIndex) {
      loading = false;
      startInitialPlayback();
    }
  }
}

function render(time) {
  if (visible && pane.open && clip) {
    const frame = playing ? Math.floor(Math.max(0,time-firstFrameTime)*clip.fps/1000) % clip.frames : activeFrame;
    if (redraw || frame !== activeFrame) {
      redraw = false;
      activeFrame = frame;
      if (mode === 'joints') joints(clip.views[frame]);
      else stage?.render(clip.views[frame],undefined,mode);
      timeSlider.value = frame;
      const seconds = (activeFrame/clip.fps).toFixed(1);
      const step = clip.steps[frame].toLocaleString();
      timeReadout.textContent = seconds + '초 · 환경 스텝 ' + step;
      timeSlider.setAttribute('aria-valuetext',seconds+'초');
      pane.dataset.frame = String(frame);
    }
  }
  requestAnimationFrame(render);
}

for (const button of viewButtons) button.addEventListener('click',() => selectMode(button.dataset.ppoMode));
clipList.addEventListener('change',selectClip);
playButton.addEventListener('click',() => setPlaying(!playing));
timeSlider.addEventListener('input',() => {
  activeFrame = Number(timeSlider.value);
  setPlaying(false);
  redraw = true;
});
resetButton.addEventListener('click',() => {
  stage?.reset();
  redraw = true;
});
fullButton.addEventListener('click',() => {
  const canvas = mode === 'joints' ? poseCanvas : robotCanvas;
  if (!canvas.hidden) canvas.requestFullscreen?.().catch(console.warn);
});
bindCameraControls(robotCanvas, () => stage, () => mode === 'close' && stage, () => { redraw = true; });
pane.addEventListener('toggle',() => {
  if (!pane.open) setPlaying(false);
  else if (!clip && !loading) selectClip();
  else {
    redraw = true;
    startInitialPlayback();
  }
});
function openLinkedReplay() {
  if (window.location.hash !== '#ppo-replay') return;
  pane.open = true;
  pane.scrollIntoView({block: 'start', behavior: 'instant'});
}
openLinkedReplay();
if (pane.open) selectClip();
window.addEventListener('hashchange',openLinkedReplay);
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  }).observe(pane);
}
requestAnimationFrame(render);
