import * as THREE from 'three';
import { hdr } from './lib/utils.js';

/*
 * 全场景共享的 PBR 材质表。
 * 金 / 铬 / 羽毛 / 喙 / 喉囊都靠 environment map + 高光表现质感；
 * 末尾的 glow* / lamp / glint 是 HDR 自发光材质（分量 > 1），专门用来触发泛光。
 */

export const M = {
  gold: new THREE.MeshPhysicalMaterial({
    color: 0xffb42e, metalness: 1, roughness: 0.17,
    clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.15,
    emissive: 0x5a3000, emissiveIntensity: 0.14,
  }),
  goldDark: new THREE.MeshPhysicalMaterial({
    color: 0x9c6a1c, metalness: 1, roughness: 0.3, envMapIntensity: 1.05,
    clearcoat: 0.6, clearcoatRoughness: 0.2,
  }),
  goldBright: new THREE.MeshPhysicalMaterial({
    color: 0xffcf5c, metalness: 1, roughness: 0.1, envMapIntensity: 1.3,
    clearcoat: 1, clearcoatRoughness: 0.05,
    emissive: 0x9a5a00, emissiveIntensity: 0.2,
  }),
  chrome: new THREE.MeshPhysicalMaterial({
    color: 0xf2ede2, metalness: 1, roughness: 0.08, envMapIntensity: 1.15,
  }),
  rubber: new THREE.MeshStandardMaterial({
    color: 0x0a0a0d, metalness: 0.15, roughness: 0.72, envMapIntensity: 0.5,
  }),
  carbon: new THREE.MeshStandardMaterial({
    color: 0x14161c, metalness: 0.75, roughness: 0.34, envMapIntensity: 0.9,
  }),
  leather: new THREE.MeshPhysicalMaterial({
    color: 0x1c1510, metalness: 0.1, roughness: 0.42, clearcoat: 0.55,
    clearcoatRoughness: 0.35, envMapIntensity: 0.8,
  }),
  feather: new THREE.MeshPhysicalMaterial({
    color: 0xf2eadb, metalness: 0, roughness: 0.62, envMapIntensity: 0.45,
    sheen: 0.75, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffd18a),
    clearcoat: 0.3, clearcoatRoughness: 0.4,
  }),
  featherCream: new THREE.MeshPhysicalMaterial({
    color: 0xe7d2ab, metalness: 0, roughness: 0.58, envMapIntensity: 0.45,
    sheen: 0.75, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xffc870),
    clearcoat: 0.35, clearcoatRoughness: 0.35,
  }),
  featherTip: new THREE.MeshPhysicalMaterial({
    color: 0x14161f, metalness: 0.45, roughness: 0.4, envMapIntensity: 0.8,
    sheen: 0.8, sheenRoughness: 0.4, sheenColor: new THREE.Color(0xffb84a),
    clearcoat: 0.6, clearcoatRoughness: 0.25,
  }),
  beak: new THREE.MeshPhysicalMaterial({
    color: 0xffa62b, metalness: 0.05, roughness: 0.3, envMapIntensity: 0.65,
    clearcoat: 1, clearcoatRoughness: 0.12,
    sheen: 0.7, sheenRoughness: 0.35, sheenColor: new THREE.Color(0xffd98c),
    emissive: 0x522600, emissiveIntensity: 0.16,
  }),
  beakTip: new THREE.MeshPhysicalMaterial({
    color: 0xd96e12, metalness: 0.1, roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.15,
  }),
  pouch: new THREE.MeshPhysicalMaterial({
    color: 0xff8a1c, metalness: 0.02, roughness: 0.42, envMapIntensity: 0.6,
    clearcoat: 0.65, clearcoatRoughness: 0.28,
    sheen: 0.9, sheenRoughness: 0.4, sheenColor: new THREE.Color(0xffce7a),
    emissive: 0x4a1c00, emissiveIntensity: 0.16,
  }),
  leg: new THREE.MeshPhysicalMaterial({
    color: 0xff9d28, metalness: 0.02, roughness: 0.48, clearcoat: 0.5, clearcoatRoughness: 0.3,
    emissive: 0x3c1800, emissiveIntensity: 0.14,
  }),
  lens: new THREE.MeshPhysicalMaterial({
    color: 0x040406, metalness: 0.9, roughness: 0.04, envMapIntensity: 2.2,
    clearcoat: 1, clearcoatRoughness: 0.02,
  }),
  // HDR emitters (values > 1 feed the bloom pass)
  glow: new THREE.MeshBasicMaterial({ color: hdr(1.45, 0.72, 0.14), fog: false }),
  glowSoft: new THREE.MeshBasicMaterial({ color: hdr(0.72, 0.36, 0.09), fog: false }),
  lamp: new THREE.MeshBasicMaterial({ color: hdr(2.4, 1.85, 1.0), fog: false }),
  glint: new THREE.MeshBasicMaterial({ color: hdr(2.6, 1.9, 0.85), fog: false }),
};
