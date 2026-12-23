// 角色组装：身体 + 服饰 + 盔甲 + 头饰合并成单个蒙皮网格，武器和盾牌挂在手骨上；动画播放器负责动作混合
import * as THREE from 'three';
import { loadPack } from './assets.js';
import { T, dress, rigid, fuse, figureMaterial, figureUniforms } from './material.js';
import { BI } from './skeleton.js';
import { Rig, newPose, copyPose, mixPose, CH, GRIP, sstep } from './rig.js';
import { weaponGeometry, shieldParts, MATS, REACH, SHIELDS, netMaterial } from './gear.js';
import { STANCE, MOVES, GUARD } from './moves.js';

let H = null;
export async function loadHumans() { H = H || await loadPack('human'); return H; }
export const SKINS = [0xd19a72, 0xb97f58, 0x9a6442, 0xdcab85, 0x754a30];
const HAIRS = [0x1c120b, 0x2e1c10, 0x4a2d18, 0x120d0a];
const M_BR = { color: 0xc8974e, metal: 1, rough: 0.28, type: T.METAL }, M_LIN = { color: 0xcdbd9b, rough: 0.92, type: T.CLOTH }, M_LEA = { color: 0x5a3a22, rough: 0.6, type: T.LEATHER };

// 兵种：外观 + 默认兵器
export const LOOKS = {
  murmillo: { parts: ['subligaculum', 'cingulum', 'manicaR', 'fasciaL', 'ocreaLowL', 'fasciaR'], helm: 'helm_murmillo', crest: 'horse', cloth: 0x9c2418, stance: 'shield', weapon: 'gladius', shield: 'scutum' },
  secutor: { parts: ['subligaculum', 'cingulum', 'manicaR', 'fasciaL', 'ocreaLowL'], helm: 'helm_secutor', cloth: 0x2f3f52, stance: 'shield', weapon: 'gladius', shield: 'scutum' },
  provocator: { parts: ['subligaculum', 'cingulum', 'pectorale', 'manicaR', 'fasciaL', 'ocreaLowL'], helm: 'helm_provocator', crest: 'feathers', cloth: 0x4d5a2c, stance: 'shield', weapon: 'gladius', shield: 'scutumS' },
  thraex: { parts: ['subligaculum', 'cingulum', 'manicaR', 'quiltL', 'quiltR', 'ocreaHighL', 'ocreaHighR'], helm: 'helm_thraex', crest: 'feathers', cloth: 0x1f4f57, stance: 'shield', weapon: 'sica', shield: 'parmula' },
  hoplomachus: { parts: ['subligaculum', 'cingulum', 'manicaR', 'quiltL', 'quiltR', 'ocreaHighL', 'ocreaHighR'], helm: 'helm_hoplomachus', crest: 'feathers', cloth: 0xb06a1c, stance: 'spear', weapon: 'hasta', shield: 'parma' },
  retiarius: { parts: ['subligaculum', 'cingulum', 'manicaL', 'galerus', 'fasciaL', 'fasciaR'], cloth: 0x24506e, stance: 'trident', weapon: 'tridens', net: true },
  dimachaerus: { parts: ['subligaculum', 'cingulum', 'manicaL', 'manicaR', 'fasciaL', 'fasciaR', 'ocreaLowL', 'ocreaLowR'], helm: 'helm_provocator', crest: 'feathers', cloth: 0x5c1a3c, stance: 'dual', weapon: 'sica', offhand: 'sica' },
  champion: { parts: ['subligaculum', 'cingulum', 'pectorale', 'manicaR', 'quiltL', 'quiltR', 'ocreaHighL', 'ocreaHighR'], helm: 'helm_champion', crest: 'horse', cloth: 0x4a1048, stance: 'shield', weapon: 'gladiusGold', shield: 'scutum', gold: true },
  novice: { parts: ['subligaculum', 'cingulum', 'fasciaL', 'fasciaR'], cloth: 0xcdbd9b, stance: 'shield', weapon: 'gladius', shield: 'scutumS' },
  venator: { parts: ['tunica', 'cingulum', 'caligae', 'manicaL'], cloth: 0x8a3a1e, stance: 'spear', weapon: 'hasta', shield: 'parma' },
  essedarius: { parts: ['subligaculum', 'cingulum', 'manicaR', 'fasciaL', 'fasciaR'], helm: 'helm_provocator', crest: 'feathers', cloth: 0x9c2418, stance: 'relax', weapon: 'virga' },
  referee: { parts: ['tunica', 'caligae'], cloth: 0xd8cfba, stance: 'civil', weapon: 'virga' },
  sailor: { parts: ['tunica', 'cingulum'], cloth: 0x4c6076, stance: 'shield', weapon: 'gladius', shield: 'clipeus' },
  guard: { parts: ['tunica', 'cingulum', 'pectorale', 'caligae'], helm: 'helm_provocator', crest: 'horse', cloth: 0x8e2016, stance: 'civil', weapon: 'hasta', shield: 'scutum' },
  emperor: { parts: ['toga', 'caligae'], cloth: 0x5a1650, stance: 'civil', laurel: true }, senator: { parts: ['toga', 'caligae'], cloth: 0xe0d8c6, stance: 'civil' },
};

