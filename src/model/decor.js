// 场内装饰：护墙镶板与壁柱、栏杆、便门、长轴铁栅大门、包厢、旗帜、火盆、鹰徽、狮首浮雕、花环
import * as THREE from 'three';
import { BAYS, ARENA } from '../config.js';
import { BAY_W, PERIM, bayArc, thetaAt, bend, placeMatrix, semiA, semiB, ringP, frame } from '../core/ellipse.js';
import { sweepX, boxB, box, cyl, lathe, merge, extrude, xform, norm, boxUV, mulberry } from '../core/geom.js';
import { mat, weatherize } from '../core/materials.js';
import { NOISE } from '../figure/material.js';
import { corinthianCapital } from './orders.js';
import { partGeometry } from '../figure/assets.js';

const HW = BAY_W / 2, perim = (a, b) => Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b))), wf = (s) => PERIM / perim(semiA(s), semiB(s));
const SKINS = ['colored_marble', 'verde', 'colored_marble', 'porphyry'], SK = { colored_marble: 'marble_col' };
/** 护墙一个开间：基座、镶板、壁柱、檐带、镂空栏杆 */
export function podiumBay(b, k, { add, sweep, gate, gw, fw, box: isBox }) {
  // 大门比一个开间宽：门所在开间不砌墙，左右相邻开间裁到门柱外侧
  const adj = k % 40 === 1 ? 1 : k % 40 === 39 ? -1 : 0, cut = BAY_W - 2.75 * fw;
  const spans = gate ? [] : adj > 0 ? [[-HW, cut]] : adj < 0 ? [[-cut, HW]] : [[-HW, HW]];
  const base = [[-53.16, 0], [-53.16, 0.40], [-53.12, 0.46], [-53.05, 0.52], [-53.0, 0.56]], wall = [[-53.0, 0.56], [-53.0, 3.22]], frieze = [[-53.0, 3.22], [-53.05, 3.26], [-53.05, 3.32], [-53.02, 3.36], [-53.02, 3.70], [-53.08, 3.74], [-53.10, 3.80], [-53.20, 3.86], [-53.22, 3.96], [-53.22, 4.06], [-52.6, 4.08]];
  for (const [x0, x1] of spans) {
    sweep('porphyry', base, x0, x1, 5); sweep('marble', wall, x0, x1, 5); sweep('marble', frieze, x0, x1, 5);
    if (isBox) continue;
    // 壁柱
    const pil = (x) => { sweep('marble', [[-53.0, 0.56], [-53.07, 0.58], [-53.07, 2.94], [-53.0, 2.95]], x - 0.16 * fw, x + 0.16 * fw, 1); add('marble', merge([boxB(0.05 * fw, 2.38, 0.075, x - 0.16 * fw, 0.56, -53.035), boxB(0.05 * fw, 2.38, 0.075, x + 0.16 * fw, 0.56, -53.035)])); add('gilded', merge([boxB(0.40 * fw, 0.07, 0.12, x, 2.94, -53.05), boxB(0.46 * fw, 0.05, 0.15, x, 3.12, -53.06), boxB(0.36 * fw, 0.12, 0.10, x, 3.01, -53.045)])); };
    if (adj >= 0) pil(-HW);
    const door = !adj && k % 4 === 1, c = (x0 + x1) / 2, half = (x1 - x0) / 2 - 0.34 * fw;
    if (half < 0.4) continue;
    const skin = SKINS[(k + (k >> 2)) % 4], mk = SK[skin] || skin;
    const panel = (cx, h2, y0, y1, m) => { sweep(m, [[-53.03, y0], [-53.03, y1]], cx - h2, cx + h2, 4); const fr = 0.055; for (const [a0, a1, p0, p1] of [[cx - h2 - fr * fw, cx + h2 + fr * fw, y0 - fr, y0], [cx - h2 - fr * fw, cx + h2 + fr * fw, y1, y1 + fr]]) sweep('trav_smooth', [[-53.0, p0], [-53.055, p0 + 0.012], [-53.055, p1 - 0.012], [-53.0, p1]], a0, a1, 4); add('trav_smooth', merge([boxB(fr * fw, y1 - y0, 0.055, cx - h2 - fr * fw / 2, y0, -53.0275), boxB(fr * fw, y1 - y0, 0.055, cx + h2 + fr * fw / 2, y0, -53.0275)])); };
    if (door) {
      const dw = 0.56 * fw, sh = archShape(dw, 1.72); add('wood_dark', extrude(sh, 0.05, -53.05, 10)); add('iron', merge([0.35, 1.0, 1.65].map((y) => boxB(dw * 1.92, 0.07, 0.02, c, y, -53.062)))); const ar = new THREE.Shape(); const o = dw + 0.14 * fw; ar.moveTo(-o, 0); ar.lineTo(-o, 1.72); arc(ar, o, dw + 0.14, 1.72); ar.lineTo(o, 0); ar.lineTo(dw, 0); ar.lineTo(dw, 1.72); arcB(ar, dw, dw / fw * 1.0, 1.72, fw); ar.lineTo(-dw, 0); ar.lineTo(-o, 0); add('marble_col', extrude(ar, 0.09, -53.09, 10));
      for (const s of [-1, 1]) { const h2 = (half - o - 0.12 * fw) / 2; if (h2 > 0.2) panel(c + s * (o + 0.10 * fw + h2), h2, 0.86, 2.88, mk); }
    } else { panel(c, half, 0.86, 2.88, mk); if (k % 2 === 0) b.place('lionhead', () => [{ mat: 'bronze', geo: decorGeo.lionhead }], placeMatrix(53.05, thetaAt(bayArc(k) - c), 1.92, 1.25, Math.PI)); else sweep(skin === 'porphyry' ? 'marble_col' : 'porphyry', [[-53.05, 1.32], [-53.05, 2.42]], c - half * 0.62, c + half * 0.62, 3); }
    for (const o of gate ? [0] : [-0.5, 0.5]) b.place('garland', () => [{ mat: 'gilded', geo: decorGeo.garland }], placeMatrix(53.03, thetaAt(bayArc(k) - c - o * half * 1.12), 3.60, 1.02, Math.PI));
  }
  if (isBox) return;
  // 镂空大理石栏杆
  sweep('marble', [[-53.02, 4.08], [-53.02, 4.20], [-52.72, 4.20], [-52.72, 4.08]], -HW, HW, 5); sweep('marble', [[-53.0, 4.86], [-53.05, 4.90], [-53.05, 4.98], [-53.0, 5.02], [-52.74, 5.02], [-52.70, 4.98], [-52.70, 4.86]], -HW, HW, 5);
  const bits = []; for (let i = 0; i < 4; i++) { const cx = -HW + (i + 0.5) * (BAY_W / 4), w = BAY_W / 4; bits.push(boxB(0.11 * fw, 0.68, 0.16, cx - w / 2, 4.19, -52.87)); const L = Math.hypot(w - 0.12 * fw, 0.66), a = Math.atan2(0.66, w - 0.12 * fw); for (const s of [-1, 1]) bits.push(xform(box(L, 0.055, 0.07), { x: cx, y: 4.53, z: -52.87, rz: s * a })); bits.push(xform(norm(new THREE.CylinderGeometry(0.13, 0.13, 0.09, 12).scale(fw * 0.8, 1, 1)), { rx: Math.PI / 2, x: cx, y: 4.53, z: -52.87 })); }
  add('marble', merge(bits));
}
const archShape = (w, ys) => { const s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(-w, ys); for (let i = 1; i <= 12; i++) { const a = Math.PI - (Math.PI * i) / 12; s.lineTo(Math.cos(a) * w, ys + Math.sin(a) * w / wf(53)); } s.lineTo(w, 0); s.lineTo(-w, 0); return s; };
function arc(s, w, r, ys) { for (let i = 1; i <= 12; i++) { const a = Math.PI - (Math.PI * i) / 12; s.lineTo(Math.cos(a) * w, ys + Math.sin(a) * r); } }
function arcB(s, w, r, ys) { for (let i = 1; i <= 12; i++) { const a = (Math.PI * i) / 12; s.lineTo(Math.cos(a) * w, ys + Math.sin(a) * r); } }

