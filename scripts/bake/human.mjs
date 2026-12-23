// 人体与服饰、盔甲的 SDF 雕刻
import { V, ell, cone, chain, rbox, basisAlong, union, smin, smax, clamp, smoothstep, mix, noise3, fbm3 } from './sdf.mjs';
import { bindPose, BI } from '../../src/figure/skeleton.js';

const B = bindPose(), J = Object.fromEntries(Object.entries(BI).map(([k, i]) => [k, B[i].p]));
const S = J.shL, E = J.elL, W = J.haL, H = J.hipL, K = J.knL, A = J.ftL;
const ad = V.norm(V.sub(E, S)), au = V.norm([-ad[1], ad[0], 0]);      // 臂向、外上侧法向
const am = V.mul(au, -1);                                             // 内侧（掌心朝向）
const ab = [au, ad, [0, 0, 1]];
const at = (o, d, u = 0, z = 0) => [o[0] + ad[0] * d + au[0] * u, o[1] + ad[1] * d + au[1] * u, o[2] + z];
const ld = V.norm(V.sub(K, H)), lu = V.norm([-ld[1], ld[0], 0]);
const lb = [lu, ld, [0, 0, 1]];
const lt = (o, d, u = 0, z = 0) => [o[0] + ld[0] * d + lu[0] * u, o[1] + ld[1] * d + lu[1] * u, o[2] + z];
const rotZ = (a) => [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]];

