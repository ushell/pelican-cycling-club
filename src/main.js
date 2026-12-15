import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

import { clamp, smoothstep, V } from './lib/utils.js';
import { M } from './materials.js';
import { buildStage } from './objects/stage.js';
import { BB, CRANK_R, buildBike } from './objects/bike.js';
import { buildPelican } from './objects/pelican.js';
import { buildHalo } from './objects/halo.js';
import { createDust, createBurst, createCoins } from './effects.js';
import { createPostProcessing } from './post.js';

/* =========================================================================
   金光乍现 · 鹈鹕骑士 — 主入口
   -------------------------------------------------------------------------
   所有外部资源都是程序化生成，没有模型、贴图或字体文件。
   模块分工：
     lib/utils.js        数学 / 向量 / HDR 颜色小工具
     lib/geometry.js     管件、椭球、星形、羽毛等建模 helper
     materials.js        全场景共享 PBR 材质表
     objects/stage.js    夜空、镜面地板、星盘金环
     objects/bike.js     纯金单车
     objects/pelican.js  鹈鹕（身体、墨镜、翅膀、IK 腿）
     objects/halo.js     太阳光环、光晕面片、冲击波
     effects.js          金尘、爆发火星、飞天金币
     post.js             Bloom + 金光 ShaderPass
   ========================================================================= */

const canvas = document.getElementById('stage');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// surface WebGL / runtime failures instead of leaving an eternal loader
window.addEventListener('error', (e) => {
  if (document.body.classList.contains('ready')) return;
  const loader = document.getElementById('loader');
  if (!loader) return;
  loader.classList.add('is-error');
  const text = loader.querySelector('.loader-text');
  if (text) text.textContent = '点金失败，请刷新或更换支持 WebGL 2 的浏览器';
  console.error(e.error || e.message);
});

/* -------------------------------------------------------------------------
   Renderer / scene / camera / lights
   ------------------------------------------------------------------------- */

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  alpha: false,
  powerPreference: 'high-performance',
  stencil: false,
});
const MAX_DPR = 1.5;
let pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_DPR);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const SCENE_BG = 0x05060a;
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(SCENE_BG, 0.018);

const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 180);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.enablePan = false;
controls.rotateSpeed = 0.55;
controls.zoomSpeed = 0.65;
controls.minDistance = 8;
controls.maxDistance = 36;
controls.minPolarAngle = Math.PI * 0.27;
controls.maxPolarAngle = Math.PI * 0.492;
controls.minAzimuthAngle = 0.08;
controls.maxAzimuthAngle = 1.12;

// studio environment for believable gold + chrome reflections
const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
scene.environment = envRT.texture;
scene.environmentIntensity = 0.4;
pmrem.dispose();


const hemi = new THREE.HemisphereLight(0x9ab5ff, 0x2a1606, 0.25);
scene.add(hemi);

