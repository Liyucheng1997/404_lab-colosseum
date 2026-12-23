// 猛兽的 SDF 雕刻：狮、虎、豹、熊、公牛、马
import { V, ell, cone, chain, basisAlong, union, smin, smax, clamp, smoothstep, mix, noise3, fbm3 } from './sdf.mjs';
import { DEFS, BNAMES, beastJoints } from '../../src/figure/beastdefs.js';

/** 沿 YZ 平面折线放样，椭圆截面（rx 横向，ry 纵向） */
function loft(pts, rx, ry, k = 0.04) {
  const segs = []; for (let i = 0; i < pts.length - 1; i++) { const d = V.sub(pts[i + 1], pts[i]), l = V.len(d); segs.push([pts[i], V.mul(d, 1 / l), l, i]); }
  return (x, y, z) => {
    let D = 1e9;
    for (const [a, d, l, i] of segs) {
      const px = x - a[0], py = y - a[1], pz = z - a[2], s = px * d[0] + py * d[1] + pz * d[2], t = clamp(s / l, 0, 1), e = t * t * (3 - 2 * t);
      const w = (s - t * l), up = py * d[2] - pz * d[1], RX = mix(rx[i], rx[i + 1], e), RY = mix(ry[i], ry[i + 1], e), m = Math.min(RX, RY), xo = px - d[0] * s;
      const q = Math.sqrt((xo / RX) ** 2 + (up / RY) ** 2 + (w / m) ** 2), q2 = Math.sqrt((xo / RX / RX) ** 2 + (up / RY / RY) ** 2 + (w / m / m) ** 2);
      D = smin(D, q2 < 1e-6 ? -m : (q * (q - 1)) / q2, k);
    }
    return D;
  };
}
const mus = (a, b, t, off, r) => { const d = V.sub(b, a), l = V.len(d), bs = basisAlong(d); const c = V.add(V.lerp(a, b, t), off); return ell(c, [r[0], l * r[1], r[2]], bs); };
const IDX = Object.fromEntries(BNAMES.map((n, i) => [n, i]));

