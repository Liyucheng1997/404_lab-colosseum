// 周边环境（公元 80 年前后）：地形与山丘（帕拉蒂尼、西里欧、奥皮奥、维利亚）、广场铺地与界石、道路、
// 汗水泉、尼禄巨像（已改为太阳神像）、大角斗士学校、神君克劳狄神庙台地、提图斯浴场、远处民居与松柏
import * as THREE from 'three';
import { BAYS } from '../config.js';
import { ringP, locate, placeMatrix, bayArc, thetaAt } from '../core/ellipse.js';
import { box, boxB, cyl, lathe, merge, norm, xform, ellipseRingFlat, boxUV, mulberry, extrude, sweepX, archPanelShape } from '../core/geom.js';
import { mat } from '../core/materials.js';
import { Batcher } from '../core/batcher.js';
import { NOISE } from '../figure/material.js';
import { createHuman, setPose } from '../actors/human.js';

export const GROUND_Y = -0.5;
export const LANDMARKS_OUT = {
  meta: { name: '汗水泉', pos: [-140, 0, 62] },
  colossus: { name: '尼禄巨像', pos: [-232, 0, -52] },
  ludus: { name: '大角斗士学校', pos: [205, 0, 18], rot: 0.28 },
};
const HILLS = [
  { x: -330, z: 360, r: 230, h: 30 },   // 帕拉蒂尼
  { x: 250, z: 360, r: 250, h: 28 },    // 西里欧
  { x: 40, z: -360, r: 280, h: 26 },    // 奥皮奥
  { x: 380, z: -300, r: 220, h: 34 },   // 埃斯奎利诺
  { x: -260, z: -70, r: 95, h: 8 },     // 维利亚（巨像所在台地）
  { x: -620, z: -120, r: 200, h: 22 },
];
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function terrainHeight(x, z) {
  let h = 0;
  for (const H of HILLS) {
    const d = Math.hypot(x - H.x, z - H.z) / H.r;
    h += H.h * (1 - sstep(0.55, 1.15, d));
  }
  const { s } = locate(x, z);
  const flat = sstep(-34, -70, s);
  // 巨像台地保持平顶
  const ld = Math.hypot(x - LANDMARKS_OUT.colossus.pos[0], z - LANDMARKS_OUT.colossus.pos[2]);
  if (ld < 40) h = Math.max(h, 8 * (1 - sstep(28, 40, ld)));
  return GROUND_Y + h * flat - 0.35 * (1 - sstep(-34, -42, s));
}

function buildTerrain(scene) {
  const N = 260, S = 14000;
  const g = new THREE.PlaneGeometry(S, S, N, N).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  // 网格向中心加密，边缘拉远到地平线之外
  const warp = (v) => { const t = v / (S / 2); return (S / 2) * (0.13 * t + 0.87 * t * t * t); };
  for (let i = 0; i < p.count; i++) { p.setX(i, warp(p.getX(i))); p.setZ(i, warp(p.getZ(i))); }
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    // 竞技场下方挖空（地下室深约 6 m），其余贴地形
    p.setY(i, (x / 52) ** 2 + (z / 34) ** 2 < 1 ? -8 : terrainHeight(x, z) - 0.03);
  }
  g.computeVertexNormals();
  const uv = g.attributes.uv;
  const col = new Float32Array(p.count * 3);
  const r = mulberry(3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    uv.setXY(i, x, z);
    // 山坡偏绿，谷地与城区偏土黄；大尺度起伏的色块
    const hill = Math.min(1, Math.max(0, (p.getY(i) - GROUND_Y) / 14));
    const n = 0.5 + 0.25 * Math.sin(x * 0.011 + Math.sin(z * 0.007) * 2) + 0.25 * Math.sin(z * 0.013 + x * 0.004);
    const g2 = Math.min(1, hill * 0.8 + n * 0.35);
    const far = Math.min(1, Math.max(0, (Math.hypot(x, z) - 700) / 500)), gr = Math.min(1, hill * 0.35 + far * 0.8 + Math.max(0, n - 0.72) * 1.5); col[i * 3] = 1.0 - gr * 0.42; col[i * 3 + 1] = 0.90 - gr * 0.16; col[i * 3 + 2] = 0.74 - gr * 0.40;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const gm = mat('ground').clone();
  gm.vertexColors = true;
  const m = new THREE.Mesh(g, gm);
  m.receiveShadow = true;
  m.name = 'terrain';
  scene.add(m);
}

