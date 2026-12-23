// 战斗核心：角斗士 / 猛兽实体、判定、格挡、招架、闪避、击倒、求饶，以及战场管理
import * as THREE from 'three';
import { ARENA } from '../config.js';
import { Figure, LOOKS } from '../figure/gladiator.js';
import { MOVES } from '../figure/moves.js';
import { Beast, BEASTS } from '../figure/beast.js';
const V3 = THREE.Vector3, C = THREE.MathUtils.clamp, R = (a, b) => a + Math.random() * (b - a);
export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// 兵种战斗参数：连招、重击、绝技、速度、护甲、格挡效率
export const CLASS = {
  murmillo: { name: '鱼盔斗士', latin: 'MVRMILLO', light: ['slash1', 'slash2', 'thrust'], heavy: 'heavy', special: 'charge', spd: 0.96, hp: 125, st: 100, pow: 17, arm: 0.22, blk: 1, desc: '长方大盾，稳守反击' },
  secutor: { name: '追击斗士', latin: 'SECVTOR', light: ['slash1', 'slash2', 'thrust'], heavy: 'heavy', special: 'charge', spd: 1.0, hp: 120, st: 105, pow: 17, arm: 0.2, blk: 1, desc: '光滑蛋形头盔，专克渔网' },
  provocator: { name: '挑战斗士', latin: 'PROVOCATOR', light: ['slash1', 'slash2', 'thrust'], heavy: 'heavy', special: 'charge', spd: 1.0, hp: 120, st: 100, pow: 16, arm: 0.25, blk: 0.95, desc: '胸甲护身，攻守均衡' },
  thraex: { name: '色雷斯斗士', latin: 'THRAEX', light: ['slash1', 'slash2', 'sica3'], heavy: 'heavy', special: 'leap', spd: 1.08, hp: 108, st: 112, pow: 18, arm: 0.16, blk: 0.8, desc: '弯刀绕盾，灵活凶狠' },
  hoplomachus: { name: '重装斗士', latin: 'HOPLOMACHVS', light: ['spear1', 'spear2', 'spear1'], heavy: 'spearSweep', special: 'javelin', spd: 1.0, hp: 112, st: 105, pow: 17, arm: 0.18, blk: 0.8, desc: '长矛控距，投枪点杀' },
  retiarius: { name: '鱼网斗士', latin: 'RETIARIVS', light: ['tri1', 'tri2', 'tri1'], heavy: 'spearSweep', special: 'net', spd: 1.18, hp: 95, st: 125, pow: 18, arm: 0.04, blk: 0.5, desc: '无盔无盾，撒网定胜负' },
  dimachaerus: { name: '双刀斗士', latin: 'DIMACHAERVS', light: ['dual1', 'dual2', 'dual3'], heavy: 'whirl', special: 'storm', spd: 1.12, hp: 102, st: 122, pow: 16, arm: 0.1, blk: 0.55, desc: '双刀连斩，以攻代守' },
  champion: { name: '冠军', latin: 'PRIMVS PALVS', light: ['slash1', 'slash2', 'thrust'], heavy: 'heavy', special: 'charge', spd: 1.08, hp: 200, st: 140, pow: 22, arm: 0.28, blk: 1.1, desc: '帝国第一剑' },
  novice: { name: '新兵', latin: 'TIRO', light: ['slash1', 'slash2'], heavy: 'heavy', special: 'charge', spd: 0.94, hp: 70, st: 80, pow: 11, arm: 0.03, blk: 0.7, desc: '初上沙场' },
  venator: { name: '猎兽手', latin: 'VENATOR', light: ['spear1', 'spear2', 'spear1'], heavy: 'spearSweep', special: 'javelin', spd: 1.08, hp: 105, st: 115, pow: 17, arm: 0.08, blk: 0.7, desc: '长矛猎兽' },
  sailor: { name: '海战囚兵', latin: 'NAVMACHIARIVS', light: ['slash1', 'slash2', 'thrust'], heavy: 'heavy', special: 'charge', spd: 0.98, hp: 62, st: 80, pow: 11, arm: 0.03, blk: 0.7, desc: '甲板肉搏' },
};
export const SPECIAL = { charge: { name: '盾墙冲撞', cd: 11 }, leap: { name: '跃步撩斩', cd: 9 }, javelin: { name: '掷枪', cd: 8 }, net: { name: '撒网', cd: 12 }, storm: { name: '双刀风暴', cd: 11 } };

