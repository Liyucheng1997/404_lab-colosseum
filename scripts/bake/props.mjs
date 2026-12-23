// 观众坐像与装饰雕塑
import { V, ell, cone, chain, rbox, basisAlong, union, smin, smax, clamp, smoothstep, mix, noise3, fbm3 } from './sdf.mjs';
const P = {};
// 坐姿观众：座面 y=0，面朝 +Z；颜色通道 r=皮肤 g=头发 b=明暗
const ab = (f) => (x, y, z) => f(Math.abs(x), y, z);
const headS = ab(union([[ell([0, 0.875, 0.012], [0.078, 0.105, 0.092]), 0], [ell([0, 0.83, 0.04], [0.052, 0.06, 0.055]), 0.03], [cone([0, 0.875, 0.095], [0, 0.852, 0.112], 0.010, 0.014), 0.02], [cone([0, 0.80, 0.0], [0, 0.70, -0.01], 0.05, 0.06), 0.03]]));
const hairS = ab(union([[ell([0, 0.905, -0.012], [0.090, 0.088, 0.100]), 0], [ell([0, 0.86, -0.05], [0.080, 0.080, 0.062]), 0.03]]));
const drape = (x, y, z) => {
  const ax = Math.abs(x), a = Math.atan2(x, z);
  let d = union([[ell([0, 0.40, -0.02], [0.185, 0.34, 0.135]), 0], [cone([0, 0.665, -0.02], [0.155, 0.635, -0.015], 0.075, 0.062), 0.06], [ell([0, 0.06, 0.02], [0.215, 0.12, 0.18]), 0.06], [cone([0.085, 0.085, 0.02], [0.115, 0.075, 0.40], 0.095, 0.082), 0.05], [cone([0.115, 0.06, 0.40], [0.105, -0.36, 0.38], 0.080, 0.070), 0.05]])(ax, y, z);
  d = smin(d, chain([[0.15, 0.62, 0.05], [0.02, 0.40, 0.135], [-0.17, 0.20, 0.10]], [0.035, 0.040, 0.045], 0.03)(x, y, z), 0.04);                // 斜披
  return d - 0.010 * Math.sin((y * 0.8 + x * 0.9) * 42 + a) * smoothstep(0.7, 0.5, y) - 0.007 * Math.sin(x * 60 + z * 8) * smoothstep(0.15, 0.0, y);
};
const feet = ab(cone([0.105, -0.42, 0.37], [0.115, -0.44, 0.47], 0.040, 0.034));
const seated = (x, y, z) => { let d = smin(drape(x, y, z), headS(x, y, z), 0.02); d = smin(d, hairS(x, y, z), 0.004); return Math.min(d, feet(x, y, z)); };
const seatCol = (x, y, z) => { const h = hairS(x, y, z), k = headS(x, y, z), f = feet(x, y, z), d = drape(x, y, z), m = Math.min(h, k, f, d), s = 0.72 + 0.4 * fbm3(x * 16, y * 16, z * 16, 2); return [m === k || m === f ? 1 : 0, m === h ? 1 : 0, s * 0.8]; };
const box = { lo: [-0.32, -0.50, -0.26], hi: [0.32, 1.05, 0.58] };
P.seat_hi = { f: seated, ...box, step: 0.012, tris: 760, color: seatCol, aoR: 0.10, keep: (x, y) => (y > 0.76 ? 6 : 1) };
P.seat_lo = { f: seated, ...box, step: 0.034, tris: 150, color: seatCol, aoR: 0.10, keep: (x, y) => (y > 0.74 ? 5 : 1) };
const armF = union([[cone([0.215, 0.64, -0.01], [0.245, 0.40, 0.02], 0.052, 0.047), 0], [cone([0.245, 0.40, 0.02], [0.235, 0.20, 0.09], 0.036, 0.026), 0.012], [ell([0.232, 0.155, 0.11], [0.026, 0.045, 0.032]), 0.012]]);
const armC = (x, y) => [y < 0.36 ? 1 : 0, 0, 0.8];
P.arm_hi = { f: armF, lo: [0.12, 0.05, -0.12], hi: [0.34, 0.74, 0.2], step: 0.010, tris: 130, color: armC, aoR: 0.05 };
P.arm_lo = { f: armF, lo: [0.12, 0.05, -0.12], hi: [0.34, 0.74, 0.2], step: 0.02, tris: 34, color: armC, aoR: 0.05 };
// 展翅鹰徽（宽约 1.9 m，立于球上）
{
  const body = union([[ell([0, 0.62, 0], [0.15, 0.27, 0.15]), 0], [ell([0, 0.80, 0.03], [0.125, 0.15, 0.13]), 0.06], [cone([0, 0.92, 0.03], [0.035, 1.06, 0.07], 0.085, 0.068), 0.05], [ell([0.05, 1.10, 0.10], [0.066, 0.062, 0.085]), 0.02], [chain([[0.075, 1.10, 0.17], [0.09, 1.085, 0.225], [0.092, 1.04, 0.235]], [0.032, 0.022, 0.006], 0.01), 0.015]]);
  const wing = (x, y, z) => { const ax = Math.abs(x) - 0.08; if (ax < -0.1) return 0.2; const t = clamp(ax / 0.88, 0, 1), top = 0.86 + 0.42 * Math.sin(t * 2.2) - 0.10 * t * t, bot = top - 0.20 - 0.62 * Math.sin(Math.min(1, t * 1.15 + 0.12) * 2.75) * (1 - t * 0.35); const n = (ax * 13) % 1, fe = 0.018 * Math.abs(n - 0.5) * 2, zc = -0.04 - 0.16 * t * t + 0.10 * t; const jag = 0.05 * Math.abs(((ax * 13) % 1) - 0.5); return smax(smax(Math.abs(z - zc) - 0.028 * (1 - t * 0.5) - fe * smoothstep(0.02, 0.2, top - y), Math.max(y - top, bot + jag - y), 0.015), ax - 0.88, 0.02) * 0.7; };
  const legs = ab(union([[cone([0.075, 0.48, 0.02], [0.085, 0.26, 0.04], 0.07, 0.030), 0], [cone([0.085, 0.24, 0.02], [0.10, 0.215, 0.12], 0.024, 0.014), 0.01], [cone([0.085, 0.24, 0.02], [0.05, 0.215, 0.12], 0.024, 0.014), 0.01]])), tail = (x, y, z) => smax(Math.abs(z + 0.10 + (0.5 - y) * 0.25) - 0.022, Math.max(0.12 - y, y - 0.52, Math.abs(x) - 0.07 - (0.5 - y) * 0.22 - 0.012 * Math.sin(x * 90)), 0.01) * 0.8, orb = ell([0, 0.10, 0.03], [0.145, 0.145, 0.145]);
  P.eagle = { f: (x, y, z) => { const fe = 0.006 * Math.sin(y * 85 + Math.abs(x) * 30) * Math.sin(x * 70) * smoothstep(1.0, 0.85, y); let d = body(x, y, z) - fe; d = smin(d, wing(x, y, z), 0.05); d = smin(d, legs(x, y, z), 0.03); d = smin(d, tail(x, y, z), 0.03); return smin(d, orb(x, y, z), 0.008); }, lo: [-1.05, -0.06, -0.3], hi: [1.05, 1.45, 0.32], step: 0.012, tris: 7000, aoR: 0.1 };
}
// 浮雕圆章：狮首衔环（直径约 0.6 m，贴墙，+Z 朝外）
{
  const face = ab(union([[ell([0, 0.02, 0.02], [0.13, 0.15, 0.10]), 0], [ell([0, -0.05, 0.10], [0.065, 0.055, 0.075]), 0.03], [ell([0.035, -0.065, 0.13], [0.040, 0.034, 0.045]), 0.012], [ell([0, -0.018, 0.165], [0.030, 0.020, 0.018]), 0.01], [cone([0.02, 0.055, 0.105], [0.075, 0.065, 0.08], 0.018, 0.014), 0.015], [ell([0.115, 0.11, 0.02], [0.035, 0.04, 0.03]), 0.02]])), so = ab(ell([0.05, 0.028, 0.115], [0.020, 0.014, 0.02]));
  const ring = (x, y, z) => { const yy = y + 0.155, r = Math.hypot(x, yy) - 0.105; return Math.hypot(r, z - 0.125 + (y + 0.05) * 0.18) - 0.014; };
  P.lionhead = { f: (x, y, z) => { const r = Math.hypot(x, y), a = Math.atan2(x, y); const mane = Math.max(Math.hypot(r * 0.75, z * 1.6) - 0.175 - 0.022 * Math.sin(a * 13 + r * 30) * smoothstep(0.08, 0.16, r), -z); let d = smin(face(x, y, z), mane, 0.03); d = smax(d, -so(x, y, z), 0.01); const plate = Math.max(Math.abs(z - 0.005) - 0.012, r - 0.285), rim = Math.hypot(r - 0.28, z - 0.012) - 0.018; return Math.min(smin(d, plate, 0.015), rim, ring(x, y, z)); }, lo: [-0.32, -0.32, -0.02], hi: [0.32, 0.32, 0.22], step: 0.007, tris: 5000, aoR: 0.05 };
}
// 花环垂饰（宽 1.0，两端系结）
{
  const sw = (x, y, z) => { const t = clamp(x / 0.5, -1, 1), yc = -0.20 * (1 - t * t), r = 0.045 + 0.030 * (1 - t * t), a = Math.atan2(y - yc, z); return (Math.hypot(y - yc, z - 0.01) - r - 0.014 * Math.sin(x * 60 + a * 3) * Math.sin(a * 5 + x * 20)) * 0.7; };
  const knot = ab(union([[ell([0.5, 0.0, 0.03], [0.05, 0.05, 0.05]), 0], [cone([0.5, 0, 0.03], [0.53, -0.24, 0.02], 0.022, 0.030), 0.02], [cone([0.5, 0, 0.03], [0.47, -0.20, 0.02], 0.020, 0.028), 0.02]]));
  P.garland = { f: (x, y, z) => Math.max(Math.min(sw(x, y, z), knot(x, y, z), Math.abs(x) > 0.5 ? 0.2 : 1), -z - 0.03), lo: [-0.6, -0.34, -0.05], hi: [0.6, 0.1, 0.14], step: 0.009, tris: 1600, aoR: 0.05 };
}
void [V, rbox, basisAlong, mix, noise3];
export default P;
