// SDF 雕刻工具：隐式曲面基本体、平滑布尔、稀疏求值 + 表面网格（Surface Nets）、二次误差减面、法线/AO/颜色/蒙皮权重烘焙
export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  mad: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export function smin(a, b, k) { if (k <= 0) return a < b ? a : b; const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }
export const smax = (a, b, k) => -smin(-a, -b, k);

// ---------- 基本体：返回 f(x,y,z) ----------
/** 有向椭球。basis = [u, v, w] 三轴单位向量，r 对应半径 */
export function ell(c, r, basis = null) {
  const [cx, cy, cz] = c, ix = 1 / r[0], iy = 1 / r[1], iz = 1 / r[2];
  const f = (a, b, d) => {
    const px = a * ix, py = b * iy, pz = d * iz;
    const k0 = Math.sqrt(px * px + py * py + pz * pz);
    const qx = px * ix, qy = py * iy, qz = pz * iz;
    const k1 = Math.sqrt(qx * qx + qy * qy + qz * qz);
    return k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1;
  };
  if (!basis) return (x, y, z) => f(x - cx, y - cy, z - cz);
  const [u, v, w] = basis;
  return (x, y, z) => { x -= cx; y -= cy; z -= cz; return f(x * u[0] + y * u[1] + z * u[2], x * v[0] + y * v[1] + z * v[2], x * w[0] + y * w[1] + z * w[2]); };
}
/** 变半径胶囊：a→b，半径 ra→rb */
export function cone(a, b, ra, rb) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l2 = dx * dx + dy * dy + dz * dz || 1e-9;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const t = clamp((px * dx + py * dy + pz * dz) / l2, 0, 1);
    return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t);
  };
}
/** 折线管：pts 点列，rs 半径列 */
export function chain(pts, rs, k = 0.01) {
  const cs = []; for (let i = 0; i < pts.length - 1; i++) cs.push(cone(pts[i], pts[i + 1], rs[i], rs[i + 1]));
  return (x, y, z) => { let d = cs[0](x, y, z); for (let i = 1; i < cs.length; i++) d = smin(d, cs[i](x, y, z), k); return d; };
}
/** 圆角盒 */
export function rbox(c, h, r = 0.005, basis = null) {
  const [u, v, w] = basis || [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  return (x, y, z) => {
    x -= c[0]; y -= c[1]; z -= c[2];
    const qx = Math.abs(x * u[0] + y * u[1] + z * u[2]) - h[0] + r, qy = Math.abs(x * v[0] + y * v[1] + z * v[2]) - h[1] + r, qz = Math.abs(x * w[0] + y * w[1] + z * w[2]) - h[2] + r;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
  };
}
/** 以 dir 为“长轴 v”的正交基：u 尽量靠近 side */
export function basisAlong(dir, side = [1, 0, 0]) {
  const v = V.norm(dir);
  let u = V.sub(side, V.mul(v, V.dot(side, v))); u = V.norm(u);
  return [u, v, V.cross(u, v)];
}
/** 组合：[[f, k], ...] 逐个平滑并 */
export function union(list) {
  return (x, y, z) => { let d = list[0][0](x, y, z); for (let i = 1; i < list.length; i++) d = smin(d, list[i][0](x, y, z), list[i][1]); return d; };
}
export const mirror = (f) => (x, y, z) => f(Math.abs(x), y, z);

// ---------- 噪声 ----------
function h3(x, y, z) { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 0x5bd1e995); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const f = (t) => t * t * (3 - 2 * t);
  const u = f(x - xi), v = f(y - yi), w = f(z - zi);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h3(xi, yi, zi), h3(xi + 1, yi, zi), u), L(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), u), v),
    L(L(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), u), L(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), u), v), w);
}
export const fbm3 = (x, y, z, o = 4) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * noise3(x, y, z); n += a; a *= 0.5; x *= 2.03; y *= 2.01; z *= 2.02; } return s / n; };