function rnd(seed) { let a = (seed * 7919 + 13) >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function geo(p) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.N, 3)); g.setAttribute('color', new THREE.BufferAttribute(p.C, 4)); g.setAttribute('skinIndex', new THREE.BufferAttribute(p.SI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(p.SW, 4)); g.setIndex(new THREE.BufferAttribute(p.I, 1)); return g; }
const strip = (g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); return g; };
const onHead = (g, m) => rigid(dress(strip(g), m), BI.head);

function eyes() {
  const out = []; for (const s of [-1, 1]) { const c = new THREE.Vector3(s * 0.0322, 1.6872, 0.0688);
    out.push(onHead(new THREE.SphereGeometry(0.0128, 14, 10).translate(c.x, c.y, c.z), { color: 0xd9d2c6, rough: 0.12, type: T.EYE }));
    out.push(onHead(new THREE.SphereGeometry(0.0129, 14, 8, 0, 6.3, 0, 0.50).rotateX(Math.PI / 2).translate(c.x, c.y, c.z + 0.0004), { color: 0x3b2412, rough: 0.08, type: T.EYE }), onHead(new THREE.SphereGeometry(0.0130, 10, 6, 0, 6.3, 0, 0.22).rotateX(Math.PI / 2).translate(c.x, c.y, c.z + 0.0007), { color: 0x050403, rough: 0.05, type: T.EYE })); }
  return out;
}
/** 面甲眼窗的青铜格栅 */
function grille([gx, gy, rx, ry, zr], m) {
  const out = []; const zAt = (x) => zr * Math.sqrt(Math.max(0, 1 - (x / 0.099) ** 2)) + 0.002;
  for (const s of [-1, 1]) { for (let i = -2; i <= 2; i++) { const dx = i * rx * 0.36, h = ry * 1.9 * Math.sqrt(1 - (dx / rx) ** 2); const x = s * (gx + dx); out.push(onHead(new THREE.CylinderGeometry(0.0017, 0.0017, h, 5).translate(x, gy, zAt(x)), m)); } for (let j = -1; j <= 1; j++) { const y = gy + j * ry * 0.55, w = rx * 2 * Math.sqrt(1 - (j * 0.55) ** 2); const g = new THREE.CylinderGeometry(0.0017, 0.0017, w, 5, 6).rotateZ(Math.PI / 2).translate(s * gx, y, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + zAt(p.getX(i))); out.push(onHead(g, m)); } }
  return out;
}
/** 马鬃冠：沿盔冠弧线插满细长毛束 */
function horsehair(color, r, y0 = 1.86, big = 1) {
  const pos = [], nor = [], col = [], c = new THREE.Color(color);
  for (let i = 0; i < 520; i++) {
    const t = r(), a = (t - 0.36) * 2.9, z = 0.006 + Math.sin(a) * 0.125, y = y0 - 0.02 + Math.cos(a) * 0.045 - (t > 0.8 ? (t - 0.8) * 0.2 : 0), x = (r() - 0.5) * 0.020, len = (0.105 + r() * 0.03) * big, dir = new THREE.Vector3((r() - 0.5) * 0.35, Math.cos(a) + 0.35, Math.sin(a) - 0.40 - t * 0.3).normalize(), w = 0.0032;
    const p0 = new THREE.Vector3(x, y, z), side = new THREE.Vector3(r() - 0.5, 0, r() - 0.5).normalize().multiplyScalar(w), p1 = p0.clone().addScaledVector(dir, len * 0.55), p2 = p1.clone().addScaledVector(dir, len * 0.45).add(new THREE.Vector3(0, -0.012, -0.018)), k = 0.55 + r() * 0.6;
    const n = new THREE.Vector3(x * 20, 0.4, Math.sin(a)).normalize(), q = [[p0, -1, 0.4], [p0, 1, 0.4], [p1, 1, 0.9], [p0, -1, 0.4], [p1, 1, 0.9], [p1, -1, 0.9], [p1, -1, 0.9], [p1, 1, 0.9], [p2, 0, 1.15]];
    for (const [p, s, sh] of [...q, ...q.map((_, j) => q[Math.floor(j / 3) * 3 + 2 - (j % 3)])]) { pos.push(p.x + side.x * s, p.y + side.y * s, p.z + side.z * s); nor.push(n.x, n.y, n.z); col.push(c.r * k * sh, c.g * k * sh, c.b * k * sh, sh); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  return rigid(dress(g, { rough: 0.7, type: T.HAIR }), BI.head);
}
/** 一对羽饰 */
function feathers(color, r) {
  const out = []; for (const s of [-1, 1]) { const pos = [], col = [], idx = [], c = new THREE.Color(color), n = 26; for (let i = 0; i <= n; i++) { const t = i / n, w = 0.036 * Math.sin(Math.pow(t, 0.7) * Math.PI * 0.94 + 0.12) * (0.85 + 0.15 * Math.sin(i * 2.7)), y = 1.755 + t * 0.25, x = s * (0.104 + 0.035 * t + 0.03 * t * t), z = -0.012 - 0.15 * t * t; for (const [k, dz] of [[-1, 0.004], [0, 0], [1, 0.004]]) { pos.push(x + dz * s, y - Math.abs(k) * 0.012, z + k * w); const q = (k ? 0.75 : 1.1) * (0.75 + 0.3 * r()) * (t > 0.82 ? 0.45 : 1); col.push(c.r * q, c.g * q, c.b * q, 1); } if (i) { const o = (i - 1) * 3; for (const [a, b] of [[0, 1], [1, 2]]) idx.push(o + a, o + b, o + 3 + b, o + a, o + 3 + b, o + 3 + a, o + a, o + 3 + b, o + b, o + a, o + 3 + a, o + 3 + b); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, s * 0.8, 0.3, 0.5); out.push(rigid(dress(g, { rough: 0.8, type: T.HAIR }), BI.head)); }
  return out;
}
const geoCache = new Map();
export function figureGeometry(kind, o = {}) {
  const L = LOOKS[kind], seed = o.seed || 1, key = [kind, seed % 6, o.cloth, o.skin, o.bare, o.lo, o.crestColor].join('|'); if (geoCache.has(key)) return geoCache.get(key);
  const r = rnd(seed % 6 + 1), skin = o.skin ?? SKINS[seed % SKINS.length], hair = HAIRS[seed % 4], cloth = o.cloth ?? L.cloth, metal = L.gold ? { ...M_BR, color: 0xf0bd55, rough: 0.18 } : { ...M_BR, color: [0xc8974e, 0xb98b4c, 0xd2a25a][seed % 3] };
  const S = { color: skin, rough: 0.52, type: T.SKIN }, list = [], put = (n, m) => list.push(dress(geo(H[n]), m));
  const helm = L.helm && !o.bare;
  if (o.lo) put('body_lo', S); else { put('body', S); put('head', S); list.push(...eyes()); put('brows', { color: hair, rough: 0.8, type: T.HAIR }); }
  if (!helm) { put('hair', { color: hair, rough: 0.62, type: T.HAIR }); if ((seed % 5 < 3 && !L.laurel) || o.beard) put('beard', { color: hair, rough: 0.7, type: T.HAIR }); }
  else { put(L.helm, metal); if (H[L.helm].grille && !o.lo) list.push(...grille(H[L.helm].grille, metal)); const cc = o.crestColor ?? [0xa01c12, 0xe6dcc8, 0x23456e, 0x1d1a18, 0xb0761c][seed % 5]; if (L.crest === 'horse') list.push(horsehair(cc, r, L.helm === 'helm_provocator' ? 1.80 : 1.87, L.gold ? 1.3 : 1)); if (L.crest === 'feathers') list.push(...feathers(cc, r)); }
  for (const p of L.parts) put(p, /ocrea|cingulum|galerus|pector/.test(p) ? metal : /manica|quilt|fascia/.test(p) ? M_LIN : /caligae/.test(p) ? M_LEA : { color: p === 'subligaculum' && (cloth === 0xcdbd9b) ? cloth : cloth, rough: 0.9, type: T.CLOTH });
  if (L.laurel) { const lv = []; for (let i = 0; i < 26; i++) { const a = (i / 26) * 5.2 - 2.6, g = new THREE.SphereGeometry(1, 6, 4).scale(0.008, 0.022, 0.004).rotateZ(0.7 * (i % 2 ? 1 : -1)).rotateY(a).translate(Math.sin(a) * 0.089, 1.757 + (i % 2) * 0.012, -0.010 + Math.cos(a) * 0.108); lv.push(onHead(g, { color: 0xe8b850, metal: 1, rough: 0.25, type: T.METAL })); } list.push(...lv); }
  const g = fuse(list); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.7); geoCache.set(key, g); return g;
}

const EASE = { i: (t) => t * t * (1.6 - 0.6 * t), o: (t) => 1 - (1 - t) * (1 - t), s: (t) => t * t * (3 - 2 * t), l: (t) => t };
const full = new Map();
/** 展开动作的关键帧：以架势为底，逐帧覆盖 */
function expand(name, stance) {
  const key = name + '|' + stance; if (full.has(key)) return full.get(key);
  const base = newPose(), S = STANCE[stance]; for (const k in S) base[k] = [...S[k]];
  const m = MOVES[name], keys = [{ t: 0, p: base, e: EASE.l }];
  for (const [t, o, e] of m.k) { const p = newPose(); copyPose(p, base); if (o) for (const k in o) p[k] = o[k].length < CH[k].length ? [...o[k], ...CH[k].slice(o[k].length)] : [...o[k]]; keys.push({ t, p, e: EASE[e] || EASE.s }); }
  const r = { m, keys, base }; full.set(key, r); return r;
}
export function stancePose(stance) { const p = newPose(), S = STANCE[stance]; for (const k in S) p[k] = [...S[k]]; return p; }

export class Figure {
  constructor(kind, o = {}) {
    this.kind = kind; this.look = LOOKS[kind]; this.opt = o; this.root = new THREE.Group(); this.root.name = 'fig:' + kind;
    this.rig = new Rig(this.root); this.u = figureUniforms(); this.u.uSeed.value = (o.seed || 1) * 3.7; this.mat = figureMaterial(this.u);
    this.mesh = new THREE.SkinnedMesh(figureGeometry(kind, o), this.mat); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.bind(this.rig.skeleton, new THREE.Matrix4()); this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.9); this.root.add(this.mesh);
    if (o.scale) { this.root.scale.setScalar(o.scale); this.rig.scale = o.scale; }
    this.stance = o.stance || this.look.stance; this.base = stancePose(this.stance); this.cur = stancePose(this.stance); this.snap = newPose(); this.tmp = newPose();
    this.move = null; this.mt = 0; this.blend = 1; this.blendT = 0.1; this.guard = 0; this.guarding = false; this.t = (o.seed || 1) * 1.7; this.look3 = null; this.lookW = 0; this.headYaw = 0; this.headPitch = 0;
    this.spring = { x: 0, y: 0, vx: 0, vy: 0, s: 0, vs: 0 }; this.vel = new THREE.Vector3(); this.events = null; this.spinA = 0;
    this.equip(o.weapon === undefined ? this.look.weapon : o.weapon, o.shield === undefined ? this.look.shield : o.shield, o.offhand === undefined ? this.look.offhand : o.offhand);
    if (this.look.net && o.net !== false) this.setNet(true);
  }
  holder(side) { const g = new THREE.Group(); g.position.copy(GRIP[side]); this.rig.J['ha' + side].add(g); return g; }
  equip(weapon, shield, offhand) {
    for (const k of ['weapon', 'shield', 'off']) if (this[k]) { this[k].removeFromParent(); this[k] = null; }
    if (weapon) { this.weapon = this.holder('R'); const m = new THREE.Mesh(weaponGeometry(weapon), this.mat); m.castShadow = true; this.weapon.add(m); this.weaponKind = weapon; this.reach = REACH[weapon] || 0.6; }
    if (shield) { const s = shieldParts(shield, this.opt.shieldColor ?? this.look.cloth, this.opt.accent ?? 0xdba63c); this.shield = this.holder('L'); const a = new THREE.Mesh(s.panel, s.faceMat), b = new THREE.Mesh(s.metal, this.mat), g = new THREE.Group(); g.add(a, b); g.position.z = 0.055; a.castShadow = b.castShadow = a.receiveShadow = true; this.shield.add(g); this.shieldSize = SHIELDS[shield]; }
    this.rig.leftWeapon = !!offhand; if (offhand) { this.off = this.holder('L'); const m = new THREE.Mesh(weaponGeometry(offhand), this.mat); m.castShadow = true; this.off.add(m); }
  }
  setNet(on) {
    if (on && !this.net) { this.net = this.holder('L'); const g = new THREE.SphereGeometry(0.16, 18, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i)), k = (0.55 + 0.45 * Math.sin(a * 5 + y * 30)) * (y < 0 ? 0.9 : 0.55); p.setXYZ(i, p.getX(i) * k, y * 2.0 - 0.20, p.getZ(i) * k); } g.computeVertexNormals(); const m = new THREE.Mesh(g, netMaterial()); m.castShadow = true; this.net.add(m); }
    if (!on && this.net) { this.net.removeFromParent(); this.net = null; }
    this.setStance(on ? 'trident' : 'trident2');
  }
  setStance(s) { if (s === this.stance) return; this.stance = s; this.fadeFrom(0.25); }
  fadeFrom(T) { copyPose(this.snap, this.cur); this.blend = 0; this.blendT = T; }
  play(name, { fade = 0.07, speed = 1, on = null } = {}) { this.fadeFrom(fade); this.move = expand(name, this.stance); this.name = name; this.mt = 0; this.speed = speed; this.on = on; this.evi = 0; this.spinA = 0; return this.move.m; }
  stop(fade = 0.18) { if (this.move) { this.fadeFrom(fade); this.move = null; this.name = null; } }
  get busy() { return !!this.move; }
  sample(out) {
    const { keys, m } = this.move; let t = this.mt; if (m.loop) t %= m.d; let i = 1; while (i < keys.length - 1 && t > keys[i].t) i++;
    const a = keys[i - 1], b = keys[i], s = a.t === b.t ? 1 : Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))); mixPose(out, a.p, b.p, b.e(s)); return out;
  }
  jolt(x, y, s = 0) { this.spring.vx += x; this.spring.vy += y; this.spring.vs += s; }
  /** 每帧更新；vel 为世界速度 */
  update(dt, vel = null) {
    this.t += dt; if (vel) this.vel.copy(vel); else this.vel.set(0, 0, 0);
    const target = this.tmp; let mv = null;
    if (this.move) {
      this.mt += dt * this.speed; mv = this.move.m;
      if (mv.ev && this.on) while (this.evi < mv.ev.length && this.mt >= mv.ev[this.evi][0]) this.on(mv.ev[this.evi++][1]);
      if (this.mt >= mv.d && !mv.hold && !mv.loop) { const keep = mv.k[mv.k.length - 1][1]; if (mv.roll) { this.sample(this.cur); this.cur.hr[0] -= Math.PI * 2; } this.fadeFrom(keep ? 0.12 : 0.05); this.move = null; this.name = null; mv = null; }
    }
    if (this.move) this.sample(target); else { copyPose(target, this.base); const S = STANCE[this.stance]; for (const k in CH) { const s = S[k] || CH[k], o = target[k]; for (let i = 0; i < o.length; i++) o[i] = s[i] ?? CH[k][i]; } }
    // 举盾
    this.guard += ((this.guarding && (!this.move || this.name === 'blockHit' || this.name === 'parry') ? 1 : 0) - this.guard) * Math.min(1, dt * 16);
    if (this.guard > 0.01 && GUARD[this.stance] && !this.move) { const G = GUARD[this.stance]; for (const k in G) for (let i = 0; i < G[k].length; i++) target[k][i] += (G[k][i] - target[k][i]) * this.guard; }
    // 移动时身体前倾、转向
    const sp = this.vel.length();
    if (!this.move || !mv?.hold) { const lx = this.vel.dot(tmpV.set(1, 0, 0).applyQuaternion(this.root.quaternion)), lz = this.vel.dot(tmpV.set(0, 0, 1).applyQuaternion(this.root.quaternion)); const k = Math.min(1, dt * 7); this.rig.lean[0] += (lz * 0.035 - this.rig.lean[0]) * k; this.rig.lean[1] += (lx * 0.03 - this.rig.lean[1]) * k; if (!target.air[0]) { target.hr[0] += this.rig.lean[0]; target.hr[2] -= this.rig.lean[1]; } const run = sstep(3.2, 5, lz); if (run > 0 && !this.move) { target.hr[1] *= 1 - run * 0.7; target.sp[1] *= 1 - run * 0.5; target.hd[1] *= 1 - run * 0.7; target.sp[0] += run * 0.12; target.lf[2] *= 1 - run; target.rf[2] *= 1 - run; target.lf[0] *= 1 - run * 0.4; target.rf[0] *= 1 - run * 0.4; target.rf[3] *= 1 - run; } }
    // 呼吸与重心微动
    if (!mv?.hold || mv.k.length < 3) { const b = Math.sin(this.t * 2.1), c = Math.sin(this.t * 0.9); target.sp[0] += b * 0.014; target.rh[1] += b * 0.007; target.lh[1] += b * 0.006; target.hip[1] += b * 0.004 - 0.004; target.hip[0] += c * 0.008; target.rw[0] += c * 0.02; target.rw[1] += b * 0.02; }
    if (this.blend < 1) { this.blend = Math.min(1, this.blend + dt / this.blendT); mixPose(this.cur, this.snap, target, EASE.s(this.blend)); } else copyPose(this.cur, target);
    // 受击弹簧
    const q = this.spring; for (const [p, w, k, d] of [['x', 'vx', 170, 15], ['y', 'vy', 170, 15], ['s', 'vs', 220, 17]]) { q[w] += (-k * q[p] - d * q[w]) * dt; q[p] += q[w] * dt; }
    const P = this.rig.pose; copyPose(P, this.cur); P.sp[0] += q.x; P.sp[1] += q.y; P.hd[0] += q.x * 0.6; P.lh[2] -= q.s; P.lh[1] += q.s * 0.3;
    // 头部注视
    if (this.look3) { tmpV.copy(this.look3).sub(this.root.position); const y = Math.atan2(tmpV.x, tmpV.z) - this.root.rotation.y - (P.hr[1] + P.sp[1] + P.hd[1]), yy = Math.atan2(Math.sin(y), Math.cos(y)); this.headYaw += (THREE.MathUtils.clamp(yy, -0.6, 0.6) - this.headYaw) * Math.min(1, dt * 8); if (!mv?.hold && !target.air[0]) P.hd[1] += this.headYaw * this.lookWeight(); }
    this.rig.step(dt, P.air[0] > 0.5 ? zero : this.vel); if (P.air[0] > 0.9) { for (const f of this.rig.feet) { const h = P[f.s === 'L' ? 'lf' : 'rf']; f.w.set(h[0], 0, h[2]).multiplyScalar(this.rig.scale).applyQuaternion(this.root.quaternion).add(this.root.position).setY(this.rig.groundY); f.t = 1; f.yaw = this.root.rotation.y; } }
    this.rig.solve();
    if (this.weapon) this.weapon.quaternion.copy(this.rig.weaponL); if (this.shield) this.shield.quaternion.copy(this.rig.shieldL); if (this.off) this.off.quaternion.copy(this.rig.shieldL);
    if (this.net) { this.net.getWorldQuaternion(tmpQ); this.net.quaternion.multiply(tmpQ.invert()); }
    this.u.uFlash.value *= Math.exp(-dt * 11);
  }
  lookWeight() { return 0.9; }
  tip(out, k = 1) { return this.weapon ? this.weapon.localToWorld(out.set(0, this.reach * k, 0)) : out.copy(this.root.position).setY(1.2); }
  dispose() { this.root.removeFromParent(); this.mat.dispose(); this.rig.skeleton.dispose(); }
}
const tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), zero = new THREE.Vector3();
void MATS;
