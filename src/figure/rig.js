// 角斗士骨架与 IK 解算。动画只控制“骨盆、脊柱、头、双手握把位置与朝向、双脚落点”，四肢由两段 IK 求解，脚在世界空间锁定不打滑。
import * as THREE from 'three';
import { BONES, BI, bindPose, L } from './skeleton.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, v = () => new V3();
export const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const INV = bindPose().map(({ p, a }) => new THREE.Matrix4().compose(new V3(...p), new Q4().setFromAxisAngle(new V3(0, 0, 1), a), new V3(1, 1, 1)).invert());

export function createSkeleton(root) {
  const J = {}, bones = BONES.map(([name, par, o]) => { const b = new THREE.Bone(); b.name = name; b.position.set(...o); J[name] = b; return b; });
  BONES.forEach(([, par], i) => (par < 0 ? root : bones[par]).add(bones[i]));
  return { J, bones, skeleton: new THREE.Skeleton(bones, INV.map((m) => m.clone())) };
}

/** 姿势通道与默认值（立正）。手的坐标在胸腔空间（原点 = 胸椎 y≈1.24） */
export const CH = {
  hip: [0, 0, 0], hr: [0, 0, 0], sp: [0, 0, 0], hd: [0, 0, 0],
  rh: [-0.26, -0.32, 0.12], rw: [0, 0.1, 1], re: [0, -1, 0], lh: [0.26, -0.32, 0.12], lw: [0, 0, 1], lu: [0, 1, 0],
  lf: [0.12, 0, 0.0, 0.15, 0], rf: [-0.12, 0, 0.0, -0.15, 0],   // x, y, z, 偏航, 俯仰
  air: [0], two: [0], rp: [-0.55, -0.8, -0.35], lp: [0.55, -0.8, -0.35], kp: [0.18, 0, 1],
};
export const newPose = () => { const o = {}; for (const k in CH) o[k] = [...CH[k]]; return o; };
export function copyPose(a, b) { for (const k in CH) { const x = a[k], y = b[k]; for (let i = 0; i < x.length; i++) x[i] = y[i]; } return a; }
export function mixPose(out, a, b, t) { for (const k in CH) { const o = out[k], x = a[k], y = b[k]; for (let i = 0; i < o.length; i++) o[i] = x[i] + (y[i] - x[i]) * t; } return out; }

const E = new THREE.Euler(0, 0, 0, 'YXZ'), M = new THREE.Matrix4(), t1 = v(), t2 = v(), t3 = v(), t4 = v(), X = v(), Y = v(), Z = v(), qa = new Q4(), qb = new Q4(), DOWN = new V3(0, -1, 0);
const eul = (q, a, k = 1) => q.setFromEuler(E.set(a[0] * k, a[1] * k, a[2] * k));
/** 由 -Y 方向 d 与 X 轴提示构造旋转 */
function limbQ(q, d, xh) { Y.copy(d).negate(); X.copy(xh).addScaledVector(Y, -xh.dot(Y)); if (X.lengthSq() < 1e-6) X.set(1, 0, 0).addScaledVector(Y, -Y.x); X.normalize(); Z.crossVectors(X, Y); return q.setFromRotationMatrix(M.makeBasis(X, Y, Z)); }
/** 两段 IK：返回关节点 */
function twoBone(a, target, l1, l2, pole, out, end) {
  t1.subVectors(target, a); let d = t1.length(); const mx = l1 + l2 - 0.002; if (d > mx) { end.copy(a).addScaledVector(t1, mx / d); d = mx; } else if (d < 0.08) { d = 0.08; end.copy(a).addScaledVector(t1.normalize(), d); } else end.copy(target);
  t1.subVectors(end, a).normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  t2.copy(pole).addScaledVector(t1, -pole.dot(t1)); if (t2.lengthSq() < 1e-8) t2.set(0, 0, 1); t2.normalize();
  return out.copy(a).addScaledVector(t1, x).addScaledVector(t2, h);
}

