import * as THREE from 'three';
import { hdr, smoothstep } from './lib/utils.js';
import { starShape } from './lib/geometry.js';

/* =========================================================================
   金光粒子：环境金尘、爆发火星、可弹跳的飞天金币
   ========================================================================= */

/**
 * 漂浮在全场里的金色尘埃：ShaderMaterial 点精灵，自带闪烁、上升与四芒星拖尾。
 * pixelRatio 只影响点的大小，所以降到 1 也能保持同样视觉大小。
 */
export function createDust(scene, pixelRatio) {
    const N = 380;
    const pos = new Float32Array(N * 3);
    const seed = new Float32Array(N);
    const size = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const r = 2.2 + Math.random() * 6.5;
      const a = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r + 0.3;
      pos[i * 3 + 1] = Math.random() * 7.6;
      pos[i * 3 + 2] = Math.sin(a) * r * 0.75 + 0.5;
      seed[i] = Math.random();
      size[i] = 1.0 + Math.random() * 2.4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uFlash: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uColor: { value: hdr(1.0, 0.72, 0.32) },
      },
      vertexShader: /* glsl */`
        attribute float aSeed;
        attribute float aSize;
        uniform float uTime;
        uniform float uFlash;
        uniform float uPixelRatio;
        varying float vTw;
        void main() {
          vec3 p = position;
          p.y = mod(p.y + uTime * (0.1 + aSeed * 0.24), 7.6);
          p.x += sin(uTime * 0.45 + aSeed * 21.0) * 0.4;
          p.z += cos(uTime * 0.38 + aSeed * 14.0) * 0.35;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float tw = 0.55 + 0.45 * sin(uTime * (1.0 + aSeed * 2.6) + aSeed * 50.0);
          vTw = tw;
          gl_PointSize = aSize * uPixelRatio * (26.0 / max(1.0, -mv.z)) * (1.0 + uFlash * 0.9);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */`
        uniform vec3 uColor;
        uniform float uFlash;
        varying float vTw;
        void main() {
          vec2 p = gl_PointCoord - 0.5;
          float r = length(p);
          float core = pow(smoothstep(0.5, 0.0, r), 2.6);
          float hx = smoothstep(0.09, 0.0, abs(p.x)) * smoothstep(0.5, 0.05, abs(p.y));
          float hy = smoothstep(0.09, 0.0, abs(p.y)) * smoothstep(0.5, 0.05, abs(p.x));
          float a = clamp(core + (hx + hy) * 0.55, 0.0, 1.0);
          vec3 c = mix(uColor, vec3(1.0, 0.93, 0.72), core) * (0.32 + uFlash * 2.4);
          gl_FragColor = vec4(c * a * (0.55 + vTw * 0.45), a);
        }
      `,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    scene.add(points);
    return { points, mat };
}

/**
 * 460 颗加色火星：从太阳位置朝镜头方向喷出，带阻尼、重力与地面弹跳，亮度随寿命衰减。
 * 用 PointsMaterial + 顶点色，颜色分量大于 1 就能被 Bloom 放大成亮斑。
 */
export function createBurst(rig, sunLocal) {

  function makeSoftDotTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.22, 'rgba(255,244,210,0.95)');
    g.addColorStop(0.55, 'rgba(255,190,80,0.35)');
    g.addColorStop(1, 'rgba(255,160,40,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  const softDot = makeSoftDotTexture();

  const burst = (() => {
    const N = 460;
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) pos[i * 3 + 1] = -50;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.15, map: softDot, vertexColors: true, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    rig.add(points);
    const parts = [];
    for (let i = 0; i < N; i++) {
      parts.push({
        active: false, age: 0, life: 1,
        vel: new THREE.Vector3(),
        base: new THREE.Color(),
      });
    }
    return { points, geo, pos, col, parts };
  })();

  function spawnBurst() {
    const { parts, pos } = burst;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      p.active = true;
      p.age = 0;
      p.life = 0.7 + Math.random() * 1.7;
      const ang = Math.random() * Math.PI * 2;
      const up = Math.random();
      const speed = 2.2 + Math.random() * 8.5;
      const dx = Math.cos(ang);
      const dy = Math.sin(ang) * 0.85 + 0.25;
      const dz = 0.25 + up * 1.45;
      const inv = 1 / Math.hypot(dx, dy, dz);
      p.vel.set(dx * inv * speed, dy * inv * speed, dz * inv * speed);
      pos[i * 3] = sunLocal.x + (Math.random() - 0.5) * 1.2;
      pos[i * 3 + 1] = sunLocal.y + (Math.random() - 0.5) * 1.2;
      pos[i * 3 + 2] = sunLocal.z + 0.35 + Math.random() * 0.4;
      const warm = Math.random();
      p.base.setRGB(1.0, 0.5 + warm * 0.45, 0.15 + warm * 0.55);
    }
  }

  function updateBurst(dt) {
    const { parts, pos, col, geo } = burst;
    let any = false;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (!p.active) continue;
      any = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        pos[i * 3 + 1] = -50;
        col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0;
        continue;
      }
      const drag = Math.exp(-dt * 1.15);
      p.vel.multiplyScalar(drag);
      p.vel.y -= 2.6 * dt;
      pos[i * 3] += p.vel.x * dt;
      pos[i * 3 + 1] += p.vel.y * dt;
      pos[i * 3 + 2] += p.vel.z * dt;
      if (pos[i * 3 + 1] < 0.04) {
        pos[i * 3 + 1] = 0.04;
        p.vel.y = Math.abs(p.vel.y) * 0.32;
        p.vel.x *= 0.7;
        p.vel.z *= 0.7;
      }
      const k = Math.pow(1 - p.age / p.life, 1.6) * 3.4;
      col[i * 3] = p.base.r * k;
      col[i * 3 + 1] = p.base.g * k;
      col[i * 3 + 2] = p.base.b * k;
    }
    if (any) {
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
    }
  }

  return { spawn: spawnBurst, update: updateBurst };
}

/**
 * 24 枚金币：从光环里抛出，朝镜头飞来，带重力、旋转、落地弹跳，最后缩小消失。
 */
export function createCoins(rig, sunLocal, M) {
  const coins = (() => {
    const list = [];
    const bodyGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.026, 28);
    bodyGeo.rotateX(Math.PI / 2);
    const rimGeo = new THREE.TorusGeometry(0.086, 0.014, 8, 30);
    for (let i = 0; i < 24; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, M.goldBright);
      body.castShadow = true;
      const r1 = new THREE.Mesh(rimGeo, M.gold);
      r1.position.z = 0.016;
      const r2 = new THREE.Mesh(rimGeo, M.gold);
      r2.position.z = -0.016;
      const starFace = new THREE.Mesh(new THREE.ShapeGeometry(starShape(5, 0.06, 0.027)), M.goldDark);
      starFace.position.z = 0.02;
      const starBack = starFace.clone();
      starBack.position.z = -0.02;
      starBack.rotation.y = Math.PI;
      g.add(body, r1, r2, starFace, starBack);
      g.visible = false;
      rig.add(g);
      list.push({
        group: g, active: false, age: 0, life: 2.6, baseScale: 1,
        vel: new THREE.Vector3(), angVel: new THREE.Vector3(), restY: 0.055,
      });
    }
    return list;
  })();

  function launchCoins() {
    for (const c of coins) {
      c.active = true;
      c.age = 0;
      c.life = 2.5 + Math.random() * 1.1;
      c.baseScale = 0.85 + Math.random() * 0.75;
      c.group.visible = true;
      c.group.scale.setScalar(c.baseScale);
      c.group.position.set(
        sunLocal.x + (Math.random() - 0.5) * 2.0,
        2.9 + Math.random() * 1.6,
        sunLocal.z + 0.5 + Math.random() * 0.5
      );
      c.group.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      c.vel.set((Math.random() - 0.5) * 6.0, 2.4 + Math.random() * 4.8, 1.0 + Math.random() * 2.8);
      c.angVel.set((Math.random() - 0.5) * 15, (Math.random() - 0.5) * 15, (Math.random() - 0.5) * 12);
    }
  }

  function updateCoins(dt) {
    for (const c of coins) {
      if (!c.active) continue;
      c.age += dt;
      if (c.age >= c.life || c.group.position.z > 7.4 || Math.abs(c.group.position.x) > 8) {
        c.active = false;
        c.group.visible = false;
        continue;
      }
      c.vel.y -= 8.5 * dt;
      c.vel.multiplyScalar(Math.exp(-dt * 0.35));
      c.group.position.addScaledVector(c.vel, dt);
      if (c.group.position.y < c.restY) {
        c.group.position.y = c.restY;
        c.vel.y = Math.abs(c.vel.y) * 0.42;
        c.vel.x *= 0.72;
        c.vel.z *= 0.72;
        c.angVel.multiplyScalar(0.6);
      }
      c.group.rotation.x += c.angVel.x * dt;
      c.group.rotation.y += c.angVel.y * dt;
      c.group.rotation.z += c.angVel.z * dt;
      const fade = 1 - smoothstep(c.life - 0.45, c.life, c.age);
      c.group.scale.setScalar(c.baseScale * fade);
    }
  }

  return { launch: launchCoins, update: updateCoins };
}
