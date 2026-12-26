import * as THREE from 'three';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { createSkull } from './skull.js';
import { createHandFactory } from './hand.js';

const CAMERA_FOV = 63;
const MAX_WIDTH = window.matchMedia('(pointer: coarse)').matches ? 800 : 1280;

export async function createXray() {
  const loader = new GLTFLoader();
  const [head, handModel, rig] = await Promise.all([
    loader.loadAsync('models/head.glb'),
    loader.loadAsync('models/hand.glb'),
    fetch('models/hand.json').then((response) => response.json()),
  ]);

  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.autoClear = false;

  const faceScene = new THREE.Scene();
  const faceCamera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 1, 10000);
  const handScene = new THREE.Scene();
  const handCamera = new THREE.OrthographicCamera(0, 1, 1, 0, -10000, 10000);

  const skull = createSkull(head.scene);
  faceScene.add(skull.root);

  const createHand = createHandFactory(handModel.scene, rig);
  const pool = [];
  const glow = document.createElement('canvas');
  const glowCtx = glow.getContext('2d');

  function resize(width, height) {
    if (renderer.domElement.width === width && renderer.domElement.height === height) return;
    renderer.setSize(width, height, false);
    faceCamera.aspect = width / height;
    faceCamera.updateProjectionMatrix();
    handCamera.right = width;
    handCamera.top = height;
    handCamera.updateProjectionMatrix();
    glow.width = Math.round(width / 6);
    glow.height = Math.round(height / 6);
  }

  function draw(ctx, { face, hands, view, mirrored, dt, video }) {
    const width = Math.min(MAX_WIDTH, video.videoWidth);
    const height = Math.round((width * video.videoHeight) / video.videoWidth);
    resize(width, height);

    const toFrame = (p) => {
      const u = (p.x - view.x) / view.w;
      return new THREE.Vector3(
        (mirrored ? 1 - u : u) * width,
        (1 - (p.y - view.y) / view.h) * height,
        (-p.z / view.w) * width * (mirrored ? -1 : 1),
      );
    };

    skull.update(face, dt);
    while (pool.length < hands.length) {
      const hand = createHand();
      pool.push(hand);
      handScene.add(hand.root);
    }
    pool.forEach((model, i) => {
      model.root.visible = i < hands.length;
      if (model.root.visible) {
        model.update(hands[i].points.map(toFrame), hands[i].side, hands[i].alpha);
      }
    });

    renderer.clear();
    renderer.render(faceScene, faceCamera);
    renderer.render(handScene, handCamera);

    glowCtx.globalCompositeOperation = 'source-over';
    glowCtx.clearRect(0, 0, glow.width, glow.height);
    glowCtx.drawImage(renderer.domElement, 0, 0, glow.width, glow.height);
    glowCtx.globalCompositeOperation = 'source-in';
    glowCtx.fillStyle = '#261040';
    glowCtx.fillRect(0, 0, glow.width, glow.height);

    ctx.save();
    if (mirrored) {
      ctx.translate(view.x * 2 + view.w, 0);
      ctx.scale(-1, 1);
    }
    ctx.globalAlpha = 0.85;
    ctx.drawImage(glow, view.x, view.y, view.w, view.h);
    ctx.globalAlpha = 1;
    ctx.drawImage(renderer.domElement, view.x, view.y, view.w, view.h);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.3;
    ctx.drawImage(renderer.domElement, view.x, view.y, view.w, view.h);
    ctx.restore();
  }

  return { draw };
}