// ---------- 网格化：稀疏块求值 + Surface Nets ----------
export function mesh(f, lo, hi, step) {
  const nx = Math.ceil((hi[0] - lo[0]) / step) + 1, ny = Math.ceil((hi[1] - lo[1]) / step) + 1, nz = Math.ceil((hi[2] - lo[2]) / step) + 1;
  const D = new Float32Array(nx * ny * nz).fill(1);
  const B = 8, sx = nx, sxy = nx * ny;
  const rad = step * B * 0.5 * Math.sqrt(3) * 1.9 + step * 2;
  for (let bz = 0; bz < nz; bz += B) for (let by = 0; by < ny; by += B) for (let bx = 0; bx < nx; bx += B) {
    const d = f(lo[0] + (bx + B / 2) * step, lo[1] + (by + B / 2) * step, lo[2] + (bz + B / 2) * step);
    const far = Math.abs(d) > rad;
    for (let k = bz; k < Math.min(bz + B, nz); k++) for (let j = by; j < Math.min(by + B, ny); j++) for (let i = bx; i < Math.min(bx + B, nx); i++)
      D[i + j * sx + k * sxy] = far ? d : f(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step);
  }
  const vid = new Int32Array(nx * ny * nz).fill(-1);
  const P = [], I = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const b = i + j * sx + k * sxy;
    const c = [D[b], D[b + 1], D[b + sx], D[b + sx + 1], D[b + sxy], D[b + sxy + 1], D[b + sxy + sx], D[b + sxy + sx + 1]];
    let m = 0; for (let q = 0; q < 8; q++) if (c[q] < 0) m |= 1 << q;
    if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    const E = (a, bq, ax) => {
      if ((c[a] < 0) === (c[bq] < 0)) return;
      const t = c[a] / (c[a] - c[bq]);
      let px = a & 1, py = (a >> 1) & 1, pz = (a >> 2) & 1;
      if (ax === 0) px = t; else if (ax === 1) py = t; else pz = t;
      x += px; y += py; z += pz; n++;
    };
    E(0, 1, 0); E(2, 3, 0); E(4, 5, 0); E(6, 7, 0); E(0, 2, 1); E(1, 3, 1); E(4, 6, 1); E(5, 7, 1); E(0, 4, 2); E(1, 5, 2); E(2, 6, 2); E(3, 7, 2);
    vid[b] = P.length / 3;
    P.push(lo[0] + (i + x / n) * step, lo[1] + (j + y / n) * step, lo[2] + (k + z / n) * step);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const b = i + j * sx + k * sxy, s = D[b] < 0;
    const quad = (o, a, c, fl) => { // 边 b→b+o 两侧
      if (s === D[b + o] < 0) return;
      const v0 = vid[b], v1 = vid[b - a], v2 = vid[b - a - c], v3 = vid[b - c];
      if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) return;
      if (s !== fl) I.push(v0, v1, v2, v0, v2, v3); else I.push(v0, v2, v1, v0, v3, v2);
    };
    quad(1, sx, sxy, false); quad(sx, sxy, 1, false); quad(sxy, 1, sx, false);
  }
  return { P: new Float32Array(P), I: new Uint32Array(I) };
}

/** 把顶点投影回真实曲面（牛顿两步），提高精度 */
export function project(m, f, step) {
  const e = step * 0.5;
  for (let it = 0; it < 2; it++) for (let i = 0; i < m.P.length; i += 3) {
    const x = m.P[i], y = m.P[i + 1], z = m.P[i + 2], d = f(x, y, z);
    if (Math.abs(d) > step * 1.5) continue;
    const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1;
    m.P[i] -= (gx / l) * d * 0.8; m.P[i + 1] -= (gy / l) * d * 0.8; m.P[i + 2] -= (gz / l) * d * 0.8;
  }
}