export class Rig {
  constructor(root) {
    Object.assign(this, createSkeleton(root)); this.root = root;
    this.P = BONES.map(() => v()); this.Q = BONES.map(() => new Q4());
    this.off = BONES.map(([, , o]) => new V3(...o));
    this.pose = newPose(); this.weaponQ = new Q4(); this.shieldQ = new Q4(); this.gripR = v(); this.gripL = v();
    this.feet = [0, 1].map((i) => ({ s: i ? 'R' : 'L', w: v(), yaw: 0, from: v(), to: v(), fy: 0, t: 1, T: 0.25, lift: 0, pitch: 0, home: v() }));
    this.gait = 0; this.nextFoot = 0; this.drop = 0; this.planted = false; this.speed = 0; this.vel = v(); this.lean = [0, 0]; this.scale = 1; this.onStep = null; this.groundY = 0;
  }
  child(i, par, q) { const p = this.P[i]; p.copy(this.off[i]).applyQuaternion(this.Q[par]).add(this.P[par]); if (q) this.Q[i].copy(this.Q[par]).multiply(q); return p; }
  setLocal(i, par) { this.bones[i].quaternion.copy(this.Q[par]).invert().multiply(this.Q[i]); }
  home(f, out) { const h = this.pose[f.s === 'L' ? 'lf' : 'rf']; return out.set(h[0], 0, h[2]).multiplyScalar(this.scale).applyQuaternion(this.root.quaternion).add(this.root.position).setY(this.groundY); }
  plantFeet() { for (const f of this.feet) { this.home(f, f.w); f.t = 1; f.lift = 0; f.yaw = this.root.rotation.y; } this.planted = true; }
  /** 脚步调度：世界空间锁脚，移动时按步态交替迈步，静止时偏离过大才补步 */
  step(dt, vel) {
    if (!this.planted) this.plantFeet();
    const sp = vel.length(), moving = sp > 0.35, S = this.scale; this.speed = sp; this.vel.copy(vel);
    const len = clamp(0.36 + 0.29 * sp, 0.4, 1.75) * S, P = moving ? clamp(len / sp, 0.19, 0.62) : 0.3, run = sstep(2.6, 4.4, sp), Ts = moving ? P * lerp(0.92, 1.38, run) : 0.24, stance = Math.max(0.02, 2 * P - Ts);
    if (moving) { this.gait += dt / P; if (this.gait >= 1) { this.gait %= 1; this.nextFoot ^= 1; const f = this.feet[this.nextFoot]; if (f.t >= 1) this.lift(f, Ts); } }
    else {
      this.gait = 0.6; const o = this.feet, any = o.some((f) => f.t < 1);
      if (!any) { let w = -1, m = 0.10 * S; for (let i = 0; i < 2; i++) { const d = this.home(o[i], t3).distanceTo(o[i].w) + Math.abs(angle(o[i].yaw, this.root.rotation.y)) * 0.12; if (d > m) { m = d; w = i; } } if (w >= 0) { this.lift(o[w], clamp(0.28 - m * 0.12, 0.13, 0.26)); this.nextFoot = w; } }
    }
    for (const f of this.feet) {
      if (f.t >= 1) { f.lift = 0; continue; }
      f.t = Math.min(1, f.t + dt / f.T); this.home(f, f.to); if (moving) f.to.addScaledVector(vel, stance * 0.5 + (1 - f.t) * f.T); f.to.y = this.groundY;
      const e = f.t * f.t * (3 - 2 * f.t); f.w.lerpVectors(f.from, f.to, e); f.yaw = f.fy + angle(this.root.rotation.y, f.fy) * e; f.lift = Math.sin(Math.PI * Math.pow(f.t, 0.85)) * lerp(moving ? 0.09 : 0.05, 0.24, run) * S; f.run = run;
      if (f.t >= 1 && this.onStep) this.onStep(f.w, sp, f.s);
    }
  }
  lift(f, T) { f.from.copy(f.w); f.fy = f.yaw; f.t = 0; f.T = T; }

