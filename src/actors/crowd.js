// 观众：约 3.4 万个实例化坐像（雕刻模型），按看台分区着装；扇区分块剔除，近排用高模。
// 顶点着色器里做呼吸、起身欢呼、挥手、人浪（uExcite 全场情绪，uFocus 关注方向）。
import * as THREE from 'three';
import { BAYS } from '../config.js';
import { BAY_W, PERIM, thetaAt, placeMatrix, semiA, semiB } from '../core/ellipse.js';
import { TIERS, seatRows, hasVom, hasAisle, widthFactor } from '../model/cavea.js';
import { mulberry } from '../core/geom.js';

function figureGeometry(pk, lo) {
  const s = pk[lo ? 'seat_lo' : 'seat_hi'], a = pk[lo ? 'arm_lo' : 'arm_hi'], pos = [], nor = [], fl = [], idx = [];
  const put = (p, arm, sx) => { const o = pos.length / 3; for (let i = 0; i < p.n; i++) { pos.push(p.P[i * 3] * sx, p.P[i * 3 + 1], p.P[i * 3 + 2]); nor.push(p.N[i * 3] * sx, p.N[i * 3 + 1], p.N[i * 3 + 2]); fl.push(p.C[i * 4] + 2 * Math.round(p.C[i * 4 + 1]), arm, p.C[i * 4 + 3] * (0.6 + 0.5 * p.C[i * 4 + 2])); } for (let i = 0; i < p.I.length; i += 3) idx.push(o + p.I[i], o + p.I[i + (sx > 0 ? 1 : 2)], o + p.I[i + (sx > 0 ? 2 : 1)]); };
  put(s, 0, 1); put(a, 1, 1); put(a, 1, -1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(fl, 3)); g.setIndex(idx); return g;
}
// 各分区服色（线性 rgb + 权重）
const PALETTE = {
  podium: [[0.62, 0.57, 0.48, 9], [0.54, 0.48, 0.38, 4], [0.36, 0.05, 0.04, 1.5], [0.20, 0.03, 0.14, 1.5]],
  primum: [[0.56, 0.50, 0.40, 7], [0.48, 0.41, 0.30, 5], [0.34, 0.23, 0.12, 2], [0.30, 0.06, 0.04, 1.4], [0.06, 0.11, 0.20, 1]],
  imum: [[0.46, 0.38, 0.27, 6], [0.36, 0.27, 0.16, 5], [0.24, 0.14, 0.07, 4], [0.33, 0.07, 0.04, 3], [0.06, 0.12, 0.22, 2], [0.13, 0.17, 0.06, 2], [0.42, 0.24, 0.05, 2]],
  summum: [[0.38, 0.30, 0.20, 4], [0.24, 0.16, 0.09, 5], [0.12, 0.085, 0.055, 4], [0.32, 0.08, 0.045, 3], [0.06, 0.11, 0.20, 3], [0.14, 0.15, 0.05, 2], [0.38, 0.21, 0.05, 2]],
  ligneis: [[0.13, 0.08, 0.05, 4], [0.08, 0.07, 0.07, 3], [0.40, 0.20, 0.04, 3], [0.33, 0.05, 0.04, 3], [0.05, 0.12, 0.28, 3], [0.06, 0.18, 0.13, 2], [0.22, 0.05, 0.17, 2], [0.52, 0.45, 0.30, 2]],
};
const pick = (r, l) => { let x = r() * l.reduce((a, c) => a + c[3], 0); for (const c of l) { x -= c[3]; if (x <= 0) return c; } return l[0]; };
const SECT = 16;
export function buildCrowd(scene, pk, { density = 1, hiRows = 6 } = {}) {
  const r = mulberry(4242), rows = seatRows(), tierOf = Object.fromEntries(TIERS.map((t) => [t.key, t])), bins = Array.from({ length: SECT * 2 }, () => ({ m: [], c: [], p: [] }));
  rows.forEach((row, ri) => {
    const t = tierOf[row.tier], s = row.sFront - t.run * 0.5, per = Math.PI * (3 * (semiA(s) + semiB(s)) - Math.sqrt((3 * semiA(s) + semiB(s)) * (semiA(s) + 3 * semiB(s))));
    const n = Math.floor(per / ((row.tier === 'podium' ? 0.92 : 0.50) / density)), f = widthFactor(row.sFront);
    for (let i = 0; i < n; i++) {
      const arc = ((i + r() * 0.35) / n) * PERIM, k = ((Math.round(arc / BAY_W) % BAYS) + BAYS) % BAYS, lx = Math.abs(k * BAY_W - arc + (k === 0 && arc > PERIM / 2 ? PERIM : 0));
      if (hasAisle(t, k) && lx < 0.8 * f) continue; if (hasVom(t, k) && row.i < 4 && lx < 1.65 * f) continue;
      if ((k === 20 || k === 60) && row.tier === 'podium' && lx < 6.8 * widthFactor(51)) continue;
      if (row.tier === 'podium' && k % 2 === 0 && lx < 0.75 * f && row.i === 0) continue;
      if (r() > (row.tier === 'ligneis' ? 0.9 : 0.955)) continue;
      const th = thetaAt(arc), c = pick(r, PALETTE[row.tier]), v = 0.5 + r() * 0.42, b = bins[Math.floor((((th / (Math.PI * 2)) % 1 + 1) % 1) * SECT) * 2 + (ri < hiRows ? 0 : 1)];
      b.m.push(placeMatrix(s + (r() - 0.5) * 0.12, th, row.y, 0.93 + r() * 0.16, Math.PI + (r() - 0.5) * 0.6)); b.c.push(c[0] * v, c[1] * v, c[2] * v); b.p.push(r(), th / (Math.PI * 2), r());
    }
  });
  const U = { uTime: { value: 0 }, uExcite: { value: 0 }, uFocus: { value: 0 }, uFocusAmt: { value: 0 }, uWave: { value: -1 }, uDown: { value: 0 } };
  const material = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 });
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aF; attribute vec3 aP; uniform float uTime,uExcite,uFocus,uFocusAmt,uWave,uDown; varying float vAo;`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      float ph=aP.x; float dz=abs(fract(aP.y-uFocus+.5)-.5); float wv=uWave<0.0?0.0:smoothstep(.07,.0,abs(fract(aP.y-uWave+.5)-.5));
      float ex=clamp(uExcite+uFocusAmt*(1.0-smoothstep(0.0,.20,dz)),0.0,1.0); float thr=fract(ph*7.31); float act=max(smoothstep(thr*.85+.05,thr*.85+.20,ex),wv);
      float bo=.5+.5*sin(uTime*(5.5+ph*3.5)+ph*40.0); float stand=act*(.70+.30*bo); float lift=stand*.36;
      float raise=-(aF.y*(act*(2.1+.65*bo)*(1.0-uDown*.45)+.12*sin(uTime*.6+ph*20.0))); float ca=cos(raise),sa=sin(raise);
      if(aF.y>.5) objectNormal.yz=vec2(objectNormal.y*ca-objectNormal.z*sa,objectNormal.y*sa+objectNormal.z*ca);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vAo=aF.z; float leg=1.0-smoothstep(-.1,.12,transformed.y); transformed.y+=lift*(1.0-leg); transformed.z-=lift*.25*(1.0-smoothstep(.1,.4,transformed.z))*(1.0-leg)*0.0+stand*.18*smoothstep(.12,.40,transformed.z)*(1.0-leg);
      if(aF.y>.5){vec3 pv=vec3(0.0,.62+lift,0.0); vec3 q=transformed-pv; q.yz=vec2(q.y*ca-q.z*sa,q.y*sa+q.z*ca); q.x*=1.0+.35*act; transformed=q+pv;}
      float up=smoothstep(.1,.8,position.y); transformed.x+=(sin(uTime*.8+ph*31.0)*.014+act*sin(uTime*3.1+ph*50.0)*.05)*up; transformed.z+=(sin(uTime*.53+ph*17.0)*.012+.10*fract(ph*3.7)*(1.0-act))*up;`)
      .replace('#include <color_vertex>', `#include <color_vertex>
      vec3 sk=mix(vec3(.50,.28,.17),vec3(.20,.095,.05),fract(aP.x*13.7)); vec3 ha=mix(vec3(.018,.012,.008),vec3(.13,.07,.035),fract(aP.x*5.3)); if(aP.z>.93) ha=vec3(.30,.27,.24);
      float isH=step(1.5,aF.x), isS=clamp(aF.x-2.0*isH,0.0,1.0)*(1.0-isH); vColor.rgb=mix(mix(vColor.rgb,sk,isS),ha,isH);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAo;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(.30,1.05,vAo);');
  };
  const G = [figureGeometry(pk, false), figureGeometry(pk, true)]; let count = 0, tris = 0; const meshes = [];
  bins.forEach((b, i) => {
    if (!b.m.length) return; const g = G[i % 2].clone(); g.index = G[i % 2].index; const m = new THREE.InstancedMesh(g, material, b.m.length); b.m.forEach((x, j) => m.setMatrixAt(j, x));
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(b.c), 3); g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(b.p), 3)); m.computeBoundingSphere(); m.receiveShadow = true; m.name = 'crowd:' + i; m.userData.lo = i % 2 === 1; scene.add(m); meshes.push(m); count += b.m.length; tris += (g.index.count / 3) * b.m.length;
  });
  let shown = true, inside = true, api = null, ex = 0.05, target = 0.05, burst = 0, wave = -1;
  return api = {
    count, tris, meshes, uniforms: U, setMood(l) { target = l; }, setDown(d) { U.uDown.value = d; }, wave() { wave = 0; },
    cheer(a = 1, th = null) { burst = Math.min(1, Math.max(burst, a)); if (th !== null) { U.uFocus.value = th / (Math.PI * 2); U.uFocusAmt.value = 0.5; } },
    get excite() { return ex + burst; }, setVisible(v) { shown = v; api.setInside(inside); },
    /** 站在场外平视时只留远排低模，减轻负担 */
    setInside(i) { inside = i; meshes.forEach((m) => (m.visible = shown && (i || m.userData.lo))); },
    update(t, dt) { ex += (target - ex) * Math.min(1, dt * 1.5); burst *= Math.exp(-dt * 0.5); U.uTime.value = t; U.uExcite.value = Math.min(1, ex + burst); U.uFocusAmt.value *= Math.exp(-dt * 0.3); if (wave >= 0) { wave += dt * 0.16; if (wave > 2) wave = -1; } U.uWave.value = wave < 0 ? -1 : wave % 1; },
  };
}