/** 二次误差边折叠减面（sp4cerat 算法的 JS 版）。weight(x,y,z) 可提高局部保留度 */
export function simplify(m, target, weight = null) {
  let nv = m.P.length / 3, nt = m.I.length / 3;
  if (nt <= target) return m;
  const P = Float64Array.from(m.P), Q = new Float64Array(nv * 10);
  let T = Int32Array.from(m.I), del = new Uint8Array(nt), N = new Float64Array(nt * 3), err = new Float64Array(nt * 4), dirty = new Uint8Array(nt);
  let tstart = new Int32Array(nv), tcount = new Int32Array(nv), refs = null;
  const W = new Float64Array(nv).fill(1);
  if (weight) for (let i = 0; i < nv; i++) W[i] = weight(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
  const nrm = (a, b, c) => {
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1e-20; return [x / l, y / l, z / l];
  };
  for (let t = 0; t < nt; t++) {
    const a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2], [x, y, z] = nrm(a, b, c), d = -(x * P[a * 3] + y * P[a * 3 + 1] + z * P[a * 3 + 2]);
    N[t * 3] = x; N[t * 3 + 1] = y; N[t * 3 + 2] = z;
    for (const v of [a, b, c]) { const o = v * 10, w = W[v]; Q[o] += w * x * x; Q[o + 1] += w * x * y; Q[o + 2] += w * x * z; Q[o + 3] += w * x * d; Q[o + 4] += w * y * y; Q[o + 5] += w * y * z; Q[o + 6] += w * y * d; Q[o + 7] += w * z * z; Q[o + 8] += w * z * d; Q[o + 9] += w * d * d; }
  }
  const verr = (a, b, x, y, z) => {
    const i = a * 10, j = b * 10, q = (k) => Q[i + k] + Q[j + k];
    return q(0) * x * x + 2 * q(1) * x * y + 2 * q(2) * x * z + 2 * q(3) * x + q(4) * y * y + 2 * q(5) * y * z + 2 * q(6) * y + q(7) * z * z + 2 * q(8) * z + q(9);
  };
  const out = [0, 0, 0];
  const calc = (a, b) => {
    const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], bx = P[b * 3], by = P[b * 3 + 1], bz = P[b * 3 + 2];
    const mx = (ax + bx) / 2, my = (ay + by) / 2, mz = (az + bz) / 2;
    const e1 = verr(a, b, ax, ay, az), e2 = verr(a, b, bx, by, bz), e3 = verr(a, b, mx, my, mz);
    const L = 1e-7 * ((ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2);
    if (e3 <= e1 && e3 <= e2) { out[0] = mx; out[1] = my; out[2] = mz; return e3 + L; }
    if (e1 <= e2) { out[0] = ax; out[1] = ay; out[2] = az; return e1 + L; }
    out[0] = bx; out[1] = by; out[2] = bz; return e2 + L;
  };
  const terr = (t) => { const a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2]; const e0 = calc(a, b), e1 = calc(b, c), e2 = calc(c, a); err[t * 4] = e0; err[t * 4 + 1] = e1; err[t * 4 + 2] = e2; err[t * 4 + 3] = Math.min(e0, e1, e2); };
  for (let t = 0; t < nt; t++) terr(t);
  let refsLen = 0;
  const rebuild = () => {
    let k = 0; for (let t = 0; t < nt; t++) if (!del[t]) { if (k !== t) { T.copyWithin(k * 3, t * 3, t * 3 + 3); N.copyWithin(k * 3, t * 3, t * 3 + 3); err.copyWithin(k * 4, t * 4, t * 4 + 4); } k++; }
    nt = k; del = new Uint8Array(nt); dirty = new Uint8Array(nt);
    tcount.fill(0); for (let i = 0; i < nt * 3; i++) tcount[T[i]]++;
    let s = 0; for (let v = 0; v < nv; v++) { tstart[v] = s; s += tcount[v]; tcount[v] = 0; }
    refs = new Int32Array(s * 6 + 1024); refsLen = s;
    for (let t = 0; t < nt; t++) for (let j = 0; j < 3; j++) { const v = T[t * 3 + j]; refs[tstart[v] + tcount[v]++] = t * 4 + j; }
  };
  let alive = nt;
  for (let iter = 0; iter < 140 && alive > target; iter++) {
    if (iter % 5 === 0) rebuild();
    dirty.fill(0);
    const th = 1e-12 * Math.pow(iter + 3, 5.2);
    for (let t = 0; t < nt && alive > target; t++) {
      if (del[t] || dirty[t] || err[t * 4 + 3] > th) continue;
      for (let j = 0; j < 3; j++) {
        if (err[t * 4 + j] > th) continue;
        const a = T[t * 3 + j], b = T[t * 3 + ((j + 1) % 3)];
        calc(a, b); const px = out[0], py = out[1], pz = out[2];
        const flipped = (v0, v1) => {
          for (let k = 0; k < tcount[v0]; k++) {
            const r = refs[tstart[v0] + k], tt = r >> 2, s = r & 3; if (del[tt]) continue;
            const i1 = T[tt * 3 + ((s + 1) % 3)], i2 = T[tt * 3 + ((s + 2) % 3)];
            if (i1 === v1 || i2 === v1) continue;
            const ax = P[i1 * 3] - px, ay = P[i1 * 3 + 1] - py, az = P[i1 * 3 + 2] - pz, bx = P[i2 * 3] - px, by = P[i2 * 3 + 1] - py, bz = P[i2 * 3 + 2] - pz;
            const la = Math.hypot(ax, ay, az) || 1e-20, lb = Math.hypot(bx, by, bz) || 1e-20;
            if (Math.abs((ax * bx + ay * by + az * bz) / (la * lb)) > 0.998) return true;
            const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = Math.hypot(nx, ny, nz) || 1e-20;
            if ((nx * N[tt * 3] + ny * N[tt * 3 + 1] + nz * N[tt * 3 + 2]) / l < 0.25) return true;
          }
          return false;
        };
        if (flipped(a, b) || flipped(b, a)) continue;
        P[a * 3] = px; P[a * 3 + 1] = py; P[a * 3 + 2] = pz;
        for (let q = 0; q < 10; q++) Q[a * 10 + q] += Q[b * 10 + q];
        const s0 = refsLen;
        if (refsLen + tcount[a] + tcount[b] > refs.length) { const nr = new Int32Array(refs.length * 2); nr.set(refs); refs = nr; }
        for (const v0 of [a, b]) for (let k = 0; k < tcount[v0]; k++) {
          const r = refs[tstart[v0] + k], tt = r >> 2, s = r & 3; if (del[tt]) continue;
          const i1 = T[tt * 3 + ((s + 1) % 3)], i2 = T[tt * 3 + ((s + 2) % 3)], ot = v0 === a ? b : a;
          if (i1 === ot || i2 === ot) { del[tt] = 1; alive--; continue; }
          T[tt * 3 + s] = a; dirty[tt] = 1;
          const nn = nrm(T[tt * 3], T[tt * 3 + 1], T[tt * 3 + 2]); N[tt * 3] = nn[0]; N[tt * 3 + 1] = nn[1]; N[tt * 3 + 2] = nn[2];
          terr(tt); refs[refsLen++] = r;
        }
        tstart[a] = s0; tcount[a] = refsLen - s0; tcount[b] = 0;
        break;
      }
    }
  }
  const map = new Int32Array(nv).fill(-1), OP = [], OI = [];
  for (let t = 0; t < nt; t++) if (!del[t]) {
    const q = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]]; if (q[0] === q[1] || q[1] === q[2] || q[0] === q[2]) continue;
    for (const v of q) { if (map[v] < 0) { map[v] = OP.length / 3; OP.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); } OI.push(map[v]); }
  }
  return { P: new Float32Array(OP), I: new Uint32Array(OI) };
}