  solve() {
    const { P, Q, pose: p, bones } = this, B = BI, S = this.scale, rootInv = qa.copy(this.root.quaternion).invert().clone();
    const run = sstep(2.6, 4.6, this.speed), wk = sstep(0.3, 1.6, this.speed) * (1 - p.air[0]), ph = (this.gait + this.nextFoot) * Math.PI;
    const bob = wk * (Math.cos(this.gait * 2 * Math.PI) * lerp(0.012, 0.035, run) - lerp(0.01, 0.05, run)), sway = wk * Math.sin(ph) * lerp(0.02, 0.012, run);
    // ---- 脚的目标（根空间） ----
    const A = [v(), v()], yaw = [0, 0], pit = [0, 0], tgt = this._t || (this._t = [v(), v()]);
    this.feet.forEach((f, i) => {
      const h = p[i ? 'rf' : 'lf']; A[i].copy(f.w).sub(this.root.position).applyQuaternion(rootInv).multiplyScalar(1 / S); A[i].y = f.lift / S + (this.groundY - this.root.position.y) / S;
      const air = p.air[0]; if (air > 0.001) { t1.set(h[0], h[1], h[2]); A[i].lerp(t1, air); }
      yaw[i] = lerp(angle(f.yaw, this.root.rotation.y), 0, air) + h[3]; pit[i] = h[4] + (f.lift > 0.001 ? (1 - air) * (f.t < 0.55 ? (0.55 - f.t) * lerp(0.7, 1.5, f.run || 0) : -(f.t - 0.55) * 0.7) : 0); tgt[i] = A[i];
    });
    // ---- 骨盆 ----
    P[0].set(p.hip[0] + sway, 0.98 + p.hip[1] + bob, p.hip[2]); eul(Q[0], [p.hr[0] + run * 0.10 * wk, p.hr[1] + wk * Math.cos(ph) * lerp(0.05, 0.13, run), p.hr[2]]);
    let need = 0; const HP = [B.hipL, B.hipR];
    for (let i = 0; i < 2; i++) { t1.copy(this.off[HP[i]]).applyQuaternion(Q[0]).add(P[0]); t2.copy(A[i]); t2.y += L.ankle; const dx = Math.hypot(t2.x - t1.x, t2.z - t1.z), mx = (L.thigh + L.shin) * 0.992, back = i === 0 || i === 1 ? Math.max(0, dx - 0.35) : 0; const yMax = t2.y + Math.sqrt(Math.max(0.04, mx * mx - dx * dx)); if (this.feet[i].t >= 1) need = Math.max(need, t1.y - yMax - back * 0.5); }
    this.drop += (clamp(need, 0, 0.5) - this.drop) * 0.45; P[0].y -= this.drop * (1 - p.air[0]);
    // ---- 躯干 ----
    const tw = wk * Math.cos(ph) * lerp(0.05, 0.12, run);
    this.child(B.torso, 0, eul(qb, [p.sp[0] * 0.45, p.sp[1] * 0.4 - tw, p.sp[2] * 0.5])); this.child(B.chest, B.torso, eul(qb, [p.sp[0] * 0.55, p.sp[1] * 0.6 - tw, p.sp[2] * 0.5]));
    this.child(B.neck, B.chest, eul(qb, p.hd, 0.42)); this.child(B.head, B.neck, eul(qb, p.hd, 0.58));
    const CQ = Q[B.chest], CP = P[B.chest];
    // ---- 双臂 ----
    const gr = this.gripR, gl = this.gripL;
    const dirR = t4.set(...p.rw).normalize().applyQuaternion(CQ).clone(); gr.set(...p.rh).applyQuaternion(CQ).add(CP);
    if (wk > 0) { gr.y += wk * run * Math.sin(ph) * 0.05; gr.addScaledVector(t1.set(0, 0, 1).applyQuaternion(CQ), -wk * run * Math.cos(ph) * 0.07); }
    this.arm('R', gr, dirR, t1.set(...p.rp).applyQuaternion(CQ).clone(), t2.set(...p.re).applyQuaternion(CQ).clone());
    const dirL = t4.set(...p.lw).normalize().applyQuaternion(CQ).clone(); gl.set(...p.lh).applyQuaternion(CQ).add(CP);
    if (p.two[0] > 0.001) { t3.copy(this.gripR).addScaledVector(dirR, 0.46); gl.lerp(t3, p.two[0]); dirL.lerp(dirR, p.two[0]).normalize(); }
    if (wk > 0) gl.addScaledVector(t1.set(0, 0, 1).applyQuaternion(CQ), wk * run * Math.cos(ph) * 0.05);
    this.arm('L', gl, dirL, t1.set(...p.lp).applyQuaternion(CQ).clone(), t2.set(...p.lu).applyQuaternion(CQ).clone());
    // ---- 双腿 ----
    for (let i = 0; i < 2; i++) {
      const s = i ? 'R' : 'L', hi = B['hip' + s], kn = B['kn' + s], ft = B['ft' + s], to = B['to' + s];
      this.child(hi, 0); const y = yaw[i]; let pt = pit[i]; const an = t3.copy(A[i]); an.y += L.ankle;
      // 后脚拉远时抬跟：以前脚掌为支点
      const reach = (L.thigh + L.shin) * 0.985, dd = an.distanceTo(P[hi]); if (p.air[0] < 0.5 && dd > reach) pt = Math.max(pt, clamp((dd - reach) * 5, 0, 0.95));
      if (pt > 0 && p.air[0] < 0.5) { an.y += Math.sin(pt) * 0.115; const f = 0.115 * (1 - Math.cos(pt)) + Math.sin(pt) * 0.03; an.x += Math.sin(y) * f; an.z += Math.cos(y) * f; }
      const pole = t4.set(Math.sin(y) + (i ? -p.kp[0] : p.kp[0]), p.kp[1], Math.cos(y) * p.kp[2]).clone(), end = v(), knee = twoBone(P[hi], an, L.thigh, L.shin, pole, v(), end);
      const u = v().subVectors(knee, P[hi]).normalize(), f = v().subVectors(end, knee).normalize(); const ax = v().crossVectors(u, f); if (ax.lengthSq() < 1e-4) ax.crossVectors(pole, u); if (ax.lengthSq() < 1e-6) ax.set(1, 0, 0); ax.normalize();
      if (ax.dot(t1.crossVectors(pole, u)) < 0) ax.negate();
      limbQ(Q[hi], u, ax); P[kn].copy(knee); limbQ(Q[kn], f, ax); P[ft].copy(end);
      Q[ft].setFromEuler(E.set(pt, y, 0)); if (p.air[0] > 0.5) Q[ft].slerp(qb.copy(Q[kn]).multiply(qa.setFromAxisAngle(t1.set(1, 0, 0), 0.5)), 0.7);
      this.setLocal(hi, 0); this.setLocal(kn, hi); this.setLocal(ft, kn); bones[to].quaternion.setFromAxisAngle(t1.set(1, 0, 0), pt > 0 && p.air[0] < 0.5 ? -pt * 0.9 : 0);
    }
    bones[0].position.copy(P[0]); bones[0].quaternion.copy(Q[0]);
    for (const [a, b] of [[B.torso, 0], [B.chest, B.torso], [B.neck, B.chest], [B.head, B.neck]]) this.setLocal(a, b);
  }
  arm(s, grip, dir, pole, edge) {
    const { P, Q } = this, B = BI, cl = B['cl' + s], sh = B['sh' + s], el = B['el' + s], ha = B['ha' + s], sg = s === 'L' ? 1 : -1, CQ = Q[B.chest];
    // 锁骨随手臂抬升/前伸
    t1.subVectors(grip, t2.copy(this.off[cl]).add(this.off[sh]).applyQuaternion(CQ).add(P[B.chest])).applyQuaternion(qb.copy(CQ).invert()); const l = t1.length() || 1, up = clamp((t1.y / l + 0.35) * 0.42, -0.06, 0.52), fw = clamp((t1.z / l - 0.25) * 0.35 - Math.max(0, -t1.x * sg / l) * -0.2, -0.22, 0.32);
    this.child(cl, B.chest, eul(qb, [0, -fw * sg, up * sg])); this.child(sh, cl);
    const S = P[sh], w = v().copy(grip); t1.subVectors(grip, S).normalize(); w.addScaledVector(t1, -0.088);
    const end = v(), elb = twoBone(S, w, L.upper, L.fore, pole, v(), end), u = v().subVectors(elb, S).normalize(), f = v().subVectors(end, elb).normalize();
    const ax = v().crossVectors(f, u); if (ax.lengthSq() < 1e-4) ax.crossVectors(u, pole).negate(); ax.normalize();
    // 上臂只承担一半扭转，避免肩部拧毛巾
    limbQ(Q[sh], u, ax); qa.copy(CQ); t1.copy(DOWN).applyQuaternion(CQ); qb.setFromUnitVectors(t1, u).multiply(qa); Q[sh].slerp(qb, 0.5);
    P[el].copy(elb); limbQ(Q[el], f, ax);
    // 握持物朝向：武器 +Y = dir、刃口 = edge；盾牌 +Z = dir、上方 = edge
    const wpn = s === 'R' || this.leftWeapon || this.pose.two[0] > 0.5, objQ = s === 'R' ? this.weaponQ : this.shieldQ;
    if (wpn) { Y.copy(dir); X.copy(edge).addScaledVector(Y, -edge.dot(Y)); if (X.lengthSq() < 1e-4) X.set(1, 0, 0).addScaledVector(Y, -Y.x); X.normalize(); Z.crossVectors(X, Y); }
    else { Z.copy(dir); Y.copy(edge).addScaledVector(Z, -edge.dot(Z)); if (Y.lengthSq() < 1e-4) Y.set(0, 1, 0); Y.normalize(); X.crossVectors(Y, Z); }
    objQ.setFromRotationMatrix(M.makeBasis(X, Y, Z));
    // 手：-Y 沿前臂，Z 对齐握柄轴（盾牌握柄为横向），手腕最多弯 40°；掌心朝内/朝下，否则反握
    const gd = wpn ? v().copy(dir) : v().copy(X).multiplyScalar(-sg), pref = t2.set(-sg, -0.6, 0).applyQuaternion(CQ);
    P[ha].copy(end); const z = t3; for (let k = 0; k < 2; k++) { z.copy(gd).addScaledVector(f, -gd.dot(f)); if (z.lengthSq() < 0.03) z.set(0, 1, 0).applyQuaternion(CQ).addScaledVector(f, -z.dot(f)); z.normalize(); Y.copy(f).negate(); X.crossVectors(Y, z).normalize(); if (k || -sg * X.dot(pref) > -0.35) break; gd.negate(); }
    Q[ha].setFromRotationMatrix(M.makeBasis(X, Y, t1.copy(z)));
    const bend = clamp(Math.asin(clamp(gd.dot(f), -1, 1)), -0.55, 0.7); Q[ha].multiply(qb.setFromAxisAngle(t1.set(1, 0, 0), bend));
    // 前臂分担一半手腕扭转
    qa.copy(Q[el]).invert().multiply(Q[ha]); const tw = 2 * Math.atan2(qa.y, qa.w); Q[el].multiply(qb.setFromAxisAngle(t1.set(0, 1, 0), clamp(angle(tw, 0), -1.6, 1.6) * 0.5));
    this.setLocal(cl, B.chest); this.setLocal(sh, cl); this.setLocal(el, sh); this.setLocal(ha, el);
    this[s === 'R' ? 'weaponL' : 'shieldL'] = qa.copy(Q[ha]).invert().multiply(objQ).clone();
  }
}
export function angle(a, b) { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }
export const GRIP = { R: new V3(0.02, -0.087, 0), L: new V3(-0.02, -0.087, 0) };
