// 输入：键鼠（指针锁定）+ 手柄，统一成动作
const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'run', ShiftRight: 'run', Space: 'dodge', KeyF: 'bash', KeyE: 'special', KeyR: 'taunt', KeyQ: 'lock', Tab: 'lock', Escape: 'pause', KeyP: 'pause', KeyJ: 'light', KeyK: 'heavy', KeyL: 'block', Enter: 'ok', KeyC: 'heavy' };
export function createInput(el) {
  const held = {}, hit = {}, at = {}; let dx = 0, dy = 0, wheel = 0, capture = false, lastPad = [], padOn = false, usingPad = false;
  const press = (a) => { if (!held[a]) { hit[a] = true; at[a] = performance.now(); } held[a] = true; }, release = (a) => { held[a] = false; };
  addEventListener('keydown', (e) => { const a = KEYS[e.code]; if (!a || /INPUT|TEXTAREA/.test(e.target.tagName)) return; if (capture && ['Tab', 'Space'].includes(e.code)) e.preventDefault(); if (e.repeat) return; usingPad = false; press(a); });
  addEventListener('keyup', (e) => { const a = KEYS[e.code]; if (a) release(a); });
  addEventListener('mousedown', (e) => { if (!capture) return; usingPad = false; if (document.pointerLockElement !== el && e.target === el) { el.requestPointerLock?.()?.catch?.(() => {}); } if (e.target !== el && document.pointerLockElement !== el) return; press(e.button === 0 ? (held.run ? 'heavy' : 'light') : e.button === 2 ? 'block' : 'lock'); });
  addEventListener('mouseup', (e) => { if (e.button === 0) { release('light'); release('heavy'); } else if (e.button === 2) release('block'); else release('lock'); });
  addEventListener('mousemove', (e) => { if (!capture) return; if (document.pointerLockElement === el) { dx += e.movementX; dy += e.movementY; } });
  addEventListener('wheel', (e) => { if (capture) wheel += Math.sign(e.deltaY); }, { passive: true }); addEventListener('contextmenu', (e) => { if (capture) e.preventDefault(); }); addEventListener('blur', () => { for (const k in held) held[k] = false; });
  const PAD = { 0: 'dodge', 1: 'bash', 2: 'special', 3: 'taunt', 4: 'block', 5: 'light', 6: 'block', 7: 'heavy', 9: 'pause', 10: 'run', 11: 'lock' };
  const S = {
    move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, held, get pad() { return usingPad; }, wheel: 0,
    poll(dt) {
      let x = (held.right ? 1 : 0) - (held.left ? 1 : 0), y = (held.up ? 1 : 0) - (held.down ? 1 : 0); S.look.x = dx * 0.0023; S.look.y = dy * 0.0023; dx = dy = 0; S.wheel = wheel; wheel = 0;
      const gp = navigator.getGamepads?.()[0]; if (gp) { const dz = (v) => (Math.abs(v) < 0.16 ? 0 : v); const gx = dz(gp.axes[0]), gy = -dz(gp.axes[1]); if (gx || gy) { x = gx; y = gy; usingPad = true; } const lx = dz(gp.axes[2]), ly = dz(gp.axes[3]); if (lx || ly) { S.look.x += lx * dt * 2.9; S.look.y += ly * dt * 2.0; usingPad = true; } gp.buttons.forEach((b, i) => { const a = PAD[i]; if (!a) return; if (b.pressed && !lastPad[i]) { usingPad = true; press(a); if (i === 0) press('ok'); } if (!b.pressed && lastPad[i]) { release(a); if (i === 0) release('ok'); } lastPad[i] = b.pressed; }); padOn = true; }
      const l = Math.hypot(x, y); S.move.x = l > 1 ? x / l : x; S.move.y = l > 1 ? y / l : y;
    },
    /** 是否刚按下（带输入缓冲秒数） */
    take(a, buf = 0) { if (hit[a]) { hit[a] = false; return true; } if (buf && at[a] && performance.now() - at[a] < buf * 1000) { at[a] = 0; return true; } return false; },
    peek: (a) => !!hit[a], clear() { for (const k in hit) hit[k] = false; for (const k in at) at[k] = 0; }, endFrame() { for (const k in hit) hit[k] = false; },
    setCapture(c) { capture = c; if (!c && document.pointerLockElement) document.exitPointerLock?.(); for (const k in held) held[k] = false; if (c) el.requestPointerLock?.()?.catch?.(() => {}); }, sim(a, down = true) { if (down) press(a); else release(a); }, get captured() { return capture; },
  };
  void padOn; return S;
}