const keyLight = new THREE.DirectionalLight(0xfff0d6, 1.4);
keyLight.position.set(5.5, 8.5, 7.5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.left = -5.5;
keyLight.shadow.camera.right = 5.5;
keyLight.shadow.camera.top = 6;
keyLight.shadow.camera.bottom = -2.5;
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 26;
keyLight.shadow.bias = -0.0006;
keyLight.shadow.normalBias = 0.025;
scene.add(keyLight);

const coolRim = new THREE.DirectionalLight(0x5c86ff, 1.15);
coolRim.position.set(-6.5, 4.5, -4.5);
scene.add(coolRim);

const warmRim = new THREE.DirectionalLight(0xffa63a, 0.85);
warmRim.position.set(-3.0, 5.0, -6.0);
scene.add(warmRim);

const frontFill = new THREE.PointLight(0xffd9a6, 7, 22, 2);
frontFill.position.set(4.2, 3.0, 5.5);
scene.add(frontFill);

// the sun behind the pelican — blasts the scene with gold during the flash
const SUN_LOCAL = V(-1.15, 3.62, -2.85);
const sunLight = new THREE.PointLight(0xffb23c, 9, 30, 2);
sunLight.position.set(SUN_LOCAL.x, SUN_LOCAL.y, SUN_LOCAL.z + 1.1);
scene.add(sunLight);

/* -------------------------------------------------------------------------
   Assemble the world
   ------------------------------------------------------------------------- */

const rig = new THREE.Group();
scene.add(rig);

// stage: night sky, mirror floor, astrolabe rings
const { backdropMat, tickRing, arcRingA, arcRingB } = buildStage(scene, M);

// golden bicycle
const bikeParts = buildBike(M);
rig.add(bikeParts.group);
const { rearWheel, frontWheel, crankR, crankL } = bikeParts;

// pelican: body, S-neck, beak, pouch, star goggles, wings and IK legs
const pelican = buildPelican(M);
rig.add(pelican.bird, pelican.legsRoot);
const { bird, body, head, pouch, goggleGlints, rideWings, spreadWings, legs, updateLeg } = pelican;

// halo / sun behind the pelican
const halo = buildHalo(rig, SUN_LOCAL);
const {
  haloGroup, haloRingMats, haloTicks, haloStar, glowMat, glowPlane,
  shockRings, floorWave, floorWaveMat,
} = halo;

// particles
const dust = createDust(scene, pixelRatio);
const burstFx = createBurst(rig, SUN_LOCAL);
const coinsFx = createCoins(rig, SUN_LOCAL, M);

// post-processing: Bloom + golden lens-flare shader + output
const { composer, bloomPass, goldenPass } = createPostProcessing(renderer, scene, camera);

/* -------------------------------------------------------------------------
   Camera framing / resize
   ------------------------------------------------------------------------- */


function layoutCamera(resetOrbit = true) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const aspect = w / h;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();

  if (!resetOrbit) return;

  const wide = w >= 1000 && aspect > 1.15;
  const target = wide ? V(-0.72, 2.32, 0.35) : V(0.08, 2.36, 0.05);
  const vfov = THREE.MathUtils.degToRad(camera.fov);
  const needHalfWidth = aspect < 1.05 ? 3.75 : 4.9;
  const distForWidth = needHalfWidth / (Math.tan(vfov / 2) * aspect);
  const dist = clamp(Math.max(wide ? 14.6 : 13.0, distForWidth), 10, 34);
  const az = 0.57;
  const polar = 1.43;
  const sinP = Math.sin(polar);
  camera.position.set(
    target.x + dist * sinP * Math.sin(az),
    target.y + dist * Math.cos(polar),
    target.z + dist * sinP * Math.cos(az)
  );
  controls.target.copy(target);
  camera.lookAt(target);
  controls.update();
}

function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(w, h, false);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(w, h);
  goldenPass.uniforms.uAspect.value = w / h;
  dust.mat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
  layoutCamera(true);
}
window.addEventListener('resize', onResize);

/* -------------------------------------------------------------------------
   Flash logic + UI
   ------------------------------------------------------------------------- */


const statusEl = document.getElementById('status');
const statusTextEl = document.getElementById('statusText');
const counterEl = document.getElementById('counter');
const flashEl = document.getElementById('flash');
const flashBtn = document.getElementById('flashBtn');

const AUTO_INTERVAL = reduceMotion ? Infinity : 8.2;
const FIRST_FLASH_AT = 1.9;

let elapsed = 0;
let flashStart = -1;
let nextAuto = FIRST_FLASH_AT;
let flashCount = 0;
let wingOut = 0;
let lastStatus = '';

function triggerFlash() {
  flashCount += 1;
  flashStart = elapsed;
  nextAuto = elapsed + AUTO_INTERVAL;

  burstFx.spawn();
  coinsFx.launch();

  counterEl.textContent = String(flashCount).padStart(2, '0');
  counterEl.classList.remove('pop');
  void counterEl.offsetWidth;
  counterEl.classList.add('pop');
}

