// 看台：讲台层（元老席）→ 第一区（骑士）→ 第二区下/上半区（平民）→ 顶层木座 → 顶层柱廊
// 截面用 (s, y) 描述（s = 自外墙外皮向内的进深）；在局部立面坐标里 z = -s，沿开间扫掠后弯曲贴合。
import * as THREE from 'three';
import { BAYS } from '../config.js';
import { BAY_W, PERIM, bayArc, thetaAt, bend, placeMatrix, semiA, semiB, ringP } from '../core/ellipse.js';
import { sweepX, boxB, box, merge, extrude, xform, ellipseRingFlat, norm } from '../core/geom.js';
import { freeColumn } from './orders.js';
import { podiumBay, buildBox } from './decor.js';

const HW = BAY_W / 2;
const perim = (a, b) => Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
/** 进深 s 处 1 米世界长度对应的局部 x 长度 */
export const widthFactor = (s) => PERIM / perim(semiA(s), semiB(s));

// 看台分区（自下而上）。walk: 前方走道 [s0, s1] 标高 y；hb 矮墙高；rows/rise/run 座位排；mat 材质
export const TIERS = [
  { key: 'podium', name: '讲台层元老席', walk: [53, 52.0], y: 4.0, hb: 0, rows: 3, rise: 0.4, run: 0.9, mat: 'marble', vom: null, aisle: null },
  { key: 'primum', name: '第一区骑士席', walk: [49.3, 48.3], y: 5.2, hb: 1.2, rows: 14, rise: 0.45, run: 0.72, mat: 'seat', vom: 2, aisle: 0 },
  { key: 'imum', name: '第二区平民席', walk: [38.22, 37.2], y: 12.7, hb: 1.2, rows: 16, rise: 0.5, run: 0.72, mat: 'seat', vom: 0, aisle: 2 },
  { key: 'summum', name: '第二区平民席', walk: [25.68, 24.6], y: 21.9, hb: 1.2, rows: 12, rise: 0.56, run: 0.72, mat: 'seat', vom: 2, aisle: 0 },
  { key: 'ligneis', name: '顶层木座', walk: [15.96, 15.0], y: 29.82, hb: 2.18, rows: 10, rise: 0.62, run: 0.78, mat: 'wood_seat', vom: 1, aisle: null },
];
const VOM_W = 2.4, VOM_H = 2.4, VOM_ROWS = 3, AISLE_W = 1.1;

/** 每排座位的 (s 前沿, s 后沿, y 座面)，供人群摆放 */
export function seatRows() {
  const out = [];
  for (const t of TIERS) {
    let s = t.walk[1], y = t.y + t.hb;
    for (let i = 0; i < t.rows; i++) {
      out.push({ tier: t.key, i, sFront: s, sBack: s - t.run, y: y + t.rise, rise: t.rise });
      s -= t.run; y += t.rise;
    }
  }
  return out;
}
/** 某开间某区是否有出入口 / 楼梯（人群避让用） */
export function hasVom(t, k) { return t.vom !== null && k % 20 !== 0 && (t.key === 'ligneis' ? k % 2 === 1 : k % 4 === t.vom); }
export function hasAisle(t, k) { return t.aisle !== null && k % 4 === t.aisle; }

/** 看台截面折线（局部 z = -s），自竞技场向外向上 */
function tierProfile(t, from = 0) {
  const P = [];
  let s = t.walk[1], y = t.y + t.hb;
  if (from === 0) {
    P.push([-t.walk[0], t.y], [-t.walk[1], t.y]);
    if (t.hb) P.push([-t.walk[1], t.y + t.hb]);
  } else {
    s -= t.run * from; y += t.rise * from;
    P.push([-s, y]);
  }
  for (let i = from; i < t.rows; i++) {
    P.push([-s, y + t.rise]);
    s -= t.run; y += t.rise;
    P.push([-s, y]);
  }
  return P;
}
function aisleProfile(t) {
  const P = [[-t.walk[1], t.y + t.hb]];
  let s = t.walk[1], y = t.y + t.hb;
  for (let i = 0; i < t.rows * 2; i++) {
    P.push([-s, y + t.rise / 2]);
    s -= t.run / 2; y += t.rise / 2;
    P.push([-s, y]);
  }
  return P;
}

