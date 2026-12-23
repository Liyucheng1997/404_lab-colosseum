// 把摆好姿势的角色在 CPU 上蒙皮成静态几何体：大理石/鎏金雕像、包厢里的贵宾
import * as THREE from 'three';
import { loadHumans, stancePose, LOOKS, SKINS, figureGeometry } from './gladiator.js';
import { Rig, copyPose, CH } from './rig.js';
import { partGeometry } from './assets.js';
import { norm } from '../core/geom.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function poseRig(over, stance = 'civil') { const root = new THREE.Group(), rig = new Rig(root); const p = stancePose(stance); for (const k in over) p[k] = [...over[k], ...CH[k].slice(over[k].length)]; copyPose(rig.pose, p); root.updateMatrixWorld(true); rig.plantFeet(); rig.drop = 0; for (let i = 0; i < 12; i++) rig.solve(); root.updateMatrixWorld(true); rig.skeleton.update(); return { root, rig }; }
/** 逐顶点蒙皮，返回保留其余属性的新几何 */
export function bakeSkin(g, rig) {
  const p = g.attributes.position, n = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bm = rig.skeleton.boneMatrices, P = new Float32Array(p.count * 3), N = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { let x = 0, y = 0, z = 0, a = 0, b = 0, c = 0; const px = p.getX(i), py = p.getY(i), pz = p.getZ(i), nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i); for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (!w) continue; const o = si.getComponent(i, k) * 16; x += w * (bm[o] * px + bm[o + 4] * py + bm[o + 8] * pz + bm[o + 12]); y += w * (bm[o + 1] * px + bm[o + 5] * py + bm[o + 9] * pz + bm[o + 13]); z += w * (bm[o + 2] * px + bm[o + 6] * py + bm[o + 10] * pz + bm[o + 14]); a += w * (bm[o] * nx + bm[o + 4] * ny + bm[o + 8] * nz); b += w * (bm[o + 1] * nx + bm[o + 5] * ny + bm[o + 9] * nz); c += w * (bm[o + 2] * nx + bm[o + 6] * ny + bm[o + 10] * nz); } const l = Math.hypot(a, b, c) || 1; P.set([x, y, z], i * 3); N.set([a / l, b / l, c / l], i * 3); }
  const o = new THREE.BufferGeometry(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'skinIndex', 'skinWeight'].includes(k)) o.setAttribute(k, g.attributes[k]); o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(N, 3)); o.setIndex(g.index); return o;
}
export async function statueGeometries() {
  const H = await loadHumans(); const V = [
    [['body_xlo', 'toga_lo'], { rh: [-0.28, 0.30, 0.34], rw: [0, 0.6, 1], lh: [0.20, -0.16, 0.20], hd: [0, -0.3, 0], hip: [0.02, 0, 0] }],
    [['body_xlo', 'tunica_lo'], { rh: [-0.34, 0.50, 0.10], rw: [0, 1, 0], lh: [0.32, -0.22, 0.02], hd: [-0.1, 0.4, 0], sp: [0, 0.1, 0.05] }],
    [['body_xlo', 'toga_lo'], { rh: [-0.10, 0.02, 0.26], rw: [0.6, 0.5, 0.6], lh: [0.22, -0.10, 0.22], hd: [0.08, 0.2, 0] }],
    [['body_xlo'], { rh: [-0.30, -0.34, 0.06], lh: [0.36, 0.42, 0.10], lw: [0, 1, 0], hd: [0, 0.35, 0], hip: [-0.03, 0, 0], sp: [0, 0, 0.08], lf: [0.14, 0, 0.12, 0.3, 0] }]];
  return V.map(([parts, pose], i) => { const { rig } = poseRig(pose); const gs = parts.map((p) => { const g = bakeSkin(partGeometry(H[p]), rig).toNonIndexed(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); return norm(g); }); if (i === 1 || i === 3) gs.push(norm(new THREE.CylinderGeometry(0.018, 0.018, 2.3, 6).translate(i === 1 ? -0.36 : 0.38, 1.15, 0.1))); const g = mergeGeometries(gs).scale(1.28, 1.28, 1.28).translate(0, 0.38, 0); return mergeGeometries([g, norm(new THREE.BoxGeometry(0.95, 0.32, 0.8).translate(0, 0.16, 0)), norm(new THREE.BoxGeometry(0.82, 0.07, 0.68).translate(0, 0.35, 0))]); });
}
/** 固定姿势的彩色人物（统一材质，非蒙皮），用于包厢贵宾与卫兵 */
export function frozenFigure(kind, over, o = {}, stance) { const { rig } = poseRig(over, stance || LOOKS[kind].stance); return { geometry: bakeSkin(figureGeometry(kind, o), rig), rig }; }
void SKINS;
