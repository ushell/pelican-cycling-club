import * as THREE from 'three';
import { hdr } from '../lib/utils.js';
import { starShape } from '../lib/geometry.js';

/**
 * 鹈鹕身后的太阳光环：
 * 多层 HDR 圆环 + 旋转刻度 + 星形核心 + 加色光晕面片 + 扩散冲击波（竖直 3 圈、地面 1 圈）。
 * 光环中心同时是屏幕空间镜头光斑（post.js）与 DOM 白屏高光的投影原点。
 */
export function buildHalo(rig, sunLocal) {

  const haloGroup = new THREE.Group();
  haloGroup.position.copy(sunLocal);
  haloGroup.rotation.y = 0.06;
  rig.add(haloGroup);

  const haloRingMats = [];
  function addHaloRing(radius, tube, color, cls = 0) {
    const mat = new THREE.MeshBasicMaterial({ color: color.clone(), fog: false });
    mat.userData.base = color.clone();
    mat.userData.flashGain = cls;
    haloRingMats.push(mat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 10, 200), mat);
    haloGroup.add(ring);
    return ring;
  }
  addHaloRing(2.05, 0.03, hdr(1.15, 0.68, 0.2), 3.2);
  addHaloRing(2.4, 0.013, hdr(0.72, 0.43, 0.13), 2.8);
  addHaloRing(2.76, 0.01, hdr(0.5, 0.3, 0.1), 2.3);
  addHaloRing(1.62, 0.008, hdr(0.4, 0.24, 0.08), 2.1);

  // rotating radial ticks
  const haloTicks = new THREE.Group();
  haloGroup.add(haloTicks);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const long = i % 4 === 0;
    const tick = new THREE.Mesh(
      new THREE.BoxGeometry(long ? 0.03 : 0.018, long ? 0.3 : 0.13, 0.018),
      haloRingMats[2]
    );
    const r = long ? 3.08 : 3.03;
    tick.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
    tick.rotation.z = a - Math.PI / 2;
    haloTicks.add(tick);
  }
  // little diamonds between the rings
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.085, 4), haloRingMats[1]);
    d.position.set(Math.cos(a) * 2.58, Math.sin(a) * 2.58, 0);
    d.rotation.z = a + Math.PI / 4;
    haloGroup.add(d);
  }

  // central star + additive glow billboard
  const haloStar = new THREE.Mesh(
    new THREE.ShapeGeometry(starShape(4, 0.62, 0.075)),
    new THREE.MeshBasicMaterial({ color: hdr(2.3, 1.65, 0.72), fog: false })
  );
  haloStar.position.z = 0.03;
  haloGroup.add(haloStar);

  const glowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: {
      uIntensity: { value: 0.55 },
      uColor: { value: hdr(1.0, 0.55, 0.17) },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uIntensity;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv - 0.5;
        float r = length(p) * 2.0;
        float core = exp(-r * r * 22.0);
        float mid = exp(-r * r * 5.0) * 0.45;
        float halo = exp(-r * 3.4) * 0.22;
        float a = (core + mid + halo) * uIntensity * smoothstep(1.0, 0.86, r);
        gl_FragColor = vec4(uColor * a * 1.6, a);
      }
    `,
  });
  const glowPlane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowMat);
  glowPlane.scale.setScalar(3.6);
  glowPlane.position.z = -0.24;
  glowPlane.renderOrder = -2;
  haloGroup.add(glowPlane);

  // expanding shockwave rings in the halo plane
  const shockRings = [];
  for (let i = 0; i < 3; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: hdr(2.4, 1.05, 0.22), transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.968, 1.0, 120), mat);
    ring.position.z = 0.06;
    ring.visible = false;
    haloGroup.add(ring);
    shockRings.push({ mesh: ring, mat, delay: i * 0.13, life: 1.35 });
  }

  // floor shockwave
  const floorWaveMat = new THREE.MeshBasicMaterial({
    color: hdr(2.0, 0.95, 0.22), transparent: true, opacity: 0, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  });
  const floorWave = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 120), floorWaveMat);
  floorWave.rotation.x = -Math.PI / 2;
  floorWave.position.set(-0.2, 0.03, 0);
  floorWave.visible = false;
  rig.add(floorWave);

  return {
    haloGroup, haloRingMats, haloTicks, haloStar,
    glowMat, glowPlane, shockRings, floorWave, floorWaveMat,
  };
}