export function buildCavea(b) {
  const sMid = (t) => (t.walk[1] + t.walk[1] - t.rows * t.run) / 2;
  for (let k = 0; k < BAYS; k++) {
    const arc = bayArc(k);
    const chunk = Math.floor(((k + 10) % BAYS) / 20);
    const add = (m, g) => b.add(m, bend(g, arc), chunk);
    const sweep = (m, pts, x0, x1, seg = 4) => { if (x1 - x0 > 0.01) add(m, sweepX(pts, x0, x1, seg, true)); };
    const gate = k === 0 || k === 40;
    const box_ = k === 20 || k === 60;

    // ---- 护墙（竞技场一侧）+ 讲台层 ----
    const fw = widthFactor(53);
    const gw = gate ? 4.6 * fw / 2 : 0;
    podiumBay(b, k, { add, sweep, gate, gw, fw, box: box_ });
    // 元老席三级宽台阶
    const pod = TIERS[0];
    if (!box_) sweep('marble', tierProfile(pod), -HW, HW, 6);
    else {
      const bw = 6.5 * widthFactor(51);
      sweep('marble', tierProfile(pod), -HW, -bw, 4); sweep('marble', tierProfile(pod), bw, HW, 4);
      sweep('marble', [[-53, 4.0], [-49.3, 4.0]], -bw, bw, 4);
    }
    // 元老席后矮墙 + 走道
    // ---- 第一区 → 顶层木座 ----
    for (const t of TIERS.slice(1)) {
      const f = widthFactor(t.walk[1]);
      const vom = hasVom(t, k), ais = hasAisle(t, k);
      const vw = (VOM_W * f) / 2, aw = (AISLE_W * f) / 2;
      const mat = t.mat;
      const wallMat = t.key === 'ligneis' ? 'travertine' : 'trav_smooth';
      // 走道 + 矮墙（矮墙另用墙材）
      const walk = [[-t.walk[0], t.y], [-t.walk[1], t.y]];
      const wall = [[-t.walk[1], t.y], [-t.walk[1], t.y + t.hb]];
      const rows = tierProfile(t).slice(t.hb ? 3 : 2);
      rows.unshift([-t.walk[1], t.y + t.hb]);
      const cuts = [];
      if (vom) cuts.push([-vw, vw, 'vom']);
      if (ais) cuts.push([-aw, aw, 'aisle']);
      cuts.sort((a, c) => a[0] - c[0]);
      sweep('paving', walk, -HW, HW, 6);
      let x = -HW;
      for (const [c0, c1, kind] of cuts) {
        if (t.hb) sweep(wallMat, wall, x, c0, 3);
        sweep(mat, rows, x, c0, 3);
        if (kind === 'aisle') {
          if (t.hb) sweep(wallMat, wall, c0, c1, 1);
          sweep(mat, aisleProfile(t), c0, c1, 1);
        } else {
          // 出入口：门洞（暗）+ 过梁 + 上方座位 + 两侧挡墙
          const sw = t.walk[1], sd = sw - t.run * VOM_ROWS, yt = t.y + t.hb + t.rise * VOM_ROWS;
          sweep('shadow', [[-sw, t.y], [-sd, t.y], [-sd, t.y + VOM_H], [-sw, t.y + VOM_H]], c0, c1, 1);
          add('trav_smooth', merge([boxB((c1 - c0) + 0.5, 0.26, 0.10, (c0 + c1) / 2, t.y + VOM_H, -sw - 0.04), boxB(0.20, VOM_H, 0.10, c0 - 0.06, t.y, -sw - 0.04), boxB(0.20, VOM_H, 0.10, c1 + 0.06, t.y, -sw - 0.04)]));
          sweep(wallMat, [[-sw, t.y + VOM_H], [-sw, yt], [-sd, yt]], c0, c1, 1);
          sweep(mat, tierProfile(t, VOM_ROWS), c0, c1, 1);
          for (const cx of [c0 - 0.14, c1 + 0.14]) {
            const g = boxB(0.28, yt - t.y + 0.55, sw - sd + 0.2, cx, t.y, -(sw + sd) / 2);
            add(wallMat, g);
          }
        }
        x = c1;
      }
      if (t.hb) sweep(wallMat, wall, x, HW, 3);
      sweep(mat, rows, x, HW, 3);
    }
    // 木座下的支撑面与背墙
    add('wood_dark', boxB(BAY_W * 0.62, 6.2, 0.2, 0, 32.0, -7.1));

    // ---- 顶层柱廊（s ≈ 6.4）----
    for (const cx of [-HW, 0]) {
      const cols = freeColumn(7.4, 0.32, 'corinthian', cx === 0 ? 'marble_col' : 'marble', 'marble');
      cols.forEach((p, i) => b.place('portico:' + i + ':' + p.mat, () => [p], placeMatrix(6.4, thetaAt(arc - cx * widthFactor(6.4) / widthFactor(6.4)), 38.2)));
    }
    add('paving', sweepX([[-7.2, 38.2], [-1.6, 38.2]], -HW, HW, 4, true));
    add('marble', sweepX([[-6.75, 45.6], [-6.75, 46.2], [-6.85, 46.28], [-6.85, 46.62], [-6.4, 46.62]], -HW, HW, 4, true));
    add('wood_dark', sweepX([[-6.1, 45.6], [-1.6, 45.6]], -HW, HW, 3, false));
    add('fresco', sweepX([[-1.66, 38.2], [-1.66, 45.6]], -HW, HW, 4, true));
    add('roof', sweepX([[-6.85, 46.62], [-1.6, 47.15]], -HW, HW, 3, true));
    // 柱廊屋顶平台的护栏
    add('trav_smooth', boxB(BAY_W, 0.9, 0.18, 0, 46.62, -6.75));

    // ---- 皇帝包厢（南）/ 主办官包厢（北）----
    if (box_) buildBox(b, k, arc, chunk);
  }
  // 讲台层后、第一区前的矮墙已含在走道中；竞技场一周的排水沟
  b.add('trav_smooth', ellipseRingFlat(ringP, 52.98, 53.5, 0.02, 400));
}

