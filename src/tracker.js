import { FilesetResolver, FaceLandmarker, HandLandmarker } from '../vendor/tasks-vision/vision_bundle.mjs';

const WASM_URL = 'vendor/tasks-vision/wasm';
const MODEL_URL = 'models';
const FRAME_BUDGET_MS = 14;

async function load(Task, files, path, extra) {
  const create = (delegate) =>
    Task.createFromOptions(files, {
      baseOptions: { modelAssetPath: `${MODEL_URL}/${path}`, delegate },
      runningMode: 'VIDEO',
      ...extra,
    });
  try {
    return await create('GPU');
  } catch {
    return create('CPU');
  }
}

export async function createTracker() {
  const files = await FilesetResolver.forVisionTasks(WASM_URL);
  const face = await load(
    FaceLandmarker,
    files,
    'face_landmarker.task',
    { numFaces: 1, outputFacialTransformationMatrixes: true },
  );
  const hand = await load(
    HandLandmarker,
    files,
    'hand_landmarker.task',
    { numHands: 2 },
  );

  let cost = 0;
  let turn = 0;

  return (video, time) => {
    const split = cost > FRAME_BUDGET_MS;
    turn ^= 1;
    const started = performance.now();
    const result = {};
    if (!split || turn) {
      const found = face.detectForVideo(video, time);
      result.face = found.faceLandmarks[0] ?? null;
      result.pose = found.facialTransformationMatrixes?.[0]?.data ?? null;
    }
    if (!split || !turn) {
      const found = hand.detectForVideo(video, time);
      result.hands = found.landmarks;
      result.sides = found.handedness.map((side) => side[0].categoryName);
    }
    const elapsed = (performance.now() - started) * (split ? 2 : 1);
    cost = cost ? cost * 0.9 + elapsed * 0.1 : elapsed;
    return result;
  };
}