// ---------- 躯干 ----------
const torso = (() => {
  const base = union([
    [ell([0, 1.30, -0.012], [0.152, 0.205, 0.106]), 0],
    [cone([0, 1.425, -0.02], [0.155, 1.44, -0.012], 0.066, 0.052), 0.05],
    [ell([0, 1.10, 0.0], [0.128, 0.17, 0.09]), 0.06],
    [ell([0, 0.965, -0.006], [0.152, 0.115, 0.102]), 0.06],
    [ell([0.075, 0.925, -0.06], [0.08, 0.088, 0.072]), 0.03],                                   // 臀大肌
    [cone([0, 1.44, -0.014], [0, 1.62, 0.002], 0.064, 0.055), 0.04],                              // 颈
    [chain([[0.012, 1.60, -0.045], [0.05, 1.515, -0.04], [0.13, 1.475, -0.03]], [0.036, 0.044, 0.036]), 0.035], // 斜方肌
    [ell([0.128, 1.255, -0.04], [0.046, 0.14, 0.06], rotZ(-0.16)), 0.035],                          // 背阔肌
    [ell([0.05, 1.36, -0.085], [0.05, 0.12, 0.03], rotZ(-0.2)), 0.022],
    [ell([0.105, 1.375, -0.082], [0.052, 0.06, 0.028], rotZ(0.5)), 0.018],                         // 肩胛
    [cone([0.034, 0.99, -0.082], [0.032, 1.27, -0.095], 0.027, 0.02), 0.02],                       // 竖脊肌
    [ell([0.079, 1.352, 0.068], [0.09, 0.062, 0.04], rotZ(0.22)), 0.014],                          // 胸大肌
    [ell([0.13, 1.40, 0.045], [0.055, 0.04, 0.036], rotZ(0.6)), 0.02],
    [ell([0.108, 1.075, 0.012], [0.04, 0.09, 0.066], rotZ(0.12)), 0.025],                          // 腹外斜肌
    [ell([0.113, 1.250, 0.044], [0.020, 0.024, 0.036], rotZ(0.5)), 0.022],                           // 前锯肌
    [ell([0.111, 1.207, 0.041], [0.019, 0.023, 0.034], rotZ(0.5)), 0.022],
    [ell([0.108, 1.166, 0.038], [0.018, 0.022, 0.032], rotZ(0.5)), 0.022],
    [ell([0.036, 1.226, 0.070], [0.038, 0.031, 0.025]), 0.016],                                   // 腹直肌
    [ell([0.036, 1.169, 0.072], [0.037, 0.030, 0.025]), 0.016],
    [ell([0.035, 1.113, 0.071], [0.036, 0.030, 0.025]), 0.016],
    [ell([0.032, 1.040, 0.071], [0.034, 0.050, 0.023]), 0.018],
    [cone([0.012, 1.463, 0.042], [0.15, 1.482, 0.004], 0.0095, 0.008), 0.016],                     // 锁骨
    [cone([0.054, 1.62, -0.012], [0.014, 1.468, 0.038], 0.0135, 0.010), 0.014],                    // 胸锁乳突肌
  ]);
  const groove = [cone([0, 1.02, 0.104], [0, 1.40, 0.112], 0.006, 0.010), cone([0, 1.0, -0.106], [0, 1.42, -0.128], 0.012, 0.012), ell([0, 1.075, 0.103], [0.007, 0.009, 0.012])];
  return (x, y, z) => { let d = base(x, y, z); for (const g of groove) d = smax(d, -g(x, y, z), 0.022); return d; };
})();
// ---------- 手臂 ----------
const arm = union([
  [cone(S, E, 0.047, 0.037), 0],
  [ell(at(S, 0.035, 0.022, 0.0), [0.043, 0.088, 0.058], ab), 0.02],                                // 三角肌中束
  [ell(at(S, 0.035, 0.004, 0.03), [0.034, 0.078, 0.032], ab), 0.012],
  [ell(at(S, 0.035, 0.004, -0.03), [0.034, 0.076, 0.032], ab), 0.012],
  [ell(at(S, 0.175, -0.004, 0.026), [0.032, 0.082, 0.031], ab), 0.012],                            // 肱二头肌
  [ell(at(S, 0.145, 0.012, -0.026), [0.030, 0.098, 0.031], ab), 0.012],                            // 肱三头肌
  [ell(at(S, 0.16, -0.016, -0.02), [0.026, 0.09, 0.030], ab), 0.012],
  [ell(at(E, 0.0, 0.004, -0.022), [0.022, 0.026, 0.018], ab), 0.014],                             // 肘
  [cone(E, W, 0.036, 0.024), 0.02],
  [ell(at(E, 0.06, 0.016, 0.012), [0.026, 0.092, 0.029], ab), 0.012],                              // 肱桡肌
  [ell(at(E, 0.075, -0.012, 0.006), [0.026, 0.09, 0.031], ab), 0.012],                             // 屈肌群
  [ell(at(E, 0.085, 0.008, -0.016), [0.022, 0.095, 0.022], ab), 0.012],
  [ell(at(E, 0.25, 0, 0), [0.020, 0.045, 0.029], ab), 0.02],
]);
const armM = (x, y, z) => arm(x, y, z) - 0.0062 * smoothstep(0.62, 0.45, Math.abs(x));
// 握拳的手：握持轴 = 局部 Z
const hand = (() => {
  const l = [[rbox(at(W, 0.05, 0.004, 0), [0.0155, 0.045, 0.041], 0.013, ab), 0], [cone(at(W, -0.01), at(W, 0.03), 0.024, 0.025), 0.02]];
  for (let i = 0; i < 4; i++) {
    const z = [0.033, 0.0115, -0.0105, -0.031][i], r = [0.0105, 0.011, 0.0105, 0.0092][i], s = [0.98, 1.03, 1, 0.92][i];
    l.push([chain([at(W, 0.088, 0.006, z), at(W, 0.088 + 0.034 * s, -0.006, z), at(W, 0.088 + 0.028 * s, -0.038, z), at(W, 0.076, -0.042, z)], [r * 1.12, r * 1.05, r, r * 0.92], 0.004), 0.007]);
  }
  l.push([chain([at(W, 0.022, -0.008, 0.032), at(W, 0.052, -0.03, 0.046), at(W, 0.085, -0.052, 0.036), at(W, 0.10, -0.056, 0.012)], [0.016, 0.0135, 0.0115, 0.0105], 0.006), 0.014]);
  return union(l);
})();
// ---------- 腿 ----------
const leg = union([
  [cone(H, K, 0.074, 0.046), 0],
  [ell(lt(H, 0.19, 0.0, 0.034), [0.044, 0.18, 0.043], lb), 0.016],                                 // 股直肌
  [ell(lt(H, 0.24, 0.036, 0.014), [0.038, 0.165, 0.048], lb), 0.014],                              // 股外侧肌
  [ell(lt(H, 0.36, -0.028, 0.026), [0.030, 0.068, 0.031], lb), 0.012],                             // 股内侧肌
  [ell(lt(H, 0.22, 0.012, -0.034), [0.036, 0.17, 0.040], lb), 0.014],                              // 腘绳肌
  [ell(lt(H, 0.22, -0.026, -0.030), [0.032, 0.17, 0.038], lb), 0.014],
  [ell(lt(H, 0.10, -0.030, 0.004), [0.040, 0.13, 0.054], lb), 0.03],
  [ell(lt(K, 0.0, 0, 0.034), [0.029, 0.034, 0.021], lb), 0.016],                                   // 髌骨
  [cone(lt(K, 0.03, 0, 0.034), lt(K, 0.075, 0, 0.032), 0.012, 0.010), 0.016],
  [cone(K, A, 0.044, 0.027), 0.02],
  [ell(lt(K, 0.125, -0.017, -0.026), [0.031, 0.105, 0.036], lb), 0.012],                           // 腓肠肌内外侧头
  [ell(lt(K, 0.11, 0.019, -0.026), [0.029, 0.095, 0.034], lb), 0.012],
  [ell(lt(K, 0.20, 0, -0.022), [0.034, 0.12, 0.024], lb), 0.02],
  [ell(lt(K, 0.13, 0.012, 0.014), [0.022, 0.13, 0.024], lb), 0.014],                               // 胫前肌
  [cone(lt(K, 0.30, 0, -0.028), lt(K, 0.42, 0, -0.036), 0.011, 0.012), 0.014],                     // 跟腱
  [ell([A[0] + 0.027, A[1], A[2] - 0.002], [0.011, 0.014, 0.014]), 0.012], [ell([A[0] - 0.027, A[1] + 0.006, A[2] + 0.004], [0.011, 0.014, 0.014]), 0.012],
]);
const legM = (x, y, z) => leg(x, y, z) - 0.0055 * smoothstep(0.10, 0.25, y);
const foot = (() => {
  const g = A[1] - 0.06, x = A[0], z = A[2];
  const l = [
    [cone([x, A[1], z], [x, g + 0.034, z - 0.03], 0.03, 0.031), 0],
    [chain([[x, g + 0.055, z + 0.01], [x - 0.004, g + 0.044, z + 0.07], [x, g + 0.026, z + 0.125]], [0.034, 0.03, 0.022]), 0.03],
    [chain([[x + 0.016, g + 0.022, z - 0.02], [x + 0.03, g + 0.02, z + 0.06], [x + 0.028, g + 0.02, z + 0.12]], [0.022, 0.02, 0.019]), 0.03],
    [chain([[x - 0.014, g + 0.03, z + 0.03], [x - 0.024, g + 0.023, z + 0.125]], [0.026, 0.023]), 0.03],
  ];
  const toes = [[-0.030, 0.0145, 0.062], [-0.007, 0.0112, 0.062], [0.012, 0.0106, 0.055], [0.029, 0.0100, 0.045], [0.043, 0.0095, 0.031]];
  for (const [dx, r, ln] of toes) l.push([chain([[x + dx * 0.9, g + 0.02, z + 0.125], [x + dx, g + r + 0.004, z + 0.125 + ln * 0.55], [x + dx, g + r, z + 0.125 + ln]], [r * 1.1, r, r * 0.95]), 0.006]);
  const u = union(l);
  return (X, Y, Z) => smax(u(X, Y, Z), g + 0.0005 - Y, 0.012);
})();
// ---------- 头 ----------
const headF = (() => {
  const base = union([
    [ell([0, 1.728, -0.012], [0.0745, 0.086, 0.093]), 0],
    [ell([0, 1.672, 0.026], [0.060, 0.078, 0.066]), 0.03],
    [chain([[0.056, 1.66, 0.0], [0.048, 1.622, 0.022], [0.012, 1.597, 0.070]], [0.014, 0.018, 0.018]), 0.026],
    [ell([0, 1.600, 0.076], [0.022, 0.017, 0.017]), 0.014],
    [ell([0.045, 1.668, 0.054], [0.023, 0.015, 0.023], rotZ(0.35)), 0.024],
    [ell([0.036, 1.645, 0.050], [0.026, 0.034, 0.030]), 0.026],
    [chain([[0.006, 1.703, 0.087], [0.032, 1.712, 0.080], [0.054, 1.702, 0.055]], [0.0085, 0.010, 0.008]), 0.014],
    [chain([[0, 1.705, 0.084], [0, 1.685, 0.097], [0, 1.664, 0.110]], [0.0085, 0.0085, 0.0115]), 0.010],
    [ell([0.0115, 1.660, 0.098], [0.0085, 0.0085, 0.0115]), 0.006],
    [ell([0, 1.634, 0.082], [0.030, 0.026, 0.018]), 0.014],
    [cone([0, 1.62, 0.0], [0, 1.52, -0.008], 0.054, 0.060), 0.03],
    [cone([0.054, 1.62, -0.012], [0.03, 1.53, 0.016], 0.0135, 0.012), 0.014],
    [ell([0, 1.565, 0.040], [0.012, 0.018, 0.013]), 0.014],
  ]);
  const lips = union([[chain([[0, 1.6395, 0.0985], [0.010, 1.640, 0.0965], [0.024, 1.634, 0.083]], [0.0052, 0.0055, 0.003]), 0], [chain([[0, 1.6275, 0.097], [0.012, 1.628, 0.093], [0.022, 1.632, 0.084]], [0.0064, 0.0058, 0.003]), 0.0015]]);
  const socket = ell([0.0325, 1.6875, 0.090], [0.0180, 0.0120, 0.0145], rotZ(-0.08));
  const lidU = chain([[0.0165, 1.688, 0.0785], [0.031, 1.6955, 0.0835], [0.0475, 1.689, 0.0695]], [0.0032, 0.0040, 0.0030]);
  const lidD = chain([[0.0165, 1.687, 0.0785], [0.032, 1.6805, 0.0805], [0.0475, 1.688, 0.0695]], [0.0026, 0.0032, 0.0028]);
  const mouth = chain([[0, 1.6338, 0.103], [0.011, 1.6340, 0.100], [0.025, 1.6325, 0.086]], [0.0014, 0.0014, 0.0010]);
  const nostril = ell([0.0065, 1.6545, 0.104], [0.0036, 0.0035, 0.005]);
  const phil = cone([0, 1.6535, 0.106], [0, 1.643, 0.104], 0.0028, 0.0028);
  const earA = ell([0.0785, 1.684, -0.008], [0.0085, 0.031, 0.0185], [[0.93, 0, 0.36], [0, 0.98, -0.18], [-0.36, 0.18, 0.92]]);
  const earB = ell([0.0865, 1.687, -0.004], [0.0075, 0.021, 0.011], [[0.93, 0, 0.36], [0, 0.98, -0.18], [-0.36, 0.18, 0.92]]);
  return (x, y, z) => {
    let d = base(x, y, z);
    d = smax(d, -socket(x, y, z), 0.010);
    d = smin(d, lidU(x, y, z), 0.004); d = smin(d, lidD(x, y, z), 0.004);
    d = smin(d, lips(x, y, z), 0.005);
    d = smax(d, -mouth(x, y, z), 0.003); d = smax(d, -nostril(x, y, z), 0.003); d = smax(d, -phil(x, y, z), 0.005);
    const e = smax(earA(x, y, z), -earB(x, y, z), 0.005);
    return smin(d, e, 0.005);
  };
})();