function build(sp) {
  const D = DEFS[sp], cat = ['lion', 'tiger', 'leopard'].includes(sp), k = sp === 'tiger' ? 1.04 : sp === 'leopard' ? 0.78 : 1, slim = sp === 'leopard' ? 0.88 : sp === 'tiger' ? 1.04 : 1;
  const P = (n, dx = 0, dy = 0, dz = 0) => [D[n][0] + dx * k, D[n][1] + dy * k, D[n][2] + dz * k];
  const hoof = sp === 'bull' || sp === 'horse', R = (v) => v * k * slim, L = [];
  // ---- 躯干 ----
  const T = { cat: [[-0.80, 0.90, 0.075, 0.10], [-0.62, 0.89, 0.155, 0.185], [-0.30, 0.86, 0.145, 0.175], [0.02, 0.86, 0.165, 0.205], [0.32, 0.88, 0.180, 0.235], [0.52, 0.98, 0.135, 0.185]],
    bear: [[-0.74, 0.90, 0.16, 0.18], [-0.50, 0.86, 0.25, 0.27], [-0.10, 0.86, 0.26, 0.28], [0.26, 0.92, 0.25, 0.30], [0.54, 0.97, 0.19, 0.22]],
    bull: [[-1.0, 1.22, 0.10, 0.14], [-0.76, 1.16, 0.23, 0.26], [-0.34, 1.10, 0.265, 0.30], [0.08, 1.10, 0.27, 0.33], [0.40, 1.16, 0.25, 0.37], [0.64, 1.24, 0.19, 0.31]],
    horse: [[-0.90, 1.28, 0.10, 0.13], [-0.66, 1.26, 0.215, 0.235], [-0.26, 1.21, 0.225, 0.235], [0.12, 1.20, 0.225, 0.255], [0.44, 1.22, 0.185, 0.255], [0.62, 1.32, 0.12, 0.20]] }[cat ? 'cat' : sp];
  const kk = cat ? k : 1;
  L.push([loft(T.map((t) => [0, t[1] * kk, t[0] * kk]), T.map((t) => t[2] * kk * slim), T.map((t) => t[3] * kk * (cat ? slim : 1)), 0.07 * kk), 0]);
  if (sp === 'bull') L.push([ell([0, 1.44, 0.42], [0.10, 0.12, 0.26]), 0.09]), L.push([ell([0, 0.96, 0.62], [0.05, 0.16, 0.18]), 0.09]);
  if (sp === 'bear') L.push([ell([0, 1.14, 0.24], [0.13, 0.10, 0.22]), 0.09]);
  // ---- 颈与头 ----
  if (cat) {
    L.push([loft([P('neck', 0, -0.03, -0.05), P('neck', 0, 0.06, 0.12), P('head', 0, -0.03, -0.01)], [R(0.13), R(0.115), R(0.105)], [R(0.18), R(0.14), R(0.115)], 0.05), 0.07 * k]);
    const h = D.head, H = (x, y, z) => [x * k, h[1] + y * k, h[2] + z * k];
    L.push([ell(H(0, 0.0, 0.03), [0.098 * k, 0.095 * k, 0.125 * k]), 0.04 * k], [ell(H(0.055, -0.045, 0.065), [0.048 * k, 0.055 * k, 0.075 * k]), 0.03 * k],
      [loft([H(0, 0.0, 0.09), H(0, -0.026, 0.165), H(0, -0.045, 0.205)], [0.062 * k, 0.050 * k, 0.045 * k], [0.066 * k, 0.050 * k, 0.040 * k], 0.02), 0.035 * k],
      [ell(H(0.029, -0.064, 0.196), [0.038 * k, 0.034 * k, 0.042 * k]), 0.014 * k], [ell(H(0, -0.024, 0.232), [0.027 * k, 0.019 * k, 0.014 * k]), 0.008 * k],
      [loft([H(0, -0.090, 0.05), H(0, -0.112, 0.14), H(0, -0.108, 0.195)], [0.062 * k, 0.046 * k, 0.034 * k], [0.032 * k, 0.028 * k, 0.026 * k], 0.02), 0.012 * k],
      [cone(H(0.018, 0.045, 0.115), H(0.062, 0.034, 0.085), 0.014 * k, 0.012 * k), 0.018 * k], [ell(H(0.078, 0.085, -0.005), [0.034 * k, 0.040 * k, 0.016 * k], basisAlong([0.45, 0.85, 0.1])), 0.016 * k]);
  } else if (sp === 'bear') {
    const h = D.head, H = (x, y, z) => [x, h[1] + y, h[2] + z];
    L.push([loft([P('neck', 0, 0, -0.05), P('neck', 0, 0.02, 0.14), P('head', 0, -0.02, -0.02)], [0.20, 0.17, 0.14], [0.22, 0.19, 0.15], 0.05), 0.10], [ell(H(0, 0.005, 0.03), [0.125, 0.115, 0.14]), 0.05], [ell(H(0.07, -0.05, 0.04), [0.06, 0.07, 0.09]), 0.04],
      [loft([H(0, -0.03, 0.12), H(0, -0.055, 0.24), H(0, -0.07, 0.315)], [0.066, 0.050, 0.042], [0.064, 0.046, 0.040], 0.02), 0.04], [ell(H(0, -0.045, 0.342), [0.030, 0.020, 0.016]), 0.008],
      [loft([H(0, -0.125, 0.06), H(0, -0.135, 0.18), H(0, -0.130, 0.285)], [0.062, 0.042, 0.028], [0.030, 0.024, 0.018], 0.02), 0.014], [cone(H(0.02, 0.045, 0.125), H(0.07, 0.035, 0.09), 0.016, 0.013), 0.02], [ell(H(0.098, 0.105, -0.02), [0.042, 0.045, 0.020], basisAlong([0.5, 0.85, 0])), 0.018]);
  } else if (sp === 'bull') {
    L.push([loft([P('neck', 0, -0.05, -0.12), P('neck', 0, 0.0, 0.14), P('head', 0, -0.02, -0.02)], [0.19, 0.155, 0.115], [0.33, 0.24, 0.15], 0.06), 0.10],
      [loft([P('head', 0, 0.03, 0.0), P('head', 0, -0.09, 0.13), P('nose', 0, 0.02, -0.02)], [0.132, 0.112, 0.092], [0.135, 0.120, 0.095], 0.04), 0.05], [ell(P('nose', 0, 0.0, 0.025), [0.094, 0.070, 0.052]), 0.03],
      [loft([P('jaw', 0, -0.03, 0.02), P('nose', 0, -0.085, -0.06)], [0.090, 0.068], [0.055, 0.042], 0.02), 0.014], [ell(P('head', 0.10, 0.02, 0.06), [0.028, 0.030, 0.045]), 0.03], [ell(P('head', 0.20, 0.045, -0.05), [0.10, 0.042, 0.022], [V.norm([0.95, -0.12, -0.28]), [0.12, 0.99, 0], V.norm([0.28, 0, 0.95])]), 0.02], [ell(P('head', 0, 0.125, 0.0), [0.09, 0.05, 0.06]), 0.03]);
  } else {
    L.push([loft([P('neck', 0, -0.10, -0.08), P('neck', 0, 0.16, 0.12), P('head', 0, -0.14, -0.10), P('head', 0, -0.02, 0.0)], [0.115, 0.080, 0.064, 0.060], [0.235, 0.165, 0.115, 0.10], 0.06), 0.08],
      [loft([P('head', 0, 0.0, 0.0), P('head', 0, -0.14, 0.15), P('nose', 0, 0.03, -0.03)], [0.076, 0.062, 0.048], [0.098, 0.082, 0.056], 0.04), 0.03], [ell(P('head', 0.036, -0.10, 0.02), [0.034, 0.075, 0.075]), 0.03], [ell(P('nose', 0, -0.005, 0.01), [0.048, 0.044, 0.044]), 0.02],
      [loft([P('jaw', 0, -0.05, 0.05), P('nose', 0, -0.062, -0.04)], [0.044, 0.032], [0.035, 0.022], 0.02), 0.012], [cone(P('head', 0.045, 0.085, -0.03), P('head', 0.058, 0.205, -0.02), 0.026, 0.006), 0.014], [ell(P('head', 0.062, -0.012, 0.055), [0.018, 0.026, 0.034]), 0.02]);
  }
  // ---- 四肢 ----
  const f = [D.fU, D.fL, D.fP, D.fT], h = [D.hU, D.hL, D.hP, D.hT];
  const rr = cat ? { f: [0.080, 0.058, 0.042, 0.040], h: [0.115, 0.062, 0.034, 0.038] } : { bear: { f: [0.135, 0.105, 0.078, 0.07], h: [0.165, 0.110, 0.074, 0.068] }, bull: { f: [0.115, 0.078, 0.046, 0.045], h: [0.150, 0.088, 0.048, 0.045] }, horse: { f: [0.098, 0.068, 0.040, 0.034], h: [0.140, 0.080, 0.042, 0.034] } }[sp];
  const m = cat ? k * slim : 1, sc = (a) => a.map((v) => v * m);
  L.push([chain([f[0], f[1], f[2]], sc([rr.f[0], rr.f[1], rr.f[2]]), 0.03 * m), 0.06 * m], [chain([h[0], h[1], h[2]], sc([rr.h[0], rr.h[1], rr.h[2]]), 0.03 * m), 0.06 * m]);
  L.push([mus(D.chest, f[0], 0.7, [0.06 * m, 0.02, 0.02], [0.05 * m, 0.55, 0.12 * m]), 0.05 * m], [mus(f[0], f[1], 0.3, [0.012, 0, -0.055 * m], [rr.f[0] * 0.62 * m, 0.55, rr.f[0] * 0.8 * m]), 0.03 * m], [mus(f[1], f[2], 0.25, [0.008, 0, 0.012 * m], [rr.f[1] * 0.9 * m, 0.42, rr.f[1] * 0.95 * m]), 0.025 * m],
    [mus(h[0], h[1], 0.35, [0.022 * m, 0, 0.045 * m], [rr.h[0] * 0.62 * m, 0.62, rr.h[0] * 0.85 * m]), 0.04 * m], [mus(h[0], h[1], 0.45, [0.014 * m, 0, -0.085 * m], [rr.h[0] * 0.58 * m, 0.72, rr.h[0] * 0.75 * m]), 0.04 * m], [mus(h[1], h[2], 0.28, [0, 0.01, -0.012 * m], [rr.h[1] * 0.80 * m, 0.42, rr.h[1] * 0.95 * m]), 0.025 * m]);
  for (const [a, b, q] of [[f[2], f[3], rr.f], [h[2], h[3], rr.h]]) {
    if (hoof) {
      const fet = V.lerp(a, b, 0.72); fet[2] -= 0.018;
      L.push([ell(a, [q[2] * 1.18, q[2] * 1.5, q[2] * 1.25]), 0.02], [cone(a, fet, q[2] * 0.82, q[3] * 0.82), 0.02], [ell(fet, [q[3] * 1.12, q[3] * 1.2, q[3] * 1.25]), 0.02], [cone(fet, [b[0], 0.075, b[2] + 0.03], q[3] * 0.9, q[3] * 1.05), 0.015]);
      const hf = cone([b[0], 0.085, b[2] + 0.028], [b[0], 0.012, b[2] + 0.05], q[3] * 1.05, q[3] * 1.45);
      L.push([(x, y, z) => { let d = Math.max(hf(x, y, z), 0.001 - y); if (sp === 'bull') d = smax(d, 0.006 - Math.abs(x - b[0]), 0.008); return d; }, 0.008]);
    } else {
      const w = q[3] * m * (sp === 'bear' ? 1.05 : 1.0);
      L.push([cone(a, [b[0], b[1] + 0.02 * m, b[2] - 0.02 * m], q[2] * m, w), 0.02 * m]);
      for (const o of [-0.036, -0.013, 0.012, 0.034]) L.push([ell([b[0] + o * m * (w / m / 0.04), 0.027 * m * (w / m / 0.04), b[2] + (0.05 - Math.abs(o) * 0.6) * m], [0.0175 * m * (w / m / 0.04), 0.026 * m * (w / m / 0.04), 0.038 * m * (w / m / 0.04)]), 0.010 * m]);
    }
  }
  // ---- 尾 ----
  const tr = cat ? [0.045, 0.026, 0.021, 0.017] : sp === 'bear' ? [0.06, 0.05, 0.04, 0.03] : sp === 'bull' ? [0.055, 0.030, 0.022, 0.018] : [0.05, 0.035, 0.03, 0.02];
  L.push([chain([D.t1, D.t2, D.t3, D.tE], sc(tr), 0.03 * m), 0.05 * m]);
  if (sp === 'lion') L.push([ell(D.tE, [0.035, 0.040, 0.07]), 0.02]);
  if (sp === 'bull') L.push([ell(V.add(D.tE, [0, 0.02, 0]), [0.035, 0.10, 0.035]), 0.02]);
  const base = union(L);
  // ---- 口裂、眼窝、鼻孔 ----
  const jaw = D.jaw, nose = D.nose, md = V.norm(V.sub([0, nose[1], nose[2]], [0, jaw[1], jaw[2]])), eyeP = eyes(sp);
  const lipOff = cat ? -0.030 * k : sp === 'bear' ? -0.040 : sp === 'bull' ? -0.050 : -0.036;
  const mouthLen = cat ? 0.10 * k : sp === 'bear' ? 0.12 : sp === 'bull' ? 0.30 : 0.36;
  const front = V.len(V.sub([0, nose[1], nose[2]], [0, jaw[1], jaw[2]])) - (cat ? 0.05 * k : 0.02);
  const cut = (x, y, z) => { const s = (y - jaw[1]) * md[1] + (z - jaw[2]) * md[2], u = (y - jaw[1]) * md[2] - (z - jaw[2]) * md[1]; const th = 0.0030 + 0.009 * smoothstep(mouthLen, mouthLen + 0.05, s) * smoothstep(0.045 * m, 0.02 * m, Math.abs(x)) * smoothstep(front, front - 0.05, s); return Math.max(Math.abs(u - lipOff + 0.012 * m * smoothstep(0.02, 0.05, Math.abs(x) / m)) - th, mouthLen - s, Math.abs(x) - 0.2); };
  const nst = cat ? ell([0.014 * k, D.head[1] - 0.028 * k, D.head[2] + 0.243 * k], [0.006 * k, 0.006 * k, 0.010 * k]) : sp === 'bear' ? ell([0.014, D.head[1] - 0.046, D.head[2] + 0.356], [0.007, 0.008, 0.012]) : ell([sp === 'bull' ? 0.042 : 0.026, nose[1] + 0.012, nose[2] + (sp === 'bull' ? 0.06 : 0.036)], [0.013, 0.016, 0.022]);
  const sock = ell(eyeP.c, [eyeP.r * 1.25, eyeP.r * 1.0, eyeP.r * 1.5]);
  const F = (x, y, z) => { x = Math.abs(x); let d = base(x, y, z); if (z > jaw[2] && y > 0.8) { d = smax(d, -cut(x, y, z), 0.006); d = smax(d, -nst(x, y, z), 0.005); d = smax(d, -sock(x, y, z), 0.012); } return d; };
  // ---- 权重 ----
  const J = beastJoints(sp), E = { pelvis: [0, D.pelvis[1], D.pelvis[2] - 0.05], spine: V.lerp(D.spine, D.chest, 0.6), chest: V.lerp(D.chest, D.neck, 0.7), neck: V.lerp(D.neck, D.head, 0.85), head: [0, nose[1], nose[2]], fUL: V.lerp(f[0], f[1], 0.9), fLL: V.lerp(f[1], f[2], 0.92), fPL: f[3], hUL: V.lerp(h[0], h[1], 0.9), hLL: V.lerp(h[1], h[2], 0.92), hPL: h[3], t1: V.lerp(D.t1, D.t2, 0.8), t2: V.lerp(D.t2, D.t3, 0.9), t3: D.tE };
  const RR = cat ? { pelvis: 0.17, spine: 0.19, chest: 0.19, neck: 0.14, head: 0.10, fUL: 0.085, fLL: 0.055, fPL: 0.045, hUL: 0.12, hLL: 0.055, hPL: 0.045, t1: 0.05, t2: 0.04, t3: 0.04 } : { pelvis: 0.25, spine: 0.27, chest: 0.27, neck: 0.18, head: 0.13, fUL: 0.12, fLL: 0.075, fPL: 0.055, hUL: 0.16, hLL: 0.08, hPL: 0.055, t1: 0.06, t2: 0.05, t3: 0.05 };
  const SG = Object.keys(E).map((n) => [n, cone(J[n], E[n], 0, 0), RR[n] * m]);
  const weights = (x, y, z) => {
    const s = (y - jaw[1]) * md[1] + (z - jaw[2]) * md[2], u = (y - jaw[1]) * md[2] - (z - jaw[2]) * md[1];
    if (z > jaw[2] - 0.02 && y > 0.6 * (cat ? k : 1) && u < lipOff - 0.002 && s > 0.02) { const t = smoothstep(0.02, mouthLen, s); return [[IDX.jaw, t], [IDX.head, 1 - t]]; }
    const ax = Math.abs(x), l = SG.map(([n, g, r]) => [n, 1 / Math.max(g(ax, y, z) / r, 0.05) ** 5]).sort((a, b) => b[1] - a[1]).slice(0, 4), t = l.reduce((a, b) => a + b[1], 0);
    return l.map(([n, w]) => [IDX[x < 0 && /L$/.test(n) ? n.slice(0, -1) + 'R' : n], w / t]);
  };
  // ---- 毛色 ----
  const color = (x, y, z, n) => {
    const ax = Math.abs(x), nz = fbm3(x * 22, y * 22, z * 22, 3), inMouth = cutDark(ax, y, z), leg = smoothstep(0.62, 0.40, y / kk);
    let c;
    const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
    const under = smoothstep(0.1, -0.7, n[1]) * smoothstep(0.45 * kk, 0.6 * kk, y);
    if (cat) {
      c = sp === 'lion' ? [0.66, 0.44, 0.22] : sp === 'tiger' ? [0.80, 0.39, 0.12] : [0.76, 0.52, 0.24];
      const pale = sp === 'lion' ? [0.80, 0.64, 0.44] : [0.90, 0.84, 0.72];
      c = lerp3(c, pale, clamp(under + smoothstep(0.03, 0.0, Math.hypot(ax - 0.03 * k, (y - (D.head[1] - 0.075 * k)), z - (D.head[2] + 0.19 * k)) - 0.045 * k) * 0.9 + (sp === 'tiger' ? smoothstep(0.02, 0, Math.hypot(ax - 0.075 * k, y - D.head[1] + 0.05 * k, z - D.head[2] - 0.06 * k) - 0.03) * 0.8 : 0), 0, 1));
      const nd = Math.hypot(ax * 1.0, y - (D.head[1] - 0.030 * k), z - (D.head[2] + 0.24 * k)); c = lerp3(c, [0.12, 0.055, 0.05], smoothstep(0.030 * k, 0.020 * k, nd));
      if (sp === 'lion') c = lerp3(c, [0.12, 0.07, 0.04], smoothstep(0.10, 0.05, Math.hypot(x, y - D.tE[1], z - D.tE[2])));
    } else if (sp === 'bear') { c = lerp3([0.20, 0.115, 0.06], [0.30, 0.19, 0.11], nz); c = lerp3(c, [0.42, 0.30, 0.19], smoothstep(D.head[2] + 0.14, D.head[2] + 0.22, z)); c = lerp3(c, [0.03, 0.022, 0.02], smoothstep(0.035, 0.024, Math.hypot(ax, y - D.head[1] + 0.047, z - D.head[2] - 0.345))); c = lerp3(c, [0.10, 0.06, 0.035], leg * 0.6); }
    else if (sp === 'bull') { c = lerp3([0.055, 0.032, 0.022], [0.11, 0.06, 0.035], nz); c = lerp3(c, [0.34, 0.26, 0.20], smoothstep(0.09, 0.05, Math.hypot(ax * 0.8, y - nose[1], z - nose[2] - 0.03)) * 0.6); if (y < 0.085) c = [0.05, 0.045, 0.04]; }
    else { c = lerp3([0.27, 0.125, 0.055], [0.36, 0.175, 0.08], nz); c = lerp3(c, [0.05, 0.03, 0.022], leg * 0.9); c = lerp3(c, [0.10, 0.06, 0.05], smoothstep(0.10, 0.05, Math.hypot(ax, y - nose[1], z - nose[2])) * 0.7); if (y < 0.085) c = [0.09, 0.075, 0.06]; if (ax < 0.022 && z > D.head[2] + 0.03 && n[2] > 0.2) c = [0.78, 0.74, 0.68]; }
    c = lerp3(c, [0.20, 0.035, 0.03], inMouth);
    const e = Math.hypot(ax - eyeP.c[0], y - eyeP.c[1], z - eyeP.c[2]); c = lerp3(c, [0.03, 0.02, 0.018], smoothstep(eyeP.r * 1.9, eyeP.r * 1.45, e) * 0.9);
    const g = 0.82 + 0.36 * nz; return c.map((v) => Math.sqrt(clamp(v * g, 0, 1)));       // 开方编码，运行时平方还原，保住暗部精度
  };
  const cutDark = (ax, y, z) => { const s = (y - jaw[1]) * md[1] + (z - jaw[2]) * md[2], u = (y - jaw[1]) * md[2] - (z - jaw[2]) * md[1]; return s > mouthLen * 0.95 && s < front - 0.01 && Math.abs(u - lipOff) < 0.017 * m && ax < 0.033 * m * (hoof ? 1.5 : 1) && z < nose[2] + 0.02 ? 1 : 0; };
  const top = Math.max(D.head[1], D.neck[1]) + 0.32 * kk, step = cat ? 0.0078 * k : 0.010;
  const part = (tris, st) => ({ f: F, lo: [-0.40, -0.03, D.tE[2] - 0.22], hi: [0.40, top, nose[2] + 0.18], step: st, tris, color, weights, aoR: 0.09, smoothW: 10, keep: (x, y, z) => (z > D.head[2] ? 5 : y < 0.12 ? 2 : 1) });
  const out = { [sp]: part(cat ? 15000 : 15000, step), [sp + '_lo']: part(4500, step * 1.7) };
  if (sp === 'lion') {
    const h0 = D.head, c1 = [0, h0[1] - 0.02, h0[2] - 0.05], mb = union([[ell(c1, [0.185, 0.21, 0.115]), 0], [ell([0, h0[1] - 0.10, h0[2] - 0.16], [0.19, 0.25, 0.17]), 0.08], [ell([0, h0[1] - 0.24, h0[2] - 0.26], [0.15, 0.24, 0.17]), 0.08], [ell([0, h0[1] - 0.05, h0[2] - 0.30], [0.115, 0.17, 0.18]), 0.08]]);
    const face = ell([0, h0[1] - 0.015, h0[2] + 0.11], [0.115, 0.112, 0.17]);
    const mf = (x, y, z) => { const lock = 0.020 * Math.sin(Math.atan2(x, y - c1[1]) * 17 + 3 * noise3(x * 12, y * 12, z * 12) + z * 14) + 0.030 * (fbm3(x * 14, y * 14, z * 14, 3) - 0.5); return smax(mb(x, y, z) - lock, -face(x, y, z), 0.03) * 0.8; };
    out.mane = { f: mf, lo: [-0.26, 0.62, 0.2], hi: [0.26, 1.50, 0.95], step: 0.010, tris: 6000, aoR: 0.10, weights: (x, y, z) => { const t = smoothstep(h0[2] - 0.30, h0[2] - 0.05, z + (y - h0[1]) * 0.4); return [[IDX.head, t], [IDX.neck, (1 - t) * 0.75], [IDX.chest, (1 - t) * 0.25]]; },
      color: (x, y, z) => { const t = smoothstep(0.24, 0.05, Math.hypot(x, y - h0[1], (z - h0[2]) * 0.6)), n = fbm3(x * 30, y * 12, z * 30, 3), a = [mix(0.10, 0.50, t), mix(0.05, 0.28, t), mix(0.028, 0.12, t)]; return a.map((v) => Math.sqrt(v * (0.6 + 0.8 * n))); } };
  }
  return out;
}
export function eyes(sp) {
  const D = DEFS[sp], h = D.head, k = sp === 'tiger' ? 1.04 : sp === 'leopard' ? 0.78 : 1;
  if (sp === 'bear') return { c: [0.052, h[1] + 0.012, h[2] + 0.142], r: 0.0115 };
  if (sp === 'bull') return { c: [0.112, h[1] + 0.005, h[2] + 0.085], r: 0.020 };
  if (sp === 'horse') return { c: [0.072, h[1] - 0.035, h[2] + 0.075], r: 0.021 };
  return { c: [0.046 * k, h[1] + 0.014 * k, h[2] + 0.128 * k], r: 0.0135 * k };
}
export default Object.assign({}, ...['lion', 'tiger', 'leopard', 'bear', 'bull', 'horse'].map(build));