class Entity {
  constructor(b, o) { this.b = b; this.team = o.team ?? 1; this.name = o.name || ''; this.vel = new V3(); this.kvel = new V3(); this.want = new V3(); this.wantYaw = null; this.run = false; this.dead = false; this.down = false; this.iframe = 0; this.stun = 0; this.netted = 0; this.hitSet = new Set(); this.target = null; this.brain = null; this.active = true; this.radius = 0.36; this.hurtT = 9; this.lastHitBy = null; this.combo = 0; this.t = 0; this.dmgMul = 1; this.deadT = 0; }
  get root() { return this.fig.root; } get pos() { return this.fig.root.position; } get yaw() { return this.fig.root.rotation.y; } set yaw(v) { this.fig.root.rotation.y = v; }
  distTo(o) { return Math.hypot(o.pos.x - this.pos.x, o.pos.z - this.pos.z); } angTo(o) { return Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z); }
  place(x, z, yaw) { this.pos.set(x, this.b.groundY, z); this.yaw = yaw; if (this.fig.rig) { this.fig.rig.groundY = this.b.groundY; this.fig.rig.planted = false; } this.lastPos = this.pos.clone(); this.rv?.set(0, 0, 0); this.fig.update(0.0001, null); }
  remove() { this.fig.dispose(); this.trail?.dispose(); this.trail2?.dispose(); const i = this.b.list.indexOf(this); if (i >= 0) this.b.list.splice(i, 1); }
  /** 判定窗口 */
  hitScan(m, mt) {
    if (!m?.hits) return; m.hits.forEach((h, hi) => {
      const on = mt >= h.a && mt <= h.b; if (!on) return; const k0 = hi + (h.twice && mt > h.a + h.twice ? 0.5 : 0); if (this.lastWin !== k0) { this.lastWin = k0; this.hitSet.clear(); }
      for (const o of this.b.list) { if (o === this || o.dead || o.team === this.team || this.hitSet.has(o)) continue; const d = this.distTo(o) - o.radius, reach = (h.reach ?? this.reach + 0.62 + (h.ext || 0)) * this.scale; if (d > reach || Math.abs(o.pos.y - this.pos.y) > 1.2) continue; const a = Math.abs(angDiff(this.angTo(o), this.yaw)); if (a > h.arc + 0.25 * (1 - d / reach) + (d < 0.35 ? 0.8 : 0)) continue; this.hitSet.add(o); this.b.resolve(this, o, h); if (!h.multi && h.kind !== 'heavy') break; }
    });
  }
  /** 按实际位移算速度：被墙、船舷或旁人挡住时脚步不会空跑 */
  realVel(dt) { const r = this.rv || (this.rv = new V3()), l = this.lastPos || (this.lastPos = this.pos.clone()); if (dt > 1e-4) { tmp.subVectors(this.pos, l).setY(0).divideScalar(dt); const m = this.vel.length() + 0.4; if (tmp.length() > m) tmp.setLength(m); r.lerp(tmp, 1 - Math.exp(-dt * 22)); } l.copy(this.pos); return r; }
  physics(dt) {
    this.kvel.multiplyScalar(Math.exp(-dt * 7)); this.pos.x += (this.vel.x + this.kvel.x) * dt; this.pos.z += (this.vel.z + this.kvel.z) * dt; this.b.bound(this, dt);
  }
}
const tmp = new V3(), tmp2 = new V3();