// 按包围范围裁剪：远离某部位时用保守下界代替求值，结果不变但快数倍
const limbs = (x, y, z) => {
  let d = y > 0.72 ? torso(x, y, z) : 0.80 - y;
  if (x > 0.10 && y > 0.95) d = smin(d, armM(x, y, z), 0.022);
  if (y < 1.12) d = smin(d, y > 0.02 - 0.2 ? legM(x, y, z) : 1, 0.028);
  if (y < 0.24) d = smin(d, foot(x, y, z), 0.012);
  if (x > 0.50 && y < 1.2 && y > 0.8) d = smin(d, hand(x, y, z), 0.012);
  return d;
};
export const body = (x, y, z) => { x = Math.abs(x); return limbs(x, y, z); };
export const head = (x, y, z) => headF(Math.abs(x), y, z);
export const full = (x, y, z) => (y < 1.46 ? body(x, y, z) : y > 1.68 ? head(x, y, z) : smin(body(x, y, z), head(x, y, z), 0.02));
const NECK = 1.578;

// ---------- 蒙皮权重 ----------
const seg = (a, b, R) => { const f = cone(a, b, 0, 0); return (x, y, z) => f(x, y, z) / R; };
const WB = [
  ['hips', seg([0.05, 0.96, 0], [0, 1.0, 0], 0.13)], ['torso', seg([0, 1.09, 0], [0, 1.17, 0], 0.12)], ['chest', seg([0, 1.27, 0], [0.05, 1.40, 0], 0.135)],
  ['neck', seg([0, 1.50, 0], [0, 1.57, 0], 0.062)], ['head', seg([0, 1.65, 0.01], [0, 1.76, 0], 0.08)],
  ['cl', seg([0.07, 1.46, 0], [0.165, 1.46, 0], 0.06)], ['sh', seg(at(S, 0.02), at(S, 0.265), 0.052)], ['el', seg(at(E, 0.02), at(E, 0.235), 0.043)], ['ha', seg(at(W, 0.02), at(W, 0.12), 0.04)],
  ['hip', seg(lt(H, 0.04), lt(H, 0.42), 0.078)], ['kn', seg(lt(K, 0.03), lt(K, 0.40), 0.052)], ['ft', seg([A[0], A[1] - 0.01, A[2]], [A[0], A[1] - 0.03, A[2] + 0.10], 0.036)], ['to', seg([A[0], A[1] - 0.04, A[2] + 0.145], [A[0], A[1] - 0.045, A[2] + 0.19], 0.034)],
];
const CENTER = new Set(['hips', 'torso', 'chest', 'neck', 'head']);
export function weights(x, y, z) {
  const s = x >= 0 ? 'L' : 'R', ax = Math.abs(x), l = [];
  for (const [n, f] of WB) { const d = Math.max(f(ax, y, z), 0.05); l.push([BI[CENTER.has(n) ? n : n + s], 1 / d ** 5]); }
  l.sort((a, b) => b[1] - a[1]); l.length = 4;
  const t = l.reduce((a, b) => a + b[1], 0);
  return l.map(([b, w]) => [b, w / t]);
}
const only = (b) => () => [[BI[b], 1]];

// ---------- 皮肤着色（与肤色相乘） ----------
const gsm = (d, r) => Math.exp(-(d * d) / (r * r));
function skinColor(x, y, z) {
  const ax = Math.abs(x); let r = 1, g = 1, b = 1;
  const tint = (k, tr, tg, tb) => { r *= mix(1, tr, k); g *= mix(1, tg, k); b *= mix(1, tb, k); };
  const D = (p) => Math.hypot(ax - p[0], y - p[1], z - p[2]);
  tint(gsm(D([0.095, 1.335, 0.104]), 0.0125), 0.62, 0.42, 0.40);                                    // 乳晕
  tint(gsm(D(E), 0.05) * 0.35 + gsm(D(K), 0.06) * 0.4, 0.95, 0.80, 0.76);
  tint(gsm(D(at(W, 0.10)), 0.035) * 0.4, 0.98, 0.80, 0.76);
  tint(gsm(D([A[0], 0.02, 0.15]), 0.07) * 0.5, 0.9, 0.78, 0.72);
  if (y > 1.55) {
    tint(gsm(D([0, 1.6335, 0.098]), 0.011) * 0.75 + gsm(D([0.013, 1.6335, 0.094]), 0.010) * 0.6, 0.84, 0.52, 0.50);
    tint(gsm(D([0.045, 1.665, 0.07]), 0.03) * 0.35 + gsm(D([0, 1.662, 0.115]), 0.018) * 0.4 + gsm(D([0.085, 1.68, 0]), 0.025) * 0.4, 1.0, 0.80, 0.76);
    tint(gsm(D([0.032, 1.688, 0.08]), 0.019) * 0.5, 0.80, 0.66, 0.64);
    const stub = smoothstep(1.665, 1.625, y + ax * 0.1) * smoothstep(0.0, 0.04, z) * smoothstep(1.57, 1.6, y) * 0.35;
    tint(stub, 0.70, 0.68, 0.70);
  }
  const m = 0.93 + 0.14 * fbm3(x * 9 + 5, y * 9, z * 9 + 3, 4);
  return [r * m * 0.98, g * (m * 0.96 + 0.03), b * m * 0.97];
}

// ---------- 通用：贴身外壳 ----------
/** 从基底 SDF 外扩成有厚度的壳，并限制在区域内 */
const shell = (f, off, th, region, k = 0.004) => (x, y, z) => { const d = f(x, y, z) - off; return smax(Math.max(d, -(d + th)), region(x, y, z), k); };
const bandY = (y0, y1) => (x, y) => Math.max(y0 - y, y - y1);
const armT = (x, y) => (Math.abs(x) - S[0]) * ad[0] + (y - S[1]) * ad[1];
/** 袖口裁切：只在手臂附近生效 */
const sleeve = (x, y, m) => (Math.abs((Math.abs(x) - S[0]) * au[0] + (y - S[1]) * au[1]) < 0.17 && Math.abs(x) > 0.17 ? armT(x, y) - m : -1);
const neckHole = (x, y, z, R = 0.088) => (y > 1.40 ? R - Math.hypot(x * 0.92, z + 0.005 - Math.max(0, 1.52 - y) * 0.7) : -1);
const legT = (x, y) => (Math.abs(x) - H[0]) * ld[0] + (y - H[1]) * ld[1];
const LIMB = 0.29 + 0.265;