export const decorGeo = {};
export function prepareDecor(props) { for (const k of ['eagle', 'lionhead', 'garland']) { const g = partGeometry(props[k]); const n = g.toNonIndexed(); for (const a of Object.keys(n.attributes)) if (!['position', 'normal'].includes(a)) n.deleteAttribute(a); decorGeo[k] = norm(n); } }

/** 包厢：高台、斑岩柱、鎏金柱头、山花鹰徽、紫色华盖与宝座 */
export function buildBox(b, k, arc_, chunk) {
  const imp = k === 20, f = wf(51), add = (m, g) => b.add(m, bend(g, arc_), chunk), W = 6.0 * f, sw = (m, p, x0, x1, n = 6) => add(m, sweepX(p, x0, x1, n, true));
  // 前壁：三层台座 + 彩石镶板 + 金色花环
  sw('porphyry', [[-54.05, 0], [-54.05, 0.5], [-53.95, 0.58]], -W, W, 10); sw('marble', [[-53.95, 0.58], [-53.95, 3.5], [-54.02, 3.56], [-54.05, 3.66], [-54.18, 3.74], [-54.20, 3.98], [-49.3, 4.02]], -W, W, 10); for (const x of [-W, W]) add('marble', boxB(0.3, 3.95, 1.4, x, 0, -53.4));
  for (let i = -2; i <= 2; i++) { const c = i * W * 0.385, h = W * 0.155; sw(['porphyry', 'marble_col', 'verde'][Math.abs(i)], [[-53.99, 0.95], [-53.99, 3.05]], c - h, c + h, 2); for (const [y0, y1] of [[0.88, 0.95], [3.05, 3.12]]) sw('gilded', [[-53.95, y0], [-54.03, y0], [-54.03, y1], [-53.95, y1]], c - h - 0.1, c + h + 0.1, 2); add('gilded', merge([boxB(0.12, 2.24, 0.08, c - h - 0.05, 0.88, -53.99), boxB(0.12, 2.24, 0.08, c + h + 0.05, 0.88, -53.99)])); if (i) b.place('garland', () => [], placeMatrix(54.0, thetaAt(arc_ - c), 3.42, 1.35, Math.PI)); }
  b.place('boxlion', () => [{ mat: 'gilded', geo: decorGeo.lionhead }], placeMatrix(54.02, thetaAt(arc_), 2.05, 2.2, Math.PI)); for (const s of [-1, 1]) b.place('boxlion', () => [], placeMatrix(54.02, thetaAt(arc_ - s * W * 0.77), 2.05, 1.5, Math.PI));
  // 栏杆：鎏金格栅
  sw('marble', [[-54.12, 4.02], [-54.12, 4.16], [-53.85, 4.16]], -W, W, 10); sw('gilded', [[-54.06, 4.92], [-54.10, 4.97], [-54.06, 5.02], [-53.92, 5.02], [-53.92, 4.92]], -W, W, 10); const bars = []; for (let i = 0; i <= 44; i++) bars.push(boxB(i % 11 ? 0.07 : 0.30, 0.78, i % 11 ? 0.03 : 0.12, -W + (i / 44) * 2 * W, 4.15, -54.0)); for (let i = 0; i < 44; i++) bars.push(xform(box(0.42, 0.035, 0.025), { x: -W + ((i + 0.5) / 44) * 2 * W, y: 4.53, z: -54.0, rz: i % 2 ? 0.9 : -0.9 })); add('gilded', merge(bars));
  // 地面与阶座
  sw('marble_col', [[-54.0, 4.035], [-49.3, 4.035]], -W, W, 10); add('marble', merge([boxB(W * 1.7, 0.42, 1.1, 0, 4.0, -49.9), boxB(W * 1.7, 0.84, 0.6, 0, 4.0, -49.45)])); add('red_cloth', boxB(1.8 * f, 0.03, 3.2, 0, 4.03, -52.0));
  if (imp) { add('porphyry', boxB(4.2 * f, 0.22, 2.2, 0, 4.02, -51.2)); for (const x of [-0.95, 0.95]) { add('gilded', merge([boxB(1.15 * f, 0.10, 0.75, x * f, 4.68, -51.3), boxB(0.12 * f, 0.50, 0.75, (x - 0.5) * f, 4.24, -51.3), boxB(0.12 * f, 0.50, 0.75, (x + 0.5) * f, 4.24, -51.3), boxB(1.15 * f, 1.25, 0.10, x * f, 4.6, -50.92), boxB(0.10 * f, 0.10, 0.75, (x - 0.55) * f, 4.98, -51.3), boxB(0.10 * f, 0.10, 0.75, (x + 0.55) * f, 4.98, -51.3)])); add('purple', merge([boxB(0.95 * f, 0.10, 0.66, x * f, 4.77, -51.32), boxB(0.92 * f, 0.95, 0.05, x * f, 4.84, -50.99)])); } }
  // 柱
  const H = 4.6, r = 0.25; for (const x of [-W + 0.55, -W * 0.36, W * 0.36, W - 0.55]) { const m = placeMatrix(53.45, thetaAt(arc_ - x), 4.02); b.place('boxshaft', () => [{ mat: 'porphyry', geo: boxUV(lathe([[r, 0.34], [r * 1.02, 0.5], [r, H * 0.35], [r * 0.86, H - 0.62]], 24)) }], m); b.place('boxgold', () => [{ mat: 'gilded', geo: boxUV(merge([lathe([[r * 1.5, 0], [r * 1.5, 0.12], [r * 1.25, 0.18], [r * 1.35, 0.26], [r * 1.05, 0.34]], 20), corinthianCapital(r * 0.86, H - 0.62, 0.62, { full: true })])) }], m); const m2 = placeMatrix(49.6, thetaAt(arc_ - x), 4.02); b.place('boxshaft', () => [], m2); b.place('boxgold', () => [], m2); }
  // 檐部与山花
  const y0 = 8.62; sw('marble', [[-49.2, y0], [-53.85, y0], [-53.85, y0 + 0.30], [-53.92, y0 + 0.34], [-53.92, y0 + 0.62], [-54.02, y0 + 0.68], [-54.15, y0 + 0.74], [-54.18, y0 + 0.90], [-49.2, y0 + 0.92]], -W - 0.2, W + 0.2, 8); sw('gilded', [[-53.93, y0 + 0.40], [-53.97, y0 + 0.43], [-53.97, y0 + 0.53], [-53.93, y0 + 0.56]], -W - 0.15, W + 0.15, 8);
  const tri = new THREE.Shape(), ph = imp ? 2.3 : 1.7; tri.moveTo(-W - 0.4, 0); tri.lineTo(W + 0.4, 0); tri.lineTo(0, ph); add('marble', xform(extrude(tri, 4.7, -53.9, 2), { y: y0 + 0.9 })); const t2 = new THREE.Shape(); t2.moveTo(-W * 0.80, 0.18); t2.lineTo(W * 0.80, 0.18); t2.lineTo(0, ph * 0.84); add(imp ? 'purple' : 'red_cloth', xform(extrude(t2, 0.05, -53.95, 2), { y: y0 + 0.92 }));
  for (const s of [-1, 1]) { const L = Math.hypot(W + 0.4, ph), a = Math.atan2(ph, W + 0.4); add('gilded', xform(box(L, 0.16, 0.35, 0, 0.05, 0), { x: s * (W + 0.4) / 2, y: y0 + 0.9 + ph / 2, z: -53.98, rz: -s * a })); }
  b.place('eagle', () => [{ mat: 'gilded', geo: decorGeo.eagle }], placeMatrix(53.6, thetaAt(arc_), y0 + 0.9 + ph - 0.05, imp ? 1.35 : 1.0, Math.PI)); b.place('eagle', () => [], placeMatrix(54.02, thetaAt(arc_), y0 + 1.12, imp ? 0.85 : 0.6, Math.PI)); if (imp) for (const s of [-1, 1]) b.place('eagle', () => [], placeMatrix(53.6, thetaAt(arc_ - s * W), y0 + 0.92, 0.8, Math.PI));
  // 帷幔：垂坠波幅 + 两侧束起的长帘 + 金色流苏
  const cl = imp ? 'purple' : 'red_cloth', xs = [-W + 0.55, -W * 0.36, W * 0.36, W - 0.55]; for (let i = 0; i < 3; i++) { const [a, c] = [xs[i], xs[i + 1]]; const g = drapeG(a, c, y0, 1.25, -53.62); add(cl, g.cloth); add('gilded', g.fringe); }
  for (const [x, s] of [[xs[0], 1], [xs[1], -1], [xs[1], 1], [xs[2], -1], [xs[2], 1], [xs[3], -1]]) add(cl, curtainG(x, s, y0, f));
}
function drapeG(x0, x1, y, drop, z) { const pos = [], idx = [], fr = [], N = 28, M = 10; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const u = i / N, v = j / M, x = x0 + (x1 - x0) * u, sag = Math.sin(Math.PI * u), yy = y - v * (0.35 + drop * sag), zz = z - 0.10 * Math.sin(v * 22 + sag * 5) * v * sag - 0.10 * sag * v; pos.push(x, yy, zz); if (i < N && j < M) { const a = j * (N + 1) + i; idx.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); } if (j === M && i < N) fr.push(boxB(((x1 - x0) / N) * 0.8, 0.16, 0.03, x + (x1 - x0) / N / 2, yy - 0.15 - 0.02 * (i % 2), zz)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return { cloth: norm(g), fringe: merge(fr) }; }
function curtainG(x, s, y, f) { const pos = [], idx = [], N = 18, M = 16; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const v = j / M, u = i / N, tie = Math.exp(-(((v - 0.62) / 0.16) ** 2)), w = (0.95 - 0.62 * tie) * f; pos.push(x + s * (0.12 + u * w), y - v * (y - 4.06), -53.35 - 0.09 * Math.sin(u * 26) * (1 - 0.5 * tie) - 0.05 * Math.sin(v * 5)); if (i < N && j < M) { const a = j * (N + 1) + i; idx.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return norm(g); }

function bannerTexture(kind) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const g = c.getContext('2d'); g.fillStyle = kind === 'long' ? '#7a0f0c' : '#8a130e'; g.fillRect(0, 0, 512, 1024); for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,120,80'},.05)`; g.fillRect(Math.random() * 512, Math.random() * 1024, 1, 6 + Math.random() * 30); }
  g.strokeStyle = g.fillStyle = '#d8a13c'; g.lineWidth = 16; g.strokeRect(30, 30, 452, 964); g.lineWidth = 5; g.strokeRect(54, 54, 404, 916);
  const cx = 256, cy = kind === 'long' ? 400 : 480; g.lineWidth = 9; for (const s of [-1, 1]) for (let i = 0; i < 13; i++) { const a = -1.35 + i * 0.215, R = 158, x = cx + s * Math.cos(a) * R * (0.98), y = cy + Math.sin(a) * R; g.save(); g.translate(x, y); g.rotate(s > 0 ? a + 2.1 : Math.PI - a - 2.1); for (const q of [-0.6, 0.6]) { g.save(); g.rotate(q); g.beginPath(); g.ellipse(0, -20, 8, 25, 0, 0, 7); g.fill(); g.restore(); } g.restore(); }
  g.font = 'bold 104px "Times New Roman",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; if (kind === 'long') { g.fillText('S P', cx, cy - 50); g.fillText('Q R', cx, cy + 58); g.font = 'bold 92px "Times New Roman",serif'; g.fillText('ROMA', cx, 770); } else { g.fillText('S P', cx, cy - 50); g.fillText('Q R', cx, cy + 58); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** 会飘动的旗：实例化布片 */
function banners(list, w, h, kind, U) {
  const g = new THREE.PlaneGeometry(w, h, 10, 26).translate(0, -h / 2, 0), m = new THREE.MeshStandardMaterial({ map: bannerTexture(kind), roughness: 0.85, side: THREE.DoubleSide });
  const wind = `float q=-position.y/${h.toFixed(2)}; float p0=instanceMatrix[3][0]*.7+instanceMatrix[3][2]*.9; float wv=sin(uTime*1.7+q*4.2+p0+position.x*1.2)*.5+sin(uTime*2.9+q*7.0+p0*1.7-position.x*2.1)*.22;`;
  m.onBeforeCompile = (sh) => { sh.uniforms.uTime = U; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <beginnormal_vertex>', `${wind} vec3 objectNormal=normalize(vec3(-cos(uTime*1.7+q*4.2+p0+position.x*1.2)*.30*q,cos(uTime*1.7+q*4.2+p0)*.30*q,1.0));`).replace('#include <begin_vertex>', `vec3 transformed=position; transformed.z+=wv*q*${(h * 0.075).toFixed(3)}+q*q*${(h * 0.03).toFixed(3)};`); };
  const im = new THREE.InstancedMesh(g, m, list.length); list.forEach((x, i) => im.setMatrixAt(i, x)); im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); im.name = 'banner'; return im;
}
/** 火焰：竖向公告牌着色器 */
export function flameMaterial(U) { return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: U, uK: { value: 1 } }, vertexShader: 'varying vec2 vP; varying float vS; void main(){vP=uv;vec4 c=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);float s=length(instanceMatrix[1].xyz);vS=c.x*3.1+c.z*1.7;vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));vec3 p=c.xyz+r*position.x*s+vec3(0.,1.,0.)*position.y*s;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: `varying vec2 vP; varying float vS; uniform float uTime,uK; ${NOISE} void main(){vec2 p=vec2(vP.x-.5,vP.y);float t=uTime*1.9+vS;float n=f3(vec3(p.x*4.5,p.y*3.0-t*1.7,vS+t*.3)),n2=f3(vec3(p.x*9.,p.y*5.-t*2.6,vS));p.x+=(n-.45)*.42*p.y;float w=.27*(1.-p.y)*smoothstep(-.02,.22,p.y)+.02;float d=smoothstep(w*1.25,w*.15,abs(p.x));float a=d*smoothstep(1.0,.25,p.y+n2*.45)*smoothstep(0.,.06,vP.y);vec3 c=mix(vec3(1.,.16,.02),vec3(1.,.62,.16),smoothstep(.15,.75,a));c=mix(c,vec3(1.,.92,.62),smoothstep(.7,1.,a)*(1.-p.y));gl_FragColor=vec4(c*a*3.4*uK,1.);}` }); }

export function buildDecor(scene) {
  const G = new THREE.Group(); G.name = 'decor'; scene.add(G); const U = { value: 0 }, bin = {}, add = (m, g) => { (bin[m] || (bin[m] = [])).push(g); };
  const at = (s, th, y, sc = 1, ry = 0) => placeMatrix(s, th, y, sc, ry);
  // 旗杆军旗（护墙后）与顶层长幅
  const vex = [], longs = [], fl = [], poles = [];
  for (let k = 0; k < BAYS; k++) {
    if (k % 20 === 0) continue; const th = thetaAt(bayArc(k) + HW);
    if (k % 5 === 2) { vex.push(at(52.98, th, 8.05, 1, Math.PI)); const p = ringP(52.86, th); poles.push(cyl(0.028, 0.034, 4.2, 8, p.x, 4.1, p.z)); const f = frame(52.86, th); add('gilded', xform(box(1.36, 0.045, 0.045), { x: p.x, y: 8.06, z: p.z, ry: -Math.atan2(f.tan.z, f.tan.x) })); add('gilded', cyl(0.001, 0.055, 0.30, 6, p.x, 8.28, p.z)); }
    if (k % 2 === 0) longs.push(at(6.98, thetaAt(bayArc(k) + HW / 2), 45.4, 1, Math.PI));
    if (k % 5 === 0) { const s = 52.86, p = ringP(s, thetaAt(bayArc(k))); fl.push([p.x, 5.98, p.z]); const o = { x: p.x, z: p.z, y: 5.02 }; add('bronze', xform(lathe([[0.02, 0], [0.16, 0.02], [0.10, 0.10], [0.05, 0.20], [0.045, 0.55], [0.10, 0.62], [0.30, 0.74], [0.40, 0.92], [0.42, 0.96], [0.36, 0.95], [0.05, 0.86]], 18), o)); }
  }
  G.add(banners(vex, 1.15, 1.75, 'vex', U), banners(longs, 1.7, 5.6, 'long', U)); add('gilded', merge(poles));
  // 长轴大门：石柱门廊 + 铁栅门扇
  const gates = [];
  for (const s of [-1, 1]) {
    const x = s * (ARENA.A + 0.0), grp = new THREE.Group(); grp.position.set(x, 0, 0); grp.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; G.add(grp); const T = (g) => { g.applyMatrix4(new THREE.Matrix4().makeRotationY(s > 0 ? -Math.PI / 2 : Math.PI / 2).setPosition(x, 0, 0)); return g; };
    const ar = new THREE.Shape(); ar.moveTo(-3.15, 0); ar.lineTo(-2.3, 0); ar.lineTo(-2.3, 2.35); for (let i = 1; i <= 16; i++) { const a = Math.PI - (Math.PI * i) / 16; ar.lineTo(Math.cos(a) * 2.3, 2.35 + Math.sin(a) * 1.45); } ar.lineTo(2.3, 0); ar.lineTo(3.15, 0); ar.lineTo(3.15, 4.55); ar.lineTo(-3.15, 4.55); add('marble', T(boxUV(extrude(ar, 0.55, -0.35, 4)))); const vo = new THREE.Shape(); vo.moveTo(2.52, 2.35); for (let i = 0; i <= 16; i++) { const a = (Math.PI * i) / 16; vo.lineTo(Math.cos(a) * 2.52, 2.35 + Math.sin(a) * 1.66); } for (let i = 16; i >= 0; i--) { const a = (Math.PI * i) / 16; vo.lineTo(Math.cos(a) * 2.3, 2.35 + Math.sin(a) * 1.45); } add('gilded', T(extrude(vo, 0.08, 0.2, 4)));
    for (const sx of [-1, 1]) { add('porphyry', T(boxUV(lathe([[0.24, 0.5], [0.25, 1.6], [0.21, 4.0]], 22).translate(sx * 2.80, 0, 0.55)))); add('gilded', T(merge([lathe([[0.36, 0.34], [0.36, 0.42], [0.29, 0.46], [0.32, 0.5], [0.24, 0.55]], 18).translate(sx * 2.80, 0, 0.55), corinthianCapital(0.205, 4.0, 0.55, { full: true }).translate(sx * 2.80, 0, 0.55)]))); add('marble', T(boxUV(boxB(0.78, 0.34, 0.78, sx * 2.80, 0, 0.55)))); }
    add('marble', T(boxUV(merge([boxB(6.9, 0.42, 1.35, 0, 4.55, 0.35), boxB(7.2, 0.18, 1.6, 0, 4.97, 0.40), boxB(5.0, 0.95, 0.7, 0, 5.15, 0.25), boxB(5.3, 0.16, 0.95, 0, 6.10, 0.28)])))); add('gilded', T(boxB(4.4, 0.60, 0.03, 0, 5.32, 0.60)));
    const lab = document.createElement('canvas'); lab.width = 1024; lab.height = 128; const lg = lab.getContext('2d'); lg.fillStyle = '#b8862f'; lg.fillRect(0, 0, 1024, 128); lg.fillStyle = '#2a1606'; lg.font = 'bold 84px "Times New Roman",serif'; lg.textAlign = 'center'; lg.textBaseline = 'middle'; lg.fillText(s < 0 ? 'PORTA·TRIVMPHALIS' : 'PORTA·LIBITINENSIS', 512, 70); const lt = new THREE.CanvasTexture(lab); lt.colorSpace = THREE.SRGBColorSpace; lt.anisotropy = 8; const pl = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 0.54), new THREE.MeshStandardMaterial({ map: lt, metalness: 0.7, roughness: 0.4 })); pl.position.set(0, 5.62, 0.635); grp.add(pl);
    add('gilded', T(decorGeo.eagle.clone().scale(1.15, 1.15, 1.15).translate(0, 6.2, 0.3)));
    for (const sx of [-1, 1]) { const wp = new THREE.Vector3(sx * 3.55, 0, 0.55).applyAxisAngle(new THREE.Vector3(0, 1, 0), s > 0 ? -Math.PI / 2 : Math.PI / 2); fl.push([x + wp.x, 2.95, wp.z]); add('iron', T(merge([lathe([[0.02, 2.4], [0.07, 2.55], [0.17, 2.78], [0.20, 2.92], [0.16, 2.90]], 12).translate(sx * 3.55, 0, 0.55), cyl(0.03, 0.03, 2.45, 8, sx * 3.55, 0, 0.55), boxB(0.5, 0.05, 0.05, sx * 3.3, 2.45, 0.5)]))); }
    // 门扇：左右各半，绕门轴开启
    const leaves = []; for (const sx of [-1, 1]) { const h = new THREE.Group(); h.position.set(sx * 2.28, 0, 0); const bars = []; for (let i = 0; i <= 8; i++) { const u = i / 8, xx = -sx * u * 2.26, top = 2.35 + 1.42 * Math.sqrt(Math.max(0, 1 - ((sx * 2.28 + xx) / 2.3) ** 2)); bars.push(cyl(0.034, 0.034, Math.max(0.5, top - 0.05), 8, xx, 0.04, 0)); if (i < 8) bars.push(cyl(0.001, 0.05, 0.16, 6, xx, Math.max(0.5, top - 0.05), 0)); } for (const y of [0.35, 1.3, 2.25]) bars.push(boxB(2.28, 0.10, 0.05, -sx * 1.13, y, 0)); const m = new THREE.Mesh(boxUV(merge(bars)), mat('iron')); m.castShadow = true; h.add(m); const st = []; for (const y of [0.4, 1.35, 2.3]) for (let i = 0; i < 9; i++) st.push(norm(new THREE.SphereGeometry(0.035, 8, 6).translate(-sx * (i / 8) * 2.26, y, 0.03))); const sm = new THREE.Mesh(merge(st), mat('bronze')); h.add(sm); grp.add(h); leaves.push([h, sx]); }
    gates.push({ side: s, leaves, open: 0, target: 0 });
  }
  const statics = []; for (const [m, l] of Object.entries(bin)) { const me = new THREE.Mesh(boxUV(merge(l)), mat(m)); me.castShadow = me.receiveShadow = true; me.name = 'decor:' + m; G.add(me); statics.push(me); }
  // 火焰与火光
  const fm = flameMaterial(U), fim = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1.5).translate(0, 0.62, 0), fm, fl.length); fl.forEach((p, i) => fim.setMatrixAt(i, new THREE.Matrix4().makeScale(0.92, 0.92, 0.92).setPosition(...p))); fim.frustumCulled = false; fim.renderOrder = 5; G.add(fim);
  const lights = []; for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.5, L = new THREE.PointLight(0xffc08a, 0, 60, 1.5); L.position.set(Math.cos(a) * 30, 9, Math.sin(a) * 15); G.add(L); lights.push(L); L.visible = false; }
  void weatherize; void mulberry;
  return { group: G, statics, gates, flames: fl, setNight(n) { fm.uniforms.uK.value = n ? 1.25 : 0.8; lights.forEach((l) => { l.visible = n; l.userData.b = n ? 85 : 0; }); }, setGate(side, open) { gates.find((g) => g.side === side).target = open ? 1 : 0; },
    update(t, dt) { U.value = t; for (const g of gates) if (Math.abs(g.target - g.open) > 0.001) { g.open += Math.sign(g.target - g.open) * Math.min(Math.abs(g.target - g.open), dt * 0.55); const e = g.open * g.open * (3 - 2 * g.open); for (const [h, sx] of g.leaves) h.rotation.y = sx * e * 1.75; } lights.forEach((l, i) => { if (l.visible) l.intensity = l.userData.b * (0.86 + 0.14 * Math.sin(t * 9 + i * 2.1) * Math.sin(t * 5.3 + i)); }); } };
}
