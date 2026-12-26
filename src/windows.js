import { distance, mix, normalizeRect } from './geometry.js';

const MAX_WINDOWS = 3;
const MIN_SIZE = 60;
const PINCH_ON = 0.28;
const PINCH_OFF = 0.45;
const PINCH_FRAMES = 3;

export function createWindows() {
  let saved = [];
  const drafts = new Map();
  const holds = new Map();

  const begin = (id, point) => drafts.set(id, { start: point, end: point });

  const move = (id, point) => {
    const draft = drafts.get(id);
    if (draft) draft.end = point;
  };

  const finish = (id) => {
    const draft = drafts.get(id);
    if (!draft) return;
    drafts.delete(id);
    const rect = normalizeRect(draft.start, draft.end);
    if (rect.w >= MIN_SIZE && rect.h >= MIN_SIZE) {
      saved = [...saved, rect].slice(-MAX_WINDOWS);
    }
  };

  const updateHands = (hands) => {
    const seen = new Set();
    hands.forEach(({ id, points }) => {
      seen.add(id);
      const ratio = distance(points[4], points[8]) / distance(points[0], points[9]);
      const cursor = mix(points[4], points[8], 0.5);
      const drawing = drafts.has(id);
      const changing = drawing ? ratio > PINCH_OFF : ratio < PINCH_ON;
      const count = changing ? (holds.get(id) ?? 0) + 1 : 0;
      holds.set(id, count);
      if (count >= PINCH_FRAMES) {
        holds.set(id, 0);
        if (drawing) finish(id);
        else begin(id, cursor);
      } else if (!changing) {
        move(id, cursor);
      }
    });
    [...drafts.keys()]
      .filter((id) => id !== 'pointer' && !seen.has(id))
      .forEach(finish);
    [...holds.keys()].filter((id) => !seen.has(id)).forEach((id) => holds.delete(id));
  };

  return {
    begin,
    move,
    finish,
    updateHands,
    scale(sx, sy) {
      saved = saved.map((r) => ({ x: r.x * sx, y: r.y * sy, w: r.w * sx, h: r.h * sy }));
      drafts.clear();
    },
    clear() {
      saved = [];
      drafts.clear();
    },
    cursors: () => [...drafts].filter(([id]) => id !== 'pointer').map(([, draft]) => draft.end),
    list: () => [...saved, ...[...drafts.values()].map((d) => normalizeRect(d.start, d.end))],
  };
}