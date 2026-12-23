// 可动人物：关节骨架（Group 层级）+ 程序化服饰与装备。面朝 +Z，脚底在 y=0，身高约 1.78 m。
// 角斗士兵种装备依据：鱼盔斗士 murmillo、色雷斯 thraex、追击 secutor、鱼网 retiarius、重装 hoplomachus、挑战 provocator、骑马 eques。
import * as THREE from 'three';
import { mulberry } from '../core/geom.js';
import { createSkeleton } from '../figure/rig.js';
import { figureGeometry, SKINS } from '../figure/gladiator.js';
import { figureMaterial, figureUniforms } from '../figure/material.js';
import { weaponGeometry, shieldParts, netMaterial } from '../figure/gear.js';

const MC = new Map();
export function cmat(color, { metal = 0, rough = 0.75, side = THREE.FrontSide, emissive = 0 } = {}) {
  const k = [color, metal, rough, side, emissive].join('|');
  if (!MC.has(k)) MC.set(k, new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, side, emissive }));
  return MC.get(k);
}
const BRONZE = () => cmat(0xb28a4e, { metal: 0.9, rough: 0.32 });
const mesh = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; return o; };
// 节目人物 → 雕刻角色外观
const KIND = { eques: 'venator', attendant: 'referee', worker: 'referee', lictor: 'senator', editor: 'senator', senator: 'senator', tubicen: 'referee', cornicen: 'referee', paegniarius: 'referee', acrobat: 'novice', sailor: 'sailor', statue: 'novice' };
const GEAR = { murmillo: ['gladius', 'scutum'], secutor: ['gladius', 'scutum'], provocator: ['gladius', 'scutumS'], thraex: ['sica', 'parmula'], hoplomachus: ['hasta', 'parma'], retiarius: ['tridens'], eques: ['hasta', 'clipeus'], referee: ['virga'], venator: ['hasta'], lictor: ['securis'], paegniarius: ['virga'] };
let shared = null;
export function createHuman(opt = {}) {
  const r = mulberry(opt.seed || 1), kind = opt.kind || 'attendant', seed = 1 + Math.floor(r() * 30), root = new THREE.Group(); root.name = 'human:' + kind;
  const { J, skeleton } = createSkeleton(root), look = KIND[kind] || kind;
  const cloth = opt.cloth ?? opt.tunic ?? { eques: 0xc8a050, referee: 0xe8e0d0, tubicen: 0xb07a30, cornicen: 0x8a3020, worker: 0x6a5a40, attendant: 0xb89a6a, paegniarius: 0xa8321c }[kind];
  if (!shared) shared = figureMaterial(figureUniforms());
  const m = opt.material || shared, sm = new THREE.SkinnedMesh(figureGeometry(look, { seed, cloth, skin: opt.skin ?? SKINS[seed % SKINS.length] }), m); sm.castShadow = sm.receiveShadow = true; sm.bind(skeleton, new THREE.Matrix4()); sm.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 2); root.add(sm);
  const extra = {}, hold = (hand, o, rot = [0, 0, 0], pos = [0, -0.085, 0]) => { o.position.set(...pos); o.rotation.set(...rot); hand.add(o); return o; }, [w, s] = GEAR[kind] || [];
  if (w) { const g = new THREE.Group(); g.add(mesh(weaponGeometry(w), shared)); extra.weapon = hold(J.haR, g, [Math.PI / 2, 0, 0]); }
  if (s) { const sp = shieldParts(s, opt.shieldColor ?? 0x8e1f14), g = new THREE.Group(), i = new THREE.Group(); i.add(mesh(sp.panel, sp.faceMat), mesh(sp.metal, shared)); i.position.z = 0.055; g.add(i); J.shield = hold(J.haL, g, [0, 0, 0], [0, -0.085, 0.03]); }
  if (kind === 'retiarius') { extra.net = hold(J.haL, new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 2).scale(0.8, 1.9, 0.6).translate(0, -0.2, 0), netMaterial())); extra.dagger = hold(J.hips, new THREE.Group().add(mesh(weaponGeometry('pugio'), shared)), [Math.PI, 0, 0.2], [0.17, 0.02, 0.06]); }
  if (kind === 'tubicen') { const t = new THREE.Group(); t.add(mesh(new THREE.CylinderGeometry(0.012, 0.016, 1.3, 10).rotateX(Math.PI / 2).translate(0, 0, 0.65), BRONZE()), mesh(new THREE.CylinderGeometry(0.08, 0.016, 0.2, 18, 1, true).rotateX(Math.PI / 2).translate(0, 0, 1.38), cmat(0xb28a4e, { metal: 0.9, rough: 0.3, side: THREE.DoubleSide }))); t.position.set(0, 0.03, 0.11); J.head.add(t); extra.horn = t; }
  if (kind === 'cornicen') { const t = new THREE.Group(), c = mesh(new THREE.TorusGeometry(0.5, 0.018, 8, 40, Math.PI * 1.75), BRONZE()); c.rotation.y = Math.PI / 2; t.add(c, mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.95, 6), cmat(0x7a5634))); t.position.set(0.05, 0.30, 0.08); J.torso.add(t); extra.horn = t; }
  if (opt.cloak) { const g = new THREE.PlaneGeometry(0.62, 1.2, 14, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), v = (0.6 - p.getY(i)) / 1.2; p.setX(i, x * (0.72 + v * 0.5)); p.setZ(i, -Math.abs(x) * 0.22 * (1 - v) - v * 0.12 + Math.sin(x * 34) * 0.022 * (0.3 + v)); } g.computeVertexNormals(); const c = mesh(g, cmat(opt.cloak, { side: THREE.DoubleSide, rough: 0.9 })); c.position.set(0, -0.18, -0.13); J.torso.add(c); extra.cloak = c; }
  const h = { root, J, kind, extra, pose: {}, t: 0 }; setPose(h, POSES.stand); return h;
}

