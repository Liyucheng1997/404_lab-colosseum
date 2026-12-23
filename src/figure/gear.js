// 武器与盾牌（运行时参数化建模）。武器坐标：握把中心在原点，+Y 指向尖端，X 为刃口方向；盾牌：+Z 朝外，+Y 向上，握把在原点。
import * as THREE from 'three';
import { dress, fuse, T } from './material.js';
const STEEL = { color: 0xb8bcc2, metal: 1, rough: 0.24, type: T.METAL }, IRON = { color: 0x6d6a66, metal: 1, rough: 0.45, type: T.METAL }, BRONZE = { color: 0xc0904c, metal: 1, rough: 0.30, type: T.METAL }, GOLD = { color: 0xe2ac48, metal: 1, rough: 0.22, type: T.METAL };
const WOOD = { color: 0x7d5632, rough: 0.62, type: T.WOOD }, BONE = { color: 0xe4d8bb, rough: 0.4, type: T.LEATHER }, LEATHER = { color: 0x4a2c18, rough: 0.6, type: T.LEATHER }, ROPE = { color: 0x9a8258, rough: 0.95, type: T.CLOTH };
const lathe = (pts, seg = 16) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y)), seg);
const rod = (a, b, r, r2 = r, seg = 10) => new THREE.CylinderGeometry(r2, r, b - a, seg).translate(0, (a + b) / 2, 0);
/** 刀身：st = [[y, 半宽, x 偏移, 半厚], ...] 菱形截面 */
function blade(st, fuller = false) {
  const pos = [], idx = [], ring = (s) => { const [y, w, x = 0, t = 0.004] = s; const k = fuller ? 0.55 : 1; return fuller ? [[x - w, y, 0], [x - w * 0.4, y, t], [x, y, t * k], [x + w * 0.4, y, t], [x + w, y, 0], [x + w * 0.4, y, -t], [x, y, -t * k], [x - w * 0.4, y, -t]] : [[x - w, y, 0], [x, y, t], [x + w, y, 0], [x, y, -t]]; };
  const n = fuller ? 8 : 4;
  for (let i = 0; i < st.length - 1; i++) { const A = ring(st[i]), B = ring(st[i + 1]); for (let j = 0; j < n; j++) { const k = (j + 1) % n, o = pos.length / 3; pos.push(...A[j], ...A[k], ...B[k], ...B[j]); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const hilt = (guardW = 0.045, L = 0.105) => [
  dress(new THREE.BoxGeometry(guardW * 2, 0.022, 0.05, 1, 1, 1).translate(0, L / 2 + 0.008, 0), BRONZE), dress(new THREE.SphereGeometry(guardW * 0.95, 14, 8, 0, 6.3, 0, 1.57).scale(1, 0.55, 0.62).rotateX(Math.PI).translate(0, L / 2, 0), WOOD),
  dress(lathe([[0.012, -L / 2], [0.017, -L * 0.3], [0.014, -L * 0.12], [0.0175, L * 0.05], [0.0145, L * 0.22], [0.016, L / 2]], 12), BONE), dress(new THREE.SphereGeometry(0.029, 14, 10).scale(1, 0.82, 0.86).translate(0, -L / 2 - 0.018, 0), WOOD), dress(new THREE.SphereGeometry(0.009, 8, 6).translate(0, -L / 2 - 0.045, 0), BRONZE)];
const B = {
  gladius: (L = 0.56, g = STEEL) => fuse([...hilt(), dress(blade([[0.07, 0.026, 0, 0.005], [0.07 + L * 0.35, 0.0235, 0, 0.005], [0.07 + L * 0.75, 0.026, 0, 0.0045], [0.07 + L * 0.86, 0.022, 0, 0.004], [0.07 + L, 0.0006, 0, 0.001]], false), g)], false),
  pugio: () => fuse([...hilt(0.034, 0.09), dress(blade([[0.06, 0.020, 0, 0.004], [0.14, 0.017, 0, 0.004], [0.20, 0.021, 0, 0.004], [0.30, 0.0006, 0, 0.001]]), STEEL)], false),
  spatha: () => fuse([...hilt(0.05, 0.115), dress(blade([[0.07, 0.027, 0, 0.005], [0.62, 0.024, 0, 0.0045], [0.74, 0.019, 0, 0.004], [0.80, 0.0006, 0, 0.001]], true), STEEL)], false),
  sica: () => { const st = []; for (let i = 0; i <= 14; i++) { const t = i / 14; st.push([0.06 + t * 0.47 - Math.max(0, t - 0.55) * 0.12, 0.024 * (t < 0.85 ? 1 : (1 - t) / 0.15) + 0.0006, 0.30 * Math.pow(Math.max(0, t - 0.32), 1.7), 0.0048]); } return fuse([...hilt(0.04), dress(blade(st), STEEL)], false); },
  hasta: (L = 2.0) => { const a = -L * 0.42, b = L * 0.50; return fuse([dress(rod(a, b, 0.0145, 0.0125), WOOD), dress(blade([[b - 0.02, 0.012, 0, 0.012], [b + 0.05, 0.034, 0, 0.007], [b + 0.12, 0.026, 0, 0.006], [b + 0.28, 0.0006, 0, 0.001]]), STEEL), dress(rod(b - 0.10, b, 0.016, 0.0145), IRON), dress(lathe([[0.0005, a - 0.09], [0.012, a - 0.02], [0.016, a + 0.03]], 8), IRON), dress(rod(-0.09, 0.09, 0.0185), LEATHER)], false); },
  tridens: () => { const a = -0.72, b = 0.82, out = [dress(rod(a, b, 0.0155, 0.0135), WOOD), dress(rod(b - 0.12, b + 0.03, 0.0185), IRON), dress(rod(-0.10, 0.10, 0.0195), LEATHER), dress(rod(-0.55, -0.40, 0.0195), LEATHER)];
    const curve = new THREE.CatmullRomCurve3([[-0.10, 0.17], [-0.098, 0.07], [-0.06, 0.02], [0, 0.0], [0.06, 0.02], [0.098, 0.07], [0.10, 0.17]].map(([x, y]) => new THREE.Vector3(x, b + 0.03 + y, 0))); out.push(dress(new THREE.TubeGeometry(curve, 24, 0.0095, 8), IRON));
    for (const x of [-0.10, 0, 0.10]) { const y = b + (x ? 0.19 : 0.05); out.push(dress(rod(x ? y - 0.02 : b, y + (x ? 0.02 : 0.17), 0.0095).translate(x, 0, 0), IRON), dress(blade([[y + (x ? 0 : 0.15), 0.004, 0, 0.004], [y + (x ? 0.03 : 0.18), 0.020, 0, 0.006], [y + (x ? 0.13 : 0.28), 0.0004, 0, 0.0006]]).translate(x, 0, 0), STEEL)); }
    return fuse(out, false); },
  pilum: () => fuse([dress(rod(-0.6, 0.55, 0.013, 0.014), WOOD), dress(rod(0.5, 1.02, 0.007, 0.005), IRON), dress(blade([[1.0, 0.006, 0, 0.006], [1.03, 0.014, 0, 0.007], [1.12, 0.0005, 0, 0.0005]]), STEEL), dress(rod(0.44, 0.58, 0.019, 0.015), BRONZE)], false),
  virga: () => fuse([dress(rod(-0.45, 0.95, 0.012, 0.009), WOOD)], false),
  rudis: () => fuse([dress(blade([[0.06, 0.026, 0, 0.008], [0.48, 0.026, 0, 0.007], [0.60, 0.001, 0, 0.003]]), { ...WOOD, color: 0xb08a55 }), dress(new THREE.BoxGeometry(0.10, 0.02, 0.05).translate(0, 0.055, 0), { ...WOOD, color: 0x8a6538 }), dress(rod(-0.06, 0.06, 0.016), LEATHER)], false),
  securis: () => { const s = new THREE.Shape(); s.moveTo(0.01, 0.40); s.lineTo(0.09, 0.43); s.quadraticCurveTo(0.19, 0.48, 0.17, 0.60); s.quadraticCurveTo(0.10, 0.53, 0.01, 0.52); const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.005, bevelSegments: 1 }).translate(0, 0, -0.006); g.deleteAttribute('uv'); return fuse([dress(rod(-0.18, 0.56, 0.016, 0.014), WOOD), dress(g, STEEL), dress(rod(-0.1, 0.1, 0.0185), LEATHER)], false); },
};
B.gladiusGold = () => B.gladius(0.60, { ...STEEL, color: 0xd8dade, rough: 0.15 });
const gc = new Map();
export function weaponGeometry(kind) { if (!gc.has(kind)) gc.set(kind, (B[kind] || B.gladius)()); return gc.get(kind); }
export const REACH = { gladius: 0.63, gladiusGold: 0.67, pugio: 0.30, spatha: 0.80, sica: 0.55, hasta: 1.28, tridens: 1.14, pilum: 1.1, virga: 0.9, rudis: 0.6, securis: 0.6 };

// ---------- 盾面彩绘 ----------
function paintShield(kind, base, accent) {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'), h = (n) => '#' + new THREE.Color(n).getHexString();
  g.fillStyle = h(base); g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,230,190'},${Math.random() * 0.05})`; g.fillRect(Math.random() * 1024, Math.random() * 1024, 2 + Math.random() * 60, 1 + Math.random() * 3); }
  g.strokeStyle = g.fillStyle = h(accent); g.lineCap = 'round'; g.lineJoin = 'round';
  const four = (f) => { for (const sx of [1, -1]) for (const sy of [1, -1]) { g.save(); g.translate(512, 512); g.scale(sx, sy); f(); g.restore(); } };
  if (kind === 'scutum') {
    g.lineWidth = 16; g.strokeRect(44, 44, 936, 936); g.lineWidth = 5; g.strokeRect(74, 74, 876, 876);
    four(() => {
      // 展翼：两层翎羽自盾心向角部散开
      for (const [n, r0, r1, w] of [[7, 150, 430, 17], [6, 140, 300, 15]]) for (let i = 0; i < n; i++) { const a = 0.16 + (i / (n - 1)) * 1.02, L = (r1 - r0) * (0.72 + 0.28 * Math.sin((i / (n - 1)) * 2.6)); g.save(); g.rotate(a); g.translate(r0, 0); g.beginPath(); g.moveTo(0, -w * 0.5); g.quadraticCurveTo(L * 0.55, -w * 1.25, L, 0); g.quadraticCurveTo(L * 0.55, w * 1.0, 0, w * 0.5); g.fill(); g.strokeStyle = h(base); g.lineWidth = 4; g.beginPath(); g.moveTo(8, 0); g.lineTo(L * 0.9, 0); g.stroke(); g.strokeStyle = h(accent); g.restore(); }
      g.lineWidth = 13; g.beginPath(); g.moveTo(0, 165); g.lineTo(26, 250); g.lineTo(-2, 262); g.lineTo(22, 372); g.stroke(); g.beginPath(); g.moveTo(22, 420); g.lineTo(0, 366); g.lineTo(46, 366); g.fill();
    });
    g.beginPath(); g.arc(512, 512, 150, 0, 7); g.lineWidth = 12; g.stroke();
  } else if (kind === 'parmula') {
    g.lineWidth = 20; g.strokeRect(50, 50, 924, 924); four(() => { g.lineWidth = 14; g.beginPath(); for (let t = 0; t < 14; t += 0.2) g.lineTo(230 + Math.cos(t) * (150 - t * 10), 230 + Math.sin(t) * (150 - t * 10)); g.stroke(); });
    for (let i = 0; i < 16; i++) { g.save(); g.translate(512, 512); g.rotate((i / 16) * 6.283); g.beginPath(); g.moveTo(-18, 150); g.lineTo(0, 290); g.lineTo(18, 150); g.fill(); g.restore(); }
  } else {
    g.lineWidth = 26; for (const r of [470, 330]) { g.beginPath(); g.arc(512, 512, r, 0, 7); g.stroke(); }
    for (let i = 0; i < 24; i++) { g.save(); g.translate(512, 512); g.rotate((i / 24) * 6.283); g.beginPath(); g.ellipse(0, 400, 18, 48, 0.35, 0, 7); g.fill(); g.restore(); }
    for (let i = 0; i < 8; i++) { g.save(); g.translate(512, 512); g.rotate((i / 8) * 6.283); g.beginPath(); g.moveTo(-40, 130); g.quadraticCurveTo(0, 210, 0, 310); g.quadraticCurveTo(0, 210, 40, 130); g.fill(); g.restore(); }
  }
  for (let i = 0; i < 46; i++) { g.strokeStyle = `rgba(20,10,5,${0.15 + Math.random() * 0.35})`; g.lineWidth = 1 + Math.random() * 4; const x = Math.random() * 1024, y = Math.random() * 1024, a = Math.random() * 3 + 0.4, l = 30 + Math.random() * 150; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** 弧面板：宽 w 高 h，曲率半径 R，厚 th */
function curved(w, h, R, th, round = false, nx = 18, ny = 14) {
  const g = new THREE.BoxGeometry(w, h, th, nx, ny, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i); const z = p.getZ(i); if (round) { const m = Math.max(Math.abs(x) / (w / 2), Math.abs(y) / (h / 2)), l = Math.hypot(x / (w / 2), y / (h / 2)) || 1; x *= m / l; y *= m / l; p.setXYZ(i, x, y, z + (R - (x * x + y * y) / (2 * R)) - R); } else { const a = x / R; p.setXYZ(i, Math.sin(a) * (R + z), y, Math.cos(a) * (R + z) - R); } }
  g.computeVertexNormals(); return g;
}
const rimPath = (w, h, R, round) => { const pts = []; if (round) for (let i = 0; i < 48; i++) { const a = (i / 48) * 6.2832, x = Math.cos(a) * w / 2, y = Math.sin(a) * h / 2; pts.push(new THREE.Vector3(x, y, -(x * x + y * y) / (2 * R))); } else { const P = (x, y) => pts.push(new THREE.Vector3(Math.sin(x / R) * R, y, Math.cos(x / R) * R - R)); for (let i = 0; i <= 10; i++) P(-w / 2 + (w * i) / 10, h / 2); for (let i = 1; i <= 10; i++) P(w / 2, h / 2 - (h * i) / 10); for (let i = 1; i <= 10; i++) P(w / 2 - (w * i) / 10, -h / 2); for (let i = 1; i < 10; i++) P(-w / 2, -h / 2 + (h * i) / 10); } return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.1); };
export const SHIELDS = { scutum: { w: 0.66, h: 1.02, R: 0.46 }, scutumS: { w: 0.60, h: 0.86, R: 0.46 }, parmula: { w: 0.56, h: 0.58, R: 0.75 }, parma: { w: 0.50, h: 0.50, R: 0.42, round: true }, clipeus: { w: 0.72, h: 0.72, R: 0.75, round: true } };
const sc = new Map();
/** 返回 { face: Mesh 几何/贴图, metal: 几何 } */
export function shieldParts(kind, base = 0x8e1f14, accent = 0xe0b050) {
  const key = kind + base + accent; if (sc.has(key)) return sc.get(key);
  const S = SHIELDS[kind], metalFace = kind === 'parma', panel = curved(S.w, S.h, S.R, 0.014, S.round), list = [];
  const rim = new THREE.TubeGeometry(rimPath(S.w, S.h, S.R, S.round), 72, 0.0095, 7, true);
  const M = metalFace ? GOLD : BRONZE; rim.deleteAttribute('uv'); list.push(dress(rim, M));
  const boss = lathe(kind === 'parma' ? [[0.001, 0.045], [0.03, 0.04], [0.05, 0.02], [0.07, 0.012]] : [[0.001, 0.072], [0.028, 0.068], [0.054, 0.050], [0.072, 0.022], [0.076, 0.012], [0.105, 0.010], [0.108, 0.0]], 28).rotateX(Math.PI / 2).translate(0, 0, 0.005); boss.deleteAttribute('uv'); list.push(dress(boss, M));
  if (kind.startsWith('scutum')) { const sp = new THREE.CylinderGeometry(0.010, 0.010, S.h * 0.86, 8).scale(1.6, 1, 0.9).translate(0, 0, 0.010); sp.deleteAttribute('uv'); list.push(dress(sp, M)); for (const sy of [-1, 1]) for (const sx of [-1, 1]) { const a = (sx * S.w * 0.42) / S.R; const r = new THREE.SphereGeometry(0.011, 8, 6).translate(Math.sin(a) * S.R, sy * S.h * 0.43, Math.cos(a) * S.R - S.R + 0.008); r.deleteAttribute('uv'); list.push(dress(r, M)); } }
  const grip = new THREE.CylinderGeometry(0.013, 0.013, 0.16, 8).rotateZ(Math.PI / 2).translate(0, 0, -0.05); grip.deleteAttribute('uv'); list.push(dress(grip, WOOD));
  for (const g of list) for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'aMat'].includes(k)) g.deleteAttribute(k);
  const p = panel.attributes.position, uv = panel.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, S.round ? p.getX(i) / S.w + 0.5 : (Math.asin(THREE.MathUtils.clamp(p.getX(i) / S.R, -1, 1)) * S.R) / S.w + 0.5, p.getY(i) / S.h + 0.5);
  const faceMat = new THREE.MeshStandardMaterial({ map: paintShield(kind.startsWith('scutum') ? 'scutum' : kind === 'parmula' ? 'parmula' : 'round', metalFace ? 0xb98a45 : base, metalFace ? 0x7a5526 : accent), roughness: metalFace ? 0.34 : 0.55, metalness: metalFace ? 1 : 0 });
  const r = { panel, faceMat, metal: fuse(list, false), size: S }; sc.set(key, r); return r;
}
/** 渔网：束成一捆的网 / 展开的圆网 */
export function netTexture() {
  if (sc.has('net')) return sc.get('net');
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 13;
  for (let i = -1; i < 3; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128 + 256, 256); g.moveTo(i * 128 + 128, 0); g.lineTo(i * 128 - 128, 256); g.stroke(); }
  g.fillStyle = '#fff'; for (const [x, y] of [[0, 0], [128, 0], [256, 0], [64, 64], [192, 64], [0, 128], [128, 128], [256, 128], [64, 192], [192, 192], [0, 256], [128, 256], [256, 256]]) { g.beginPath(); g.arc(x, y, 14, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; sc.set('net', t); return t;
}
export function netMaterial() { if (!sc.has('netm')) { const t = netTexture().clone(); t.repeat.set(9, 9); t.needsUpdate = true; sc.set('netm', new THREE.MeshStandardMaterial({ color: 0xa88c5c, roughness: 0.95, alphaMap: t, alphaTest: 0.35, side: THREE.DoubleSide })); } return sc.get('netm'); }
export const MATS = { STEEL, IRON, BRONZE, GOLD, WOOD, BONE, LEATHER, ROPE };
