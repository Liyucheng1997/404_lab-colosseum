// 竞技场沙地：近景细沙 + 环形耙痕 + 可写入的“痕迹图”（脚印、刮痕、血迹），活板门处开洞
import * as THREE from 'three';
import { ARENA } from '../config.js';
import { pbrSet } from '../core/pbr.js';
import { NOISE } from '../figure/material.js';
const A = ARENA.A + 0.06, B = ARENA.B + 0.06, TW = 2048, TH = 1184, SX = 86, SZ = SX * TH / TW;
export function buildSand(renderer) {
  const mk = (c, k = 1) => { const t = new THREE.WebGLRenderTarget(TW * k, TH * k, { depthBuffer: false, type: THREE.HalfFloatType, generateMipmaps: false }); const o = renderer.getRenderTarget(), cc = renderer.getClearColor(new THREE.Color()).clone(), ca = renderer.getClearAlpha(); renderer.setRenderTarget(t); renderer.setClearColor(c, 1); renderer.clear(); renderer.setRenderTarget(o); renderer.setClearColor(cc, ca); return t; };
  let hT = mk(0x000000), bT = mk(0x000000);
  const s = pbrSet('sand'), clone = (t) => { const c = t.clone(); c.repeat.set(1, 1); return c; };
  const m = new THREE.MeshStandardMaterial({ roughness: 0.96, color: 0xffffff }), U = { tS: { value: s.map }, tN: { value: s.normalMap }, tH: { value: hT.texture }, tB: { value: bT.texture }, uTx: { value: new THREE.Vector2(1 / TW, 1 / TH) }, uTrap: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uHyp: { value: 0 }, uWet: { value: 0 } }; void clone;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vXZ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvXZ=position.xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vXZ; uniform sampler2D tS,tN,tH,tB; uniform vec2 uTx; uniform vec4 uTrap[6]; uniform float uHyp,uWet; ${NOISE}
      vec2 r2(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(p.x*c-p.y*s,p.x*s+p.y*c);} float wetK;`)
      .replace('#include <color_fragment>', `
      if(uHyp>.5&&vXZ.y<0.0)discard; for(int i=0;i<6;i++){if(uTrap[i].w>0.0){vec2 q=r2(vXZ-uTrap[i].xy,uTrap[i].z);if(max(abs(q.x),abs(q.y))<uTrap[i].w)discard;}}
      vec2 tuv=vXZ/vec2(${SX.toFixed(1)},${(-SZ).toFixed(3)})+.5; vec2 u1=vXZ/6.0,u2=r2(vXZ,.7)/17.0; vec3 a=texture2D(tS,u1).rgb,b=texture2D(tS,u2).rgb; float big=f3(vec3(vXZ*.09,2.0)),mid=f3(vec3(vXZ*.45,5.0));
      diffuseColor.rgb=mix(a,b,.42)*(.70+.62*big); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.62,.52),smoothstep(.50,.80,mid)*.22);
      float ed=length(vXZ/vec2(${A.toFixed(2)},${B.toFixed(2)})); diffuseColor.rgb*=1.0-.34*smoothstep(.90,1.0,ed);
      float hh=texture2D(tH,tuv).r; diffuseColor.rgb*=1.0-.20*clamp(hh,-.6,1.4); float bl=texture2D(tB,tuv).r; float bk=smoothstep(.10,.55,bl+(n3(vec3(vXZ*42.0,1.0))-.5)*.35*step(.03,bl)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.010,.007),bk*.93); wetK=max(bk,uWet);diffuseColor.rgb*=1.0-uWet*.45;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.96,.42,wetK*.75);')
      .replace('#include <normal_fragment_maps>', `{ vec2 n1=texture2D(tN,vXZ/6.0).xy*2.0-1.0, n2=texture2D(tN,r2(vXZ,.7)/17.0).xy*2.0-1.0, n3_=texture2D(tN,vXZ/1.7).xy*2.0-1.0; float ds=length(vViewPosition); n1=n1*1.0+r2(n2,-.7)*1.4+n3_*.8*(1.0-smoothstep(4.0,14.0,ds));
      vec2 tv=vXZ/vec2(${SX.toFixed(1)},${(-SZ).toFixed(3)})+.5; float hx=texture2D(tH,tv+vec2(uTx.x,0)).r-texture2D(tH,tv-vec2(uTx.x,0)).r, hz=texture2D(tH,tv-vec2(0,uTx.y)).r-texture2D(tH,tv+vec2(0,uTx.y)).r; float ed=length(vXZ/vec2(${A.toFixed(2)},${B.toFixed(2)})); float rk=cos(ed*620.0)*smoothstep(.18,.5,f3(vec3(vXZ*.13,8.0)))*(1.0-smoothstep(10.0,34.0,ds)); vec2 rd=normalize(vXZ+1e-4);
      vec3 wn=normalize(vec3(-n1.x*-.55-hx*-1.15*1.0+rd.x*rk*.10,1.0,n1.y*-.55+hz*1.15+rd.y*rk*.10)); normal=normalize((viewMatrix*vec4(wn,0.0)).xyz); }`);
  };
  const N = 192, RR = 40, pos = [], idx = []; for (let j = 0; j <= RR; j++) for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, r = j / RR; pos.push(A * r * Math.cos(a), 0, B * r * Math.sin(a)); } for (let j = 0; j < RR; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.name = 'floor:sand';
  // ---- 印记写入 ----
  const MAX = 256, sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-SX / 2, SX / 2, SZ / 2, -SZ / 2, -1, 1);
  const qg = () => { const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4)); q.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4)); return q; };
  const vs = 'attribute vec4 aA,aB; varying vec2 vP; varying vec4 vB; void main(){vP=position.xy;vB=aB;vec2 q=position.xy*aA.zw;float c=cos(aB.x),s=sin(aB.x);q=vec2(q.x*c+q.y*s,-q.x*s+q.y*c);gl_Position=projectionMatrix*vec4(aA.x+q.x,-(aA.y+q.y),0.0,1.0);}';
  const mt = (fs, eq) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: eq, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const hG = qg(), bG = qg(), hM = new THREE.Mesh(hG, mt(`varying vec2 vP; varying vec4 vB; ${NOISE} void main(){float r=length(vP);float h,al;if(vB.z<.5){vec2 p=vP;p.x*=1.0+.35*step(p.y,.1)*(1.0-abs(p.y));float d=length(p*vec2(1.25,1.0));h=smoothstep(.72,.45,d)*1.0-smoothstep(.62,.80,d)*smoothstep(1.0,.80,d)*.75;al=smoothstep(1.0,.85,d);}else if(vB.z<1.5){float n=n3(vec3(vP*5.0+vB.w*9.0,vB.w));h=(smoothstep(.8,.2,r)*(n*1.6-.4));al=smoothstep(1.0,.5,r)*.9;}else{float e=abs(vP.x);h=smoothstep(.55,.2,e)-smoothstep(.55,.75,e)*smoothstep(1.0,.75,e)*.8;al=smoothstep(1.0,.8,e)*smoothstep(1.0,.85,abs(vP.y));}gl_FragColor=vec4(h*vB.y*al,0.0,0.0,al*min(1.0,abs(vB.y)));}`, THREE.AddEquation));
  const bM = new THREE.Mesh(bG, mt(`varying vec2 vP; varying vec4 vB; ${NOISE} void main(){float r=length(vP);vec3 q=vec3(vP*3.2+vB.w*17.0,vB.w*3.0);float n=f3(q);float b=smoothstep(.62,.30,r*(.75+.8*n));float dr=smoothstep(.80,.88,n3(vec3(vP*15.0,vB.w*5.0)))*smoothstep(1.0,.55,r);float v=clamp(max(b,dr)*vB.y,0.0,1.0);gl_FragColor=vec4(v,0.0,0.0,v);}`, THREE.AddEquation));
  hM.frustumCulled = bM.frustumCulled = false; const qh = [], qb = [];
  const push = (q, x, z, w, l, rot, k, type) => { if (q.length < MAX) q.push([x, z, w, l, rot, k, type, Math.random()]); };
  const flush = (g_, q, mesh_, rt) => { if (!q.length) return; const a = g_.attributes.aA.array, b = g_.attributes.aB.array; q.forEach((v, i) => { a.set(v.slice(0, 4), i * 4); b.set(v.slice(4), i * 4); }); g_.instanceCount = q.length; g_.attributes.aA.needsUpdate = g_.attributes.aB.needsUpdate = true; q.length = 0; sc.clear(); sc.add(mesh_); const pr = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.setRenderTarget(pr); renderer.autoClear = ac; };
  const trap = U.uTrap.value;
  return { mesh, U,
    footprint: (x, z, yaw, k = 0.55, s_ = 1) => push(qh, x, z, 0.075 * s_, 0.155 * s_, yaw, k, 0), scuff: (x, z, r = 0.5, k = 0.7) => push(qh, x, z, r, r, Math.random() * 6, k, 1), rut: (x, z, len, yaw, w = 0.09, k = 0.5) => push(qh, x, z, w, len, yaw, k, 2), gore: true, blood(x, z, r = 0.5, k = 0.8, yaw = Math.random() * 6, stretch = 1) { if (this.gore) push(qb, x, z, r, r * stretch, yaw, k, 0); },
    clear() { for (const t of [hT, bT]) { const pr = renderer.getRenderTarget(); renderer.setRenderTarget(t); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.setRenderTarget(pr); } },
    setTrap(i, x, z, rot, half) { trap[i].set(x, z, rot, half); }, setHypo(v) { U.uHyp.value = v ? 1 : 0; }, setWet(v) { U.uWet.value = v; },
    flush() { flush(hG, qh, hM, hT); flush(bG, qb, bM, bT); } };
}