// ---------- 姿势 ----------
// 关节角（弧度）：sh*/el*/hip*/kn* 的 [x, y, z]；hipsY 骨盆高度偏移；torso [x,y,z]；head [x,y,z]
const P = (o) => o;
export const POSES = {
  stand: P({}),
  guard: P({ hipsY: -0.06, torso: [0.12, 0.25, 0], head: [-0.05, -0.2, 0], shL: [-0.9, 0, 0.25], elL: [-1.2, 0, 0], shR: [-0.35, 0, -0.35], elR: [-1.7, 0, 0], hipL: [-0.45, 0, 0.08], knL: [0.55, 0, 0], hipR: [0.25, 0, -0.08], knR: [0.4, 0, 0] }),
  thrust: P({ hipsY: -0.12, torso: [0.25, -0.25, 0], head: [-0.15, 0.2, 0], shL: [-0.6, 0, 0.35], elL: [-1.1, 0, 0], shR: [-1.5, 0, 0.05], elR: [-0.1, 0, 0], hipL: [-0.95, 0, 0.05], knL: [0.95, 0, 0], hipR: [0.5, 0, -0.05], knR: [0.2, 0, 0] }),
  slash: P({ hipsY: -0.08, torso: [0.15, 0.5, 0], shL: [-0.7, 0, 0.3], elL: [-1.2, 0, 0], shR: [-2.4, 0, -0.4], elR: [-0.6, 0, 0], hipL: [-0.6, 0, 0.1], knL: [0.7, 0, 0], hipR: [0.35, 0, -0.1], knR: [0.3, 0, 0] }),
  block: P({ hipsY: -0.1, torso: [-0.05, 0.35, 0], shL: [-1.35, 0, 0.1], elL: [-0.8, 0, 0], shR: [-0.2, 0, -0.5], elR: [-1.4, 0, 0], hipL: [-0.3, 0, 0.12], knL: [0.6, 0, 0], hipR: [0.45, 0, -0.1], knR: [0.5, 0, 0] }),
  hit: P({ hipsY: -0.05, torso: [-0.35, -0.3, 0.15], head: [-0.3, 0.2, 0], shL: [-0.3, 0, 0.8], elL: [-0.6, 0, 0], shR: [0.2, 0, -0.9], elR: [-0.6, 0, 0], hipL: [0.2, 0, 0.1], knL: [0.3, 0, 0], hipR: [-0.4, 0, -0.1], knR: [0.4, 0, 0] }),
  kneel: P({ hipsY: -0.43, torso: [0.2, 0, 0], head: [0.25, 0, 0], shL: [-0.2, 0, 0.2], elL: [-0.4, 0, 0], shR: [-0.1, 0, -0.3], elR: [-0.3, 0, 0], hipL: [-1.5, 0, 0.1], knL: [1.5, 0, 0], hipR: [0.15, 0, -0.1], knR: [1.95, 0, 0] }),
  appeal: P({ hipsY: -0.43, torso: [0.1, 0, 0], head: [-0.2, 0, 0], shL: [-2.9, 0, 0.1], elL: [-0.15, 0, 0], shR: [-0.1, 0, -0.3], elR: [-0.3, 0, 0], hipL: [-1.5, 0, 0.1], knL: [1.5, 0, 0], hipR: [0.15, 0, -0.1], knR: [1.95, 0, 0] }),
  victory: P({ torso: [-0.12, 0, 0], head: [-0.35, 0, 0], shL: [-2.8, 0, 0.35], elL: [-0.2, 0, 0], shR: [-2.8, 0, -0.35], elR: [-0.2, 0, 0], hipL: [-0.05, 0, 0.1], hipR: [0.05, 0, -0.1] }),
  salute: P({ head: [-0.25, 0, 0], shR: [-2.6, 0, -0.1], elR: [-0.1, 0, 0], shL: [-0.5, 0, 0.1], elL: [-1.0, 0, 0] }),
  cheer: P({ head: [-0.2, 0, 0], shL: [-2.4, 0, 0.6], elL: [-0.6, 0, 0], shR: [-2.4, 0, -0.6], elR: [-0.6, 0, 0] }),
  blow: P({ head: [-0.15, 0, 0], shL: [-1.2, 0, 0.5], elL: [-1.6, 0, 0], shR: [-1.2, 0, -0.5], elR: [-1.6, 0, 0] }),
  carry: P({ shL: [-0.8, 0, 0.1], elL: [-1.4, 0, 0], shR: [-0.2, 0, -0.1], elR: [-0.2, 0, 0] }),
  push: P({ hipsY: -0.08, torso: [0.55, 0, 0], shL: [-1.4, 0, 0.1], elL: [-0.3, 0, 0], shR: [-1.4, 0, -0.1], elR: [-0.3, 0, 0], hipL: [-0.6, 0, 0], knL: [0.5, 0, 0], hipR: [0.4, 0, 0], knR: [0.2, 0, 0] }),
  ride: P({ hipsY: 0, shL: [-0.8, 0, 0.2], elL: [-1.0, 0, 0], shR: [-0.6, 0, -0.2], elR: [-1.3, 0, 0], hipL: [-1.35, 0, 0.45], knL: [1.5, 0, 0], hipR: [-1.35, 0, -0.45], knR: [1.5, 0, 0] }),
  ridecharge: P({ torso: [0.25, 0, 0], shL: [-0.8, 0, 0.3], elL: [-1.0, 0, 0], shR: [-1.3, 0, -0.05], elR: [-0.1, 0, 0], hipL: [-1.35, 0, 0.45], knL: [1.5, 0, 0], hipR: [-1.35, 0, -0.45], knR: [1.5, 0, 0] }),
  dead: P({ hipsY: -0.85, torso: [-1.45, 0, 0], head: [0.2, 0.6, 0], shL: [-0.4, 0, 1.2], elL: [-0.3, 0, 0], shR: [0.3, 0, -1.0], elR: [-0.5, 0, 0], hipL: [-1.4, 0, 0.2], knL: [0.3, 0, 0], hipR: [-1.5, 0, -0.1], knR: [0.6, 0, 0] }),
  juggle: P({ head: [-0.4, 0, 0], shL: [-1.6, 0, 0.3], elL: [-1.2, 0, 0], shR: [-1.6, 0, -0.3], elR: [-1.2, 0, 0] }),
  handstand: P({ hipsY: 0.75, torso: [Math.PI, 0, 0], head: [0, 0, 0], shL: [Math.PI, 0, 0.15], elL: [0, 0, 0], shR: [Math.PI, 0, -0.15], elR: [0, 0, 0], hipL: [0.2, 0, 0.2], knL: [0.6, 0, 0], hipR: [0.2, 0, -0.2], knR: [0.6, 0, 0] }),
  throwNet: P({ torso: [0.1, -0.6, 0], shL: [-1.8, 0, 0.9], elL: [-0.2, 0, 0], shR: [-0.7, 0, -0.2], elR: [-0.8, 0, 0], hipL: [-0.6, 0, 0.1], knL: [0.6, 0, 0], hipR: [0.3, 0, -0.1], knR: [0.3, 0, 0] }),
  tridentGuard: P({ hipsY: -0.08, torso: [0.12, -0.15, 0], shL: [-0.6, 0, 0.5], elL: [-1.0, 0, 0], shR: [-0.9, 0, -0.2], elR: [-0.9, 0, 0], hipL: [-0.45, 0, 0.1], knL: [0.5, 0, 0], hipR: [0.3, 0, -0.1], knR: [0.4, 0, 0] }),
};
const JOINTS = ['torso', 'head', 'shL', 'elL', 'shR', 'elR', 'hipL', 'knL', 'hipR', 'knR'];

