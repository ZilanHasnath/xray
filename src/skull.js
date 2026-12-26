import * as THREE from 'three';
import { createBoneMaterial } from './material.js';
import { createTeeth } from './teeth.js';
import { distance } from './geometry.js';

const HINGE = new THREE.Vector3(-0.077, 0.82, -3.808);
const BITE_Y = -4.05;

export function createSkull(model) {
  const bone = createBoneMaterial(0.06, 0.66);
  const enamel = createBoneMaterial(0.42, 0.9);
  const root = new THREE.Group();
  const jaw = new THREE.Group();
  const lower = new THREE.Group();

  const take = (name) => {
    const mesh = model.getObjectByName(name);
    mesh.material = bone;
    if (!mesh.geometry.attributes.normal) mesh.geometry.computeVertexNormals();
    return mesh;
  };

  jaw.position.copy(HINGE);
  lower.position.copy(HINGE).negate();
  lower.add(take('jaw'), createTeeth(enamel, BITE_Y - 0.05, -1));
  jaw.add(lower);
  root.add(take('cranium'), createTeeth(enamel, BITE_Y + 0.05, 1), jaw);
  root.matrixAutoUpdate = false;

  const goal = { position: new THREE.Vector3(), rotation: new THREE.Quaternion(), scale: new THREE.Vector3() };
  const live = { position: new THREE.Vector3(), rotation: new THREE.Quaternion(), scale: new THREE.Vector3() };
  const matrix = new THREE.Matrix4();
  let fresh = true;

  function update(face, dt) {
    root.visible = Boolean(face?.pose);
    if (!root.visible) {
      fresh = true;
      return;
    }
    matrix.fromArray(face.pose).decompose(goal.position, goal.rotation, goal.scale);
    const k = fresh ? 1 : 1 - Math.exp(-dt / 40);
    fresh = false;
    live.position.lerp(goal.position, k);
    live.rotation.slerp(goal.rotation, k);
    live.scale.lerp(goal.scale, k);
    root.matrix.compose(live.position, live.rotation, live.scale);

    const points = face.points;
    const open = distance(points[13], points[14]) / distance(points[10], points[152]);
    jaw.rotation.x = THREE.MathUtils.clamp((open - 0.008) * 2.4, 0, 0.42);
    bone.uniforms.opacity.value = face.alpha;
    enamel.uniforms.opacity.value = face.alpha;
  }

  return { root, update };
}