function road(b, pts, w) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0);
    const n = Math.ceil(len / 8);
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n;
      const ax = x0 + (x1 - x0) * t0, az = z0 + (z1 - z0) * t0, bx = x0 + (x1 - x0) * t1, bz = z0 + (z1 - z0) * t1;
      const nx = -Math.sin(a) * w / 2, nz = Math.cos(a) * w / 2;
      const P = (x, z) => [x, terrainHeight(x, z) + 0.10, z];
      const q = [P(ax - nx, az - nz), P(bx - nx, bz - nz), P(bx + nx, bz + nz), P(ax + nx, az + nz)];
      const g = new THREE.BufferGeometry();
      const v = [q[0], q[2], q[1], q[0], q[3], q[2]].flat();
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      g.computeVertexNormals();
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 2));
      b.add('basalt', boxUV(g));
    }
  }
}

/** 汗水泉：圆形水池 + 鼓座 + 圆锥（水从锥顶渗出流下） */
function buildMeta(b, scene) {
  const [x, , z] = LANDMARKS_OUT.meta.pos;
  const y = terrainHeight(x, z);
  const g = [];
  g.push(lathe([[8.6, 0], [8.6, 0.9], [8.2, 0.9], [8.2, 0.3], [0.1, 0.3]], 48));
  g.push(lathe([[3.6, 0.3], [3.6, 1.0], [3.3, 1.2], [3.3, 4.6], [3.5, 4.8], [3.0, 5.0]], 32));
  g.push(lathe([[2.95, 5.0], [2.4, 8], [1.7, 11.5], [1.0, 14.5], [0.6, 15.6], [0.75, 15.9], [0.5, 16.4], [0.15, 17.2], [0.01, 17.4]], 32));
  for (const q of g) b.add('marble', boxUV(xform(q, { x, y, z })));
  // 鼓座上的壁龛
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    b.add('dark', xform(box(1.0, 2.0, 0.1), { x: x + Math.sin(a) * 3.31, y: y + 2.8, z: z + Math.cos(a) * 3.31, ry: a }));
  }
  const water = new THREE.Mesh(new THREE.CircleGeometry(8.2, 48).rotateX(-Math.PI / 2), mat('water'));
  water.position.set(x, y + 0.75, z);
  scene.add(water);
  const filmMat = mat('water').clone(); filmMat.opacity = 0.32; filmMat.color.set(0xbfd6d8); filmMat.depthWrite = false;
  const film = new THREE.Mesh(lathe([[3.02, 5.0], [2.47, 8], [1.76, 11.5], [1.05, 14.5], [0.65, 15.6]], 32), filmMat);
  film.position.set(x, y, z);
  scene.add(film);
  return { water, film };
}

/** 尼禄巨像（太阳神像）：青铜立像约 30 m，光芒冠，右手扶舵，左手托球，立于大理石台座上 */
function buildColossus(scene, b) {
  const [x, , z] = LANDMARKS_OUT.colossus.pos;
  const y = terrainHeight(x, z);
  // 台座（哈德良迁移后的台座约 17.6 × 14.5 m，这里按同等体量）
  b.add('marble', boxUV(boxB(19, 1.2, 16, x, y, z)));
  b.add('marble', boxUV(boxB(17, 6.0, 14, x, y + 1.2, z)));
  b.add('marble', boxUV(boxB(18, 0.8, 15, x, y + 7.2, z)));
  const h = createHuman({ kind: 'statue', seed: 9, cloak: 0xa88550 });
  const bronze = new THREE.MeshStandardMaterial({ color: 0xa88550, metalness: 0.85, roughness: 0.38 });
  h.root.traverse((o) => { if (o.isMesh) { o.material = bronze; o.castShadow = true; } });
  setPose(h, { shR: [-0.15, 0, -0.32], elR: [-0.35, 0, 0], shL: [-0.65, 0, 0.12], elL: [-1.0, 0, 0], hipL: [0.05, 0, 0.04], knL: [0.12, 0, 0], hipR: [-0.12, 0, -0.04], head: [0.05, 0.25, 0] });
  // 光芒冠
  for (let i = 0; i < 7; i++) {
    const a = -1.2 + (i / 6) * 2.4;
    const ray = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.22, 4), bronze);
    ray.position.set(Math.sin(a) * 0.1, 0.24, Math.cos(a) * 0.06);
    ray.rotation.set(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.6);
    h.J.head.add(ray);
  }
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), bronze);
  globe.position.set(0, -0.1, 0.06);
  h.J.haL.add(globe);
  const rudder = new THREE.Group();
  rudder.add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 1.1, 8).translate(0, -0.42, 0), bronze));
  rudder.add(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.18).translate(0, -0.9, 0.06), bronze));
  rudder.position.set(0, -0.05, 0.02);
  h.J.haR.add(rudder);
  h.root.scale.setScalar(17);
  h.root.position.set(x, y + 8.0, z);
  h.root.rotation.y = Math.atan2(-x, -z);   // 面向斗兽场
  scene.add(h.root);
  return h;
}

