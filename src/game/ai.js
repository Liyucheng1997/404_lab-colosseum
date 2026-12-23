// 敌人 AI：角斗士（试探、绕圈、连招、格挡、招架、闪避、撒网）与猛兽（潜行、扑击、冲撞、人立）
import { angDiff } from './battle.js';
const R = (a, b) => a + Math.random() * (b - a), hit = (p) => Math.random() < p;
/** 近身名额：同一目标同时只允许有限人数进攻 */
export class Tokens { constructor(n = 1) { this.n = n; this.m = new Map(); } ask(t, e) { let s = this.m.get(t); if (!s) this.m.set(t, (s = new Set())); for (const x of s) if (x.dead || !x.active || x.target !== t) s.delete(x); if (s.has(e)) return true; if (s.size < this.n) { s.add(e); return true; } return false; } drop(e) { for (const s of this.m.values()) s.delete(e); } }

export class GladiatorAI {
  /** skill 0..1：反应、格挡率、连招长度、侵略性 */
  constructor(e, { skill = 0.4, tokens = null, aggro = 0.5 } = {}) { this.e = e; this.s = skill; this.ag = aggro; this.tk = tokens; this.st = 'circle'; this.t = R(0.4, 1.4); this.dir = hit(0.5) ? 1 : -1; this.react = 0; this.chain = 0; this.guardT = 0; this.seen = null; this.pick = 0; }
  target() { const e = this.e; let b = null, bd = 1e9; for (const o of e.b.list) { if (o.team === e.team || o.dead || !o.active || o.yields) continue; const d = e.distTo(o) * (o === e.target ? 0.75 : 1); if (d < bd) { bd = d; b = o; } } return b; }
  autoGuard() { return this.guardT > 0; }
  think(dt) {
    const e = this.e; this.pick -= dt; if (!e.target || e.target.dead || !e.target.active || this.pick < 0) { e.target = this.target(); this.pick = 1.5; } const t = e.target; e.want.set(0, 0, 0); e.run = false; if (!t) { e.block(false); return; }
    const d = e.distTo(t), a = e.angTo(t), rng = e.reach + 0.62 + t.radius, fx = Math.sin(a), fz = Math.cos(a), sx = fz * this.dir, sz = -fx * this.dir, S = this.s; e.wantYaw = a; e.fig.look3 = t.pos; this.t -= dt; this.guardT -= dt; if (e.stun > 0 || e.netted > 0 || e.down) { this.st = 'back'; this.t = 0.4; e.block(false); return; }
    // 威胁反应：对手起手且能打到自己
    const th = t.attacking && d < (t.reach || 1.2) + 1.6 && Math.abs(angDiff(t.angTo(e), t.yaw)) < 1.0; if (th && this.seen !== t.fig.move) { this.seen = t.fig.move; this.react = R(0.10, 0.34) * (1.25 - S * 0.75); this.plan = hit(0.22 + S * 0.62) ? (hit(e.fig.shield ? 0.12 + (1 - S) * 0.1 : 0.55) ? 'dodge' : 'block') : null; } if (!t.attacking) this.seen = null;
    if (this.react > 0) { this.react -= dt; if (this.react <= 0 && this.plan) { if (this.plan === 'block') { this.guardT = R(0.5, 0.95); e.blockT = hit(S * 0.20) ? 0 : 9; e.blocking = true; if (e.blockT === 0) { /* 高手偶尔招架 */ } } else if (e.free) e.dodge(hit(0.55) ? { x: sx, z: sz } : { x: -fx, z: -fz }); this.plan = null; } }
    if (this.guardT > 0) { e.blocking = true; if (d > rng + 1.4) this.guardT = 0; } else if (this.st !== 'press') e.blocking = false;
    if (!e.free) return; const tired = e.st < e.maxSt * 0.24, tok = !this.tk || this.tk.ask(t, e);
    switch (this.st) {
      case 'circle': { const want = tok ? rng + 1.1 : rng + 2.4, k = Math.max(-1, Math.min(1, (d - want) * 0.9)); e.want.set(fx * k + sx * 0.62, 0, fz * k + sz * 0.62); if (d > 6.5) { e.run = true; e.want.set(fx, 0, fz); } if (!th && this.guardT <= 0 && d < rng + 1.6 && e.fig.shield) e.blocking = hit(0.985) && Math.sin(e.t * 0.8 + this.s * 9) > 0.1; if (e.cd <= 0 && e.K.special === 'javelin' && d > 4 && d < 13 && hit(dt * (0.4 + S))) { e.special(); break; } if (e.cd <= 0 && e.fig.net && d > 1.9 && d < 4.2 && hit(dt * (0.7 + S))) { e.blocking = false; e.special(); this.st = 'press'; this.t = 2.4; this.chain = 3; break; } if (this.t <= 0) { if (hit(0.3)) this.dir *= -1; if (tok && !tired && hit(0.45 + this.ag * 0.5)) { this.st = 'press'; this.t = 2.2; this.chain = 1 + Math.floor(R(0, 1.6 + S * 2.4)); } else this.t = R(0.5, 1.4) * (1.35 - this.ag * 0.6); } break; }
      case 'press': { e.blocking = this.guardT > 0; if (t.netted > 0 || t.stun > 0) this.chain = Math.max(this.chain, 2); if (d > rng - 0.05) { e.want.set(fx, 0, fz); e.run = d > rng + 2.4; if (this.t <= 0) { this.st = 'circle'; this.t = R(0.4, 1); } } else if (this.guardT <= 0) { let ok; if (e.cd <= 0 && ['charge', 'leap', 'storm'].includes(e.K.special) && hit(0.10 + S * 0.22)) ok = e.special(); else if (t.blocking && e.fig.shield && hit(0.22 + S * 0.25)) ok = e.bash(); else if ((t.stun > 0.5 || t.blocking) && hit(0.35 + S * 0.2)) ok = e.heavy(); else if (hit(0.10)) ok = e.heavy(); else ok = e.light(); if (ok && --this.chain <= 0) { this.st = 'back'; this.t = R(0.35, 0.95) * (1.3 - S * 0.5); } else if (!ok) { this.st = 'back'; this.t = 0.6; } } break; }
      case 'back': { e.want.set(-fx * 0.8 + sx * 0.5, 0, -fz * 0.8 + sz * 0.5); if (e.fig.shield) e.blocking = true; if (this.t <= 0 || d > rng + 2) { this.tk?.drop(e); this.st = 'circle'; this.t = R(0.5, 1.7) * (1.4 - this.ag * 0.8); } break; }
    }
  }
}
export class BeastAI {
  constructor(e, { ag = 0.5, tokens = null } = {}) { this.e = e; this.ag = ag; this.tk = tokens; this.st = 'stalk'; this.t = R(1, 2.2); this.dir = hit(0.5) ? 1 : -1; this.r = R(5, 7.5); }
  target() { const e = this.e; let b = null, bd = 1e9; for (const o of e.b.list) { if (o.team === e.team || o.dead || !o.active) continue; const d = e.distTo(o); if (d < bd) { bd = d; b = o; } } return b; }
  think(dt) {
    const e = this.e, K = e.K; if (!e.target || e.target.dead || hit(dt * 0.3)) e.target = this.target(); const t = e.target; e.wantSpeed = 0; if (!t) return; this.t -= dt; const d = e.distTo(t) - t.radius - e.radius, a = e.angTo(t), off = Math.abs(angDiff(a, e.yaw)); if (e.stun > 0 || !e.free) return; const f = e.fig; if (K.kind === 'bull') return this.bull(dt, d, a, off, t);
    const tok = !this.tk || this.tk.ask(t, e), near = K.kind === 'bear' ? 1.1 : 0.85;
    if (this.st === 'stalk') { // 环绕潜行
      const c = K.kind === 'cat' ? 1 : 0.2; f.crouch += (c - f.crouch) * Math.min(1, dt * 3); const err = d - this.r, ta = a + this.dir * (Math.PI / 2 - Math.max(-0.9, Math.min(1.2, err * 0.45))); e.wantYaw = ta; e.wantSpeed = d > 11 ? K.run * 0.6 : K.walk * 1.25; if (this.t <= 0) { if (tok && hit(0.4 + this.ag * 0.5)) { this.st = K.kind === 'cat' && d > 2.4 && hit(0.62) ? 'leap' : 'rush'; this.t = 2.4; } else { this.t = R(0.8, 1.8); if (hit(0.4)) this.dir *= -1; if (hit(0.25)) e.roar(); } } if (d < 1.2 && tok) this.st = 'rush'; return; }
    if (this.st === 'leap') { e.wantYaw = a; f.crouch = 1; if (d > 4.6) { e.wantSpeed = K.run * 0.55; } else if (off < 0.3) { e.cur = null; e.attack('pounce', { dash: Math.max(0.55, Math.min(1.5, (d + 0.7) / 5.2 * 1.25)) }); f.crouch = 0; this.st = 'after'; this.t = R(0.5, 1.1); } if (this.t <= 0) this.st = 'rush'; return; }
    if (this.st === 'rush') { f.crouch *= Math.exp(-dt * 5); e.wantYaw = a; if (d > near) e.wantSpeed = Math.min(K.run * 0.8, 2.4 + d * 1.5); else if (off < 0.7) { const r = Math.random(); if (K.kind === 'bear') e.attack(r < 0.42 ? 'maul' : r < 0.72 ? 'swipe' : r < 0.86 ? 'swipeL' : 'bite'); else e.attack(r < 0.35 ? 'bite' : r < 0.7 ? 'swipe' : 'swipeL'); this.n = (this.n || 0) + 1; if (hit(0.62 - this.ag * 0.35) || this.n > 3) { this.n = 0; this.st = 'after'; this.t = R(0.5, 1.4); } } if (this.t <= -2.5) { this.st = 'after'; this.t = 0.5; } return; }
    // after：拉开距离
    e.wantYaw = a + this.dir * 2.0; e.wantSpeed = K.walk * 2.0; f.crouch *= Math.exp(-dt * 4); if (this.t <= 0) { this.tk?.drop(e); this.st = 'stalk'; this.r = R(4.2, 7); this.t = R(0.7, 2.2) * (1.35 - this.ag * 0.7); this.dir = hit(0.5) ? 1 : -1; }
  }
  bull(dt, d, a, off, t) {
    const e = this.e, f = e.fig; if (this.st === 'charge') { f.low += (1 - f.low) * Math.min(1, dt * 5); e.wantSpeed = e.K.run; if (off < 0.9 && !this.pass) e.wantYaw = a; else this.pass = true; if (this.pass) this.over = (this.over || 0) + dt; if (!e.charging || (this.over || 0) > 0.9 || this.t <= 0) { e.charging = false; this.st = 'turn'; this.t = R(0.7, 1.5); this.pass = false; this.over = 0; } return; }
    f.low *= Math.exp(-dt * 4); if (this.st === 'turn') { e.wantYaw = a; e.wantSpeed = 2.4; if (off < 0.25 && this.t <= 0) { if (d > 4.5) { f.play('paw', { fade: 0.2, speed: 1.15 }); this.st = 'aim'; } else if (d < 1.0) { e.attack('gore'); this.t = R(0.6, 1.1); } else { this.t = 0.3; e.wantSpeed = 3; } } return; }
    if (this.st === 'aim') { e.wantYaw = a; if (!f.busy) { this.st = 'charge'; this.t = 3.4; e.charging = true; e.hitSet.clear(); e.b.audio.roar('bull'); } return; }
    this.st = 'turn'; this.t = R(0.4, 1.2);
  }
}
export { R as rand, hit as chance };
