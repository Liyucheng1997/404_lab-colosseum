// 读取烘焙好的雕刻模型（public/models/*.bin）
import * as THREE from 'three';
const cache = new Map();
export function loadPack(name) {
  if (!cache.has(name)) cache.set(name, (async () => {
    const buf = await (await fetch(`${import.meta.env.BASE_URL}models/${name}.bin`)).arrayBuffer();
    const hl = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), base = 4 + hl, out = {};
    for (const [k, h] of Object.entries(head.parts)) {
      const q = new Uint16Array(buf, base + h.p, h.n * 3), P = new Float32Array(h.n * 3);
      for (let i = 0; i < P.length; i++) P[i] = h.lo[i % 3] + (q[i] / 65535) * (h.hi[i % 3] - h.lo[i % 3]);
      const nq = new Int8Array(buf, base + h.nr, h.n * 3), N = new Float32Array(h.n * 3); for (let i = 0; i < N.length; i++) N[i] = nq[i] / 127;
      const cq = new Uint8Array(buf, base + h.c, h.n * 4), C = new Float32Array(h.n * 4); for (let i = 0; i < C.length; i++) C[i] = cq[i] / 255;
      const idx = h.i32 ? new Uint32Array(buf, base + h.i, h.t * 3) : new Uint16Array(buf, base + h.i, h.t * 3);
      let SI, SW; if (h.si !== undefined) { SI = new Uint8Array(buf, base + h.si, h.n * 4); SW = new Float32Array(h.n * 4); const w = new Uint8Array(buf, base + h.sw, h.n * 4); for (let i = 0; i < SW.length; i++) SW[i] = w[i] / 255; }
      out[k] = { n: h.n, P, N, C, I: idx, SI, SW, grille: h.grille, lo: h.lo, hi: h.hi };
    }
    return out;
  })());
  return cache.get(name);
}
export function partGeometry(p) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.N, 3)); g.setAttribute('color', new THREE.BufferAttribute(p.C, 4));
  if (p.SI) { g.setAttribute('skinIndex', new THREE.BufferAttribute(p.SI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(p.SW, 4)); }
  g.setIndex(new THREE.BufferAttribute(p.I, 1)); return g;
}