/** 大角斗士学校：四面柱廊院落 + 中央椭圆训练场（小看台） */
function buildLudus(b) {
  const { pos: [cx, , cz], rot } = LANDMARKS_OUT.ludus;
  const y = terrainHeight(cx, cz);
  const T = (g) => xform(g, { ry: -rot, x: cx, y, z: cz });
  const W = 104, D = 84, depth = 9, H = 9;
  // 外围房舍（两层，内为角斗士小间）
  for (const [w, d, x, z] of [[W, depth, 0, -D / 2 + depth / 2], [W, depth, 0, D / 2 - depth / 2], [depth, D - 2 * depth, -W / 2 + depth / 2, 0], [depth, D - 2 * depth, W / 2 - depth / 2, 0]]) {
    b.add('plaster_ochre', boxUV(T(boxB(w, H, d, x, 0, z))));
    const roof = new THREE.Shape();
    roof.moveTo(-d / 2 - 0.6, 0); roof.lineTo(d / 2 + 0.6, 0); roof.lineTo(0, 2.6); roof.lineTo(-d / 2 - 0.6, 0);
    const rg = extrude(roof, w, -w / 2, 1);
    if (w < d) xform(rg, { ry: 0 }); else xform(rg, { ry: Math.PI / 2 });
    b.add('roof', boxUV(T(xform(rg, { x, y: H, z }))));
    // 立面小窗
    const n = Math.floor(Math.max(w, d) / 4);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n - 0.5;
      const wx = w > d ? x + t * w : x + (x > 0 ? 1 : -1) * (d / 2 + 0.02);
      const wz = w > d ? z + (z > 0 ? 1 : -1) * (d / 2 + 0.02) : z + t * d;
      b.add('dark', T(boxB(w > d ? 0.8 : 0.05, 1.0, w > d ? 0.05 : 0.8, wx, 5.6, wz)));
      b.add('dark', T(boxB(w > d ? 1.2 : 0.05, 2.2, w > d ? 0.05 : 1.2, wx * 1, 0.2, wz)));
    }
  }
  // 内侧柱廊
  const iw = W - 2 * depth, id = D - 2 * depth;
  const colGeo = merge([cyl(0.32, 0.36, 5.4, 10), boxB(0.9, 0.3, 0.9, 0, 5.4, 0)]);
  const cols = [];
  for (let x = -iw / 2 + 2; x <= iw / 2 - 2; x += 3.6) for (const sz of [-1, 1]) cols.push([x, sz * (id / 2 - 3)]);
  for (let z = -id / 2 + 5; z <= id / 2 - 5; z += 3.6) for (const sx of [-1, 1]) cols.push([sx * (iw / 2 - 3), z]);
  for (const [x, z] of cols) b.add('trav_smooth', boxUV(T(xform(colGeo.clone(), { x, z }))));
  for (const [w, d, x, z] of [[iw - 2, 3.6, 0, -id / 2 + 1.5], [iw - 2, 3.6, 0, id / 2 - 1.5], [3.6, id - 2, -iw / 2 + 1.5, 0], [3.6, id - 2, iw / 2 - 1.5, 0]]) {
    b.add('trav_smooth', boxUV(T(boxB(w, 0.8, d, x, 5.7, z))));
    b.add('roof', boxUV(T(boxB(w, 0.3, d, x, 6.5, z))));
  }
  b.add('paving', boxUV(T(boxB(iw, 0.05, id, 0, 0, 0))));
  // 椭圆训练场：沙地 + 7 排看台 + 短轴两端的小包厢
  const ring = (s) => ({ a: 31.5 + s, b: 21 + s });
  const P = (s, th) => ({ x: ring(s).a * Math.cos(th), z: ring(s).b * Math.sin(th) });
  const sand = norm(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2));
  b.add('sand', boxUV(T(xform(sand, { sx: 31.5, sz: 21, y: 0.06 }))));
  for (let i = 0; i < 8; i++) {
    const g = ellipseRingFlat(P, i * 0.75, (i + 1) * 0.75, 1.6 + i * 0.42, 96);
    b.add('seat', boxUV(T(g)));
    // 竖向踢面
    const pos = [];
    for (let k = 0; k < 96; k++) {
      const a0 = (k / 96) * Math.PI * 2, a1 = ((k + 1) / 96) * Math.PI * 2;
      const p0 = P(i * 0.75, a0), p1 = P(i * 0.75, a1), y0 = i ? 1.6 + (i - 1) * 0.42 : 0, y1 = 1.6 + i * 0.42;
      pos.push(p0.x, y0, p0.z, p1.x, y1, p1.z, p1.x, y0, p1.z, p0.x, y0, p0.z, p0.x, y1, p0.z, p1.x, y1, p1.z);
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rg.computeVertexNormals();
    rg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    b.add(i ? 'seat' : 'marble', boxUV(T(rg)));
  }
  for (const sz of [-1, 1]) b.add('marble', boxUV(T(boxB(6, 3.5, 3, 0, 1.6, sz * 25.5))));
}

