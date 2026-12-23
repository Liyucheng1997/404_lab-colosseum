// 第三人称战斗镜头：自由环绕 / 锁定目标 / 震屏 / 过场路径
import * as THREE from 'three';
import { ARENA } from '../config.js';
const V3 = THREE.Vector3, L = THREE.MathUtils.lerp, C = THREE.MathUtils.clamp;
export function createCamera(cam) {
  const pos = new V3(), look = new V3(), tp = new V3(), tl = new V3(), d = new V3(); let yaw = 0, pitch = 0.20, dist = 4.6, shake = 0, t = 0, cine = null, snap = true, fov = 52, kick = 0, bounds = true;
  const S = {
    get yaw() { return yaw; }, set yaw(v) { yaw = v; }, set pitch(v) { pitch = v; }, snap() { snap = true; }, set dist(v) { dist = v; }, get cine() { return cine; }, setBounds(b) { bounds = b; },
    shake(a) { shake = Math.min(1, shake + a); }, punch(a) { kick = Math.max(kick, a); },
    /** 过场：keys = [{ p, l, t, fov }]，按时间插值 */
    play(keys, { onEnd = null, loop = false } = {}) { cine = { keys: keys.map((k) => ({ p: new V3(...k.p), l: new V3(...k.l), t: k.t, fov: k.fov || 50 })), t: 0, onEnd, loop }; }, stop() { cine = null; snap = true; }, orbit(center, r, h, speed, f = 45, a0 = 0) { cine = { orbit: { c: new V3(...center), r, h, speed, f, a0 }, t: 0 }; },
    update(dt, { player = null, target = null, input = null, height = 1.45, wide = 0 } = {}) {
      t += dt;
      if (cine) {
        cine.t += dt; if (cine.orbit) { const o = cine.orbit, a = o.a0 + cine.t * o.speed; cam.position.set(o.c.x + Math.cos(a) * o.r, o.c.y + o.h, o.c.z + Math.sin(a) * o.r); cam.lookAt(o.c); setFov(o.f); return; }
        const K = cine.keys; let i = 0; while (i < K.length - 2 && cine.t > K[i + 1].t) i++; const a = K[i], b = K[Math.min(i + 1, K.length - 1)], u = C((cine.t - a.t) / Math.max(0.001, b.t - a.t), 0, 1), cut = b.cut; void cut; const e = u * u * (3 - 2 * u);
        cam.position.lerpVectors(a.p, b.p, e); look.lerpVectors(a.l, b.l, e); cam.lookAt(look); setFov(L(a.fov, b.fov, e)); pos.copy(cam.position); if (cine.t >= K[K.length - 1].t) { const f = cine.onEnd; if (cine.loop) cine.t = 0; else { cine = null; snap = true; f?.(); } } return;
      }
      if (!player) return; if (input) { yaw -= input.look.x; pitch = C(pitch + input.look.y * 0.8, -0.15, 1.15); dist = C(dist + input.wheel * 0.35, 3.0, 8.5); }
      const p = player.root.position; let ds = dist + wide;
      if (target) { d.subVectors(target.root.position, p); const td = Math.hypot(d.x, d.z), ty = Math.atan2(d.x, d.z); if (td > 0.6) { let dy = ty + 0.36 * C(1.25 - td * 0.09, 0, 1) - yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); yaw += dy * (1 - Math.exp(-dt * 6.5)); } pitch += (C(0.32 - td * 0.012, 0.17, 0.32) - pitch) * (1 - Math.exp(-dt * 1.5)); ds += C(td * 0.10, 0, 1.6); }
      const sy = Math.sin(yaw), cy = Math.cos(yaw), cp = Math.cos(pitch), side = target ? 0.95 : 0.5; tl.set(p.x - cy * side, p.y + height, p.z + sy * side);
      const td_ = target ? Math.hypot(target.root.position.x - p.x, target.root.position.z - p.z) : 0; if (target) { const k = C(0.34 - td_ * 0.012, 0.12, 0.34); tl.x = L(tl.x, target.root.position.x, k); tl.z = L(tl.z, target.root.position.z, k); }
      tp.set(p.x - cy * side - sy * cp * ds, p.y + height + Math.sin(pitch) * ds + 0.15, p.z + sy * side - cy * cp * ds);
      if (bounds) for (let i = 0; i < 12; i++) { const r = Math.hypot(tp.x / (ARENA.A - 0.7), tp.z / (ARENA.B - 0.7)); if (r <= 1 || tp.y > 8.6) break; tp.lerp(tl, 0.10); tp.y += 0.05; }
      tp.y = Math.max(tp.y, p.y + 0.35); const k = snap ? 1 : 1 - Math.exp(-dt * 13), k2 = snap ? 1 : 1 - Math.exp(-dt * 16); pos.lerp(tp, k); look.lerp(tl, k2); snap = false;
      shake *= Math.exp(-dt * 6); kick *= Math.exp(-dt * 7); const s = shake * shake * 0.35; cam.position.copy(pos); cam.position.x += s * Math.sin(t * 47); cam.position.y += s * Math.sin(t * 59 + 1); cam.position.z += s * Math.sin(t * 53 + 2); cam.lookAt(look.x + s * 0.4 * Math.sin(t * 61), look.y + s * 0.4 * Math.sin(t * 43), look.z); setFov(52 - kick * 9);
    },
  };
  function setFov(f) { fov = f; if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); } }
  return S;
}