const P = {};
const sym = [[-0.75, -0.01, -0.22], [0.75, 1.60, 0.30]];
P.body = { f: (x, y, z) => Math.max(full(x, y, z) + 0.0016 * smoothstep(1.562, 1.572, y), y - NECK - 0.02), occl: full, nf: full, lo: sym[0], hi: sym[1], step: 0.0045, tris: 30000, color: skinColor, weights, aoR: 0.055, keep: (x, y) => (Math.abs(x) > 0.55 ? 3 : 1) };
P.head = { f: (x, y, z) => Math.max(full(x, y, z), NECK - 0.003 - y), occl: full, nf: full, lo: [-0.11, 1.53, -0.12], hi: [0.11, 1.83, 0.14], step: 0.002, tris: 15000, color: skinColor, weights, aoR: 0.03, keep: (x, y, z) => (z > 0.05 ? 4 : 1) };
P.body_lo = { ...P.body, f: full, hi: [0.75, 1.85, 0.30], step: 0.009, tris: 6500 };

// 头发、眉毛、胡须
{
  const strands = (x, y, z, s) => (fbm3(x * s, y * s * 0.45, z * s, 3) - 0.5);
  const scalp = (x, y, z) => { // 发际线
    const ax = Math.abs(x);
    const front = z - (0.074 - ax * 0.30 - Math.max(0, 1.762 - y) * 0.95);
    const low = 1.640 + smoothstep(-0.05, 0.0, z) * 0.055 - y;
    return Math.max(front, low);
  };
  const cr = ell([0, 1.728, -0.014], [0.0755, 0.088, 0.0955]);
  const curls = (x, y, z) => { const n = Math.sin(x * 170 + 3 * noise3(x * 40, y * 40, z * 40)) * Math.sin(y * 150 + z * 160 + 4 * noise3(x * 30, y * 30, z * 30)); return n * 0.0022 + strands(x, y, z, 190) * 0.006; };
  const hc = (x, y, z) => { const k = 0.62 + 0.75 * fbm3(x * 150, y * 60, z * 150, 3); return [k, k, k]; };
  P.hair = { f: (x, y, z) => smax(Math.min(cr(x, y, z), head(x, y, z)) - 0.009 - curls(x, y, z), scalp(x, y, z) + strands(x, y, z, 90) * 0.02, 0.010), lo: [-0.11, 1.62, -0.13], hi: [0.11, 1.85, 0.11], step: 0.0022, tris: 7000, color: hc, weights: only('head'), aoR: 0.02 };
  const beardR = (x, y, z) => { const ax = Math.abs(x); return Math.max(y - (1.6475 - ax * 0.06 + smoothstep(0.052, 0.075, ax) * 0.045), -z - 0.005 + (1.60 - y) * 0.2, -(Math.hypot(ax * 0.9, (y - 1.6335) * 1.6, 0) - 0.021)); };
  P.beard = { f: (x, y, z) => smax(head(x, y, z) - 0.0035 - 0.0045 * smoothstep(1.66, 1.62, y) - curls(x, y, z) * 1.1 - 0.007 * smoothstep(1.62, 1.585, y), beardR(x, y, z), 0.008), lo: [-0.1, 1.55, -0.03], hi: [0.1, 1.71, 0.14], step: 0.0022, tris: 5000, color: hc, weights: only('head'), aoR: 0.02 };
  const br = chain([[0.013, 1.7065, 0.094], [0.032, 1.7125, 0.088], [0.052, 1.7055, 0.066]], [0.0034, 0.0036, 0.0016]);
  P.brows = { f: (x, y, z) => br(Math.abs(x), y, z) + strands(x, y, z, 300) * 0.002, lo: [-0.065, 1.695, 0.05], hi: [0.065, 1.725, 0.105], step: 0.0014, tris: 700, color: hc, weights: only('head') };
}
// 兜裆布 + 前后垂片
{
  const fold = (x, y) => 0.0035 * Math.sin(x * 95 + 2.2 * Math.sin(y * 24)) + 0.0025 * Math.sin(x * 41 - y * 60);
  const wrap = (x, y, z) => { const d = Math.min(torso(Math.abs(x), y, z), legM(Math.abs(x), y, z)) - 0.013 - 0.5 * (0.004 * Math.sin(y * 170 + x * 30 * Math.sign(z)) + fold(x, y)); const ax = Math.abs(x); return smax(d, Math.max(y - 1.03, (0.90 - ax * 0.05 - y) - (ax < 0.07 ? (0.07 - ax) * 0.9 : -(ax - 0.07) * 0.75)), 0.008); };
  const flap = (sgn, len, w0, w1) => (x, y, z) => {
    const t = clamp((1.0 - y) / len, 0, 1.05), w = mix(w0, w1, t), zc = sgn * (0.108 + 0.022 * Math.sin(t * 2.4)) + sgn * (Math.sin(x * 78 + 1.3) * 0.0075 * (0.4 + t) + Math.sin(x * 34) * 0.005 * t) - sgn * x * x * 1.2;
    return smax(smax(Math.abs(z - zc) - 0.0035, Math.abs(x) - w, 0.004), Math.max(y - 1.02, 1.0 - len - y + Math.abs(x) * 0.35 * (len > 0.3 ? 1 : 0.5)), 0.004) * 0.75;
  };
  const f1 = flap(1, 0.40, 0.085, 0.105), f2 = flap(-1, 0.26, 0.10, 0.12);
  const wt = (x, y, z) => { if (y > 0.955 || (Math.abs(z) < 0.085 && y > 0.86)) { const w = weights(x, y, z); return w.map(([b, v]) => [b, b === BI.hips ? v + 0.5 : v * 0.9]); } const t = smoothstep(0.95, 0.60, y) * 0.62, l = smoothstep(-0.05, 0.05, x); return [[BI.hips, 1 - t], [BI.hipL, t * l], [BI.hipR, t * (1 - l)]]; };
  P.subligaculum = { f: (x, y, z) => smin(smin(wrap(x, y, z), f1(x, y, z), 0.012), f2(x, y, z), 0.012), occl: (x, y, z) => Math.min(wrap(x, y, z), f1(x, y, z), f2(x, y, z), full(x, y, z)), lo: [-0.24, 0.55, -0.2], hi: [0.24, 1.06, 0.2], step: 0.003, tris: 9000, weights: wt, aoR: 0.03,
    color: (x, y, z) => { const e = smoothstep(0.03, 0.022, Math.abs(y - (0.60 + Math.abs(x) * 0.35) - 0.02)) * (z > 0.06 && y < 0.7 ? 1 : 0); const m = 0.86 + 0.18 * fbm3(x * 30, y * 30, z * 30, 3); return e > 0.5 ? [0.95 * m, 0.72 * m, 0.35 * m] : [m, m, m]; } };
}
// 青铜宽腰带
{
  const sil = (x, y, z) => ell([0, 1.02, 0.0], [0.155, 0.6, 0.116])(x, y, z);
  const R = bandY(0.985, 1.085);
  const studs = (x, y, z) => { const a = Math.atan2(x, z), n = 26, i = Math.round((a / Math.PI) * n), aa = (i / n) * Math.PI; let d = 1; for (const yy of [1.003, 1.067]) { const r = 0.0065; const p = [Math.sin(aa) * 0.157, yy, Math.cos(aa) * 0.118]; d = Math.min(d, Math.hypot(x - p[0], y - p[1], z - p[2]) - r); } return d; };
  const relief = (x, y) => 0.0028 * smoothstep(0.022, 0.016, Math.abs(y - 1.035)) * (0.5 + 0.5 * Math.sin(x * 210 + (y > 1.035 ? 1 : -1) * Math.cos((y - 1.035) * 150) * 2.2));
  const buckle = rbox([0, 1.035, 0.121], [0.034, 0.042, 0.006], 0.004);
  P.cingulum = { f: (x, y, z) => { const d = sil(x, y, z) - 0.004; let s = smax(Math.max(d - relief(x, y), -(d + 0.006)), R(x, y), 0.004); const rim = Math.min(Math.abs(y - 0.988), Math.abs(y - 1.082)); s = smin(s, Math.max(Math.abs(d - 0.001), rim) - 0.0038, 0.002); return Math.min(smin(s, studs(x, y, z), 0.002), buckle(x, y, z)); }, lo: [-0.19, 0.97, -0.15], hi: [0.19, 1.10, 0.15], step: 0.0024, tris: 8000, weights: () => [[BI.hips, 0.72], [BI.torso, 0.28]], aoR: 0.012 };
}
// 分节护臂 manica：L / R 分开
for (const s of ['L', 'R']) {
  const sg = s === 'L' ? 1 : -1;
  const f = (x, y, z) => { const t = armT(x, y), n = t / 0.036, fr = n - Math.floor(n); const d = smin(armM(Math.abs(x), y, z), hand(Math.abs(x), y, z), 0.02) - 0.0125 - 0.0065 * (1 - fr) * smoothstep(0, 0.1, fr) ; return Math.max(smax(Math.max(d, -(d + 0.014)), Math.max(-0.045 - t, t - LIMB - 0.045), 0.006), -x * sg + 0.17); };
  P['manica' + s] = { f, occl: (x, y, z) => Math.min(f(x, y, z), full(x, y, z)), lo: sg > 0 ? [0.15, 0.95, -0.12] : [-0.72, 0.95, -0.12], hi: sg > 0 ? [0.72, 1.6, 0.12] : [-0.15, 1.6, 0.12], step: 0.0032, tris: 9000, weights, aoR: 0.02, color: (x, y, z) => { const n = armT(x, y) / 0.036, fr = n - Math.floor(n), k = 0.72 + 0.32 * smoothstep(0, 0.35, fr) - 0.1 * noise3(x * 60, y * 60, z * 60); return [k, k, k]; } };
}
// 腿部绑带 fascia（整腿）与护胫 ocrea（高/低）
for (const s of ['L', 'R']) {
  const sg = s === 'L' ? 1 : -1, bx = sg > 0 ? [[0.0, 0.03, -0.13], [0.30, 0.95, 0.14]] : [[-0.30, 0.03, -0.13], [0.0, 0.95, 0.14]];
  const LG = (x, y, z) => legM(Math.abs(x), y, z);
  const wrapF = (t0, t1) => (x, y, z) => { const t = legT(x, y), a = Math.atan2(z, (Math.abs(x) - mix(H[0], A[0], clamp(t / 0.88, 0, 1)))); const n = (t + a * 0.0065) / 0.03, fr = n - Math.floor(n); const d = LG(x, y, z) - 0.009 - 0.004 * smoothstep(0, 0.25, fr) * (1 - fr * 0.6); return Math.max(smax(Math.max(d, -(d + 0.012)), Math.max(t0 - t, t - t1), 0.005), 0.004 - x * sg); };
  const wc = (x, y, z) => { const t = legT(x, y), a = Math.atan2(z, Math.abs(x) - 0.17), n = (t + a * 0.0065) / 0.03, fr = n - Math.floor(n); const k = 0.70 + 0.3 * smoothstep(0, 0.3, fr) - 0.12 * noise3(x * 50, y * 50, z * 50); return [k, k * 0.98, k * 0.95]; };
  P['fascia' + s] = { f: wrapF(0.52, 0.845), occl: (x, y, z) => Math.min(wrapF(0.52, 0.845)(x, y, z), full(x, y, z)), lo: bx[0], hi: bx[1], step: 0.0034, tris: 5000, weights, aoR: 0.02, color: wc };
  P['quilt' + s] = { f: wrapF(0.14, 0.86), occl: (x, y, z) => Math.min(wrapF(0.14, 0.86)(x, y, z), full(x, y, z)), lo: bx[0], hi: bx[1], step: 0.0036, tris: 7500, weights, aoR: 0.02, color: wc };
  const greave = (t0, t1, knee) => {
    const form = union([[cone(K, A, 0.059, 0.043), 0], [ell(lt(K, 0.11, 0, -0.022), [0.061, 0.13, 0.057], lb), 0.03], [cone(lt(K, 0.05, 0, 0.042), lt(K, 0.38, 0, 0.026), 0.012, 0.010), 0.02], ...(knee ? [[ell(lt(K, -0.035, 0, 0.026), [0.057, 0.085, 0.046], lb), 0.02]] : [])]);
    const boss = ell(lt(K, 0.0, 0, 0.062), [0.03, 0.034, 0.016], lb);
    return (x, y, z) => {
      const ax = Math.abs(x), t = legT(x, y) - 0.45, q = [K[0] + ld[0] * t, 0, 0], u = (ax - q[0]) * lu[0];
      let d = form(ax, y, z) - 0.010;
      if (knee) d = smin(d, boss(ax, y, z), 0.010);
      // 浮雕：棕叶与涡卷
      const ph = t * 46; const rel = 0.0026 * smoothstep(0.25, 0.75, Math.sin(ph) * Math.cos(u * 105 + Math.sin(ph) * 1.6)) * smoothstep(0.0, 0.02, z) * smoothstep(0.012, 0.018, Math.abs(u)) + 0.003 * smoothstep(0.006, 0.003, Math.abs(u)) * smoothstep(0, 0.02, z);
      const open = z + 0.022 - 0.015 * Math.cos((t - 0.15) * 7);     // 背面敞开
      const reg = Math.max(t0 - t - (knee ? 0.05 * (1 - (u / 0.055) ** 2) : 0.0), t - t1 - 0.02 * (1 - (u / 0.04) ** 2), -open - 0.012);
      let s1 = smax(Math.max(d - rel, -(d + 0.0045)), reg, 0.003);
      s1 = smin(s1, Math.hypot(d - 0.0005, Math.min(0, reg) + 0.002 + Math.max(0, reg)) - 0.0042, 0.003);
      return Math.max(s1, 0.002 - x * sg);
    };
  };
  const gl = greave(0.055, 0.37, false), gh = greave(-0.075, 0.37, true);
  const gw = (x, y, z) => { const t = legT(x, y) - 0.45, k = smoothstep(-0.10, 0.02, t); return [[BI['kn' + s], mix(0.62, 1, k)], [BI['hip' + s], mix(0.38, 0, k)]]; };
  P['ocreaLow' + s] = { f: gl, occl: (x, y, z) => Math.min(gl(x, y, z), full(x, y, z)), lo: bx[0], hi: bx[1], step: 0.0026, tris: 6500, weights: gw, aoR: 0.012 };
  P['ocreaHigh' + s] = { f: gh, occl: (x, y, z) => Math.min(gh(x, y, z), full(x, y, z)), lo: bx[0], hi: bx[1], step: 0.0026, tris: 8000, weights: gw, aoR: 0.012 };
}
// 鱼网斗士护肩 galerus（左肩）
{
  const c = at(S, 0.05, 0.03, 0.0), b = [V.norm([0.86, 0.5, 0]), V.norm([-0.5, 0.86, 0]), [0, 0, 1]];
  const f = (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; const u = x * b[0][0] + y * b[0][1], v = x * b[1][0] + y * b[1][1] - 0.055, w = z; const bend = u - 0.030 + (w * w) * 4.2 + v * v * 0.6 - 0.25 * Math.max(0, v - 0.04) ; const reg = rbox([0, 0, 0], [1, 0.108, 0.088], 0.02)(0, v, w); const boss = Math.hypot(v, w * 1.1) ; const rel = 0.006 * smoothstep(0.034, 0.02, boss) + 0.0025 * smoothstep(0.004, 0.001, Math.abs(boss - 0.045)) + 0.002 * smoothstep(0.3, 0.8, Math.sin(Math.atan2(w, v) * 9)) * smoothstep(0.05, 0.055, boss) * smoothstep(0.085, 0.075, boss); let d = smax(Math.max(bend - rel, -bend - 0.0045), reg, 0.003); return smin(d, Math.hypot(bend, reg) - 0.0045, 0.003) * 0.8; };
  P.galerus = { f, lo: [0.1, 1.30, -0.12], hi: [0.45, 1.76, 0.12], step: 0.0026, tris: 6000, weights: () => [[BI.shL, 0.55], [BI.clL, 0.45]], aoR: 0.015 };
}
// 挑战斗士胸甲 cardiophylax
{
  const chestS = (x, y, z) => union([[ell([0, 1.33, 0.02], [0.155, 0.17, 0.098]), 0], [ell([0.075, 1.355, 0.072], [0.085, 0.066, 0.05]), 0.03]])(Math.abs(x), y, z);
  const eagle = (x, y) => { const ax = Math.abs(x), v = y - 1.352; const body_ = Math.hypot(ax * 1.6, v * 0.9) - 0.022; const wing = Math.max(Math.abs(v - 0.016 - ax * 0.35 + ax * ax * 5) - 0.012 * (1 - ax / 0.085), ax - 0.08); const hd = Math.hypot(ax, v - 0.032) - 0.011; const tail_ = Math.max(Math.abs(v + 0.034) - 0.016, ax - 0.008 - (-v - 0.018) * 0.7); return Math.min(body_, wing, hd, tail_); };
  const f = (x, y, z) => { const d = chestS(x, y, z) - 0.010, r = rbox([0, 1.352, 0], [0.112, 0.082, 1], 0.012)(x, y, 0); const rel = 0.006 * smoothstep(0.003, -0.003, eagle(x, y)) + 0.003 * smoothstep(0.003, 0.0, Math.abs(r + 0.012)); if (z < 0) return 0.2; let s = smax(Math.max(d - rel, -(d + 0.005)), r, 0.003); return smin(s, Math.hypot(d, r) - 0.005, 0.003); };
  P.pectorale = { f, lo: [-0.14, 1.24, 0.04], hi: [0.14, 1.46, 0.17], step: 0.0022, tris: 8000, weights: only('chest'), aoR: 0.012 };
}
// ---------- 头盔 ----------
const HC = [0, 1.722, 0.004];
const bowlO = ell(HC, [0.100, 0.118, 0.120]);
{
  const engrave = (x, y, z) => { const a = Math.atan2(x, z); return 0.0022 * smoothstep(0.2, 0.7, Math.sin(a * 16) * Math.sin((y - 1.74) * 95)) * smoothstep(1.735, 1.745, y) * smoothstep(1.79, 1.775, y); };
  const bowl = (cut, th = 0.005) => (x, y, z) => { const d = bowlO(x, y, z); return smax(Math.max(d - engrave(x, y, z), -(d + th)), cut - y, 0.003); };
  /** 宽帽檐：前额上扬，颈后下垂 */
  const brim = (w = 0.072, drop = 0.36) => (x, y, z) => {
    const r = Math.hypot(x / 0.100, (z - 0.004) / 0.120), R = (r - 1) * 0.11;
    const yc = 1.715 - drop * Math.max(0, -(z + 0.01)) * 0.8 - R * (z > 0 ? 0.18 : 0.42) + 0.10 * Math.max(0, z - 0.06) - (Math.abs(x) > 0.07 ? (Math.abs(x) - 0.07) * 0.18 : 0);
    let d = smax(smax(Math.abs(y - yc) - 0.0024, R - w, 0.002), -(R + 0.012), 0.002);
    return smin(d, Math.hypot(y - yc, R - w) - 0.0042, 0.002) * 0.85;
  };
  /** 面甲：下半脸圆筒，眼部开窗（格栅由运行时细杆补上） */
  const visor = ({ y0 = 1.565, y1 = 1.72, win = [0.036, 1.690, 0.027, 0.021], round = true } = {}) => (x, y, z) => {
    const ax = Math.abs(x), t = clamp((1.70 - y) / 0.13, 0, 1);
    const el = ell([0, 1.70, 0.004], [0.099 - 0.010 * t, 0.42, 0.127 - 0.004 * t]);
    const d = el(x, y, z) - 0.020 * smoothstep(1.60, 1.565, y);
    const wd = round ? Math.hypot((ax - win[0]) / win[2], (y - win[1]) / win[3]) - 1 : rbox([win[0], win[1], 0], [win[2], win[3], 1], 0.006)(ax, y, 0) / win[3];
    const hole = wd * Math.min(win[2], win[3]);
    const side = -(z - 0.012 + smoothstep(1.66, 1.60, y) * -0.0 - Math.max(0, 1.62 - y) * 0.3);
    const keel = 0.006 * smoothstep(0.008, 0.0, ax) * (z > 0 ? 1 : 0);
    let q = smax(Math.max(d - keel, -(d + 0.005)), Math.max(y0 - y + 0.02 * smoothstep(0.03, 0.09, ax), y - y1, side), 0.003);
    if (z > 0) { q = smax(q, -hole, 0.002); q = smin(q, Math.hypot(d, hole) - 0.0040, 0.002); }
    return q;
  };
  /** 沿中线的板状冠饰：prof(z)→顶高 y */
  const crest = (prof, z0, z1, th = 0.0065) => (x, y, z) => { const top = prof(z), d = Math.max(y - top, z0 - z, z - z1, 1.70 - y); return smin(Math.max(Math.abs(x) - th * clamp(0.45 + (top - y) * 14, 0.45, 1), d) , Math.hypot(x, d) - 0.0046, 0.002) * 0.8; };
  const bowlTop = (z) => HC[1] + 0.118 * Math.sqrt(Math.max(0, 1 - ((z - 0.004) / 0.120) ** 2));
  const G = (f, extra) => ({ f, lo: [-0.21, 1.53, -0.24], hi: [0.21, 1.98, 0.24], step: 0.0026, tris: 14000, weights: only('head'), aoR: 0.02, ...extra });
  const rivets = (list, r = 0.0055) => (x, y, z) => { x = Math.abs(x); let d = 1; for (const p of list) d = Math.min(d, Math.hypot(x - p[0], y - p[1], z - p[2]) - r); return d; };
  const riv = rivets([[0.099, 1.70, 0.03], [0.098, 1.66, 0.03], [0.094, 1.62, 0.035], [0.02, 1.60, 0.127], [0.05, 1.605, 0.112]]);

  const mv = visor(), mb = bowl(1.70), mbr = brim(0.072);
  const mc = crest((z) => { const t = (z + 0.10) / 0.24; return bowlTop(clamp(z, -0.11, 0.11)) * 0 + 1.80 + 0.105 * Math.sin(clamp(t, 0, 1) * 2.6) + 0.02 * t; }, -0.115, 0.132, 0.0075);
  P.helm_murmillo = G((x, y, z) => { let d = Math.min(mb(x, y, z), mv(x, y, z)); d = smin(d, mbr(x, y, z), 0.004); return Math.min(smin(d, mc(x, y, z), 0.006), riv(x, y, z)); }, { meta: { grille: [0.036, 1.690, 0.027, 0.021, 0.128] } });

  const tv = visor({ y0: 1.572, win: [0.037, 1.688, 0.029, 0.023] }), tbr = brim(0.066, 0.42);
  const gr = union([[chain([[0, 1.80, -0.12], [0, 1.852, -0.06], [0, 1.876, 0.01], [0, 1.892, 0.07], [0, 1.925, 0.105]], [0.010, 0.013, 0.015, 0.016, 0.014], 0.01), 0],
    [ell([0, 1.938, 0.128], [0.017, 0.019, 0.026]), 0.008], [chain([[0, 1.936, 0.148], [0, 1.932, 0.168], [0, 1.918, 0.174]], [0.0095, 0.007, 0.003], 0.004), 0.004], [chain([[0.010, 1.950, 0.115], [0.016, 1.974, 0.102]], [0.006, 0.0015], 0.003), 0.004]]);
  const tcr = crest((z) => 1.818 + 0.062 * smoothstep(-0.13, 0.09, z), -0.12, 0.10, 0.006);
  P.helm_thraex = G((x, y, z) => { let d = Math.min(mb(x, y, z), tv(x, y, z)); d = smin(d, tbr(x, y, z), 0.004); const g = gr(Math.abs(x), y, z) - 0.002 * Math.abs(Math.sin(z * 160 + y * 60)); return Math.min(smin(smin(d, tcr(x, y, z), 0.005), g, 0.006), riv(x, y, z)); }, { meta: { grille: [0.037, 1.688, 0.029, 0.023, 0.128] } });

  const hv = visor({ y0: 1.575, round: false, win: [0.034, 1.688, 0.027, 0.018] }), hbr = brim(0.074, 0.30);
  const hcr = crest((z) => 1.835 + 0.035 * Math.cos(z * 14), -0.105, 0.118, 0.010);
  P.helm_hoplomachus = G((x, y, z) => Math.min(smin(smin(Math.min(mb(x, y, z), hv(x, y, z)), hbr(x, y, z), 0.004), hcr(x, y, z), 0.005), riv(x, y, z)), { meta: { grille: [0.034, 1.688, 0.027, 0.018, 0.128] } });

  // 追击斗士：光滑蛋形，仅两个小眼孔，低矮鳍冠
  const eggF = union([[ell([0, 1.715, 0.008], [0.104, 0.128, 0.134]), 0], [ell([0, 1.64, 0.030], [0.092, 0.085, 0.108]), 0.05]]);
  const scr = crest((z) => 1.838 + 0.032 * (1 - (z / 0.135) ** 2), -0.13, 0.142, 0.007), sfl = (x, y, z) => { const r = Math.hypot(x / 0.092, (z - 0.012) / 0.112), R = (r - 1) * 0.1, yc = 1.592 - R * 0.35 - Math.max(0, -z) * 0.22; return smax(Math.abs(y - yc) - 0.0026, Math.max(R - 0.05, -(R + 0.012)), 0.003) * 0.85; };
  P.helm_secutor = G((x, y, z) => { const d = eggF(x, y, z), ax = Math.abs(x); let s = smax(Math.max(d, -(d + 0.006)), 1.585 - y, 0.003); if (z > 0) { const e = Math.hypot(ax - 0.034, y - 1.690) - 0.0145; s = smax(s, -e, 0.002); s = smin(s, Math.hypot(d, e) - 0.0042, 0.002); s = smin(s, Math.hypot(d, ax) - 0.004, 0.004); } s = smin(s, sfl(x, y, z), 0.004); return Math.min(smin(s, scr(x, y, z), 0.005), riv(x, y, z)); }, { meta: { grille: null } });

  // 挑战斗士：军团式帝国高卢盔，护颈、护颊、圆形眼罩
  const pv = visor({ y0: 1.580, win: [0.036, 1.688, 0.024, 0.020] });
  const neckG = (x, y, z) => { const r = Math.hypot(x / 0.100, (z - 0.004) / 0.120), R = (r - 1) * 0.11, yc = 1.645 - R * 0.28; return Math.max(smin(smax(Math.abs(y - yc) - 0.0024, Math.max(R - 0.062, -(R + 0.012), z + 0.01), 0.002), 1, 0.001), -1) * 0.85; };
  const pb = bowl(1.64), peak = (x, y, z) => { const r = Math.hypot(x / 0.103, (z - 0.004) / 0.123), R = (r - 1) * 0.112; return smax(Math.abs(y - 1.748 + R * 0.1) - 0.0035, Math.max(R - 0.022, -(R + 0.01), 0.0 - z), 0.002) * 0.85; };
  const brow = (x, y, z) => { const d = bowlO(x, y, z), a = Math.abs(Math.atan2(x, z)); const l = Math.min(Math.abs(y - 1.772 - 0.012 * Math.sin(a * 3)), Math.abs(y - 1.786 - 0.014 * Math.sin(a * 3))); return z > 0 ? Math.hypot(d, l) - 0.0042 : 1; };
  P.helm_provocator = G((x, y, z) => { let d = Math.min(smax(pb(x, y, z), z > 0.02 ? 1.70 - y : -1, 0.003), pv(x, y, z)); d = smin(d, neckG(x, y, z), 0.004); d = smin(d, peak(x, y, z), 0.003); return Math.min(smin(d, brow(x, y, z), 0.003), riv(x, y, z)); }, { meta: { grille: [0.036, 1.688, 0.024, 0.020, 0.128] } });

  // 冠军：银面罩盔（人脸面具）+ 桂冠 + 高冠
  const mask = (x, y, z) => { const d = head(x, y, z) - 0.013, ax = Math.abs(x); const eye = Math.hypot((ax - 0.032) / 1.45, y - 1.688) - 0.0072, mo = Math.hypot(ax / 2.4, y - 1.634) - 0.0032; let s = smax(Math.max(d, -(d + 0.006)), Math.max(-(z - 0.012), 1.572 - y, y - 1.745), 0.003); if (z > 0.03) { s = smax(s, -eye, 0.002); s = smax(s, -mo, 0.0015); } return s; };
  const laurel = (x, y, z) => { const a = Math.atan2(x, z - 0.004), aa = Math.abs(a); let d = 1; for (let i = 0; i < 13; i++) { const q = 0.12 + i * 0.21; if (Math.abs(aa - q) > 0.4) continue; for (const s of [-1, 1]) { const c = [Math.sin(q) * 0.104, 1.760 + s * 0.011 - i * 0.0006, 0.004 + Math.cos(q) * 0.125], t = V.norm([Math.cos(q), s * 0.55, -Math.sin(q) * 1.15]); d = Math.min(d, ell(c, [0.0055, 0.020, 0.0085], basisAlong(t, [Math.sin(q), 0, Math.cos(q)]))(Math.abs(x), y, z)); } } return d; };
  const ccr = crest((z) => 1.86 + 0.055 * (1 - (z / 0.16) ** 2), -0.135, 0.135, 0.0085);
  P.helm_champion = G((x, y, z) => { let d = Math.min(smax(pb(x, y, z), z > 0.02 ? 1.715 - y : -1, 0.003), mask(x, y, z)); d = smin(d, neckG(x, y, z), 0.004); d = smin(d, ccr(x, y, z), 0.005); return Math.min(d, laurel(x, y, z)); }, { tris: 18000, step: 0.0024, meta: { grille: null } });
}
// ---------- 长袍类：短衣、托加（裁判、观礼贵族、皇帝、雕像） ----------
{
  const tunicB = (x, y, z) => {
    const ax = Math.abs(x), t = clamp((1.02 - y) / 0.46, 0, 1);
    const a = Math.atan2(x, z), fold = (0.004 + 0.013 * t) * Math.sin(a * 11 + 1.5 * Math.sin(y * 7)) + 0.004 * Math.sin(a * 23 + y * 20);
    const sk = ell([0, 1.0, 0], [0.196 + 0.066 * t, 2.2, 0.140 + 0.060 * t])(x, y, z) - fold;
    const up = smin(torso(ax, y, z), armM(ax, y, z), 0.04) - 0.018 - 0.003 * Math.sin(y * 60 + ax * 80 + z * 40) - 0.004 * noise3(x * 25, y * 25, z * 25);
    const blouse = ell([0, 1.075, 0], [0.165, 0.075, 0.125])(x, y, z) - fold * 0.5;
    return y < 0.99 ? sk : smin(smin(up, blouse, 0.03), y < 1.05 ? sk : 1, 0.02);
  };
  const tunicR = (x, y, z) => Math.max(0.56 + 0.012 * Math.sin(x * 40) - y, y - 1.548 + Math.max(0, 0.13 - Math.abs(x)) * 0.12, neckHole(x, y, z, 0.098), sleeve(x, y, 0.17));
  const tf = (x, y, z) => { const d = tunicB(x, y, z); return smax(Math.max(d, -(d + 0.010)), tunicR(x, y, z), 0.005) * 0.8; };
  const tw = (x, y, z) => { if (y > 0.98) return weights(x, y, z); const t = smoothstep(0.98, 0.60, y) * 0.72, l = smoothstep(-0.07, 0.07, x); return [[BI.hips, 1 - t], [BI.hipL, t * l], [BI.hipR, t * (1 - l)]]; };
  P.tunica = { f: tf, occl: (x, y, z) => Math.min(tf(x, y, z), full(x, y, z)), lo: [-0.5, 0.52, -0.26], hi: [0.5, 1.6, 0.26], step: 0.0042, tris: 12000, weights: tw, aoR: 0.04, color: (x, y, z) => { const m = 0.88 + 0.16 * fbm3(x * 18, y * 18, z * 18, 3); return [m, m, m]; } };
  const togaB = (x, y, z) => {
    const t = clamp((1.42 - y) / 1.35, 0, 1), a = Math.atan2(x, z);
    const dg = y * 0.9 + x * 1.5;                                                            // 斜向衣褶
    const fold = 0.012 * Math.sin(dg * 30 + z * 7 + 1.2 * Math.sin(y * 5)) * (0.35 + t) + 0.003 * Math.sin(a * 17 + y * 6) * t;
    let d = ell([0.005, 0.85, 0], [0.225 + 0.075 * t, 1.4, 0.158 + 0.07 * t])(x, y, z) - fold;
    const ch = smin(torso(Math.abs(x), y, z), armM(Math.abs(x), y, z), 0.05) - 0.030 - fold * 0.7;
    d = y > 1.12 ? smin(ch, Math.max(d, y - 1.3), 0.05) : smin(d, ch, 0.05);
    const sinus = chain([[0.16, 1.46, 0.03], [0.10, 1.25, 0.135], [-0.06, 1.05, 0.150], [-0.19, 1.02, 0.05], [-0.13, 1.10, -0.11], [0.05, 1.32, -0.12], [0.17, 1.47, -0.03]], [0.040, 0.042, 0.045, 0.040, 0.036, 0.034, 0.040], 0.05);
    return smin(d, sinus(x, y, z) - 0.012 * Math.sin(dg * 60 + z * 20), 0.03);
  };
  const togaF = (x, y, z) => smax(togaB(x, y, z), Math.max(0.075 - y, y - 1.548 + Math.max(0, 0.13 - Math.abs(x)) * 0.12, neckHole(x, y, z, 0.098), sleeve(x, y, x > 0 ? 0.36 : 0.13)), 0.01) * 0.7;
  const gw = (x, y, z) => { if (y > 1.0) return weights(x, y, z); const t = smoothstep(1.0, 0.45, y) * 0.8, l = smoothstep(-0.12, 0.12, x), k = smoothstep(0.6, 0.2, y) * 0.5; return [[BI.hips, 1 - t], [BI.hipL, t * l * (1 - k)], [BI.hipR, t * (1 - l) * (1 - k)], [l > 0.5 ? BI.knL : BI.knR, t * k]]; };
  P.toga = { f: togaF, occl: (x, y, z) => Math.min(togaF(x, y, z), head(x, y, z)), lo: [-0.55, 0.05, -0.32], hi: [0.6, 1.62, 0.32], step: 0.0055, tris: 14000, weights: gw, aoR: 0.06, color: (x, y, z) => { const m = 0.9 + 0.12 * fbm3(x * 12, y * 12, z * 12, 3), e = y < 0.13 + 0.02 * Math.sin(x * 9) ? 1 : 0; return e ? [0.42, 0.13, 0.30] : [m, m, m]; } };
}
// 凉鞋/军靴 caligae
{
  const strap = (x, y, z) => { const ax = Math.abs(x), yy = y - A[1], n = (yy + 0.4 * (z - A[2])) / 0.030, fr = Math.abs(n - Math.round(n)) * 0.030; return Math.max(fr - 0.0075, 0.02 - y, y - 0.20); };
  const sole = (x, y, z) => { const d = Math.hypot(0, 0) + foot(Math.abs(x), Math.max(y, 0.03), z) - 0.006; return Math.max(d, y - 0.020, 0.0 - y); };
  const f = (x, y, z) => { const ax = Math.abs(x), d = smin(foot(ax, y, z), legM(ax, y, z), 0.012) - 0.0055; const st = smax(Math.max(d, -(d + 0.006)), Math.max(strap(x, y, z), z - (A[2] + 0.115)), 0.002); return Math.min(st, sole(x, y, z)); };
  const w = weights;
  P.caligae = { f, lo: [-0.34, -0.012, -0.1], hi: [0.34, 0.22, 0.24], step: 0.0034, tris: 8000, weights: w, aoR: 0.015 };
}
P.toga_lo = { ...P.toga, step: 0.011, tris: 2600 };
P.tunica_lo = { ...P.tunica, step: 0.009, tris: 2200 };
P.body_xlo = { ...P.body_lo, tris: 2600 };
export default P;