/** 远处建筑群：神君克劳狄神庙台地、提图斯浴场、民居 */
function buildCity(scene, b) {
  // 神君克劳狄神庙台地（西里欧山）：拱券挡土墙 + 神庙
  {
    const cx = 230, cz = 300, y = terrainHeight(cx, cz);
    b.add('brick', boxUV(boxB(180, 16, 160, cx, y - 14, cz)));
    for (let i = 0; i < 24; i++) b.add('dark', boxUV(boxB(3.6, 8, 0.4, cx - 84 + i * 7.3, y - 12, cz - 80.1)));
    b.add('marble', boxUV(boxB(46, 4.5, 28, cx, y + 2, cz)));
    b.add('marble', boxUV(boxB(36, 14, 20, cx, y + 6.5, cz + 2)));
    for (let i = 0; i < 6; i++) b.add('marble', boxUV(cyl(0.9, 1.0, 14, 12, cx - 15 + i * 6, y + 6.5, cz - 12)));
    const tri = new THREE.Shape(); tri.moveTo(-20, 0); tri.lineTo(20, 0); tri.lineTo(0, 6); tri.lineTo(-20, 0);
    b.add('marble', boxUV(xform(extrude(tri, 30, -15, 1), { x: cx, y: y + 20.5, z: cz })));
    b.add('roof', boxUV(xform(extrude(tri, 29.5, -14.6, 1), { x: cx, y: y + 20.9, z: cz })));
  }
  // 提图斯浴场（奥皮奥山南坡，公元 80 年落成）
  {
    const cx = 70, cz = -235, y = terrainHeight(cx, cz);
    b.add('travertine', boxUV(boxB(150, 6, 110, cx, y - 4, cz)));
    b.add('brick', boxUV(boxB(110, 22, 70, cx, y + 2, cz)));
    b.add('plaster_white', boxUV(boxB(40, 30, 40, cx, y + 2, cz)));
    for (const sx of [-1, 1]) {
      const v = norm(new THREE.CylinderGeometry(12, 12, 50, 24, 1, false, 0, Math.PI));
      b.add('roof', boxUV(xform(v, { rz: Math.PI / 2, ry: Math.PI / 2, x: cx + sx * 34, y: y + 24, z: cz })));
      b.add('dark', boxUV(boxB(0.4, 8, 30, cx + sx * 55.1, y + 10, cz)));
    }
    b.add('roof', boxUV(xform(norm(new THREE.SphereGeometry(20, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2)), { x: cx, y: y + 32, z: cz })));
    for (let i = 0; i < 9; i++) b.add('dark', boxUV(boxB(4, 9, 0.4, cx - 48 + i * 12, y + 5, cz + 35.1)));
    for (let i = 0; i < 5; i++) b.add('travertine', boxUV(boxB(40, 0.6, 2, cx, y - 4 + 1 + i * 0.6 * 1.8, cz + 56 - i * 2)));
  }
  buildInsulae(scene);
  buildAqueduct(b);
  for (const [x, z, k, ry] of [[-300, 300, 1.5, 0.3], [-390, 380, 1.2, -0.5], [330, -250, 1.3, 2.4], [-520, -60, 1.6, 1.5], [-470, 120, 1.1, 1.7], [120, 420, 1.2, 3.0]]) buildTemple(b, x, z, k, ry);
}
/** 神庙：高台、台阶、柱廊、山花 */
function buildTemple(b, x, z, k, ry) {
  const y = terrainHeight(x, z), T = (g) => xform(g, { x, y, z, ry, s: k }), add = (m, g) => b.add(m, boxUV(T(g)));
  add('travertine', boxB(20, 3.4, 32, 0, -0.6, 0)); for (let i = 0; i < 9; i++) add('travertine', boxB(18, 0.32, 0.6, 0, i * 0.32, 21 - i * 0.55)); add('marble', boxB(12.5, 11, 18, 0, 2.8, -5)); add('wood_dark', boxB(3.2, 7, 0.2, 0, 2.8, 4.1));
  const col = merge([lathe([[0.95, 0], [0.95, 0.3], [0.75, 0.55], [0.72, 4], [0.60, 9.6], [0.9, 10.6], [0.95, 11]], 14)]), cs = []; for (let i = 0; i < 6; i++) { cs.push([-8 + i * 3.2, 14.4]); cs.push([-8 + i * 3.2, 10.4]); } for (let i = 0; i < 7; i++) for (const s of [-1, 1]) cs.push([s * 8, 6.4 - i * 3.6]); for (const [cx, cz] of cs) add('marble', col.clone().translate(cx, 2.8, cz));
  add('marble', boxB(18.6, 1.9, 31, 0, 13.8, 0)); const t = new THREE.Shape(); t.moveTo(-9.8, 0); t.lineTo(9.8, 0); t.lineTo(0, 4.4); add('marble', extrude(t, 31, -15.5, 1).translate(0, 15.7, 0)); const r = new THREE.Shape(); r.moveTo(-10.4, -0.1); r.lineTo(0, 4.7); r.lineTo(10.4, -0.1); r.lineTo(10.4, 0.25); r.lineTo(0, 5.1); r.lineTo(-10.4, 0.25); add('roof', extrude(r, 31.6, -15.8, 1).translate(0, 15.7, 0)); add('gilded', boxB(0.8, 1.6, 0.8, 0, 20.2, 15));
}
/** 克劳狄水道：双层拱桥 */
function buildAqueduct(b) {
  const p0 = [300, 170], p1 = [980, 420], L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), n = Math.floor(L / 9), a = -Math.atan2(p1[1] - p0[1], p1[0] - p0[0]); const mk = (w, h, aw, ay) => boxUV(extrude(archPanelShape(w, h, aw, ay), 3, -1.5, 8)); const lo = mk(9, 13, 5.6, 7.6), hi = mk(9, 9, 5.2, 4.6), ch = boxUV(merge([boxB(9, 2.2, 2.8, 0, 22, 0), boxB(9.02, 0.4, 3.4, 0, 21.8, 0)]));
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = p0[0] + (p1[0] - p0[0]) * t, z = p0[1] + (p1[1] - p0[1]) * t, m = new THREE.Matrix4().compose(new THREE.Vector3(x, 14 + 0 * t, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a), new THREE.Vector3(1, 1, 1)); b.place('aq', () => [{ mat: 'tuff', geo: lo }, { mat: 'brick', geo: hi.clone().translate(0, 13, 0) }, { mat: 'travertine', geo: ch }], m); const y = terrainHeight(x, z); if (y < 14) b.add('tuff', boxUV(xform(boxB(3.4, 16, 3, 0, 0, 0), { x: x - Math.cos(a) * 4.5, y: -2, z: z + Math.sin(a) * 4.5, ry: a }))); }
}
/** 街区：按街道网格密布的多层公寓（insula）与带中庭的宅邸，外墙门窗由着色器生成 */
function buildInsulae(scene) {
  const r = mulberry(99), avoid = [[230, 300, 120], [70, -235, 100], [-232, -52, 46], [205, 18, 82], [-140, 62, 36], [-300, 300, 34], [-390, 380, 30], [330, -250, 32], [-520, -60, 36], [-470, 120, 28], [120, 420, 30]], A = [], B = [], C = [];
  const ok = (x, z, pad) => { const { s } = locate(x, z); if (s > -62 - pad) return false; if (avoid.some(([ax, az, ar]) => Math.hypot(x - ax, z - az) < ar + pad)) return false; if (Math.abs(z - 48 + (x + 150) * 0.045 * -1) < 13 + pad * 0.6 && x < -120) return false; if (Math.abs(z + 5 - Math.max(0, x - 250) * 0.1) < 12 + pad * 0.6 && x > 100) return false; const rx = -120 - (z - 75) * 0.42; if (z > 70 && z < 420 && Math.abs(x - rx) < 13 + pad * 0.6) return false; const aq = Math.abs((x - 300) * 250 - (z - 170) * 680) / 724; if (x > 290 && x < 1000 && aq < 10 + pad) return false; return true; };
  for (let gx = -26; gx <= 26; gx++) for (let gz = -26; gz <= 26; gz++) { const jx = (r() - 0.5) * 9, jz = (r() - 0.5) * 9, tw = 0.16 + 0.22 * Math.sin(gx * 0.35) * Math.cos(gz * 0.3), X = gx * 37 + jx, Z = gz * 33 + jz, x = X * Math.cos(tw) - Z * Math.sin(tw), z = X * Math.sin(tw) + Z * Math.cos(tw), D = Math.hypot(x, z); if (D > 940 || r() < 0.05 + Math.max(0, D - 600) / 900) continue; const y = terrainHeight(x, z), hill = y > 16; const w = 21 + r() * 11, d = 18 + r() * 10; if (!ok(x, z, Math.max(w, d) * 0.55)) continue; const o = { x, y, z, w, d, h: hill && r() < 0.5 ? 6 + r() * 3 : 10 + Math.floor(r() * 4) * 3.2, rot: -tw + (r() - 0.5) * 0.12, c: r() }; if (hill && r() < 0.55 || r() < 0.2) { o.h = 6 + r() * 2.5; C.push(o); } else (r() < 0.5 ? A : B).push(o); }
  // 单位几何：1×1×1 底座中心，屋顶另计（材质以 aKind 区分：0 墙 1 瓦）
  const mark = (g, k) => { g = norm(g); g.setAttribute('aKind', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(k), 1)); return g; }, join = (l) => { const p = [], n = [], k = []; for (const g of l) { p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); k.push(...g.attributes.aKind.array); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(k, 1)); return g; };
  const hip = (x, z, w, d, y, h) => { const e = 0.03, a = [x - w / 2 - e, y, z - d / 2 - e], b = [x + w / 2 + e, y, z - d / 2 - e], c = [x + w / 2 + e, y, z + d / 2 + e], q = [x - w / 2 - e, y, z + d / 2 + e], m = Math.min(w, d) * 0.5, r0 = w > d ? [x - w / 2 + m, y + h, z] : [x, y + h, z - d / 2 + m], r1 = w > d ? [x + w / 2 - m, y + h, z] : [x, y + h, z + d / 2 - m]; const T = w > d ? [[a, r0, b], [r0, r1, b], [c, r1, q], [r1, r0, q], [q, r0, a], [b, r1, c]] : [[a, r0, b], [q, c, r1], [q, r1, a], [r1, r0, a], [b, r0, c], [r0, r1, c]]; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(T.flat(2), 3)); g.computeVertexNormals(); const N = g.attributes.normal, P = g.attributes.position; for (let i = 0; i < N.count; i += 3) if (N.getY(i) < 0) for (let k = 0; k < 3; k++) { N.setXYZ(i + k, -N.getX(i + k), -N.getY(i + k), -N.getZ(i + k)); if (k === 1) { const t = [P.getX(i + 1), P.getY(i + 1), P.getZ(i + 1)]; P.setXYZ(i + 1, P.getX(i + 2), P.getY(i + 2), P.getZ(i + 2)); P.setXYZ(i + 2, ...t); } } return mark(g, 1); };
  const bx = (w, h, d, x, y, z) => mark(boxB(w, h, d, x, y, z), 0);
  const gA = join([bx(1, 1, 1, 0, 0, 0), hip(0, 0, 1, 1, 1, 0.16)]), gB = join([bx(0.62, 1, 1, -0.19, 0, 0), hip(-0.19, 0, 0.62, 1, 1, 0.14), bx(0.38, 0.72, 0.62, 0.31, 0, -0.19), hip(0.31, -0.19, 0.38, 0.62, 0.72, 0.12), bx(0.30, 0.42, 0.34, 0.30, 0, 0.30), hip(0.30, 0.30, 0.30, 0.34, 0.42, 0.10)]);
  const gC = join([bx(1, 1, 0.28, 0, 0, -0.36), bx(1, 1, 0.28, 0, 0, 0.36), bx(0.28, 1, 0.44, -0.36, 0, 0), bx(0.28, 1, 0.44, 0.36, 0, 0), hip(0, -0.36, 1, 0.28, 1, 0.16), hip(0, 0.36, 1, 0.28, 1, 0.16), hip(-0.36, 0, 0.28, 0.46, 1, 0.14), hip(0.36, 0, 0.28, 0.46, 1, 0.14)]);
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9 }); m.onBeforeCompile = (sh) => { sh.uniforms.tR = { value: mat('roof').map }; sh.uniforms.tS = { value: mat('stucco').map }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aKind; varying float vK; varying vec3 vL,vN0,vSc; varying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=aKind; vSc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz)); vL=position*vSc; vN0=normal; vWP=(modelMatrix*instanceMatrix*vec4(position,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vK; varying vec3 vL,vN0,vSc,vWP; uniform sampler2D tR,tS; ${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
      if(vK>.5){ vec2 q=abs(vN0.x)>abs(vN0.z)?vec2(vL.z,vL.y*2.4+vL.x*sign(vN0.x)*-1.0):vec2(vL.x,vL.y*2.4-vL.z*sign(vN0.z)); diffuseColor.rgb=texture2D(tR,q/3.2).rgb*(.75+.5*n3(vWP*.13)); }
      else if(vN0.y<.5){ float u=abs(vN0.x)>.5?vL.z:vL.x, v=vL.y; vec3 st=texture2D(tS,vec2(u,v)/4.0).rgb*diffuseColor.rgb; float fl=floor(v/3.2), fv=v-fl*3.2, cu=floor(u/2.6), fu=u-cu*2.6-1.3; float rn=h31(vec3(cu,fl,floor(vWP.x*.02)+vN0.x*3.0)); vec3 c=st*(.72+.42*f3(vWP*.35)); c=mix(c,vec3(.40,.17,.10)*(.7+.6*f3(vWP*2.0)),smoothstep(.62,.72,f3(vWP*.5+7.0))*.75); c*=1.0-.40*smoothstep(1.4,.0,v)*n3(vWP*1.3); float ed=vSc.y-v; c*=1.0-.32*smoothstep(1.3,.1,ed);
        if(fl<.5){ float a=abs(fu)-.92; float top=fv-1.75-sqrt(max(0.0,.85-fu*fu)); float dr=max(a,top); c=mix(c,vec3(.10,.065,.04)*(.6+.8*rn),smoothstep(.05,-.05,dr)); c=mix(c,vec3(.62,.54,.42),smoothstep(.18,.12,abs(dr-.10))*.7*step(dr,.2)); c=mix(c,vec3(.36,.05,.035),step(fv,.95)*step(0.0,dr)*.75); }
        else if(rn>.10&&v<vSc.y-.9){ float w=max(abs(fu)-.42,abs(fv-1.55)-.72); c=mix(c,vec3(.035,.026,.02),smoothstep(.03,-.03,w)); c=mix(c,rn>.55?vec3(.20,.11,.055):vec3(.10,.16,.12),smoothstep(.03,-.02,max(abs(abs(fu)-.66)-.20,abs(fv-1.55)-.74))); c=mix(c,vec3(.70,.62,.50),smoothstep(.10,.05,abs(w-.06))*.0); c=mix(c,vec3(.55,.46,.35),smoothstep(.05,.0,abs(fv-.70)-.05)*step(abs(fu),.62)); }
        c=mix(c,vec3(.60,.50,.38),smoothstep(.14,.08,abs(fv-3.1))*.5*step(fl+.5,vSc.y/3.2)); diffuseColor.rgb=c; }
      else diffuseColor.rgb*=vec3(.55,.45,.34);`); };
  const cols = [0xe8c48a, 0xd98f5c, 0xf2e2c6, 0xc87450, 0xe6b070, 0xdccbaa, 0xb9604a], M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), Co = new THREE.Color(); for (const [g, l] of [[gA, A], [gB, B], [gC, C]]) { const im = new THREE.InstancedMesh(g, m, l.length); l.forEach((h, i) => { M4.compose(new THREE.Vector3(h.x, h.y - 1.2, h.z), Q.setFromAxisAngle(Y, h.rot), new THREE.Vector3(h.w, h.h + 1.2, h.d)); im.setMatrixAt(i, M4); im.setColorAt(i, Co.set(cols[Math.floor(h.c * cols.length)])); }); im.castShadow = im.receiveShadow = true; scene.add(im); }
  // 石松与柏树：多团叶簇
  const all = [...A, ...B, ...C], P = [], Cy = []; let tries = 0; while ((P.length < 420 || Cy.length < 380) && tries++ < 14000) { const a = r() * 6.283, D = 118 + Math.pow(r(), 0.7) * 760, x = Math.cos(a) * D, z = Math.sin(a) * D; if (!ok(x, z, 1)) continue; if (all.some((h) => Math.abs(h.x - x) < h.w * 0.62 + 2 && Math.abs(h.z - z) < h.d * 0.62 + 2)) continue; const t = [x, terrainHeight(x, z), z, 0.75 + r() * 0.6, r() * 6]; if (r() < 0.52) { if (P.length < 420) P.push(t); } else if (Cy.length < 380) Cy.push(t); }
  const rr = mulberry(5), blob = (x, y, z, sx, sy) => { const g = norm(new THREE.IcosahedronGeometry(1, 2)), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Yy = p.getY(i), Z = p.getZ(i), k = 1 + 0.16 * Math.sin(X * 7 + x) * Math.sin(Z * 8 + z) + 0.10 * Math.sin(Yy * 11 + X * 5); p.setXYZ(i, x + X * k * sx, y + (Yy < 0 ? Yy * 0.45 : Yy) * k * sy, z + Z * k * sx); n.setXYZ(i, X, Yy * 1.2 + 0.15, Z); } return g; };
  const crown = merge(Array.from({ length: 13 }, (_, i) => { const a = i * 2.4, d = i ? 1.1 + Math.sqrt(i) * 1.15 : 0; return blob(Math.cos(a) * d, 11.6 + rr() * 1.1 - d * 0.10, Math.sin(a) * d, 2.0 + rr() * 0.8, 1.25 + rr() * 0.4); })), trunk = merge([cyl(0.22, 0.42, 10.6, 9), ...[0, 1, 2, 3].map((i) => xform(cyl(0.09, 0.17, 4.2, 6), { rz: 0.75, ry: i * 1.57, y: 8.6 }))]), cy = merge([cyl(0.16, 0.26, 2, 7), ...Array.from({ length: 6 }, (_, i) => { const t = i / 5; return blob(0, 1.9 + i * 2.05, 0, 1.25 * Math.pow(Math.sin(Math.PI * (0.22 + t * 0.70)), 0.8) + 0.12, 1.9); })]);
  const inst = (g, mk, l) => { const im = new THREE.InstancedMesh(g, mat(mk), l.length); l.forEach(([x, y, z, s, o], i) => { M4.compose(new THREE.Vector3(x, y - 0.1, z), Q.setFromAxisAngle(Y, o), new THREE.Vector3(s, s, s)); im.setMatrixAt(i, M4); }); im.castShadow = im.receiveShadow = true; scene.add(im); }; inst(trunk, 'trunk', P); inst(crown, 'foliage', P); inst(cy, 'foliage_dark', Cy);
}

export function buildSurroundings(root) {
  const scene = new THREE.Group(); scene.name = 'surroundings'; root.add(scene);
  const b = new Batcher('surroundings');
  buildTerrain(scene);
  // 广场铺地（外墙台阶外到 36 m）
  b.add('paving', ellipseRingFlat((s, th) => ringP(s, th), -2.8, -0.0, GROUND_Y + 0.02, 480));
  b.add('paving', ellipseRingFlat((s, th) => ringP(s, th), -38, -2.8, GROUND_Y + 0.02, 480));
  // 界石（距外墙约 18 m，每开间一块）
  const cip = merge([boxB(0.62, 1.35, 0.46, 0, 0, 0), xform(norm(new THREE.CylinderGeometry(0.31, 0.31, 0.46, 10, 1, false, 0, Math.PI)), { rx: Math.PI / 2, rz: Math.PI / 2, y: 1.35 }),
    xform(norm(new THREE.TorusGeometry(0.1, 0.025, 4, 10)), { y: 1.1, z: 0.24 })]);
  for (let k = 0; k < BAYS; k++) b.place('cippus', () => [{ mat: 'trav_smooth', geo: cip }], placeMatrix(-18, thetaAt(bayArc(k) + 3.38), GROUND_Y));
  // 道路
  road(b, [[-150, 55], [-260, 46], [-420, 28], [-700, 10]], 9);                // 圣道（向西通往广场）
  road(b, [[-120, 75], [-180, 160], [-230, 330], [-260, 700]], 9);            // 凯旋大道（帕拉蒂尼与西里欧之间）
  road(b, [[110, -5], [250, -5], [420, 15], [800, 50]], 8);                   // 拉比卡纳路
  road(b, [[60, -90], [70, -150], [80, -170]], 7);                             // 通往提图斯浴场
  const meta = buildMeta(b, scene);
  const colossus = buildColossus(scene, b);
  buildLudus(b);
  buildCity(scene, b);
  b.build(scene);
  return { group: scene, meta, colossus, tris: b.tris, update(t) { for (const w of [meta.water, meta.film]) if (w.material.normalMap) w.material.normalMap.offset.set(t * 0.01, -t * 0.03); } };
}