export class Fighter extends Entity {
  constructor(b, kind, o = {}) {
    super(b, o); const K = CLASS[kind] || CLASS.novice; this.kind = kind; this.K = K; this.isHuman = true; this.fig = new Figure(kind, { seed: o.seed || 1, ...(o.fig || {}) }); b.scene.add(this.fig.root); this.scale = o.fig?.scale || 1; const lv = o.level ?? 0;
    this.maxHp = this.hp = Math.round((o.hp ?? K.hp) * (1 + lv * 0.10)); this.maxSt = this.st = o.st ?? K.st; this.pow = (o.pow ?? K.pow) * (1 + lv * 0.075); this.arm = o.arm ?? K.arm; this.spd = (o.spd ?? K.spd); this.stRegen = o.stRegen ?? 27; this.stDelay = 0; this.blocking = false; this.blockT = 9; this.cd = 0; this.atkSpeed = o.atkSpeed ?? 1; this.yields = false; this.poise = 0; this.skillK = o.skill ?? 1;
    this.trail = b.fx.Trail(); if (this.fig.off) this.trail2 = b.fx.Trail(); this.fig.rig.onStep = (w, sp) => { b.onStep(this, w, sp); };
    this.name = o.name || K.name;
  }
  get reach() { return this.fig.reach || 0.6; }
  get state() { return this.fig.name; }
  get free() { return !this.fig.busy || this.fig.mt >= (this.fig.move.m.can ?? 99); }
  get attacking() { return !!this.fig.move?.m.hits; }
  spend(n) { this.st = Math.max(0, this.st - n); this.stDelay = 0.55; }
  attack(name, o = {}) {
    if (this.dead || this.stun > 0 || this.netted > 0 || !this.free) return false; const m = MOVES[name]; if (this.st < 4) return false; this.spend(m.st * (o.cost ?? 1)); this.hitSet.clear(); this.lastWin = -1; this.cur = { name, mul: o.mul || 1, kb: o.kb || 1, dash: o.dash || 1, knock: o.knock };
    this.fig.play(name, { fade: 0.06, speed: this.atkSpeed * (o.speed || 1), on: (e) => this.b.onEvent(this, e) }); this.b.sfx.swing(name === 'heavy' || name === 'spearSweep' ? 1 : 0); if (m.st > 18 || Math.random() < 0.4) this.b.sfx.grunt(0.6); if (this.wantYaw !== null) this.yaw += C(angDiff(this.wantYaw, this.yaw), -0.7, 0.7); return true;
  }
  light() { if (!this.free) return false; const l = this.K.light; if (this.t - (this.lastAtk || 0) > 1.15) this.combo = 0; const n = l[this.combo % l.length]; if (this.attack(n)) { this.combo++; this.lastAtk = this.t; return true; } return false; }
  heavy() { if (!this.free) return false; this.combo = 0; return this.attack(this.K.heavy, { mul: 1 }); }
  bash() { if (!this.free) return false; if (!this.fig.shield) return this.attack(this.K.light[0]); return this.attack('bash'); }
  special() {
    if (this.cd > 0 || !this.free) return false; const s = this.K.special; let ok = false;
    if (s === 'charge') ok = this.attack('bash', { mul: 3.2, kb: 1.7, dash: 3.6, cost: 1.3, knock: true, speed: 0.72 }); else if (s === 'leap') ok = this.attack('sica3', { mul: 1.7, dash: 2.9, kb: 1.4 }); else if (s === 'javelin') ok = this.attack('javelin'); else if (s === 'net') { if (!this.fig.net) return false; ok = this.attack('netThrow'); } else if (s === 'storm') ok = this.attack('whirl', { mul: 1.45, dash: 2.4 });
    if (ok) this.cd = SPECIAL[s].cd; return ok;
  }
  dodge(dir) {
    if (this.dead || this.stun > 0 || this.netted > 0 || this.st < 8) return false; if (this.fig.busy && !this.free && !(this.fig.move.m.hits && this.fig.mt < this.fig.move.m.hits[0].a * 0.75)) return false; this.spend(MOVES.roll.st); const y = dir ? Math.atan2(dir.x, dir.z) : this.yaw + Math.PI; this.rollYaw = y; const back = Math.abs(angDiff(y, this.yaw)) > 2.2 && !dir?.run;
    if (back) { this.fig.play('dodgeB', { fade: 0.05 }); this.iframe = 0.30; this.rollV = 6.4; this.rollT = 0.30; } else { this.yaw = y; this.fig.play('roll', { fade: 0.05 }); this.iframe = 0.44; this.rollV = 6.6; this.rollT = 0.50; } this.b.sfx.swing(0); this.b.fx.dust(this.pos.x, this.pos.z, 5, 0.8); this.blocking = false; return true;
  }
  block(on) { if (on && !this.blocking) this.blockT = 0; this.blocking = on; }
  taunt() { if (!this.free || this.fig.busy) return false; this.fig.play('taunt', { fade: 0.15 }); return true; }
  /** 结算受击，返回结果字符串 */
  take(h, from, cur) {
    if (this.iframe > 0) return 'dodge'; const toFrom = this.angTo(from), rel = angDiff(toFrom, this.yaw), front = Math.abs(rel) < 1.25, raw = h.dmg * from.pow * (cur?.mul || 1) * from.dmgMul; this.hurtT = 0; this.lastHitBy = from;
    const canBlock = this.blocking && !this.fig.busy || ['blockHit', 'parry'].includes(this.fig.name) || (this.brain?.autoGuard && !this.fig.busy && this.brain.autoGuard());
    if (canBlock && front && this.stun <= 0 && !this.netted) {
      if (this.blockT < 0.20 && !(h.kind === 'gore' || h.kind === 'pounce')) { this.fig.play('parry', { fade: 0.03 }); this.st = Math.min(this.maxSt, this.st + 18); from.stagger(1.35); return 'parry'; }
      const cost = raw * (h.guard || 1) * 0.95 / this.K.blk, chip = (this.fig.shield ? 0.0 : 0.25) + (h.pierce || 0) * 0.35; this.spend(cost); if (chip) this.hurt(raw * chip * (1 - this.arm));
      if (this.st <= 0.5) { this.stagger(h.stun || 1.35); this.kvel.addScaledVector(tmp.set(Math.sin(from.yaw), 0, Math.cos(from.yaw)), h.kb * 0.8); return 'break'; }
      this.fig.play('blockHit', { fade: 0.02 }); this.fig.jolt(0, 0, 1.4); this.kvel.addScaledVector(tmp.set(Math.sin(from.yaw), 0, Math.cos(from.yaw)), h.kb * 0.55); return this.hp <= 0 ? this.fall(from, h) : 'block';
    }
    const back = Math.abs(rel) > 2.0, dm = raw * (1 - this.arm) * (back ? 1.35 : 1) * (this.stun > 0 ? 1.4 : 1) * R(0.92, 1.08); this.hurt(dm); this.lastDmg = dm; const kb = h.kb * (cur?.kb || 1); this.kvel.addScaledVector(tmp.set(Math.sin(from.yaw), 0, Math.cos(from.yaw)), kb * 0.8);
    this.fig.u.uFlash.value = 1; this.fig.u.uBlood.value = C(1.15 * (1 - this.hp / this.maxHp), 0, 1); this.fig.jolt(-2.6 * Math.cos(rel), 3.2 * Math.sin(rel)); this.blocking = false; this.wasBack = back;
    if (this.hp <= 0) return this.fall(from, h);
    this.poise += dm; const armored = this.fig.move?.m.hits && (this.fig.name === 'heavy' || this.fig.name === 'whirl') && dm < this.maxHp * 0.22;
    if (cur?.knock || ['pounce', 'gore'].includes(h.kind) || kb > 6.8) { this.knockdown(); return 'knock'; }
    if (!armored && (this.poise > this.maxHp * 0.07 || h.kind !== 'slash')) { this.poise = 0; this.fig.play(rel > 0.8 ? 'hitR' : rel < -0.8 ? 'hitL' : 'hitF', { fade: 0.03, speed: h.kind === 'bash' ? 0.7 : 1 }); this.combo = 0; }
    return 'hit';
  }
  hurt(d) { this.hp = Math.max(0, this.hp - d); }
  knockdown() { this.fig.play('knock', { fade: 0.05 }); this.iframe = this === this.b.player ? 1.9 : 0.9; this.stun = 0; this.down = true; this.downT = 1.55; this.b.sfx.thump(0.8); }
  stagger(t = 1.3) { if (this.dead) return; this.fig.play('guardBreak', { fade: 0.05, speed: 1.35 / t }); this.stun = t; this.blocking = false; this.combo = 0; }
  fall(from, h) {
    this.hp = 0; this.blocking = false; this.stun = 0; if (this.canYield && !this.yields) { this.yields = true; this.active = false; this.fig.play('yield', { fade: 0.15 }); this.dropShield(); return 'yield'; }
    this.die(h, from); return 'kill';
  }
  dropShield() { if (this.fig.shield) { const s = this.fig.shield; this.b.dropProp(s, this); this.fig.shield = null; } }
  die(h) { if (this.dead) return; this.dead = true; this.active = false; this.hp = 0; this.deadT = 0; this.fig.guarding = false; this.fig.play(this.wasBack || (h && h.kind === 'thrust') ? 'deathF' : Math.random() < 0.5 ? 'deathF' : 'deathB', { fade: 0.08 }); this.fig.u.uBlood.value = 1; this.b.sfx.grunt(1.3); }
  update(dt) {
    this.t += dt; this.hurtT += dt; this.blockT += dt; const f = this.fig; if (this.cd > 0) this.cd -= dt; if (this.iframe > 0) this.iframe -= dt; if (this.stun > 0) this.stun -= dt; if (this.netted > 0) this.netted -= dt; this.poise = Math.max(0, this.poise - dt * 6);
    if (this.dead) { this.deadT += dt; this.vel.set(0, 0, 0); this.physics(dt); f.update(dt, null); if (this.deadT > 0.9 && this.deadT < 6 && Math.random() < dt * 5) this.b.sand?.blood(this.pos.x + R(-0.3, 0.3), this.pos.z + R(-0.3, 0.3), R(0.2, 0.45), 0.35); return; }
    if (this.down) { this.downT -= dt; if (this.downT <= 0 || !f.busy) this.down = false; }
    if (this.active && this.brain && !this.b.frozen) this.brain.think(dt); if (this.b.frozen || !this.active) { this.want.set(0, 0, 0); if (!this.scripted) this.blocking = false; }
    if (this.scripted) this.scripted(dt);
    this.stDelay -= dt; if (this.stDelay <= 0) this.st = Math.min(this.maxSt, this.st + dt * this.stRegen * (this.blocking ? 0.45 : 1));
    f.guarding = this.blocking && this.stun <= 0; const busy = f.busy && !(f.name === 'taunt' && f.mt > 1.0), sl = this.netted > 0 ? 0.22 : 1; let sp = this.want.length(); const mx = (this.blocking ? 1.75 : this.run && this.st > 1 ? 5.5 : 2.75) * this.spd * sl;
    if (this.run && sp > 0.5 && !busy && !this.b.frozen && !this.b.noStamina) { this.st = Math.max(0, this.st - dt * 9); this.stDelay = 0.3; }
    if (this.rollT > 0) { this.rollT -= dt; this.vel.set(Math.sin(this.rollYaw) * this.rollV, 0, Math.cos(this.rollYaw) * this.rollV); this.rollV *= Math.exp(-dt * 0.9); }
    else if (busy) { this.vel.multiplyScalar(Math.exp(-dt * 12)); const m = f.move?.m; if (m?.mv) for (const [a, b, d] of m.mv) if (f.mt >= a && f.mt < b) { const v = (d * (this.cur?.dash || 1) * f.speed) / (b - a), t = this.target; if (!t || this.distTo(t) > t.radius + this.radius + 0.38) { this.pos.x += Math.sin(this.yaw) * v * dt; this.pos.z += Math.cos(this.yaw) * v * dt; if (Math.random() < 0.25) this.b.fx.dust(this.pos.x, this.pos.z, 1, 0.6); } } if (m?.spin && f.mt > m.spin[0] && f.mt < m.spin[1]) this.yaw += (dt * f.speed * Math.PI * 4) / (m.spin[1] - m.spin[0]); if (m?.fame && f.mt < 1.2) this.b.onTaunt(this, dt); }
    else { if (sp > 1) sp = 1; tmp.copy(this.want); if (tmp.lengthSq() > 0) tmp.setLength(sp * mx); this.vel.lerp(tmp, 1 - Math.exp(-dt * 9)); if (f.name === 'taunt' && sp > 0.4) f.stop(0.2); }
    // 朝向
    let wy = this.wantYaw; if (this.run && sp > 0.4 && !busy && !this.blocking) wy = Math.atan2(this.vel.x, this.vel.z); if (wy !== null && !this.down && !(this.rollT > 0) && this.stun <= 0) { const m = f.move?.m, lock = m?.hits && f.mt > m.hits[0].a, k = m?.spin && f.mt > m.spin[0] ? 0 : lock ? 0.6 : busy ? 5 : 11; this.yaw += C(angDiff(wy, this.yaw), -k * dt, k * dt); }
    this.physics(dt); f.update(dt, this.rollT > 0 || busy ? null : this.realVel(dt)); this.hitScan(f.move?.m, f.mt);
    // 刀光
    const m = f.move?.m, on = m?.hits && f.mt > m.hits[0].a - 0.05 && f.mt < m.hits[m.hits.length - 1].b + 0.03; if (on && f.weapon && f.name !== 'bash') { f.root.updateMatrixWorld(true); this.trail.push(f.tip(tmp, 0.35), f.tip(tmp2, 1)); if (f.off && this.trail2) { this.trail2.push(f.off.localToWorld(tmp.set(0, 0.2, 0)), f.off.localToWorld(tmp2.set(0, 0.55, 0))); } }
  }
}

