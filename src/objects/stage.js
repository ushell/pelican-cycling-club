import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { torusMesh } from '../lib/geometry.js';

/**
 * 舞台：夜空穹顶 + 实时镜面地板 + 阴影承接面 + 地面星盘金环。
 * 返回需要逐帧驱动的对象（夜空 shader uniform 与三组会转动的金环）。
 */
export function buildStage(scene, M) {

  const backdropMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uFlash: { value: 0 },
    },
    vertexShader: /* glsl */`
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform float uFlash;
      varying vec3 vPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 dir = normalize(vPos);
        float h = dir.y;

        vec3 low = vec3(0.020, 0.012, 0.010);
        vec3 mid = vec3(0.006, 0.009, 0.021);
        vec3 top = vec3(0.002, 0.004, 0.012);
        vec3 col = mix(low, mid, smoothstep(-0.16, 0.16, h));
        col = mix(col, top, smoothstep(0.12, 0.72, h));

        // warm nebula glow where the halo sits
        vec3 sunDir = normalize(vec3(-0.24, 0.30, -0.92));
        float s = max(dot(dir, sunDir), 0.0);
        col += vec3(0.32, 0.14, 0.03) * pow(s, 9.0) * (0.1 + uFlash * 1.1);
        col += vec3(0.035, 0.016, 0.008) * pow(s, 2.0) * 0.35;

        // a cool counter-glow on the opposite side
        float c = max(dot(dir, normalize(vec3(0.6, 0.25, 0.75))), 0.0);
        col += vec3(0.02, 0.035, 0.07) * pow(c, 3.0);

        // sparse stars, high up only
        vec2 suv = vec2(atan(dir.z, dir.x), asin(clamp(dir.y, -1.0, 1.0)));
        vec2 cell = floor(suv * vec2(120.0, 70.0));
        vec2 f = fract(suv * vec2(120.0, 70.0)) - 0.5;
        float rnd = hash21(cell);
        float star = step(0.985, rnd) * smoothstep(0.16, 0.02, length(f));
        star *= smoothstep(0.16, 0.5, h);
        float tw = 0.55 + 0.45 * sin(uTime * 1.7 + rnd * 60.0);
        col += vec3(0.85, 0.78, 0.62) * star * tw * (0.7 + uFlash * 0.8);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const backdrop = new THREE.Mesh(new THREE.SphereGeometry(95, 40, 24), backdropMat);
  backdrop.renderOrder = -10;
  scene.add(backdrop);


  const reflSize = window.innerWidth < 800 ? 640 : 1024;
  const mirror = new Reflector(new THREE.CircleGeometry(90, 96), {
    clipBias: 0.003,
    textureWidth: reflSize,
    textureHeight: reflSize,
    color: 0x181a20,
    multisample: 2,
  });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.y = 0;
  scene.add(mirror);

  const shadowCatcher = new THREE.Mesh(
    new THREE.CircleGeometry(11, 64),
    new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.52, transparent: true })
  );
  shadowCatcher.rotation.x = -Math.PI / 2;
  shadowCatcher.position.y = 0.008;
  shadowCatcher.receiveShadow = true;
  scene.add(shadowCatcher);


  const floorRings = new THREE.Group();
  scene.add(floorRings);

  function flatTorus(radius, tube, mat, y = 0.02) {
    const m = torusMesh(radius, tube, mat, { radial: 8, tubular: 180, cast: false });
    m.rotation.x = Math.PI / 2;
    m.position.y = y;
    return m;
  }

  floorRings.add(flatTorus(4.42, 0.03, M.gold, 0.018));
  floorRings.add(flatTorus(3.52, 0.034, M.goldBright, 0.018));
  floorRings.add(flatTorus(3.57, 0.011, M.glowSoft, 0.026));
  floorRings.add(flatTorus(5.15, 0.018, M.goldDark, 0.016));

  const tickRing = new THREE.Group();
  tickRing.position.y = 0.022;
  floorRings.add(tickRing);
  {
    const tickGeoShort = new THREE.BoxGeometry(0.022, 0.012, 0.13);
    const tickGeoLong = new THREE.BoxGeometry(0.03, 0.014, 0.3);
    const tickMat = M.glowSoft;
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const long = i % 5 === 0;
      const m = new THREE.Mesh(long ? tickGeoLong : tickGeoShort, tickMat);
      const r = long ? 4.0 : 4.02;
      m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      m.rotation.y = -a + Math.PI / 2;
      tickRing.add(m);
    }
  }

  const arcRingA = new THREE.Group();
  arcRingA.position.y = 0.024;
  floorRings.add(arcRingA);
  for (let i = 0; i < 3; i++) {
    const a = torusMesh(4.78, 0.022, M.gold, { radial: 6, tubular: 40, arc: 1.15, cast: false });
    a.rotation.x = Math.PI / 2;
    a.rotation.z = (i / 3) * Math.PI * 2;
    arcRingA.add(a);
  }

  const arcRingB = new THREE.Group();
  arcRingB.position.y = 0.024;
  floorRings.add(arcRingB);
  for (let i = 0; i < 4; i++) {
    const a = torusMesh(5.5, 0.016, M.glowSoft, { radial: 6, tubular: 30, arc: 0.72, cast: false });
    a.rotation.x = Math.PI / 2;
    a.rotation.z = (i / 4) * Math.PI * 2 + 0.3;
    arcRingB.add(a);
  }

  return { backdropMat, tickRing, arcRingA, arcRingB };
}
