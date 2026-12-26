const HOLD_MS = 700;
const FADE_MS = 180;
const MATCH_RADIUS = 0.3;

function follow(current, target, dt, span) {
  return current.map((point, i) => {
    const goal = target[i];
    const speed = Math.hypot(goal.x - point.x, goal.y - point.y) / span;
    const tau = 70 / (1 + speed * 90);
    const k = 1 - Math.exp(-dt / tau);
    return {
      x: point.x + (goal.x - point.x) * k,
      y: point.y + (goal.y - point.y) * k,
      z: point.z + (goal.z - point.z) * k,
    };
  });
}

const createBody = (id, target, time) => ({ id, target, points: target, seen: time, alpha: 0 });

function advance(body, time, dt, span) {
  const visible = time - body.seen < HOLD_MS;
  body.points = follow(body.points, body.target, dt, span);
  body.alpha = Math.min(1, Math.max(0, body.alpha + (visible ? dt : -dt) / FADE_MS));
  return visible || body.alpha > 0;
}

export function createMotion() {
  let face = null;
  let hands = [];
  let nextId = 0;
  let span = 1;

  const seeFace = (points, time, pose) => {
    if (!points) return;
    if (!face) face = createBody('face', points, time);
    face.target = points;
    face.pose = pose;
    face.seen = time;
  };

  const seeHands = (detected, time, sides) => {
    const free = new Set(hands);
    detected.forEach((points, index) => {
      let match = null;
      let best = MATCH_RADIUS;
      free.forEach((hand) => {
        const gap = Math.hypot(hand.target[0].x - points[0].x, hand.target[0].y - points[0].y) / span;
        if (gap < best) {
          best = gap;
          match = hand;
        }
      });
      if (match) {
        free.delete(match);
        match.target = points;
        match.side = sides[index];
        match.seen = time;
      } else {
        hands.push({ ...createBody(`hand-${nextId++}`, points, time), side: sides[index] });
      }
    });
  };

  const step = (time, dt) => {
    if (face && !advance(face, time, dt, span)) face = null;
    hands = hands.filter((hand) => advance(hand, time, dt, span));
    return { face, hands };
  };

  const reset = () => {
    face = null;
    hands = [];
  };

  const measureIn = (width) => {
    span = width;
  };

  return { seeFace, seeHands, step, reset, measureIn };
}