export class BeastFighter extends Entity {
  constructor(b, sp, o = {}) { super(b, o); const K = BEASTS[sp]; this.kind = sp; this.K = K; this.fig = new Beast(sp, { scale: o.scale, coat: o.coat }); b.scene.add(this.fig.root); this.scale = o.scale || 1; const lv = o.level ?? 0; this.maxHp = this.hp = Math.round(K.hp * (o.hpK || 1) * (1 + lv * 0.08)); this.maxSt = this.st = 100; this.pow = K.dmg * (1 + lv * 0.06); this.arm = K.kind === 'bear' ? 0.12 : 0.04; this.spd = 1; this.radius = K.rad * this.scale; this.name = o.name || K.name; this.isBeast = true; this.reach = 0; this.wantSpeed = 0; this.turnRate = K.kind === 'bull' ? 2.4 : 4.4; this.fig.onStep = (s) => { b.sfx.hoof(Math.min(1, s / 8) * (K.kind === 'cat' ? 0.45 : 1)); if (s > 3 || Math.random() < 0.2) b.fx.dust(this.pos.x, this.pos.z, s > 5 ? 3 : 1, 0.9); }; this.poiseMax = this.maxHp * (K.kind === 'cat' ? 0.10 : 0.2); this.poise = 0; }
  get free() { return !this.fig.busy || this.fig.mt >= (this.fig.move.can ?? 99); } get attacking() { return !!this.fig.move?.hits; } get state() { return this.fig.name; }
  attack(n, o = {}) { if (this.dead || this.stun > 0 || !this.free) return false; this.hitSet.clear(); this.lastWin = -1; this.cur = { name: n, mul: o.mul || 1, kb: 1, dash: o.dash || 1 }; this.fig.play(n, { fade: 0.1, speed: o.speed || 1 }); if (n === 'pounce' || n === 'maul') this.b.audio.roar(this.K.roar === 'cat' ? 'lion' : this.K.roar); else this.b.sfx.swing(1); return true; }
  roar() { if (this.free) { this.fig.play('roar', { fade: 0.2 }); this.b.audio.roar(this.K.roar === 'cat' ? 'lion' : this.K.roar); return true; } return false; }
  take(h, from, cur) {
    if (this.iframe > 0) return 'dodge'; const rel = angDiff(this.angTo(from), this.yaw), dm = h.dmg * from.pow * (cur?.mul || 1) * from.dmgMul * (1 - this.arm) * (this.stun > 0 ? 1.5 : 1) * (Math.abs(rel) > 1.9 ? 1.2 : 1) * R(0.92, 1.08); this.hp = Math.max(0, this.hp - dm); this.lastDmg = dm; this.hurtT = 0; this.lastHitBy = from; this.fig.u.uFlash.value = 1; this.fig.u.uBlood.value = C(1.1 * (1 - this.hp / this.maxHp), 0, 1); this.fig.jolt(rel > 0 ? 4 : -4); this.kvel.addScaledVector(tmp.set(Math.sin(from.yaw), 0, Math.cos(from.yaw)), (h.kb * (cur?.kb || 1) * 0.5) / this.K.rad); if (this.hp <= 0) { this.die(); return 'kill'; } this.poise += dm; if ((this.poise > this.poiseMax || (h.kind === 'bash' && this.fig.name !== 'pounce')) && !(this.fig.name === 'maul' && this.poise < this.poiseMax * 2)) { this.poise = 0; if (cur?.knock || h.kind === 'bash') this.stagger(1.2); else this.fig.play('hit', { fade: 0.04 }); this.charging = false; } return 'hit'; }
  stagger(t = 1.5) { if (this.dead) return; this.fig.play('stun', { fade: 0.06, speed: 1.6 / t }); this.stun = t; this.charging = false; this.wantSpeed = 0; }
  die() { if (this.dead) return; this.dead = true; this.active = false; this.deadT = 0; this.fig.play('death', { fade: 0.1 }); this.fig.low = this.fig.crouch = 0; this.b.audio.roar(this.K.roar === 'cat' ? 'lion' : this.K.roar); }
  update(dt) {
    this.t += dt; this.hurtT += dt; const f = this.fig; if (this.iframe > 0) this.iframe -= dt; if (this.stun > 0) this.stun -= dt; if (this.netted > 0) { this.netted -= dt; } this.poise = Math.max(0, this.poise - dt * 5);
    if (this.dead) { this.deadT += dt; this.vel.set(0, 0, 0); this.physics(dt); f.update(dt, null); if (this.deadT > 0.8 && this.deadT < 5 && Math.random() < dt * 4) this.b.sand?.blood(this.pos.x + R(-0.4, 0.4), this.pos.z + R(-0.4, 0.4), R(0.25, 0.55), 0.4); return; }
    if (this.active && this.brain && !this.b.frozen) this.brain.think(dt); if (this.b.frozen) this.wantSpeed = 0; if (this.scripted) this.scripted(dt); const busy = f.busy && !this.free; let ws = busy || this.stun > 0 || this.netted > 0 ? 0 : this.wantSpeed; const cur = this.vel.dot(tmp.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)));
    let turn = 0; if (this.wantYaw !== null && this.stun <= 0) { const m = f.move, lock = m?.hits && f.mt > m.hits[0].a - 0.08, k = lock ? 0.3 : this.charging ? 0.55 : this.turnRate; const d = C(angDiff(this.wantYaw, this.yaw), -k * dt, k * dt); this.yaw += d; turn = d / dt; } f.turn += (C(turn * 0.12, -0.4, 0.4) - f.turn) * Math.min(1, dt * 8);
    const ns = cur + C(ws - cur, -14 * dt, (this.charging ? 9 : 11) * dt); this.vel.set(Math.sin(this.yaw) * ns, 0, Math.cos(this.yaw) * ns); if (busy) { const m = f.move; if (m?.mv) for (const [a, b, d] of m.mv) if (f.mt >= a && f.mt < b) { const v = (d * (this.cur?.dash || 1) * f.speed) / (b - a), t = this.target; if (!t || f.name === 'pounce' || this.distTo(t) > t.radius + this.radius + 0.2) { this.pos.x += Math.sin(this.yaw) * v * dt; this.pos.z += Math.cos(this.yaw) * v * dt; } } }
    this.physics(dt); f.look3 = this.target && !this.target.dead ? this.target.pos : null; f.update(dt, busy ? null : this.realVel(dt)); this.hitScan(f.move, f.mt);
    if (this.charging && ns > 4) for (const o of this.b.list) if (o !== this && !o.dead && o.team !== this.team && !this.hitSet.has(o) && this.distTo(o) < this.radius + o.radius + 0.55 && Math.abs(angDiff(this.angTo(o), this.yaw)) < 0.75) { this.hitSet.add(o); const r = this.b.resolve(this, o, { dmg: 1.15, kb: 9, kind: 'gore', guard: 3 }); if (r !== 'dodge') { f.play('gore', { fade: 0.05 }); f.mt = 0.36; f.hitSet = null; this.charging = false; this.hitSet.add(o); } }
  }
}

