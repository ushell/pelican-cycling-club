import * as THREE from 'three';

/** 通用数学与向量小工具（所有模块共用）。 */
export const clamp = THREE.MathUtils.clamp;
export const lerp = THREE.MathUtils.lerp;

/** 与 GLSL smoothstep 语义一致：x 在 [a, b] 内平滑过渡到 0..1。 */
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** 写起来更短的 Vector3 构造器。 */
export const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
export const UP = V(0, 1, 0);

/** 线性光空间的 HDR 颜色：分量可以大于 1，用来喂给 Bloom。 */
export const hdr = (r, g, b) => new THREE.Color().setRGB(r, g, b);