function ensureCur(h) {
  if (!h.cur) { h.cur = { hipsY: 0 }; for (const n of JOINTS) h.cur[n] = [0, 0, 0]; }
  return h.cur;
}
/** 立即设为某姿势 */
export function setPose(h, pose) {
  const c = ensureCur(h);
  for (const n of JOINTS) c[n] = [...(pose[n] || [0, 0, 0])];
  c.hipsY = pose.hipsY || 0;
  apply(h, null);
}
/** 平滑过渡到目标姿势并叠加步态（每帧调用）。walk = { phase, amp, keepArms } */
export function animate(h, poseName, dt, speed = 6, walk = null) {
  const c = ensureCur(h);
  const pose = POSES[poseName] || POSES.stand;
  const k = 1 - Math.exp(-dt * speed);
  for (const n of JOINTS) {
    const t = pose[n] || [0, 0, 0], v = c[n];
    v[0] += (t[0] - v[0]) * k; v[1] += (t[1] - v[1]) * k; v[2] += (t[2] - v[2]) * k;
  }
  c.hipsY += ((pose.hipsY || 0) - c.hipsY) * k;
  apply(h, walk);
}
function apply(h, walk) {
  const J = h.J, c = h.cur;
  for (const n of JOINTS) J[n].rotation.set(c[n][0], c[n][1], c[n][2]);
  J.torso.rotation.set(c.torso[0] * 0.5, c.torso[1] * 0.45, c.torso[2] * 0.5); J.chest.rotation.set(c.torso[0] * 0.5, c.torso[1] * 0.55, c.torso[2] * 0.5);
  for (const q of ['L', 'R']) J['cl' + q].rotation.z = (q === 'L' ? 1 : -1) * Math.max(0, -c['sh' + q][0] - 1.2) * 0.22;
  J.hips.position.y = 0.98 + c.hipsY;
  if (walk && walk.amp > 0.001) {
    const s = Math.sin(walk.phase), co = Math.cos(walk.phase), a = walk.amp;
    J.hipL.rotation.x += -s * 0.6 * a; J.hipR.rotation.x += s * 0.6 * a;
    J.knL.rotation.x += Math.max(0, co) * 1.0 * a; J.knR.rotation.x += Math.max(0, -co) * 1.0 * a;
    if (!walk.keepArms) { J.shL.rotation.x += s * 0.45 * a; J.shR.rotation.x += -s * 0.45 * a; }
    J.hips.position.y += Math.abs(co) * 0.04 * a - 0.02 * a;
    J.torso.rotation.y += s * 0.07 * a;
  }
}
