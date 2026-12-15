import * as THREE from 'three';
import { V, UP } from './utils.js';

/* 程序化建模用的小型几何 helper：管件、椭球、圆环、星形、羽毛。 */


export function shadow(mesh, cast = true, receive = false) {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

export function tubeBetween(a, b, r, mat, radial = 14, parent = null, cast = true) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, radial), mat);
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, dir.clone().normalize());
  mesh.castShadow = cast;
  if (parent) parent.add(mesh);
  return mesh;
}

export function curveTube(points, r, mat, { tubular = 64, radial = 14, parent = null, cast = true } = {}) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.5);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, tubular, r, radial, false), mat);
  mesh.castShadow = cast;
  if (parent) parent.add(mesh);
  return mesh;
}

export function ellipsoid(sx, sy, sz, mat, { pos = [0, 0, 0], rot = [0, 0, 0], seg = [32, 20], parent = null, cast = true } = {}) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, seg[0], seg[1]), mat);
  mesh.scale.set(sx, sy, sz);
  mesh.position.set(...pos);
  mesh.rotation.set(...rot);
  mesh.castShadow = cast;
  if (parent) parent.add(mesh);
  return mesh;
}

export function torusMesh(radius, tube, mat, { radial = 12, tubular = 96, arc = Math.PI * 2, parent = null, cast = true } = {}) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, radial, tubular, arc), mat);
  mesh.castShadow = cast;
  if (parent) parent.add(mesh);
  return mesh;
}

export function starShape(points, outer, inner) {
  const shape = new THREE.Shape();
  const total = points * 2;
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / total) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function featherShape(len, wid) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(len * 0.16, wid * 0.62, len * 0.62, wid * 0.58, len, wid * 0.02);
  s.bezierCurveTo(len * 0.64, -wid * 0.5, len * 0.18, -wid * 0.58, 0, 0);
  return s;
}

/** Stylised feather blade: root at origin, extends along +X, flat in XY. */
export function makeFeather(len, wid, bladeMat, tipMat = null, spineMat = null) {
  const g = new THREE.Group();

  const bladeGeo = new THREE.ExtrudeGeometry(featherShape(len, wid), {
    depth: 0.016, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.02,
    bevelSegments: 2, curveSegments: 18,
  });
  bladeGeo.translate(0, 0, -0.008);
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.castShadow = true;
  g.add(blade);

  if (tipMat) {
    const tl = len * 0.32;
    const ts = new THREE.Shape();
    ts.moveTo(0, wid * 0.44);
    ts.bezierCurveTo(tl * 0.42, wid * 0.4, tl * 0.8, wid * 0.14, tl, wid * 0.02);
    ts.bezierCurveTo(tl * 0.68, -wid * 0.12, tl * 0.32, -wid * 0.32, 0, -wid * 0.4);
    ts.closePath();
    const tipGeo = new THREE.ExtrudeGeometry(ts, {
      depth: 0.034, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.012,
      bevelSegments: 2, curveSegments: 14,
    });
    tipGeo.translate(0, 0, -0.017);
    const tip = new THREE.Mesh(tipGeo, tipMat);
    tip.position.x = len * 0.69;
    tip.castShadow = true;
    g.add(tip);
  }

  if (spineMat) {
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0045, len * 0.86, 6), spineMat);
    spine.rotation.z = -Math.PI / 2;
    spine.position.set(len * 0.45, 0, 0.004);
    g.add(spine);
  }

  return g;
}

/** Orient a feather (+X = length, XY = blade plane) so +X points along dir and the blade faces camera-ish. */
export function orientFeather(obj, dir, zHint = V(0, 0, 1)) {
  const x = dir.clone().normalize();
  const z = zHint.clone().addScaledVector(x, -zHint.dot(x));
  if (z.lengthSq() < 1e-5) z.set(0, 1, 0).addScaledVector(x, -x.y);
  z.normalize();
  const y = new THREE.Vector3().crossVectors(z, x).normalize();
  const m = new THREE.Matrix4().makeBasis(x, y, z);
  obj.quaternion.setFromRotationMatrix(m);
}

export function basisQuaternion(dir, zHint = V(0, 0, 1)) {
  const dummy = new THREE.Object3D();
  orientFeather(dummy, dir, zHint);
  return dummy.quaternion.clone();
}
