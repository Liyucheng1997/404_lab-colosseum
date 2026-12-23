// 猛兽运行时：四足骨架 + 三段腿 IK、行走/奔跑步态、扑击/撕咬/挥爪/顶撞/人立动作、皮毛壳层
import * as THREE from 'three';
import { loadPack } from './assets.js';
import { BNAMES, BPAR, DEFS, beastJoints } from './beastdefs.js';
import { T, NOISE, dress, rigid, fuse, figureMaterial, figureUniforms } from './material.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, v = () => new V3();
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const IX = Object.fromEntries(BNAMES.map((n, i) => [n, i]));
let PK = null; export async function loadBeasts() { PK = PK || await loadPack('beasts'); return PK; }
export const BEASTS = {
  lion: { name: '雄狮', latin: 'LEO', hp: 145, dmg: 20, walk: 1.7, run: 8.2, fur: 0.012, mane: 0.075, rad: 0.62, k: 1, kind: 'cat', roar: 'lion' },
  tiger: { name: '猛虎', latin: 'TIGRIS', hp: 165, dmg: 23, walk: 1.7, run: 8.6, fur: 0.012, rad: 0.62, k: 1.04, kind: 'cat', roar: 'lion' },
  leopard: { name: '猎豹', latin: 'PARDVS', hp: 85, dmg: 15, walk: 1.6, run: 9.8, fur: 0.009, rad: 0.48, k: 0.78, kind: 'cat', roar: 'cat' },
  bear: { name: '棕熊', latin: 'VRSVS', hp: 240, dmg: 26, walk: 1.4, run: 6.4, fur: 0.028, rad: 0.75, k: 1, kind: 'bear', roar: 'bear' },
  bull: { name: '公牛', latin: 'TAVRVS', hp: 210, dmg: 25, walk: 1.5, run: 9.6, fur: 0.008, rad: 0.8, k: 1, kind: 'bull', roar: 'bull' },
  horse: { name: '战马', latin: 'EQVVS', hp: 140, dmg: 15, walk: 1.8, run: 11.5, fur: 0.004, rad: 0.7, k: 1, kind: 'horse', roar: 'horse' },
};
const PAT = {
  tiger: 'float hd=smoothstep(.62,.72,bp.z); float w=f3(bp*5.0); float ph=mix(sin((bp.z+abs(bp.x)*.30+(bp.y<.6?bp.y*1.6:0.0))*44.0+w*9.0+sin(bp.y*9.0)*.8), sin(length(vec2(bp.x*1.25,bp.y-1.17))*120.0+w*7.0), hd); float st=smoothstep(.45,.62,ph+(n3(bp*30.0)-.5)*.5)*smoothstep(.36,.62,w+.12)*step(bp.z,.96); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.011,.008),st);',
  leopard: 'vec3 g=vec3(sign(bp.x)*(abs(bp.x)+max(0.0,bp.y-.45)*.3),bp.y*.92,bp.z)*vec3(17.0); float d1=9.0; vec3 gi=floor(g); for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)for(int k=-1;k<=1;k++){vec3 c=gi+vec3(float(i),float(j),float(k)); vec3 p=c+.2+.6*vec3(h31(c+.5),h31(c+7.7),h31(c+3.3)); d1=min(d1,length(g-p));} float wob=(n3(bp*70.0)-.5)*.16; float sm=max(smoothstep(.34,.28,bp.y),smoothstep(.44,.5,bp.z)); float ring=mix(smoothstep(.56,.50,d1+wob)*smoothstep(.26,.33,d1+wob*1.5),smoothstep(.40,.34,d1),sm); diffuseColor.rgb=mix(mix(diffuseColor.rgb,vec3(.33,.13,.035),(1.0-sm)*smoothstep(.36,.26,d1)*.8),vec3(.012,.008,.006),ring*step(bp.z,.76));',
};
function beastMaterial(sp, u) {
  const m = figureMaterial(u), base = m.onBeforeCompile; m.customProgramCacheKey = () => 'beast-' + (PAT[sp] ? sp : 'plain');
  m.onBeforeCompile = (sh) => { base(sh); if (PAT[sp]) sh.fragmentShader = sh.fragmentShader.replace('vec3 bp = vBP;', `vec3 bp = vBP; if (isT(4.0)) { ${PAT[sp]} }`); }; return m;
}
const SH = 14;
/** 皮毛壳层材质：同一网格实例化 SH 层，沿法线外推并按发丝噪声剔除 */
function furMaterial(sp, u, len, freq, droop) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 }); m.customProgramCacheKey = () => `fur-${sp in PAT ? sp : 'p'}`;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, { uLen: { value: len }, uFreq: { value: freq }, uDroop: { value: droop } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uLen,uDroop; varying float vS; varying vec3 vBP; varying float vAO;')
      .replace('#include <begin_vertex>', `vS=(float(gl_InstanceID)+1.0)/${SH}.0; vBP=position; vAO=color.a; float fl=uLen*smoothstep(.06,.30,position.y); vec3 transformed=position+normal*fl*vS+vec3(0.0,-uDroop,-uDroop*.5)*vS*vS*fl;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vS; varying vec3 vBP; varying float vAO; uniform float uFreq,uBlood,uDirt,uFlash,uSeed; ${NOISE}`)
      .replace('#include <color_fragment>', `vec3 bp=vBP; vec3 q=bp*uFreq+n3(bp*26.0)*vec3(5.0,1.5,5.0)*vS; vec3 ci=floor(q), cf=fract(q)-.5; float r=h31(ci); if (r < vS*.92+.04 || length(cf.xz)>.62-.42*vS) discard;
        diffuseColor.rgb*=vColor.rgb; { ${PAT[sp] || ''} } diffuseColor.rgb*=mix(.60,1.12,vS)*(.90+.20*r)*mix(.45,1.0,vAO);
        float g=f3(bp*vec3(9.0,6.0,9.0)+uSeed*3.0); float gg=smoothstep(1.02-uBlood*.40,1.10-uBlood*.40,g+f3(vec3(bp.x*34.0,bp.y*5.0,bp.z*34.0)+uSeed)*.42)*step(.01,uBlood); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.14,.008,.006),gg*.85);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.35,.22),clamp(uDirt*smoothstep(.6,.0,bp.y)*.6,0.0,.6));`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=mix(.4,1.25,vS); float fr_=pow(1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0),3.0); reflectedLight.indirectDiffuse+=diffuseColor.rgb*fr_*.5; totalEmissiveRadiance+=vec3(1.0,.72,.5)*uFlash*.2;');
  };
  return m;
}
const geo = (p) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.N, 3)); g.setAttribute('color', new THREE.BufferAttribute(p.C.slice(), 4)); g.setAttribute('skinIndex', new THREE.BufferAttribute(p.SI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(p.SW, 4)); g.setIndex(new THREE.BufferAttribute(p.I, 1)); return g; };
const EYE = (sp) => { const D = DEFS[sp], h = D.head, k = sp === 'tiger' ? 1.04 : sp === 'leopard' ? 0.78 : 1; return sp === 'bear' ? [0.052, h[1] + 0.012, h[2] + 0.142, 0.0115] : sp === 'bull' ? [0.112, h[1] + 0.005, h[2] + 0.085, 0.020] : sp === 'horse' ? [0.072, h[1] - 0.035, h[2] + 0.075, 0.021] : [0.046 * k, h[1] + 0.014 * k, h[2] + 0.128 * k, 0.0135 * k]; };
const gc = new Map();
function beastGeometry(sp, coat) {
  const key = sp + (coat ?? ''); if (gc.has(key)) return gc.get(key);
  const strip = (g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); return g; }, put = (g, b, m) => rigid(dress(strip(g), m), IX[b]);
  const D = DEFS[sp], hide = dress(geo(PK[sp]), { color: coat ?? 0xffffff, rough: 0.78, type: T.HAIR, sq: true }), list = [hide]; const [ex, ey, ez, er] = EYE(sp), k = BEASTS[sp].k;
  for (const s of [-1, 1]) { const dir = new V3(s * 0.75, 0.15, 0.65).normalize(), o = new V3(s * (ex - er * 0.55), ey, ez - er * 0.35); list.push(put(new THREE.SphereGeometry(er, 14, 10).translate(o.x, o.y, o.z), 'head', { color: BEASTS[sp].kind === 'cat' ? 0xc98a1e : 0x2a1a0e, rough: 0.08, type: T.EYE })); list.push(put(new THREE.SphereGeometry(er * 0.55, 10, 8).translate(o.x + dir.x * er * 0.52, o.y + dir.y * er * 0.52, o.z + dir.z * er * 0.52), 'head', { color: 0x040302, rough: 0.05, type: T.EYE })); }
  if (sp === 'bull') for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([[0.08, 0.10, -0.01], [0.22, 0.14, 0.0], [0.33, 0.20, 0.06], [0.34, 0.32, 0.14], [0.30, 0.42, 0.18]].map(([x, y, z]) => new V3(s * x, D.head[1] + y, D.head[2] + z))), g = new THREE.TubeGeometry(c, 20, 1, 9), p = g.attributes.position; for (let i = 0; i <= 20; i++) { const q = c.getPoint(i / 20), r = 0.042 * Math.pow(1 - i / 20, 0.6) + 0.002; for (let j = 0; j <= 9; j++) { const a = i * 10 + j; p.setXYZ(a, q.x + (p.getX(a) - q.x) * r, q.y + (p.getY(a) - q.y) * r, q.z + (p.getZ(a) - q.z) * r); } } list.push(put(g, 'head', { color: 0xb8a57c, rough: 0.35, type: T.LEATHER })); }
  if (BEASTS[sp].kind === 'cat' || sp === 'bear') { // 獠牙与利爪
    const h = D.head, b = sp === 'bear', z = h[2] + (b ? 0.285 : 0.195 * k), y = h[1] - (b ? 0.085 : 0.075 * k), q = b ? 1.1 : k, tm = { color: 0xe8ddc0, rough: 0.25, type: T.LEATHER };
    for (const s of [-1, 1]) { list.push(put(new THREE.ConeGeometry(0.0085 * q, 0.048 * q, 7).rotateX(Math.PI).translate(s * 0.028 * q, y - 0.012 * q, z), 'head', tm), put(new THREE.ConeGeometry(0.007 * q, 0.036 * q, 7).translate(s * 0.021 * q, y - 0.024 * q, z - 0.006), 'jaw', tm)); }
    for (const [n, t] of [['fPL', D.fT], ['fPR', D.fT], ['hPL', D.hT], ['hPR', D.hT]]) for (const o of [-0.036, -0.013, 0.012, 0.034]) { const s = n.endsWith('L') ? 1 : -1, w = b ? 1.9 : k; list.push(put(new THREE.ConeGeometry(0.0055 * w, 0.030 * w, 5).rotateX(1.95).translate(s * t[0] + o * w * s, 0.020 * w, t[2] + (b ? 0.122 : 0.090 * w)), n, { color: 0x2a221a, rough: 0.35, type: T.LEATHER })); }
  }
  if (sp === 'horse') { const pos = [], col = []; const put3 = (a, b, dir, len, w, c) => { const s = v().crossVectors(dir, new V3(0.3, 1, 0.2)).normalize().multiplyScalar(w), m1 = a.clone().addScaledVector(dir, len * 0.5), e = a.clone().addScaledVector(dir, len).add(new V3(0, -len * 0.25, -len * 0.1)); for (const p of [a.clone().sub(s), a.clone().add(s), m1.clone().add(s), a.clone().sub(s), m1.clone().add(s), m1.clone().sub(s), m1.clone().sub(s), m1.clone().add(s), e, a.clone().add(s), a.clone().sub(s), m1.clone().add(s), m1.clone().add(s), a.clone().sub(s), m1.clone().sub(s), m1.clone().add(s), m1.clone().sub(s), e]) { pos.push(p.x, p.y, p.z); col.push(c, c * 0.8, c * 0.7, 1); } };
    const seg = (n, A, B, off, bone, dirF, len, sp1) => { pos.length = col.length = 0; for (let i = 0; i < n; i++) { const t = Math.random(), a = new V3(...A).lerp(new V3(...B), t).add(new V3((Math.random() - 0.5) * sp1, 0, 0)).add(off); put3(a, null, dirF(t), len * (0.7 + Math.random() * 0.5), 0.006, 0.05 + Math.random() * 0.05); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, 0.3, 0.8, -0.3); list.push(rigid(dress(g, { rough: 0.6, type: T.HAIR }), IX[bone])); };
    seg(420, D.neck, D.head, new V3(0, 0.10, -0.12), 'neck', () => new V3(0.8 * Math.random() + 0.1, -0.2 - Math.random() * 0.7, -0.4).normalize(), 0.24, 0.02); seg(90, D.head, D.head, new V3(0, 0.10, 0.02), 'head', () => new V3((Math.random() - 0.5) * 0.4, -0.5, 0.9).normalize(), 0.20, 0.05); for (const [b, A, B] of [['t1', D.t1, D.t2], ['t2', D.t2, D.t3], ['t3', D.t3, D.tE]]) seg(200, A, B, new V3(0, 0, -0.02), b, () => new V3((Math.random() - 0.5) * 0.25, -1, -0.18).normalize(), b === 't3' ? 0.5 : 0.42, 0.05); }
  if (sp === 'lion') list.push(dress(geo(PK.mane), { rough: 0.9, type: T.HAIR, sq: true }));
  const r = { body: fuse(list), fur: null, mane: null };
  const shells = (g, n) => { const i = new THREE.InstancedBufferGeometry(); for (const a of ['position', 'normal', 'color', 'skinIndex', 'skinWeight']) i.setAttribute(a, g.attributes[a]); i.setIndex(g.index); i.instanceCount = n; return i; };
  r.fur = shells(hide, SH); if (sp === 'lion') r.mane = shells(dress(geo(PK.mane), { sq: true }), SH); gc.set(key, r); return r;
}
// ---------- 动作：通道 y 身高, z 前移, p 身体俯仰, r 翻滚, sp/sy 脊柱弯曲/侧弯, n/ny 颈, h/hy 头, j 张口, fl/fr 前爪[y,z] 偏移 ----------
const C0 = { y: 0, z: 0, p: 0, r: 0, sp: 0, sy: 0, n: 0, ny: 0, h: 0, j: 0, fly: 0, flz: 0, fry: 0, frz: 0, hy: 0, hz: 0, fold: 0 };
export const BMOVES = {
  pounce: { d: 1.35, can: 1.1, k: [[0.42, { y: -0.30, z: -0.12, p: 0.10, sp: 0.15, n: 0.30, h: -0.35, j: 0.15 }, 's'], [0.62, { y: 0.35, z: 0.1, p: -0.42, sp: -0.15, n: -0.15, h: 0.1, j: 0.7, fly: 0.75, flz: 0.50, fry: 0.70, frz: 0.45, hy: 0.25, hz: -0.35 }, 'i'], [0.84, { y: 0.20, z: 0.1, p: 0.10, sp: 0.1, n: 0.1, h: 0, j: 0.6, fly: 0.30, flz: 0.45, fry: 0.28, frz: 0.40, hy: 0.40, hz: -0.25 }, 'l'], [0.98, { y: -0.16, p: 0.12, sp: 0.2, j: 0.3 }, 'o'], [1.35, {}, 's']], hits: [{ a: 0.60, b: 0.94, dmg: 1.25, reach: 1.35, arc: 0.7, kb: 7, kind: 'pounce', guard: 2.2 }], mv: [[0.46, 0.92, 5.2]] },
  swipe: { d: 0.85, can: 0.62, k: [[0.24, { y: -0.08, z: -0.05, p: -0.10, sy: 0.22, n: -0.1, j: 0.5, fry: 0.62, frz: 0.12 }, 's'], [0.38, { y: -0.05, z: 0.16, p: 0.02, sy: -0.30, ny: -0.2, j: 0.65, fry: 0.42, frz: 0.62 }, 'i'], [0.50, { z: 0.12, sy: -0.25, j: 0.4, fry: 0.12, frz: 0.42 }, 'o'], [0.85, {}, 's']], hits: [{ a: 0.30, b: 0.45, dmg: 0.85, reach: 1.25, arc: 1.0, kb: 2.5, kind: 'claw' }], mv: [[0.18, 0.40, 0.8]] },
  swipeL: { d: 0.80, can: 0.6, k: [[0.20, { y: -0.08, z: -0.05, p: -0.10, sy: -0.22, n: -0.1, j: 0.5, fly: 0.62, flz: 0.12 }, 's'], [0.34, { y: -0.05, z: 0.16, p: 0.02, sy: 0.30, ny: 0.2, j: 0.65, fly: 0.42, flz: 0.62 }, 'i'], [0.46, { z: 0.12, sy: 0.25, j: 0.4, fly: 0.12, flz: 0.42 }, 'o'], [0.80, {}, 's']], hits: [{ a: 0.26, b: 0.42, dmg: 0.85, reach: 1.25, arc: 1.0, kb: 2.5, kind: 'claw' }], mv: [[0.14, 0.36, 0.8]] },
  bite: { d: 0.78, can: 0.55, k: [[0.22, { y: -0.12, z: -0.15, n: -0.25, h: 0.1, j: 0.85 }, 's'], [0.34, { y: -0.06, z: 0.22, n: 0.28, h: -0.25, j: 0.7 }, 'i'], [0.42, { y: -0.06, z: 0.20, n: 0.28, ny: 0.2, h: -0.2, j: 0.0 }, 'i'], [0.78, {}, 's']], hits: [{ a: 0.28, b: 0.42, dmg: 1.0, reach: 1.05, arc: 0.6, kb: 2, kind: 'bite' }], mv: [[0.18, 0.36, 0.9]] },
  roar: { d: 1.9, can: 1.7, roar: true, k: [[0.35, { p: -0.04, n: -0.20, h: -0.35, j: 0.6 }, 's'], [0.7, { p: -0.06, n: -0.28, h: -0.50, j: 1.0 }, 's'], [1.4, { p: -0.06, n: -0.22, h: -0.42, j: 0.95 }, 'l'], [1.9, {}, 's']] },
  maul: { d: 2.0, can: 1.8, k: [[0.50, { y: 0.48, z: -0.35, p: -1.05, sp: -0.12, n: 0.55, h: 0.35, j: 0.5, fly: 1.25, flz: 0.05, fry: 1.25, frz: 0.05 }, 's'], [0.78, { y: 0.46, z: -0.25, p: -0.95, sy: 0.3, n: 0.5, h: 0.3, j: 0.9, fly: 1.35, flz: 0.10, fry: 1.55, frz: -0.05 }, 's'], [0.92, { y: 0.40, z: -0.05, p: -0.80, sy: -0.35, n: 0.4, h: 0.25, j: 0.9, fly: 1.3, flz: 0.1, fry: 0.95, frz: 0.60 }, 'i'], [1.20, { y: 0.42, z: -0.12, p: -0.88, sy: -0.3, n: 0.45, h: 0.3, j: 0.8, fly: 1.55, flz: 0, fry: 1.1, frz: 0.35 }, 's'], [1.34, { y: 0.28, z: 0.05, p: -0.60, sy: 0.35, n: 0.4, h: 0.2, j: 0.9, fly: 0.65, flz: 0.62, fry: 0.9, frz: 0.3 }, 'i'], [1.55, { y: -0.08, z: 0.05, p: 0.05, j: 0.4 }, 's'], [2.0, {}, 's']], hits: [{ a: 0.82, b: 0.98, dmg: 1.0, reach: 1.5, arc: 1.1, kb: 4, kind: 'claw', guard: 2.2 }, { a: 1.24, b: 1.42, dmg: 1.2, reach: 1.6, arc: 1.1, kb: 7, kind: 'claw', guard: 2.6 }], mv: [[0.70, 1.40, 1.3]] },
  gore: { d: 0.95, can: 0.75, k: [[0.26, { y: -0.10, z: -0.10, p: 0.08, n: 0.55, h: 0.45 }, 's'], [0.40, { y: -0.04, z: 0.28, p: 0.06, n: 0.35, h: 0.30 }, 'i'], [0.52, { y: 0.06, z: 0.20, p: -0.10, n: -0.40, h: -0.35, ny: 0.2 }, 'i'], [0.95, {}, 's']], hits: [{ a: 0.32, b: 0.55, dmg: 1.1, reach: 1.45, arc: 0.7, kb: 8, kind: 'gore', guard: 2.6 }], mv: [[0.22, 0.46, 1.4]] },
  paw: { d: 1.1, can: 1.0, paw: true, k: [[0.2, { n: 0.45, h: 0.35, fry: 0.25, frz: 0.15 }, 's'], [0.4, { n: 0.5, h: 0.4, fry: 0.02, frz: -0.35 }, 'i'], [0.65, { n: 0.45, h: 0.35, fry: 0.25, frz: 0.15 }, 's'], [0.85, { n: 0.5, h: 0.4, fry: 0.02, frz: -0.35 }, 'i'], [1.1, { n: 0.4, h: 0.35 }, 's']] },
  hit: { d: 0.45, can: 0.36, k: [[0.08, { y: -0.10, z: -0.10, sy: 0.25, n: -0.2, ny: 0.3, h: 0.1, j: 0.6 }, 'o'], [0.45, {}, 's']] },
  stun: { d: 1.6, can: 1.5, k: [[0.15, { y: -0.18, z: -0.2, n: 0.4, ny: 0.4, h: 0.2, j: 0.3 }, 'o'], [0.8, { y: -0.14, z: -0.1, n: 0.45, ny: -0.35, h: 0.25, j: 0.3 }, 's'], [1.6, {}, 's']] },
  death: { d: 1.3, hold: true, k: [[0.30, { y: -0.35, z: 0.05, p: 0.12, sy: 0.2, n: 0.3, j: 0.6, fold: 0.5 }, 's'], [0.85, { y: -0.62, r: 1.35, sy: 0.15, n: 0.15, j: 0.4, fold: 0.75 }, 'i'], [1.3, { y: -0.66, r: 1.50, sy: 0.12, n: 0.25, h: -0.1, j: 0.25, fold: 0.6 }, 'o']] },
  rear: { d: 1.6, can: 1.5, k: [[0.45, { y: 0.50, z: -0.25, p: -0.85, n: 0.2, h: 0.2, j: 0.4, fly: 1.25, flz: 0.25, fry: 1.35, frz: 0.1 }, 's'], [0.85, { y: 0.50, z: -0.25, p: -0.88, n: 0.15, h: 0.2, j: 0.4, fly: 1.35, flz: 0.1, fry: 1.2, frz: 0.3 }, 's'], [1.2, { y: -0.05, p: 0.02 }, 'i'], [1.6, {}, 's']], hits: [{ a: 0.9, b: 1.15, dmg: 1.2, reach: 1.7, arc: 0.6, kb: 7, kind: 'gore', guard: 2.6 }] },
};
const EZ = { i: (t) => t * t, o: (t) => 1 - (1 - t) * (1 - t), s: (t) => t * t * (3 - 2 * t), l: (t) => t };
const qx = new Q4(), qy = new Q4(), q1 = new Q4(), e1 = new THREE.Euler(0, 0, 0, 'YXZ'), a1 = v(), a2 = v(), a3 = v();
const LEGS = [['fUL', 'fLL', 'fPL', 'fT', 1, 0], ['fUR', 'fLR', 'fPR', 'fT', -1, 0], ['hUL', 'hLL', 'hPL', 'hT', 1, 1], ['hUR', 'hLR', 'hPR', 'hT', -1, 1]];

