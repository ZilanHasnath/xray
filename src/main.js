import { createTracker } from './tracker.js';
import { createWindows } from './windows.js';
import { createMotion } from './motion.js';
import { createRecorder } from './recorder.js';
import { createXray } from './xray.js';
import { drawFrame, drawMarkers, drawReadout, measure } from './hud.js';

const $ = (id) => document.getElementById(id);
const canvas = $('stage');
const video = $('camera');
const ctx = canvas.getContext('2d');
const layer = document.createElement('canvas');
const layerCtx = layer.getContext('2d');
let xray = null;
const windows = createWindows();
const motion = createMotion();

const isTouch = window.matchMedia('(pointer: coarse)').matches;

let mirrored = true;
let lastTime = -1;
let previous = 0;
let size = null;

function fitCanvas() {
  const ratio = Math.min(window.devicePixelRatio || 1, isTouch ? 1.25 : 1.5);
  const { clientWidth: width, clientHeight: height } = canvas;
  if (size) windows.scale(width / size.width, height / size.height);
  if (size?.width !== width) motion.reset();
  size = { width, height };
  [canvas, layer].forEach((target) => {
    target.width = width * ratio;
    target.height = height * ratio;
    target.getContext('2d').setTransform(ratio, 0, 0, ratio, 0, 0);
  });
}

function viewport() {
  const { clientWidth: width, clientHeight: height } = canvas;
  const scale = Math.max(width / video.videoWidth, height / video.videoHeight);
  const w = video.videoWidth * scale;
  const h = video.videoHeight * scale;
  return { x: (width - w) / 2, y: (height - h) / 2, w, h };
}

function project(points, view) {
  return points.map((p) => ({
    x: view.x + (mirrored ? 1 - p.x : p.x) * view.w,
    y: view.y + p.y * view.h,
    z: p.z * view.w * (mirrored ? -1 : 1),
  }));
}

function drawVideo(view) {
  ctx.save();
  if (mirrored) {
    ctx.translate(canvas.clientWidth, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, view.x, view.y, view.w, view.h);
  ctx.restore();
}

function drawWindow(rect) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.x, rect.y, rect.w, rect.h);
  ctx.clip();
  ctx.fillStyle = 'rgba(24, 14, 40, 0.28)';
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.drawImage(layer, 0, 0, size.width, size.height);
  ctx.restore();
  drawFrame(ctx, rect);
}

function drawCursor({ x, y }) {
  ctx.save();
  ctx.strokeStyle = '#fff';
  ctx.fillStyle = '#d93838';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function render(track, time) {
  requestAnimationFrame((next) => render(track, next));
  if (video.readyState < 2) return;

  const dt = Math.min(64, time - previous);
  previous = time;
  const view = viewport();
  motion.measureIn(view.w);

  if (video.currentTime !== lastTime) {
    lastTime = video.currentTime;
    const result = track(video, performance.now());
    if (result.face !== undefined) {
      motion.seeFace(result.face && project(result.face, view), time, result.pose);
    }
    if (result.hands) {
      const projected = result.hands.map((points) => project(points, view));
      motion.seeHands(projected, time, result.sides);
    }
  }

  const { face, hands } = motion.step(time, dt);
  windows.updateHands(hands.filter((hand) => time - hand.seen < 600));

  drawVideo(view);
  if (face) {
    ctx.globalAlpha = face.alpha;
    drawMarkers(ctx, face.points);
    ctx.globalAlpha = 1;
  }

  windows.cursors().forEach(drawCursor);
  const rects = windows.list();
  if (!rects.length) return;
  layerCtx.clearRect(0, 0, size.width, size.height);
  xray.draw(layerCtx, { face, hands, view, mirrored, dt, video });
  rects.forEach(drawWindow);
  if (face) drawReadout(ctx, rects.at(-1), measure(face.points, view.w), time);
}

async function openCamera(deviceId) {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: {
      width: { ideal: 1280 },
      height: { ideal: 720 },
      ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: 'user' }),
    },
    audio: false,
  });
  video.srcObject = stream;
  await video.play();
  $('hint').textContent = isTouch ? 'Drag with your finger or pinch' : 'Pinch, move, then release';
  $('hint').title = stream.getVideoTracks()[0].label;
}

const stopCamera = () => video.srcObject?.getTracks().forEach((track) => track.stop());

async function switchCamera() {
  const button = $('switch');
  const devices = await navigator.mediaDevices.enumerateDevices();
  const cameras = devices.filter((device) => device.kind === 'videoinput');
  if (cameras.length < 2) {
    $('hint').textContent = 'No other camera found';
    return;
  }

  const current = video.srcObject.getVideoTracks()[0].getSettings().deviceId;
  const index = cameras.findIndex((camera) => camera.deviceId === current);
  button.disabled = true;
  stopCamera();
  try {
    for (let step = 1; step <= cameras.length; step++) {
      try {
        await openCamera(cameras[(index + step) % cameras.length].deviceId);
        break;
      } catch (error) {
        $('hint').textContent = `Could not open camera: ${error.message}`;
      }
    }
    lastTime = -1;
    motion.reset();
  } finally {
    button.disabled = false;
  }
}

async function start() {
  const button = $('start');
  const status = $('status');
  button.disabled = true;
  status.textContent = 'Loading camera and tracking models...';

  try {
    await openCamera();
    const [track, anatomy] = await Promise.all([createTracker(), createXray()]);
    xray = anatomy;
    $('gate').hidden = true;
    $('toolbar').hidden = false;
    fitCanvas();
    previous = performance.now();
    requestAnimationFrame((time) => render(track, time));
  } catch (error) {
    stopCamera();
    status.textContent = `Could not start: ${error.message}`;
    button.disabled = false;
  }
}

const pointer = (event) => ({ x: event.offsetX, y: event.offsetY });

canvas.addEventListener('pointerdown', (event) => {
  canvas.setPointerCapture(event.pointerId);
  windows.begin('pointer', pointer(event));
});
canvas.addEventListener('pointermove', (event) => windows.move('pointer', pointer(event)));
canvas.addEventListener('pointerup', () => windows.finish('pointer'));
canvas.addEventListener('pointercancel', () => windows.finish('pointer'));
window.addEventListener('resize', fitCanvas);

$('start').addEventListener('click', start);
$('fullscreen').hidden = !document.documentElement.requestFullscreen;
$('switch').addEventListener('click', switchCamera);
$('clear').addEventListener('click', windows.clear);
$('mirror').addEventListener('click', () => {
  mirrored = !mirrored;
  motion.reset();
  lastTime = -1;
});
$('fullscreen').addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.();
});

const toggleRecording = createRecorder(canvas, (recording) => {
  $('record').classList.toggle('active', recording);
  $('record').textContent = recording ? 'Stop' : 'Record';
});
$('record').addEventListener('click', toggleRecording);