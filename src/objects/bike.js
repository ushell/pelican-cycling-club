import * as THREE from 'three';
import { V, UP } from '../lib/utils.js';
import { shadow, tubeBetween, curveTube, ellipsoid, torusMesh } from '../lib/geometry.js';

/*
 * 纯金单车：车架、前叉、辐条轮、链条牙盘、曲柄踏板、车铃与车灯。
 * 坐标约定：车头朝 +X，上方 +Y，镜头一侧 +Z；轮子落在 y = 0 的镜面地板上。
 */

export const WHEEL_X = 1.46;
export const WHEEL_Y = 0.86;
export const BB = V(-0.24, 0.86, 0);   // 五通（中轴）位置
export const CRANK_R = 0.31;           // 曲柄长度

const SEAT = V(-0.66, 2.04, 0);
const HEAD_TOP = V(0.86, 2.1, 0);
const HEAD_BOT = V(0.99, 1.62, 0);

/**
 * 组装整辆单车。
 * 返回的 rearWheel / frontWheel / crankR / crankL 由主动画循环驱动旋转，
 * 每个 crank 的 userData.pedal 是踏板组，用来保持踏板水平。
 */
export function buildBike(M) {
  const bike = new THREE.Group();

  function makeWheel() {
    const w = new THREE.Group();

    // tyre
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.79, 0.07, 22, 110), M.rubber);
    shadow(tyre);
    w.add(tyre);

    // gold rim
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.034, 16, 110), M.gold);
    shadow(rim);
    w.add(rim);

    // glowing light strip hugging the inside of the tyre
    w.add(new THREE.Mesh(new THREE.TorusGeometry(0.745, 0.0095, 6, 110), M.glow));

    // hub
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.26, 22), M.gold);
    hub.rotation.x = Math.PI / 2;
    shadow(hub);
    w.add(hub);
    for (const z of [-0.135, 0.135]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.058, 18, 14), M.goldBright);
      cap.position.z = z;
      w.add(cap);
    }

    // spokes
    const spokeGeo = new THREE.CylinderGeometry(0.0075, 0.0075, 1, 6);
    const SPOKES = 18;
    for (let i = 0; i < SPOKES; i++) {
      const a = (i / SPOKES) * Math.PI * 2;
      const off = i % 2 === 0 ? 0.26 : -0.26;
      const start = V(Math.cos(a + off) * 0.075, Math.sin(a + off) * 0.075, i % 2 === 0 ? 0.055 : -0.055);
      const end = V(Math.cos(a) * 0.69, Math.sin(a) * 0.69, 0);
      const dir = end.clone().sub(start);
      const spoke = new THREE.Mesh(spokeGeo, M.chrome);
      spoke.position.copy(start).addScaledVector(dir, 0.5);
      spoke.quaternion.setFromUnitVectors(UP, dir.normalize());
      spoke.scale.y = start.distanceTo(end);
      w.add(spoke);
    }

    // little gold beads on alternating spokes
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.2;
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), M.goldBright);
      bead.position.set(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0.0);
      w.add(bead);
    }

    return w;
  }

  const rearWheel = makeWheel();
  rearWheel.position.set(-WHEEL_X, WHEEL_Y, 0);
  bike.add(rearWheel);

  const frontWheel = makeWheel();
  frontWheel.position.set(WHEEL_X, WHEEL_Y, 0);
  bike.add(frontWheel);

  /* ---- frame ---- */

  // seat tube + seat post
  tubeBetween(BB, SEAT, 0.054, M.gold, 18, bike);
  tubeBetween(SEAT, V(-0.71, 2.23, 0), 0.036, M.chrome, 14, bike);

  // down tube
  curveTube(
    [HEAD_BOT.clone(), V(0.7, 1.3, 0), V(0.24, 1.04, 0), BB.clone()],
    0.068, M.gold, { tubular: 48, radial: 18, parent: bike }
  );

  // top tube — aero swoop
  curveTube(
    [V(SEAT.x - 0.01, SEAT.y - 0.01, 0), V(-0.32, 1.98, 0), V(0.28, 1.95, 0), V(HEAD_TOP.x - 0.02, HEAD_TOP.y + 0.01, 0)],
    0.056, M.gold, { tubular: 48, radial: 18, parent: bike }
  );

  // head tube
  tubeBetween(HEAD_BOT.clone().add(V(0, -0.04, 0)), HEAD_TOP.clone().add(V(0, 0.05, 0)), 0.082, M.goldDark, 20, bike);
  for (const p of [HEAD_BOT, HEAD_TOP]) {
    const collar = torusMesh(0.095, 0.022, M.goldBright, { radial: 10, tubular: 28, parent: bike });
    collar.position.copy(p);
    collar.rotation.x = Math.PI / 2;
    collar.rotation.z = 0.42;
  }

  // fork blades
  for (const z of [-0.088, 0.088]) {
    curveTube(
      [HEAD_BOT.clone(), V(1.06, 1.28, z), V(1.24, 0.99, z), V(WHEEL_X, WHEEL_Y, z * 0.85)],
      0.037, M.gold, { tubular: 36, radial: 14, parent: bike }
    );
  }
  const forkCrown = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.075, 0.27), M.goldDark);
  forkCrown.position.copy(HEAD_BOT).add(V(0, -0.03, 0));
  forkCrown.rotation.z = 0.4;
  shadow(forkCrown);
  bike.add(forkCrown);

  // stays
  for (const z of [-0.086, 0.086]) {
    tubeBetween(V(-WHEEL_X, WHEEL_Y, z), V(SEAT.x + 0.02, SEAT.y - 0.03, z * 0.35), 0.028, M.gold, 12, bike);
    tubeBetween(V(-WHEEL_X, WHEEL_Y, z), V(BB.x, BB.y, z), 0.033, M.gold, 12, bike);
  }

  // saddle
  ellipsoid(0.34, 0.066, 0.19, M.leather, { pos: [-0.77, 2.2, 0], rot: [0, 0, -0.05], parent: bike });
  ellipsoid(0.21, 0.052, 0.085, M.leather, { pos: [-0.48, 2.215, 0], rot: [0, 0, 0.03], parent: bike });
  const saddleTrim = torusMesh(0.16, 0.012, M.goldBright, { radial: 6, tubular: 28, arc: Math.PI * 0.9, parent: bike });
  saddleTrim.position.set(-0.82, 2.215, 0.0);
  saddleTrim.rotation.set(Math.PI / 2, 0.0, Math.PI * 0.55);

  // stem + swept handlebar
  tubeBetween(HEAD_TOP, V(0.9, 2.37, 0), 0.042, M.chrome, 14, bike);
  ellipsoid(0.07, 0.06, 0.085, M.gold, { pos: [0.9, 2.37, 0], parent: bike });
  for (const side of [-1, 1]) {
    curveTube(
      [V(0.9, 2.37, 0), V(0.96, 2.41, side * 0.17), V(1.03, 2.37, side * 0.34), V(0.985, 2.29, side * 0.445)],
      0.034, M.chrome, { tubular: 32, radial: 14, parent: bike }
    );
    // grip
    tubeBetween(V(1.045, 2.355, side * 0.345), V(0.975, 2.265, side * 0.48), 0.052, M.leather, 16, bike);
    // gold bar-end plug
    ellipsoid(0.058, 0.058, 0.045, M.goldBright, { pos: [0.972, 2.262, side * 0.49], parent: bike });
  }
  // bell
  ellipsoid(0.06, 0.05, 0.06, M.goldBright, { pos: [0.87, 2.44, 0.15], parent: bike });

  // headlamp above the bars
  {
    const lampGroup = new THREE.Group();
    lampGroup.position.set(1.02, 2.53, 0);
    bike.add(lampGroup);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.17, 26), M.goldDark);
    body.rotation.z = -Math.PI / 2;
    shadow(body);
    lampGroup.add(body);
    const bezel = torusMesh(0.082, 0.018, M.goldBright, { radial: 10, tubular: 30 });
    bezel.position.x = 0.088;
    bezel.rotation.y = Math.PI / 2;
    lampGroup.add(bezel);
    const lensMesh = new THREE.Mesh(new THREE.CircleGeometry(0.068, 28), M.lamp);
    lensMesh.position.x = 0.092;
    lensMesh.rotation.y = Math.PI / 2;
    lampGroup.add(lensMesh);
    tubeBetween(V(0.9, 2.41, 0), V(0.97, 2.5, 0), 0.022, M.gold, 10, bike);
  }

  // chainring, cog, chain
  {
    const ring = torusMesh(0.25, 0.027, M.goldBright, { radial: 10, tubular: 64, parent: bike });
    ring.position.set(BB.x, BB.y, 0.135);
    const ringGlow = torusMesh(0.285, 0.009, M.glowSoft, { radial: 6, tubular: 64, parent: bike });
    ringGlow.position.set(BB.x, BB.y, 0.135);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      tubeBetween(
        V(BB.x, BB.y, 0.135),
        V(BB.x + Math.cos(a) * 0.22, BB.y + Math.sin(a) * 0.22, 0.135),
        0.02, M.gold, 8, bike
      );
    }
    const cog = torusMesh(0.125, 0.026, M.goldDark, { radial: 10, tubular: 40, parent: bike });
    cog.position.set(-WHEEL_X, WHEEL_Y, 0.135);
    tubeBetween(V(BB.x, BB.y + 0.26, 0.135), V(-WHEEL_X, WHEEL_Y + 0.13, 0.135), 0.017, M.chrome, 8, bike);
    tubeBetween(V(BB.x, BB.y - 0.26, 0.135), V(-WHEEL_X, WHEEL_Y - 0.13, 0.135), 0.017, M.chrome, 8, bike);
  }

  // cranks + pedals
  function makeCrank(side) {
    const g = new THREE.Group();
    g.position.set(BB.x, BB.y, side * 0.17);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(CRANK_R + 0.07, 0.052, 0.03), M.gold);
    arm.position.set(CRANK_R / 2, 0, 0);
    shadow(arm);
    g.add(arm);

    const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.06, 20), M.goldBright);
    boss.rotation.x = Math.PI / 2;
    shadow(boss);
    g.add(boss);

    const pedal = new THREE.Group();
    pedal.position.set(CRANK_R, 0, side * 0.125);
    const pedalBody = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.036, 0.15), M.carbon);
    shadow(pedalBody);
    pedal.add(pedalBody);
    const pedalStrip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.014, 0.035), M.glow);
    pedalStrip.position.set(0, 0.02, side * 0.045);
    pedal.add(pedalStrip);
    for (const x of [-0.1, 0.1]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.16, 12), M.goldBright);
      cap.rotation.x = Math.PI / 2;
      cap.position.x = x;
      shadow(cap);
      pedal.add(cap);
    }
    g.add(pedal);
    g.userData.pedal = pedal;
    return g;
  }
  const crankR = makeCrank(1);
  const crankL = makeCrank(-1);
  bike.add(crankR, crankL);

  return { group: bike, rearWheel, frontWheel, crankR, crankL };
}