/** 完整烘焙一个部件：{ f, lo, hi, step, tris, color(x,y,z,n)→[r,g,b], weights(x,y,z)→[[bone, w]...], occl } */
export function bakePart({ f, lo, hi, step, tris, color, weights, keep = null, occl = null, aoR = 0.05, eps = null, smoothW = 6, nf = f }) {
  let m = mesh(f, lo, hi, step);
  const raw = m.I.length / 3;
  project(m, f, step);
  m = simplify(m, tris, keep);
  const n = m.P.length / 3, N = new Float32Array(n * 3), C = new Float32Array(n * 4), e = eps || step * 0.6;
  const O = occl || f;
  for (let i = 0; i < n; i++) {
    const x = m.P[i * 3], y = m.P[i * 3 + 1], z = m.P[i * 3 + 2];
    let gx = nf(x + e, y, z) - nf(x - e, y, z), gy = nf(x, y + e, z) - nf(x, y - e, z), gz = nf(x, y, z + e) - nf(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
    N[i * 3] = gx; N[i * 3 + 1] = gy; N[i * 3 + 2] = gz;
    let o = 0, w = 0;
    for (let k = 1; k <= 5; k++) { const h = (aoR * k) / 5, ww = 1 / k; o += ww * clamp((h - O(x + gx * h, y + gy * h, z + gz * h)) / h, 0, 1); w += ww; }
    const c = color ? color(x, y, z, [gx, gy, gz]) : [1, 1, 1];
    C[i * 4] = c[0]; C[i * 4 + 1] = c[1]; C[i * 4 + 2] = c[2]; C[i * 4 + 3] = clamp(1 - (o / w) * 1.25, 0.12, 1);
  }
  let SI = null, SW = null;
  if (weights) {
    // 稠密权重 → 邻接平滑 → 取前四
    const bones = 32, WW = new Float32Array(n * bones);
    for (let i = 0; i < n; i++) for (const [b, w] of weights(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2])) WW[i * bones + b] += w;
    for (let it = 0; it < smoothW; it++) {
      const S = new Float32Array(WW), cnt = new Float32Array(n).fill(1);
      for (let t = 0; t < m.I.length; t += 3) for (let j = 0; j < 3; j++) {
        const a = m.I[t + j], b = m.I[t + ((j + 1) % 3)]; cnt[a]++; cnt[b]++;
        for (let q = 0; q < bones; q++) { S[a * bones + q] += WW[b * bones + q]; S[b * bones + q] += WW[a * bones + q]; }
      }
      for (let i = 0; i < n; i++) for (let q = 0; q < bones; q++) WW[i * bones + q] = S[i * bones + q] / cnt[i];
    }
    SI = new Uint8Array(n * 4); SW = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const l = []; for (let q = 0; q < bones; q++) if (WW[i * bones + q] > 0.004) l.push([q, WW[i * bones + q]]);
      l.sort((a, b) => b[1] - a[1]); l.length = Math.min(4, l.length);
      const s = l.reduce((a, b) => a + b[1], 0) || 1; let acc = 0;
      l.forEach(([b, w], k) => { SI[i * 4 + k] = b; const v = k === l.length - 1 ? 255 - acc : Math.min(255 - acc, Math.round((w / s) * 255)); SW[i * 4 + k] = v; acc += v; });
    }
  }
  return { P: m.P, I: m.I, N, C, SI, SW, raw };
}

