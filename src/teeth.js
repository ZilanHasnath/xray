import * as THREE from 'three';

const WIDTHS = [0.82, 0.66, 0.72, 0.68, 0.68, 0.98, 0.9];
const HEIGHTS = [1.05, 0.95, 1.1, 0.85, 0.8, 0.72, 0.68];
const archZ = (x) => 5.75 - 0.24 * x * x;

const PROFILE = [
  [0.02, 0],
  [0.44, 0.02],
  [0.5, 0.2],
  [0.44, 0.55],
  [0.3, 0.95],
  [0.22, 1.12],
  [0.06, 1.36],
].map(([r, y]) => new THREE.Vector2(r, y));

export function createTeeth(material, biteY, direction) {
  const group = new THREE.Group();
  const geometry = new THREE.LatheGeometry(PROFILE, 14);
  const scale = direction > 0 ? 1 : 0.9;

  [-1, 1].forEach((side) => {
    let x = 0;
    WIDTHS.forEach((base, i) => {
      const width = base * scale;
      const slope = -0.48 * x;
      const step = width / Math.hypot(1, slope);
      const middle = x + step / 2;
      const tooth = new THREE.Mesh(geometry, material);
      tooth.position.set(side * middle, biteY, archZ(middle) - (direction > 0 ? 0 : 0.18));
      tooth.rotation.y = side * Math.atan(0.48 * middle);
      tooth.scale.set(width * 0.94, HEIGHTS[i] * direction * 0.92, width * (i < 3 ? 0.62 : 0.9));
      group.add(tooth);
      x += step;
    });
  });
  return group;
}