export class Beast {
  constructor(sp, o = {}) {
    this.sp = sp; this.def = BEASTS[sp]; this.D = DEFS[sp]; this.root = new THREE.Group(); this.root.name = 'beast:' + sp; this.rest = beastJoints(sp);
    this.bones = []; this.J = {}; for (const n of BNAMES) { const b = new THREE.Bone(); b.name = n; this.J[n] = b; this.bones.push(b); const p = BPAR[n], r = this.rest[n], q = p ? this.rest[p] : [0, 0, 0]; b.position.set(r[0] - q[0], r[1] - q[1], r[2] - q[2]); (p ? this.J[p] : this.root).add(b); }
    this.skel = new THREE.Skeleton(this.bones, BNAMES.map((n) => new THREE.Matrix4().makeTranslation(...this.rest[n].map((x) => -x))));
    this.u = figureUniforms(); this.u.uDirt.value = 0.3; const G = beastGeometry(sp, o.coat), I = new THREE.Matrix4(), bs = new THREE.Sphere(new V3(0, 1, 0), 2.4), add = (g, m, cast) => { const s = new THREE.SkinnedMesh(g, m); s.bind(this.skel, I); s.boundingSphere = bs; s.castShadow = cast; s.receiveShadow = true; this.root.add(s); return s; };
    this.mat = beastMaterial(sp, this.u); this.mesh = add(G.body, this.mat, true); this.furs = [];
    if (o.fur !== false) { const rich = { bear: 420, horse: 900 }[sp] || 620; this.furs.push(add(G.fur, furMaterial(sp, this.u, this.def.fur, rich, 0.35), false)); if (G.mane) this.furs.push(add(G.mane, furMaterial('lion', this.u, this.def.mane, 170, 0.7), false)); }
    if (o.scale) this.root.scale.setScalar(o.scale); this.scale = o.scale || 1;
    this.ph = Math.random(); this.t = Math.random() * 9; this.c = { ...C0 }; this.s = { ...C0 }; this.tg = { ...C0 }; this.blend = 1; this.blendT = 0.1; this.move = null; this.mt = 0; this.vel = v(); this.turn = 0; this.headYaw = 0; this.look3 = null; this.crouch = 0; this.low = 0; this.pos = {}; this.quat = {}; for (const n of BNAMES) { this.pos[n] = v(); this.quat[n] = new Q4(); }
    this.jx = 0; this.jv = 0; this.name = null; this.onStep = null; this.lastStep = 0; this.speedK = 0;
  }
  play(n, { fade = 0.1, speed = 1 } = {}) { Object.assign(this.s, this.c); this.blend = 0; this.blendT = fade; this.move = BMOVES[n]; this.name = n; this.mt = 0; this.speed = speed; return this.move; }
  stop() { if (this.move) { Object.assign(this.s, this.c); this.blend = 0; this.blendT = 0.2; this.move = null; this.name = null; } }
  get busy() { return !!this.move; }
  jolt(x) { this.jv += x; }
  update(dt, vel = null) {
    this.t += dt; if (vel) this.vel.copy(vel); else this.vel.set(0, 0, 0);
    const T0 = this.tg, k = this.def.k; for (const c in C0) T0[c] = 0;
    if (this.move) {
      this.mt += dt * this.speed; const m = this.move;
      if (this.mt >= m.d && !m.hold) { this.stop(); } else { let i = 0; while (i < m.k.length - 1 && this.mt > m.k[i][0]) i++; const A = i ? m.k[i - 1] : [0, {}], B = m.k[i], t = clamp((this.mt - A[0]) / (B[0] - A[0]), 0, 1), e = EZ[B[2]](t); for (const c in C0) T0[c] = lerp(A[1][c] || 0, B[1][c] || 0, e); }
    }
    const fwd = a1.set(0, 0, 1).applyQuaternion(this.root.quaternion).dot(this.vel) / this.scale, sp = Math.abs(fwd); this.speedK += (sp - this.speedK) * Math.min(1, dt * 8); const S = this.speedK, idle = 1 - ss(0.1, 0.8, S), gal = ss(this.def.run * 0.35, this.def.run * 0.6, S);
    if (!this.move?.hold) { const b = Math.sin(this.t * 2.0); T0.y += b * 0.008 - this.crouch * 0.20 * k; T0.n += this.crouch * 0.25 + this.low * 0.55 + Math.sin(this.t * 1.1) * 0.03 * idle; T0.h += -this.crouch * 0.25 + this.low * 0.45; T0.j += 0.05 + 0.04 * b + gal * 0.2 * (this.def.kind !== 'horse' ? 1 : 0.4); }
    if (this.ext) { const q = this.ext.rear || 0, w = this.ext.roar || 0; T0.p -= q; T0.y += q * 0.5; T0.n += q * 0.5 - w * 0.25; T0.h += q * 0.3 - w * 0.4; T0.j += w; T0.fly += q * 1.25; T0.fry += q * 1.3; }
    if (this.blend < 1) { this.blend = Math.min(1, this.blend + dt / this.blendT); const e = EZ.s(this.blend); for (const c in C0) this.c[c] = lerp(this.s[c], T0[c], e); } else Object.assign(this.c, T0);
    this.jv += (-150 * this.jx - 14 * this.jv) * dt; this.jx += this.jv * dt;
    // 步态
    const cat = this.def.kind === 'cat', stride = (lerp(1.05, 3.4, gal) + S * 0.10) * k, dutyF = lerp(0.62, 0.30, gal); this.ph = (this.ph + (fwd / stride) * dt) % 1; if (this.ph < 0) this.ph += 1; const amp = ss(0.05, 0.7, S);
    const OFF = [0.25, 0.75, 0.0, 0.5], OFG = [0.52, 0.62, 0.0, 0.12];
    const P = this.pos, Q = this.quat, R = this.rest, c = this.c, gc_ = Math.cos((this.ph - 0.1) * Math.PI * 2), gs = Math.sin((this.ph - 0.1) * Math.PI * 2);
    P.pelvis.set(R.pelvis[0], R.pelvis[1] + c.y * (R.pelvis[1] / 0.93) * 1 + amp * (gal * gc_ * 0.05 + (1 - gal) * Math.cos(this.ph * Math.PI * 4) * 0.012) * k, R.pelvis[2] + c.z * k); Q.pelvis.setFromEuler(e1.set(c.p + gal * amp * gs * 0.13, this.turn * 0.2 + this.jx * 0.2, c.r));
    if (c.r) { P.pelvis.x += Math.sin(c.r) * 0.25; }
    if (c.p < -0.3) { const w = ss(-0.3, -0.9, c.p); P.pelvis.y -= w * 0.52 * R.pelvis[1] * 0.9 * 0.42; }
    const child = (n, ex, ey, ez = 0) => { const p = BPAR[n]; P[n].set(R[n][0] - R[p][0], R[n][1] - R[p][1], R[n][2] - R[p][2]).applyQuaternion(Q[p]).add(P[p]); Q[n].copy(Q[p]).multiply(q1.setFromEuler(e1.set(ex, ey, ez))); };
    const gsp = gal * amp * gc_ * (cat ? 0.20 : 0.07), wsy = (1 - gal) * amp * Math.sin(this.ph * Math.PI * 2) * 0.05; child('spine', c.sp * 0.5 - gsp, c.sy * 0.5 + this.turn * 0.35 + wsy); child('chest', c.sp * 0.5 - gsp, c.sy * 0.5 + this.turn * 0.35 - wsy * 2);
    let ly = 0; if (this.look3 && !this.move?.hold) { a1.copy(this.look3).sub(this.root.position); const y = Math.atan2(a1.x, a1.z) - this.root.rotation.y; ly = clamp(Math.atan2(Math.sin(y), Math.cos(y)), -0.8, 0.8); } this.headYaw += (ly - this.headYaw) * Math.min(1, dt * 6);
    child('neck', c.n + gsp * 1.2 - gal * 0.05 + this.jx * 0.3, c.ny + this.headYaw * 0.5 + this.turn * 0.2 + this.jx * 0.5); child('head', c.h - gal * amp * 0.12, this.headYaw * 0.45 + c.ny * 0.4); child('jaw', c.j * (this.def.kind === 'horse' ? 0.3 : 0.62), 0);
    const tw = Math.sin(this.t * 1.7), up = gal * amp; child('t1', -0.25 * idle + up * 0.95 - c.r * 0.1, tw * 0.25 + wsy * 3); child('t2', 0.1 + up * 0.25 + Math.sin(this.t * 1.7 - 0.8) * 0.12, Math.sin(this.t * 1.7 - 0.8) * 0.3); child('t3', 0.15 + Math.sin(this.t * 1.7 - 1.6) * 0.18, Math.sin(this.t * 1.7 - 1.6) * 0.4);
    // 腿
    LEGS.forEach(([U, L, F, tk, side, hind], i) => {
      const D = this.D, par = hind ? 'pelvis' : 'chest', rt = D[tk], fk = lerp(OFF[i], OFG[i], gal), ph = (this.ph + fk) % 1, sw = ph > dutyF, st = sw ? (ph - dutyF) / (1 - dutyF) : ph / dutyF, half = (stride * dutyF) / 2;
      P[U].set(R[U][0] - R[par][0], R[U][1] - R[par][1], R[U][2] - R[par][2]).applyQuaternion(Q[par]).add(P[par]);
      const e = st * st * (3 - 2 * st); let fz = sw ? lerp(-half, half, e) : lerp(half, -half, st), fy = sw ? Math.sin(Math.PI * st) * lerp(0.10, 0.26, gal) * k * (hind ? 1 : 1.1) : 0; fz *= amp * Math.sign(fwd || 1); fy *= amp;
      const ox = hind ? 0 : side > 0 ? c.fly : c.fry, oz = hind ? c.hz : side > 0 ? c.flz : c.frz, oy = hind ? c.hy : ox, toe = a2.set(side * rt[0], rt[1] + fy + oy * k, rt[2] + fz + oz * k + (hind ? 0 : 0)).clone();
      if (c.r > 0.01 || c.fold > 0.01) { const w = ss(0.0, 0.9, c.r), g = a3.set(side * rt[0], rt[1], rt[2]).sub(a1.set(...R[U])).multiplyScalar(1 - c.fold * 0.25).applyQuaternion(Q[par]).add(P[U]).clone(); g.y = Math.max(g.y, 0.05); toe.lerp(g, Math.max(w, 0)); }
      // 跗/腕：脚掌段方向，摆动时折叠
      const pr = a1.set(...D[hind ? 'hP' : 'fP']).sub(a3.set(...rt)).clone(), fold = (sw ? Math.sin(Math.PI * Math.min(1, st * 1.15)) : 0) * amp * lerp(0.7, 1.25, gal) * (hind ? 0.8 : 1) + clamp(oy, 0, 1) * (hind ? 0.2 : 0.35), pd = sw || !amp ? 0 : ss(0.55, 1, st) * amp * 0.5; pr.x *= side; pr.applyAxisAngle(a3.set(1, 0, 0), (hind ? 1 : -1) * 0 - fold * (hind ? -0.9 : -1.1) + pd * 0.9); if (c.r) pr.applyQuaternion(q1.setFromAxisAngle(a3.set(0, 0, 1), c.r));
      const hock = toe.clone().add(pr), l1 = len(D[hind ? 'hU' : 'fU'], D[hind ? 'hL' : 'fL']), l2 = len(D[hind ? 'hL' : 'fL'], D[hind ? 'hP' : 'fP']);
      const d = hock.clone().sub(P[U]); let dl = d.length(); const mx = l1 + l2 - 0.004; if (dl > mx) { hock.copy(P[U]).addScaledVector(d, mx / dl); dl = mx; } d.normalize(); dl = Math.max(dl, Math.abs(l1 - l2) + 0.02);
      const x = (l1 * l1 - l2 * l2 + dl * dl) / (2 * dl), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), pole = a3.set(side * 0.12, 0, hind ? 1 : -1).applyQuaternion(Q[par]).addScaledVector(d, 0); pole.addScaledVector(d, -pole.dot(d)).normalize(); const kn = P[U].clone().addScaledVector(d, x).addScaledVector(pole, h);
      const aim = (n, from, A, B) => { a1.set(...B).sub(a3.set(...A)); a1.x *= side; a1.normalize(); a2.copy(from).normalize(); Q[n].setFromUnitVectors(a1, a2); };
      P[L].copy(kn); P[F].copy(hock); aim(U, kn.clone().sub(P[U]), D[hind ? 'hU' : 'fU'], D[hind ? 'hL' : 'fL']); aim(L, hock.clone().sub(kn), D[hind ? 'hL' : 'fL'], D[hind ? 'hP' : 'fP']); aim(F, toe.clone().sub(hock), D[hind ? 'hP' : 'fP'], rt);
    });
    this.J.pelvis.position.copy(P.pelvis); this.J.pelvis.quaternion.copy(Q.pelvis);
    for (const n of BNAMES) { const p = BPAR[n]; if (!p) continue; this.J[n].quaternion.copy(qx.copy(Q[p]).invert().multiply(Q[n])); if (/^[fh][LP]/.test(n)) this.J[n].position.copy(P[n]).sub(P[p]).applyQuaternion(qy.copy(Q[p]).invert()); }
    this.u.uFlash.value *= Math.exp(-dt * 11); const beat = Math.floor(this.ph * (gal > 0.5 ? 2 : 4)); if (beat !== this.lastStep && S > 0.4) { this.lastStep = beat; this.onStep?.(S); }
  }
  mouth(out) { return this.J.head.localToWorld(out.set(0, -0.05, (this.D.nose[2] - this.D.head[2]) * 0.8)); }
  dispose() { this.root.removeFromParent(); this.mat.dispose(); this.furs.forEach((f) => f.material.dispose()); this.skel.dispose(); }
}
const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
