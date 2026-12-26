import * as THREE from 'three';
import { createBoneMaterial } from './material.js';

const vector = (a) => new THREE.Vector3(...a);

function landmarkPair({ kind, finger }) {
  if (finger === 0) return { mc: [1, 2], prox: [2, 3], dist: [3, 4] }[kind];
  const base = 1 + finger * 4;
  return { mc: [0, base], prox: [base, base + 1], mid: [base + 1, base + 2], dist: [base + 2, base + 3] }[kind];
}

function palmFrame(wrist, middle, index, pinky) {
  const along = middle.clone().sub(wrist);
  const across = index.clone().sub(pinky);
  const normal = along.clone().cross(across).normalize();
  return { wrist, along, across, normal };
}

function boneBasis(from, to, normal, chirality) {
  const axis = to.clone().sub(from).normalize();
  const flat = normal.clone().addScaledVector(axis, -normal.dot(axis)).normalize();
  const side = flat.clone().cross(axis);
  return new THREE.Matrix4().makeBasis(axis, side, flat.multiplyScalar(chirality));
}

export function createHandFactory(model, rig) {
  const rest = palmFrame(vector(rig.rest.wrist), vector(rig.rest.mcp[2]), vector(rig.rest.mcp[1]), vector(rig.rest.mcp[4]));
  const restPalmar = Math.sign(vector(rig.rest.thumbCmc).sub(rest.wrist).dot(rest.normal)) || 1;

  return function createHand() {
    const material = createBoneMaterial(0.14, 0.95);
    const root = new THREE.Group();
    const bones = rig.bones.map((info) => {
      const mesh = model.getObjectByName(info.name).clone();
      if (!mesh.geometry.attributes.normal) mesh.geometry.computeVertexNormals();
      mesh.material = material;
      mesh.matrixAutoUpdate = false;
      root.add(mesh);
      return { info, mesh };
    });

    function update(points, side, alpha) {
      material.uniforms.opacity.value = alpha;
      const live = palmFrame(points[0], points[9], points[5], points[17]);
      const palmar = side === 'Right' ? -1 : 1;
      const chirality = palmar * restPalmar;
      const alongScale = live.along.length() / rest.along.length();
      const scale = Math.max(alongScale, live.across.length() / rest.across.length());

      const palm = boneBasis(live.wrist, points[9], live.normal, chirality)
        .scale(new THREE.Vector3(alongScale, scale, scale))
        .multiply(boneBasis(rest.wrist, vector(rig.rest.mcp[2]), rest.normal, 1).transpose());
      palm.setPosition(live.wrist.clone().sub(rest.wrist.clone().applyMatrix4(palm)));

      bones.forEach(({ info, mesh }) => {
        if (info.kind === 'carpal') {
          mesh.matrix.copy(palm);
          return;
        }
        const [a, b] = landmarkPair(info);
        const restFrom = vector(info.prox);
        const restTo = vector(info.dist);
        const from = info.kind === 'mc' ? restFrom.clone().applyMatrix4(palm) : points[a];
        const to = points[b];
        const stretch = from.distanceTo(to) / restFrom.distanceTo(restTo);
        const matrix = boneBasis(from, to, live.normal, chirality)
          .scale(new THREE.Vector3(stretch, scale, scale))
          .multiply(boneBasis(restFrom, restTo, rest.normal, 1).transpose());
        matrix.setPosition(from.clone().sub(restFrom.applyMatrix4(matrix)));
        mesh.matrix.copy(matrix);
      });
    }

    return { root, update };
  };
}
