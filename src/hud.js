import { average, distance, tracePath } from './geometry.js';

const MARKERS = [10, 33, 263, 1, 61, 291, 152, 234, 454];
const LINE = 'rgba(255, 255, 255, 0.75)';

export function drawMarkers(ctx, face) {
  ctx.save();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1;
  [[10, 152], [33, 263], [61, 291]].forEach(([a, b]) => {
    tracePath(ctx, [face[a], face[b]]);
    ctx.stroke();
  });
  MARKERS.forEach((i) => ctx.strokeRect(face[i].x - 3, face[i].y - 3, 6, 6));
  ctx.restore();
}

export function drawFrame(ctx, { x, y, w, h }) {
  const corner = Math.min(16, w / 3, h / 3);

  ctx.save();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  ctx.strokeRect(x, y, w, h);
  ctx.setLineDash([]);
  ctx.beginPath();
  for (let i = 12; i < w; i += 12) {
    ctx.moveTo(x + i, y);
    ctx.lineTo(x + i, y + 4);
    ctx.moveTo(x + i, y + h);
    ctx.lineTo(x + i, y + h - 4);
  }
  for (let i = 12; i < h; i += 12) {
    ctx.moveTo(x, y + i);
    ctx.lineTo(x + 4, y + i);
    ctx.moveTo(x + w, y + i);
    ctx.lineTo(x + w - 4, y + i);
  }
  ctx.stroke();
  ctx.lineWidth = 2;
  [
    [x - 5, y - 5, 1, 1],
    [x + w + 5, y - 5, -1, 1],
    [x - 5, y + h + 5, 1, -1],
    [x + w + 5, y + h + 5, -1, -1],
  ].forEach(([cx, cy, dx, dy]) => {
    tracePath(ctx, [
      { x: cx, y: cy + dy * corner },
      { x: cx, y: cy },
      { x: cx + dx * corner, y: cy },
    ]);
    ctx.stroke();
  });
  ctx.restore();
}

export function measure(face, frameWidth) {
  const degrees = (rad) => (rad * 180) / Math.PI;
  const byX = (a, b) => [face[a], face[b]].sort((p, q) => p.x - q.x);
  const [left, right] = byX(234, 454);
  const [leftEye, rightEye] = byX(33, 263);
  const [top, chin, nose] = [10, 152, 1].map((i) => face[i]);
  const width = distance(left, right);
  const height = distance(top, chin);
  const middle = average([left, right]);

  return {
    yaw: degrees(Math.atan2(right.z - left.z, right.x - left.x)),
    pitch: degrees(Math.atan2(chin.z - top.z, chin.y - top.y)),
    roll: degrees(Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x)),
    jaw: Math.min(100, Math.round((distance(face[13], face[14]) / height) * 500)),
    range: Math.round((14 * frameWidth) / width),
    offset: nose.x - middle.x,
  };
}

export function drawReadout(ctx, rect, stats, time) {
  const signed = (v) => `${v < 0 ? '-' : '+'}${Math.abs(v).toFixed(1).padStart(4, '0')}`;
  const rows = [
    ['YAW', signed(stats.yaw)],
    ['PITCH', signed(stats.pitch)],
    ['ROLL', signed(stats.roll)],
    ['JAW', `${stats.jaw}%`],
    ['RANGE', `${stats.range} CM`],
    ['SIZE', `${Math.round(rect.w)}x${Math.round(rect.h)}`],
  ];
  const width = 100;
  const fitsRight = rect.x + rect.w + width + 12 < ctx.canvas.clientWidth;
  const fitsLeft = rect.x - width - 12 >= 0;
  let x = rect.x + 8;
  if (fitsRight) x = rect.x + rect.w + 12;
  else if (fitsLeft) x = rect.x - width - 12;

  ctx.save();
  ctx.font = '10px ui-monospace, monospace';
  ctx.fillStyle = LINE;
  ctx.strokeStyle = LINE;
  tracePath(
    ctx,
    Array.from({ length: 51 }, (_, i) => ({
      x: x + i * 2,
      y: rect.y + 2 + Math.sin(i * 0.9 + time / 120) * Math.sin(i * 0.23 + time / 400) * 4,
    })),
  );
  ctx.stroke();
  rows.forEach(([label, value], i) => {
    const y = rect.y + 16 + i * 13;
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y);
    ctx.textAlign = 'right';
    ctx.fillText(value, x + width, y);
  });
  ctx.restore();
}