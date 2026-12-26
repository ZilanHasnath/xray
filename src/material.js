import * as THREE from 'three';

const vertexShader = `
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vec4 position4 = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(-position4.xyz);
    gl_Position = projectionMatrix * position4;
  }
`;

const fragmentShader = `
  uniform float opacity;
  uniform float body;
  uniform float rim;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    float facing = abs(dot(normalize(vNormal), normalize(vView)));
    float edge = pow(1.0 - facing, 2.6);
    float depth = gl_FrontFacing ? 1.0 : 0.18;
    float alpha = clamp(body + rim * edge, 0.0, 1.0) * opacity * depth;
    vec3 color = mix(vec3(0.66, 0.52, 0.86), vec3(1.0, 0.96, 1.0), smoothstep(0.1, 0.85, edge));
    gl_FragColor = vec4(color * alpha, alpha);
  }
`;

export const createBoneMaterial = (body, rim) =>
  new THREE.ShaderMaterial({
    uniforms: { opacity: { value: 1 }, body: { value: body }, rim: { value: rim } },
    vertexShader,
    fragmentShader,
    side: THREE.DoubleSide,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcColorFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