function flashEnvelope(age) {
  if (age < 0) return 0;
  const rise = smoothstep(0, 0.055, age);
  const decay = Math.exp(-Math.max(0, age - 0.055) * 2.05);
  // second "camera flash" pop at ~0.42s
  const pop = 0.32 * Math.exp(-Math.pow((age - 0.44) / 0.075, 2));
  const flicker = 1 + 0.05 * Math.sin(age * 42) * Math.exp(-age * 1.6);
  return clamp(rise * (decay + pop) * flicker, 0, 1);
}

function setStatus(text, firing) {
  if (text !== lastStatus) {
    statusTextEl.textContent = text;
    lastStatus = text;
  }
  statusEl.classList.toggle('is-firing', firing);
}

flashBtn.addEventListener('click', () => {
  triggerFlash();
});

window.addEventListener('keydown', (e) => {
  if (e.code !== 'Space' && e.key !== ' ') return;
  const t = e.target;
  if (t && (t.tagName === 'BUTTON' || t.tagName === 'A' || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
  e.preventDefault();
  triggerFlash();
});


/* -------------------------------------------------------------------------
   Animation loop
   ------------------------------------------------------------------------- */


let lastFrameTime = performance.now() / 1000;
let perfFrames = 0;
let perfAccum = 0;
const sunWorld = new THREE.Vector3();
const sunNdc = new THREE.Vector3();
const _pedalR = new THREE.Vector3();
const _pedalL = new THREE.Vector3();

function tick(nowMs) {
  const nowSec = (typeof nowMs === 'number' ? nowMs : performance.now()) / 1000;
  const dt = clamp(nowSec - lastFrameTime, 0, 0.05);
  lastFrameTime = nowSec;
  elapsed += dt;

  if (elapsed >= nextAuto) triggerFlash();

  const age = flashStart < 0 ? -1 : elapsed - flashStart;
  const flash = flashEnvelope(age);

  /* ---- flash-driven scene parameters ---- */
  const wantedWings = age >= 0 && age < 2.55 ? 1 : 0;
  const wingRate = wantedWings > wingOut ? 17 : 3.6;
  wingOut += (wantedWings - wingOut) * (1 - Math.exp(-dt * wingRate));

  renderer.toneMappingExposure = 1.02 * (1 + 0.22 * flash);
  bloomPass.strength = 0.3 + 1.55 * flash;
  bloomPass.radius = 0.62 + 0.18 * flash;
  bloomPass.threshold = 1.02 - 0.58 * Math.min(flash, 1);
  goldenPass.uniforms.uFlash.value = flash;
  goldenPass.uniforms.uTime.value = elapsed;
  backdropMat.uniforms.uTime.value = elapsed;
  backdropMat.uniforms.uFlash.value = flash;
  dust.mat.uniforms.uTime.value = elapsed;
  dust.mat.uniforms.uFlash.value = flash;

  sunLight.intensity = 9 + 150 * flash;
  frontFill.intensity = 7 + 20 * flash;
  coolRim.intensity = 1.15 + 1.0 * flash;

  glowMat.uniforms.uIntensity.value = 0.2 + 0.03 * Math.sin(elapsed * 1.6) + 2.7 * flash;
  glowPlane.scale.setScalar(3.2 + 4.2 * flash);
  haloStar.scale.setScalar(1 + 1.5 * flash + 0.08 * Math.sin(elapsed * 2.2));
  haloStar.rotation.z = elapsed * 0.12 + flash * 0.5;
  haloTicks.rotation.z = -elapsed * 0.045;
  for (const mat of haloRingMats) {
    const b = mat.userData.base;
    const k = 1 + mat.userData.flashGain * flash + 0.05 * Math.sin(elapsed * 1.8 + b.r * 3.0);
    mat.color.setRGB(b.r * k, b.g * k, b.b * k);
  }

  /* ---- stage motion ---- */
  rig.rotation.y = Math.sin(elapsed * 0.32) * 0.035;
  if (!reduceMotion) {
    rig.rotation.z = 0.008 * flash * Math.sin(elapsed * 72);
    rig.position.y = 0.012 * flash * Math.sin(elapsed * 90 + 1.0);
    rig.position.x = 0.008 * flash * Math.sin(elapsed * 64);
  } else {
    rig.rotation.z = 0;
    rig.position.set(0, 0, 0);
  }

  tickRing.rotation.y = elapsed * 0.11;
  arcRingA.rotation.y = elapsed * 0.24;
  arcRingB.rotation.y = -elapsed * 0.17;

  /* ---- bike: wheels, cranks, pedals ---- */
  const crank = elapsed * 2.65;
  const wheelAngle = -crank * 1.42;
  rearWheel.rotation.z = wheelAngle;
  frontWheel.rotation.z = wheelAngle;

  crankR.rotation.z = crank;
  crankL.rotation.z = crank + Math.PI;
  crankR.userData.pedal.rotation.z = -crank;
  crankL.userData.pedal.rotation.z = -(crank + Math.PI);

  _pedalR.set(BB.x + Math.cos(crank) * CRANK_R, BB.y + Math.sin(crank) * CRANK_R, 0.295);
  _pedalL.set(BB.x - Math.cos(crank) * CRANK_R, BB.y - Math.sin(crank) * CRANK_R, -0.295);

  /* ---- pelican: bob, head, beak, wings, legs ---- */
  const bobY = Math.sin(crank * 2) * 0.022 + Math.sin(elapsed * 1.3) * 0.007;
  bird.position.y = bobY;
  body.rotation.z = -0.2 + Math.sin(crank * 2 + 0.5) * 0.012;
  head.rotation.z = -0.03 - 0.07 * wingOut + Math.sin(crank * 2 + 0.7) * 0.022;
  head.rotation.y = Math.sin(elapsed * 0.65) * 0.055;
  head.position.y = 3.76 + Math.sin(crank * 2 + 1.0) * 0.012;

  const wob = Math.sin(crank * 2 + 1.4) * 0.5 + Math.sin(crank * 3.1) * 0.15 + wingOut * 0.4;
  pouch.scale.set(0.5 + wob * 0.022, 0.275 * (1 + wob * 0.055), 0.158);
  pouch.rotation.z = -0.15 + Math.sin(crank * 2 + 0.8) * 0.03;

  for (let i = 0; i < goggleGlints.length; i++) {
    const g = goggleGlints[i];
    const s = (1 + 0.18 * Math.sin(elapsed * 3.4 + i * 2.1)) * (1 + 2.6 * flash) * (1 + 0.5 * wingOut);
    g.scale.setScalar(s);
    g.rotation.z = elapsed * 0.6 + i;
  }

  // riding wings shrink away as the big wings pop open
  for (const w of rideWings) {
    const s = w.userData.baseScale * (1 - 0.82 * wingOut);
    w.scale.setScalar(Math.max(0.001, s));
    w.visible = s > 0.02;
    w.rotation.x = 0;
  }
  // spread wings: springy easeOutBack on the way out
  const sv = clamp(wingOut, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const spring = sv <= 0 ? 0 : 1 + c3 * Math.pow(sv - 1, 3) + c1 * Math.pow(sv - 1, 2);
  for (const w of spreadWings) {
    const s = 0.001 + spring * (w.userData.side < 0 ? 1.1 : 1.02);
    w.scale.setScalar(s);
    w.visible = sv > 0.01;
    w.rotation.z = Math.sin(elapsed * 1.7 + w.userData.side) * 0.012 * sv + (1 - sv) * w.userData.side * 0.5;
  }

  updateLeg(legs[0], _pedalR, bobY);
  updateLeg(legs[1], _pedalL, bobY);

  /* ---- particles ---- */
  burstFx.update(dt);
  coinsFx.update(dt);

  // shockwave rings
  for (const r of shockRings) {
    const t = age - r.delay;
    if (t < 0 || t > r.life) {
      r.mesh.visible = false;
      r.mat.opacity = 0;
      continue;
    }
    const p = t / r.life;
    const e = 1 - Math.pow(1 - p, 2.4);
    r.mesh.visible = true;
    r.mesh.scale.setScalar(0.35 + e * 8.2);
    r.mat.opacity = (1 - p) * (1 - p) * 1.05 * (0.22 + 0.78 * flash);
    r.mesh.rotation.z = p * 0.6;
  }
  if (age >= 0 && age < 1.6) {
    const p = age / 1.6;
    const e = 1 - Math.pow(1 - p, 2.2);
    floorWave.visible = true;
    floorWave.scale.setScalar(0.6 + e * 7.2);
    floorWaveMat.opacity = (1 - p) * (1 - p) * 0.95 * (0.3 + 0.7 * flash);
  } else {
    floorWave.visible = false;
  }

  /* ---- camera / controls ---- */
  controls.update();
  camera.updateMatrixWorld();

  // sun projection for the lens-flare shader + DOM flash
  scene.updateMatrixWorld(true);
  haloGroup.getWorldPosition(sunWorld);
  sunNdc.copy(sunWorld).project(camera);
  const su = sunNdc.x * 0.5 + 0.5;
  const svv = sunNdc.y * 0.5 + 0.5;
  goldenPass.uniforms.uSun.value.set(su, svv);
  goldenPass.uniforms.uSunVis.value = sunNdc.z < 1 && Math.abs(sunNdc.x) < 1.35 && Math.abs(sunNdc.y) < 1.35 ? 1 : 0;

  const fx = clamp(su * 100, 8, 92);
  const fy = clamp((1 - svv) * 100, 6, 94);
  flashEl.style.setProperty('--fx', fx.toFixed(1) + '%');
  flashEl.style.setProperty('--fy', fy.toFixed(1) + '%');

  const overlayScale = reduceMotion ? 0.22 : 1;
  const goldA = clamp(Math.pow(clamp(flash, 0, 1), 2.0) * 0.95, 0, 1) * overlayScale;
  const whiteA = Math.pow(clamp(flash, 0, 1), 3.4) * (reduceMotion ? 0.04 : 0.96);
  flashEl.style.setProperty('--gold', goldA.toFixed(3));
  flashEl.style.setProperty('--white', whiteA.toFixed(3));

  /* ---- status text ---- */
  if (flashStart < 0) {
    setStatus('金光蓄力中', false);
  } else if (age < 0.8) {
    setStatus('金光爆发！', true);
  } else if (age < 2.7) {
    setStatus('余晖耀眼中', true);
  } else {
    setStatus('蓄力下一发', false);
  }

  composer.render(dt);

  // adaptive resolution: quietly drop pixel ratio on GPUs that cannot hold ~40fps
  if (elapsed > 1.2 && document.visibilityState === 'visible') {
    perfFrames += 1;
    perfAccum += dt;
    if (perfFrames >= 90) {
      const avg = perfAccum / perfFrames;
      perfFrames = 0;
      perfAccum = 0;
      if (avg > 1 / 40 && pixelRatio > 0.86) {
        pixelRatio = Math.max(0.85, pixelRatio - 0.25);
        renderer.setPixelRatio(pixelRatio);
        renderer.setSize(window.innerWidth, window.innerHeight, false);
        composer.setPixelRatio(pixelRatio);
        composer.setSize(window.innerWidth, window.innerHeight);
        dust.mat.uniforms.uPixelRatio.value = pixelRatio;
      }
    }
  }
}

// tiny hook for automated screenshots / tinkering in the console
window.__goldRush = {
  trigger: triggerFlash,
  get flashAge() { return flashStart < 0 ? -1 : elapsed - flashStart; },
  get flash() { return flashEnvelope(flashStart < 0 ? -1 : elapsed - flashStart); },
  get wings() { return wingOut; },
};

/* -------------------------------------------------------------------------
   Boot
   ------------------------------------------------------------------------- */

layoutCamera(true);
renderer.setAnimationLoop(tick);

requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    document.body.classList.add('ready');
  });
});