export class Battle {
  constructor({ scene, world, fx, sfx, audio, cam, hud }) { Object.assign(this, { scene, world, fx, sfx, audio, cam, hud, sand: world.arena.sand }); this.list = []; this.props = []; this.favor = 30; this.slow = 0; this.slowK = 1; this.stop = 0; this.frozen = true; this.groundY = 0; this.player = null; this.boundFn = null; this.time = 0; this.log = { parry: 0, dodge: 0, dealt: 0, taken: 0, kills: 0, taunt: 0, maxCombo: 0, style: new Map() }; this.cb = {}; this.combo = 0; this.comboT = 0; }
  bound(e, dt) {
    if (this.boundFn) return this.boundFn(e, dt); const a = ARENA.A - 0.55 - e.radius, b = ARENA.B - 0.55 - e.radius, p = e.pos, r = Math.hypot(p.x / a, p.z / b); if (e.gated) return; if (r > 1) { p.x /= r; p.z /= r; if (e.charging && e.vel.length() > 5) { e.stagger(2.2); this.sfx.thump(1.2); this.cam.shake(0.4); this.fx.dust(p.x, p.z, 26, 1.6); this.addFavor(6, '公牛撞墙'); } }
  }
  addFavor(n, why) { const o = this.favor; this.favor = C(this.favor + n * (n > 0 ? 1 - this.favor / 260 : 1), 0, 100); if (why && n > 0) this.hud?.fame(why, n); if (n >= 5) { this.world.crowd.cheer(C(n / 14, 0.3, 1), this.player ? Math.atan2(this.player.pos.z, this.player.pos.x) : null); this.audio.cheer(C(n / 16, 0.25, 0.9), 2 + n / 10); } if (n <= -6) this.sfx.boo(); void o; }
  slowmo(t, k = 0.25) { this.slow = t; this.slowK = k; }
  onStep(e, w, sp) { this.sfx.step(sp > 3 ? 1 : 0.6); if (this.groundY < 0.5) this.sand?.footprint(w.x, w.z, e.yaw + (e.fig.rig.feet[0].w === w ? 0.15 : -0.3), 0.55 + Math.min(0.35, sp * 0.06)); if (sp > 3.2) this.fx.dust(w.x, w.z, 2, 0.6); }
  onTaunt(e, dt) { if (e !== this.player) return; this.log.taunt += dt; const near = this.list.some((o) => o.team !== e.team && !o.dead && o.distTo(e) < 7); this.addFavor(dt * (near ? 9 : 4)); if (Math.random() < dt * 1.4) { this.world.crowd.cheer(0.6); this.audio.cheer(0.45, 2); } }
  onEvent(e, ev) {
    if (ev === 'javelin') { e.fig.root.updateMatrixWorld(true); const from = e.fig.tip(new V3(), 0.1), t = e.target, d = new V3(Math.sin(e.yaw), 0.05, Math.cos(e.yaw)); if (t) { const dist = e.distTo(t), lead = tmp.copy(t.vel).multiplyScalar(dist / 26); d.set(t.pos.x + lead.x - from.x, t.pos.y + (t.isBeast ? 0.8 : 1.15) + dist * dist * 0.0048 - from.y, t.pos.z + lead.z - from.z).normalize(); if (Math.abs(angDiff(Math.atan2(d.x, d.z), e.yaw)) > 0.6) d.set(Math.sin(e.yaw), 0.05, Math.cos(e.yaw)); } this.sfx.swing(1); this.fx.javelin(from, d, 26, e, (o, dart) => { this.resolve(e, o, { dmg: 1.9, kb: 3.4, kind: 'thrust', guard: 1.4 }, { mul: 1, kb: 1 }); void dart; }); }
    if (ev === 'net') { const f = e.fig; f.root.updateMatrixWorld(true); const from = new V3(); f.J; f.rig.J.haL.getWorldPosition(from); from.y = Math.max(from.y, e.pos.y + 1.4); f.setNet(false); this.sfx.swing(1); const n = this.fx.throwNet(from, new V3(Math.sin(e.yaw), 0, Math.cos(e.yaw)), (q) => { for (const o of this.list) { if (o === e || o.dead || o.team === e.team || o.iframe > 0) continue; if (Math.hypot(o.pos.x - q.m.position.x, o.pos.z - q.m.position.z) < 0.95 + o.radius && q.m.position.y < o.pos.y + 2.0) { const slip = o.kind === 'secutor' ? 0.55 : 1; q.hold = 3.4 * slip; o.netted = q.hold; q.h = o.scale; o.blocking = false; if (o.isHuman && !o.dead) o.stagger(0.8); this.sfx.thump(0.6); if (e === this.player) this.addFavor(12, '网住对手'); return o; } } return null; }); void n; e.netT = 12; }
    if (ev === 'finish') this.cb.finish?.();
  }
  /** 命中结算：伤害、火花、血、镜头、观众 */
  resolve(from, to, h, cur = from.cur) {
    const r = to.take(h, from, cur), pl = this.player, mine = from === pl, me = to === pl, p = new V3(to.pos.x, to.pos.y + (to.isBeast ? 0.75 * to.scale : 1.2), to.pos.z), dir = new V3(Math.sin(from.yaw), 0, Math.cos(from.yaw)); p.addScaledVector(dir, -to.radius * 0.7); this.cb.hit?.(from, to, r, h);
    if (r === 'dodge') { if (me && !to.dodgedT) { to.dodgedT = 1; setTimeout(() => (to.dodgedT = 0), 500); this.log.dodge++; this.addFavor(4, '惊险闪避'); this.slowmo(0.22, 0.4); } return r; }
    if (r === 'parry') { this.sfx.parry(); this.fx.sparks(p, 34, 1.4); this.cam.shake(0.35); this.stop = 0.09; if (me) { this.log.parry++; this.addFavor(9, '完美招架'); this.slowmo(0.5, 0.3); this.cam.punch(0.8); } return r; }
    if (r === 'block' || r === 'break') { if (to.fig.shield) this.sfx.shield(h.kind === 'heavy' ? 1.4 : 1); else this.sfx.clang(0.9); this.fx.sparks(p, r === 'break' ? 26 : 9); if (me || mine) this.cam.shake(r === 'break' ? 0.5 : 0.22); this.stop = 0.03; if (r === 'break') { this.sfx.thump(1); if (mine) this.addFavor(6, '破防'); } return r; }
    const big = h.kind === 'heavy' || r !== 'hit' || (cur?.mul || 1) > 1.4; if (h.kind === 'bash') this.sfx.shield(1.2); else this.sfx.flesh(big ? 1.2 : 0.85); if (to.isHuman && Math.random() < 0.6) this.sfx.grunt(0.9);
    if (h.kind !== 'bash') { this.fx.blood(p, dir, big ? 42 : 20, big ? 1.35 : 1); if (this.groundY < 0.5) this.sand?.blood(to.pos.x + dir.x * 0.7, to.pos.z + dir.z * 0.7, big ? 0.7 : 0.42, 0.75, from.yaw, 1.7); } else this.fx.dust(to.pos.x, to.pos.z, 8);
    this.stop = Math.max(this.stop, big ? 0.075 : 0.04); if (mine || me) this.cam.shake(big ? 0.5 : 0.28);
    if (mine) { this.log.dealt += to.lastDmg || 0; this.combo = this.comboT > 0 ? this.combo + 1 : 1; this.comboT = 2.2; this.log.maxCombo = Math.max(this.log.maxCombo, this.combo); const key = cur?.name || h.kind, used = this.log.style.get(key) || 0; this.log.style.set(key, used + 1); this.addFavor(Math.max(1, 4.2 - used * 0.35) + (this.combo > 2 ? 1.5 : 0), this.combo === 5 ? '五连击' : null); }
    if (me) { this.log.taken += to.lastDmg || 0; this.hud?.hurt(C((to.lastDmg || 5) / 28, 0.25, 1)); this.addFavor(-2.2); }
    if (r === 'kill' || r === 'yield') { if (mine) { this.log.kills++; if (this.healOnKill) from.hp = Math.min(from.maxHp, from.hp + from.maxHp * this.healOnKill); this.addFavor(14, r === 'yield' ? '击溃对手' : to.isBeast ? `击杀${to.name}` : '了结对手'); this.slowmo(1.3, 0.22); this.cam.punch(1); } this.cb.down?.(to, from, r); }
    return r;
  }
  dropProp(obj, e) { obj.updateWorldMatrix(true, true); const g = new THREE.Group(); this.scene.add(g); obj.getWorldPosition(g.position); obj.getWorldQuaternion(g.quaternion); obj.removeFromParent(); obj.position.set(0, 0, 0); obj.quaternion.identity(); g.add(obj); this.props.push({ g, v: new V3(Math.sin(e.yaw + 1.6) * 1.6, 1.4, Math.cos(e.yaw + 1.6) * 1.6), s: R(-3, 3), rest: false }); }
  separate() { const l = this.list; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j]; if (a.dead || b.dead || a.ghost || b.ghost) continue; const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz) || 0.01, m = a.radius + b.radius; if (d < m && !(a.rollT > 0 && a.iframe > 0) && !(b.rollT > 0 && b.iframe > 0)) { const wa = a.isBeast ? 0.25 : 0.5, wb = b.isBeast ? 0.25 : 0.5, s = (m - d) / (wa + wb) / d; a.pos.x -= dx * s * wa; a.pos.z -= dz * s * wa; b.pos.x += dx * s * wb; b.pos.z += dz * s * wb; } } }
  /** 返回缩放后的 dt */
  update(dt) {
    this.time += dt; this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; let k = 1; if (this.slow > 0) { this.slow -= dt; k = this.slowK + (1 - this.slowK) * C(1 - this.slow / 0.25, 0, 1); } if (this.stop > 0) { this.stop -= dt; k = Math.min(k, 0.04); } const s = dt * k;
    for (const e of [...this.list]) { e.update(s); if (e.netT > 0) { e.netT -= s; if (e.netT <= 0 && !e.dead && e.fig.setNet) { e.fig.setNet(true); if (e === this.player) this.hud?.toast('渔网已收回'); } } } this.separate(); this.fx.update(s, this.list);
    for (const p of this.props) if (!p.rest) { p.v.y -= 9.8 * s; p.g.position.addScaledVector(p.v, s); p.g.rotateX(p.s * s); if (p.g.position.y < this.groundY + 0.10) { p.g.position.y = this.groundY + 0.10; const e = new THREE.Euler().setFromQuaternion(p.g.quaternion, 'YXZ'); p.g.rotation.set(-Math.PI / 2 + 0.06, e.y, 0, 'YXZ'); p.rest = true; this.sfx.shield(0.5); this.fx.dust(p.g.position.x, p.g.position.z, 8); } }
    const ex = 0.10 + this.favor * 0.0035; this.world.crowd.setMood(this.frozen ? 0.12 : ex); this.audio.setCrowd(0.22 + this.favor * 0.004 + this.world.crowd.excite * 0.4); return s;
  }
  clear() { for (const e of [...this.list]) e.remove(); for (const p of this.props) p.g.removeFromParent(); this.props.length = 0; this.healOnKill = 0; this.fx.clear(); this.player = null; this.boundFn = null; this.groundY = 0; this.fx.ground = 0; this.slow = 0; this.stop = 0; this.cb = {}; }
}
export { LOOKS };