/** 写入二进制：[u32 头长][JSON 头][数据…]，位置 16 位量化 */
export function pack(parts) {
  const head = { parts: {} }, chunks = []; let off = 0;
  const put = (ta) => { const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength), pad = (4 - (b.length % 4)) % 4, o = off; chunks.push(b, Buffer.alloc(pad)); off += b.length + pad; return o; };
  for (const [name, m] of Object.entries(parts)) {
    const n = m.P.length / 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < m.P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], m.P[i]); hi[i % 3] = Math.max(hi[i % 3], m.P[i]); }
    const q = new Uint16Array(n * 3), N = new Int8Array(n * 3), C = new Uint8Array(n * 4);
    for (let i = 0; i < m.P.length; i++) { q[i] = Math.round(((m.P[i] - lo[i % 3]) / (hi[i % 3] - lo[i % 3] || 1)) * 65535); N[i] = Math.round(m.N[i] * 127); }
    for (let i = 0; i < n * 4; i++) C[i] = Math.round(clamp(m.C[i], 0, 1) * 255);
    const I = n < 65536 ? Uint16Array.from(m.I) : m.I;
    head.parts[name] = { n, t: m.I.length / 3, lo, hi, p: put(q), nr: put(N), c: put(C), i: put(I), i32: n >= 65536, ...(m.SI ? { si: put(m.SI), sw: put(m.SW) } : {}), ...(m.meta || {}) };
  }
  let hb = Buffer.from(JSON.stringify(head)); hb = Buffer.concat([hb, Buffer.alloc((4 - (hb.length % 4)) % 4, 32)]);
  const l = Buffer.alloc(4); l.writeUInt32LE(hb.length);
  return Buffer.concat([l, hb, ...chunks]);
}
