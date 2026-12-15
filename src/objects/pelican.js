import * as THREE from 'three';
import { V, UP, clamp, lerp } from '../lib/utils.js';
import {
  shadow, curveTube, ellipsoid, torusMesh, starShape, makeFeather, orientFeather, basisQuaternion,
} from '../lib/geometry.js';

/*
 * 鹈鹕本体，全部由基础几何体拼出来：
 *   - 身体 / S 形脖子 / 头 / 大嘴 + 喉囊 / 星形金框墨镜
 *   - 搭在车把上的「骑行翼」与金光爆发时弹开的「展开翼」
 *   - 两条用两段骨骼 IK 实时踩踏板的腿
 * 腿的坐标在 rig 空间里计算，所以单独放进 legsRoot，由主循环把腿根接到身体起伏上。
 */

export function buildPelican(M) {
  const bird = new THREE.Group();
  const legsRoot = new THREE.Group();

  // body
  const body = ellipsoid(0.64, 0.5, 0.46, M.feather, {
    pos: [-0.3, 2.72, 0], rot: [0, 0, -0.2], parent: bird, seg: [52, 36],
  });

  // belly feather plates for a little sculpted detail
  for (let i = 0; i < 4; i++) {
    const f = makeFeather(0.34, 0.2, M.featherCream, null, M.goldBright);
    f.position.set(0.08 - i * 0.13, 2.78 + i * 0.085, 0.365 - i * 0.045);
    f.rotation.set(0, 0.25, -2.25 - i * 0.08);
    f.scale.setScalar(0.85);
    bird.add(f);
  }

  // tail fan
  {
    const tail = new THREE.Group();
    tail.position.set(-0.78, 2.64, 0);
    bird.add(tail);
    const angles = [2.42, 2.6, 2.78, 2.96, 3.12];
    angles.forEach((a, i) => {
      const f = makeFeather(0.62 - Math.abs(i - 2) * 0.06, 0.2, i % 2 ? M.featherCream : M.feather, M.featherTip, M.gold);
      f.position.set(0, (i - 2) * 0.03, (i - 2) * 0.075);
      f.rotation.set((i - 2) * -0.1, 0, a);
      f.castShadow = true;
      tail.add(f);
    });
  }

  // S-shaped neck
  curveTube(
    [V(0.02, 2.95, 0), V(0.32, 3.1, 0), V(0.25, 3.38, 0), V(0.42, 3.63, 0), V(0.62, 3.73, 0)],
    0.152, M.feather, { tubular: 56, radial: 22, parent: bird }
  );

  // chest medallion + chain
  {
    const chainPts = [
      V(0.19, 3.2, 0.2), V(0.1, 3.08, 0.335), V(0.03, 2.96, 0.405),
    ];
    curveTube(chainPts, 0.014, M.goldBright, { tubular: 24, radial: 8, parent: bird });
    const medal = new THREE.Group();
    medal.position.set(0.02, 2.88, 0.408);
    medal.rotation.set(0.22, 0.0, -0.12);
    bird.add(medal);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.026, 32), M.gold);
    disc.rotation.x = Math.PI / 2;
    shadow(disc);
    medal.add(disc);
    const rim = torusMesh(0.1, 0.018, M.goldBright, { radial: 8, tubular: 32, parent: medal });
    const star = new THREE.Mesh(new THREE.ShapeGeometry(starShape(5, 0.068, 0.03)), M.goldDark);
    star.position.z = 0.016;
    medal.add(rim, star);
  }

  // head
  const head = new THREE.Group();
  head.position.set(0.66, 3.76, 0);
  bird.add(head);
  ellipsoid(0.27, 0.245, 0.225, M.feather, { parent: head, seg: [44, 30] });

  // crest feathers
  for (let i = 0; i < 3; i++) {
    const f = makeFeather(0.3 + (i === 1 ? 0.1 : 0), 0.13, M.featherCream, M.featherTip, null);
    f.position.set(-0.15, 0.13 - i * 0.04, (i - 1) * 0.045);
    f.rotation.set(0, 0, 2.25 + i * 0.22);
    f.scale.setScalar(0.95);
    head.add(f);
  }

  // beak + pouch
  const beak = new THREE.Group();
  beak.position.set(0.16, 0.0, 0);
  beak.rotation.z = -0.16;
  head.add(beak);

  {
    const bs = new THREE.Shape();
    bs.moveTo(-0.05, 0.075);
    bs.bezierCurveTo(0.34, 0.085, 0.72, 0.025, 1.02, -0.155);
    bs.quadraticCurveTo(1.105, -0.215, 1.06, -0.36);
    bs.quadraticCurveTo(1.0, -0.275, 0.86, -0.255);
    bs.bezierCurveTo(0.5, -0.2, 0.2, -0.12, -0.05, -0.06);
    bs.closePath();
    const bg = new THREE.ExtrudeGeometry(bs, {
      depth: 0.19, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.032, bevelSegments: 4, curveSegments: 24,
    });
    bg.translate(0, 0, -0.095);
    const upper = new THREE.Mesh(bg, M.beak);
    shadow(upper);
    beak.add(upper);

    // ridge highlight along the top of the beak
    curveTube(
      [V(-0.02, 0.1, 0), V(0.35, 0.095, 0), V(0.72, 0.03, 0), V(0.99, -0.125, 0)],
      0.021, M.goldBright, { tubular: 28, radial: 8, parent: beak }
    );
    // hooked tip
    ellipsoid(0.055, 0.075, 0.062, M.beakTip, { pos: [1.045, -0.33, 0], rot: [0, 0, 0.35], parent: beak });
  }

  const pouch = ellipsoid(0.5, 0.275, 0.158, M.pouch, {
    pos: [0.48, -0.3, 0], rot: [0, 0, -0.15], parent: beak, seg: [44, 28],
  });

  // star-shaped gold goggles — the famous titanium dog eyes
  const goggleGlints = [];
  function makeGoggle(side) {
    const g = new THREE.Group();
    g.position.set(0.055, 0.035, side * 0.228);
    if (side < 0) g.rotation.y = Math.PI;

    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.136, 44), M.lens);
    lens.position.z = 0.004;
    g.add(lens);

    const rimShape = starShape(5, 0.225, 0.142);
    const hole = new THREE.Path();
    hole.absarc(0, 0, 0.136, 0, Math.PI * 2, true);
    rimShape.holes.push(hole);
    const rimGeo = new THREE.ExtrudeGeometry(rimShape, {
      depth: 0.03, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.014, bevelSegments: 3, curveSegments: 20,
    });
    const rim = new THREE.Mesh(rimGeo, M.goldBright);
    rim.rotation.z = 0.28 * side;
    shadow(rim);
    g.add(rim);

    // catch-light glint inside the lens
    const glint = new THREE.Mesh(new THREE.ShapeGeometry(starShape(4, 0.085, 0.02)), M.glint);
    glint.position.set(0.03, 0.04, 0.012);
    g.add(glint);
    goggleGlints.push(glint);

    head.add(g);
    return g;
  }
  makeGoggle(1);
  makeGoggle(-1);

  // goggle strap around the back of the head
  {
    const strap = torusMesh(0.234, 0.02, M.goldDark, { radial: 8, tubular: 48, parent: head });
    strap.rotation.x = Math.PI / 2;
    strap.position.y = 0.035;
    strap.rotation.z = 0.0;
  }

  /* ---- riding wings: rest on the handlebar grips ---- */

  const rideWings = [];
  for (const side of [-1, 1]) {
    const shoulder = V(0.02, 2.92, side * 0.36);
    const grip = V(0.985, 2.31, side * 0.42);
    const w = new THREE.Group();
    w.position.copy(shoulder);
    w.quaternion.copy(basisQuaternion(grip.clone().sub(shoulder), V(0, 0, 1)));
    w.scale.setScalar(1.16);
    bird.add(w);

    const armCurve = new THREE.CatmullRomCurve3([
      V(0, 0, 0), V(0.3, 0.06, 0.02), V(0.62, 0.03, 0.04), V(0.95, -0.06, 0.0),
    ]);
    curveTube(armCurve.points, 0.072, M.feather, { tubular: 30, radial: 14, parent: w });

    for (let i = 0; i < 6; i++) {
      const u = i / 5;
      const root = armCurve.getPointAt(0.12 + u * 0.8);
      const f = makeFeather(0.42 + 0.2 * Math.sin(Math.PI * (0.2 + u * 0.7)), 0.165, M.feather, M.featherTip, M.goldBright);
      f.position.set(root.x, root.y - 0.02, 0.025 + i * 0.004);
      f.rotation.z = lerp(-2.55, -1.32, u);
      w.add(f);
    }
    for (let i = 0; i < 4; i++) {
      const u = i / 3;
      const root = armCurve.getPointAt(0.2 + u * 0.62);
      const f = makeFeather(0.3 + 0.08 * Math.sin(Math.PI * u), 0.17, M.featherCream, M.featherTip, null);
      f.position.set(root.x + 0.02, root.y + 0.01, 0.07);
      f.rotation.z = lerp(-2.35, -1.5, u);
      w.add(f);
    }
    // gold wrist cuff at the grip
    const cuff = ellipsoid(0.085, 0.075, 0.08, M.goldBright, { pos: [0.94, -0.055, 0], parent: w });
    cuff.castShadow = true;

    w.userData.side = side;
    w.userData.baseScale = 1.16;
    rideWings.push(w);
  }

  /* ---- spread wings: the "金光乍现" angel-wing fan ---- */

  const spreadWingGroup = new THREE.Group();
  bird.add(spreadWingGroup);
  const spreadWings = [];

  for (const side of [-1, 1]) {
    const w = new THREE.Group();
    w.position.set(0.02, 2.92, side * 0.34);
    w.userData.side = side;
    spreadWingGroup.add(w);
    spreadWings.push(w);

    const far = side < 0;
    const armPts = far
      ? [
          V(0, 0, 0),
          V(0.06, 0.25, -0.3),
          V(0.1, 0.55, -0.68),
          V(0.1, 0.82, -1.02),
          V(0.06, 1.0, -1.25),
        ]
      : [
          V(0, 0, 0),
          V(-0.04, 0.28, 0.22),
          V(-0.14, 0.6, 0.48),
          V(-0.3, 0.9, 0.68),
          V(-0.5, 1.12, 0.78),
        ];
    const armCurve = new THREE.CatmullRomCurve3(armPts);
    curveTube(armCurve.points, 0.064, M.feather, { tubular: 36, radial: 14, parent: w });

    // primaries
    const PRIMARIES = 9;
    for (let i = 0; i < PRIMARIES; i++) {
      const u = i / (PRIMARIES - 1);
      const root = armCurve.getPointAt(0.04 + 0.93 * u);
      const beta = lerp(-0.72, 0.45, u);
      const dir = far
        ? V(0.05 + 0.1 * u, Math.sin(beta), -Math.cos(beta) * 0.92)
        : V(-0.1 - 0.18 * u, Math.sin(beta), Math.cos(beta) * 0.86);
      const len = 0.52 + 0.62 * Math.sin(Math.PI * (0.14 + 0.8 * u));
      const wid = 0.2 + 0.055 * Math.sin(Math.PI * u);
      const f = makeFeather(len, wid, M.feather, M.featherTip, M.goldBright);
      f.position.set(root.x + 0.02, root.y - 0.02, root.z + side * 0.01);
      orientFeather(f, dir, V(0, 0, 1));
      w.add(f);
    }

    // coverts — shorter, cream with gold tips, layered toward the camera
    const COVERTS = 7;
    for (let i = 0; i < COVERTS; i++) {
      const u = i / (COVERTS - 1);
      const root = armCurve.getPointAt(0.08 + 0.86 * u);
      const beta = lerp(-0.55, 0.35, u);
      const dir = far
        ? V(0.08 + 0.04 * u, Math.sin(beta), -Math.cos(beta) * 0.84)
        : V(-0.08 - 0.1 * u, Math.sin(beta), Math.cos(beta) * 0.8);
      const len = 0.4 + 0.24 * Math.sin(Math.PI * u);
      const f = makeFeather(len, 0.19, M.featherCream, M.gold, null);
      f.position.set(root.x + 0.04, root.y + 0.025, root.z + side * 0.055);
      orientFeather(f, dir, V(0, 0, 1));
      w.add(f);
    }

    // wrist + thumb feathers
    const wrist = armCurve.getPointAt(1);
    ellipsoid(0.08, 0.08, 0.08, M.goldBright, { pos: [wrist.x, wrist.y, wrist.z], parent: w });
    for (let i = 0; i < 2; i++) {
      const dir = V(far ? 0.1 : -0.55 - i * 0.2, 0.7 - i * 0.25, side * 0.42);
      const f = makeFeather(0.36 - i * 0.06, 0.13, M.featherTip, M.gold, M.goldBright);
      f.position.copy(wrist);
      orientFeather(f, dir, V(0, 0, 1));
      w.add(f);
    }

    w.scale.setScalar(0.001);
    w.visible = false;
  }

  /* ---- legs: two-bone IK onto the spinning pedals ---- */

  const THIGH = 0.87;
  const SHIN = 0.9;
  const legs = [];

  function makeLeg(side) {
    const zHip = side * 0.25;
    const zPedal = side * 0.3;
    const leg = {
      side, zHip, zPedal,
      hip: V(-0.23, 2.27, zHip),
      thigh: new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 1, 14), M.leg),
      shin: new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.9, 1, 14), M.leg),
      knee: new THREE.Mesh(new THREE.SphereGeometry(0.082, 20, 14), M.leg),
      foot: new THREE.Group(),
    };
    leg.thigh.castShadow = true;
    leg.shin.castShadow = true;
    leg.knee.castShadow = true;
    legsRoot.add(leg.thigh, leg.shin, leg.knee, leg.foot);

    // webbed foot: three toes
    const heel = ellipsoid(0.075, 0.05, 0.07, M.leg, { pos: [-0.03, 0.0, 0], parent: leg.foot });
    heel.castShadow = true;
    for (const s of [-1, 0, 1]) {
      const toe = ellipsoid(0.16, 0.036, 0.055, M.leg, {
        pos: [0.09, 0.0, s * 0.055], rot: [0, s * 0.38, 0], parent: leg.foot,
      });
      toe.castShadow = true;
    }
    legs.push(leg);
    return leg;
  }
  makeLeg(-1);
  makeLeg(1);

  const _dir = new THREE.Vector3();
  function placeBone(mesh, a, b, radius) {
    _dir.subVectors(b, a);
    const len = _dir.length();
    mesh.position.copy(a).addScaledVector(_dir, 0.5);
    mesh.quaternion.setFromUnitVectors(UP, _dir.normalize());
    mesh.scale.set(radius, len, radius);
  }

  function updateLeg(leg, pedalPos, bobY) {
    const hx = leg.hip.x;
    const hy = leg.hip.y + bobY;
    const dx = pedalPos.x - hx;
    const dy = pedalPos.y - hy;
    let d = Math.hypot(dx, dy);
    d = clamp(d, Math.abs(THIGH - SHIN) + 0.02, THIGH + SHIN - 0.01);
    const base = Math.atan2(dy, dx);
    const cosA = clamp((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d), -1, 1);
    const a = Math.acos(cosA);
    const kneeAngle = base + a; // knee bends forward
    const kx = hx + Math.cos(kneeAngle) * THIGH;
    const ky = hy + Math.sin(kneeAngle) * THIGH;
    // recompute true ankle target clamped to reachable circle
    const ax = hx + Math.cos(base) * d;
    const ay = hy + Math.sin(base) * d;

    const hipP = V(hx, hy, leg.zHip);
    const kneeP = V(kx, ky, lerp(leg.zHip, leg.zPedal, 0.45));
    const ankleP = V(ax, ay, leg.zPedal);
    placeBone(leg.thigh, hipP, kneeP, 0.086);
    placeBone(leg.shin, kneeP, ankleP, 0.064);
    leg.knee.position.copy(kneeP);
    leg.foot.position.set(ax + 0.01, ay + 0.035, leg.zPedal);
    leg.foot.rotation.set(0, leg.side * 0.18, 0);
  }

  return {
    bird, legsRoot, body, head, pouch, goggleGlints,
    rideWings, spreadWings, legs, updateLeg,
  };
}
