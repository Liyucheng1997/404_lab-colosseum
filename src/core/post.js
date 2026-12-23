// 后期：MSAA HDR 场景 → 半分辨率环境光遮蔽 → 泛光 → 日光体积光束 → 色调映射与调色（含受伤/慢动作效果）
import * as THREE from 'three';
const VS = 'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.0,1.0);}';
const FS = (f, u, d = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: u, defines: d, depthTest: false, depthWrite: false, toneMapped: false });
export function createPost(renderer) {
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
  const v2 = () => ({ value: new THREE.Vector2() }), H = THREE.HalfFloatType;
  let main, ao, ao2, rays, mips = [], W = 1, Hh = 1, q = { ao: true, rays: true, bloom: true, msaa: 4 };
  const aoM = FS(`varying vec2 vUv; uniform sampler2D tD; uniform vec2 uRes; uniform mat4 uP,uPI; uniform float uR;
    float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
    vec3 vp(vec2 uv){float d=texture2D(tD,uv).x;vec4 c=uPI*vec4(vec3(uv,d)*2.-1.,1.);return c.xyz/c.w;}
    void main(){float d=texture2D(tD,vUv).x; if(d>.99999){gl_FragColor=vec4(1.,1.,0.,1.);return;}
      vec3 p=vp(vUv);vec2 e=1./uRes;vec3 a=vp(vUv+vec2(e.x,0.))-p,b=p-vp(vUv-vec2(e.x,0.)),c=vp(vUv+vec2(0.,e.y))-p,f=p-vp(vUv-vec2(0.,e.y));
      vec3 dx=abs(a.z)<abs(b.z)?a:b,dy=abs(c.z)<abs(f.z)?c:f;vec3 n=normalize(cross(dx,dy));
      float R=uR*clamp(-p.z*.05+.6,.6,3.5);float sr=min(R*uP[1][1]*.5/-p.z,.16);float rot=ign(gl_FragCoord.xy)*6.2832,occ=0.;
      for(int i=0;i<14;i++){float t=(float(i)+.5)/14.;float an=rot+float(i)*2.39996;vec2 o=vec2(cos(an),sin(an))*sqrt(t)*sr;o.x*=uRes.y/uRes.x;vec3 s=vp(vUv+o)-p;float l=length(s)+1e-4;occ+=max(0.,dot(n,s/l)-.08)*smoothstep(R*1.4,0.,l);}
      gl_FragColor=vec4(clamp(1.-occ/14.*2.7,0.,1.),-p.z/400.,0.,1.);}`, { tD: { value: null }, uRes: v2(), uP: { value: new THREE.Matrix4() }, uPI: { value: new THREE.Matrix4() }, uR: { value: 0.55 } });
  const blurM = FS('varying vec2 vUv; uniform sampler2D tA; uniform vec2 uD; void main(){vec4 c=texture2D(tA,vUv);float s=c.r,w=1.;for(int i=1;i<=3;i++){for(int k=-1;k<=1;k+=2){vec4 t=texture2D(tA,vUv+uD*float(i*k));float g=exp(-abs(t.g-c.g)*400./(c.g*40.+.4))*(1.-float(i)*.2);s+=t.r*g;w+=g;}}gl_FragColor=vec4(s/w,c.g,0.,1.);}', { tA: { value: null }, uD: v2() });
  const downM = FS(`varying vec2 vUv; uniform sampler2D tA; uniform vec2 uD; uniform float uTh; void main(){vec3 s=texture2D(tA,vUv).rgb*.25;s+=texture2D(tA,vUv+uD*vec2(1.,1.)).rgb*.125+texture2D(tA,vUv+uD*vec2(-1.,1.)).rgb*.125+texture2D(tA,vUv+uD*vec2(1.,-1.)).rgb*.125+texture2D(tA,vUv+uD*vec2(-1.,-1.)).rgb*.125;s+=(texture2D(tA,vUv+uD*vec2(2.,0.)).rgb+texture2D(tA,vUv-uD*vec2(2.,0.)).rgb+texture2D(tA,vUv+uD*vec2(0.,2.)).rgb+texture2D(tA,vUv-uD*vec2(0.,2.)).rgb)*.0625;if(uTh>0.){if(!(s.r+s.g+s.b<1e6))s=vec3(0.);s=min(s,vec3(14.));float l=max(s.r,max(s.g,s.b));s*=max(0.,l-uTh)/max(l,1e-4);}gl_FragColor=vec4(s,1.);}`, { tA: { value: null }, uD: v2(), uTh: { value: 0 } });
  const upM = FS('varying vec2 vUv; uniform sampler2D tA; uniform vec2 uD; void main(){vec3 s=texture2D(tA,vUv).rgb*4.;s+=(texture2D(tA,vUv+vec2(uD.x,0.)).rgb+texture2D(tA,vUv-vec2(uD.x,0.)).rgb+texture2D(tA,vUv+vec2(0.,uD.y)).rgb+texture2D(tA,vUv-vec2(0.,uD.y)).rgb)*2.;s+=texture2D(tA,vUv+uD).rgb+texture2D(tA,vUv-uD).rgb+texture2D(tA,vUv+vec2(uD.x,-uD.y)).rgb+texture2D(tA,vUv+vec2(-uD.x,uD.y)).rgb;gl_FragColor=vec4(s/16.*.92,1.);}', { tA: { value: null }, uD: v2() }); upM.blending = THREE.AdditiveBlending; upM.transparent = true;
  const rayM = FS('varying vec2 vUv; uniform sampler2D tD,tC; uniform vec2 uS; uniform float uA; void main(){vec2 d=(uS-vUv)/26.;vec2 p=vUv+d*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));float s=0.,w=1.;for(int i=0;i<26;i++){float z=texture2D(tD,p).x;if(z>.99999)s+=w*min(dot(texture2D(tC,p).rgb,vec3(.33)),3.);w*=.955;p+=d;}gl_FragColor=vec4(vec3(s/26.*uA),1.);}', { tD: { value: null }, tC: { value: null }, uS: v2(), uA: { value: 0 } });
  const U = { tC: { value: null }, tA: { value: null }, tB: { value: null }, tR: { value: null }, uExp: { value: 1 }, uAO: { value: 1 }, uBloom: { value: 0.10 }, uSunC: { value: new THREE.Vector3(1, 1, 1) }, uT: { value: 0 }, uHurt: { value: 0 }, uSat: { value: 1 }, uVig: { value: 0.20 }, uFocus: { value: 0 }, uFade: { value: 0 }, uAsp: { value: 1 }, uRays: { value: 1 }, uNight: { value: 0 } };
  const outM = FS(`varying vec2 vUv; uniform sampler2D tC,tA,tB,tR; uniform float uExp,uAO,uBloom,uT,uHurt,uSat,uVig,uFocus,uFade,uAsp,uRays,uNight; uniform vec3 uSunC;
    vec3 aces(vec3 v){v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
    float hh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){vec2 c=vUv-.5;float r2=dot(c*vec2(uAsp,1.)*.8,c*vec2(uAsp,1.)*.8);vec2 ca=c*r2*(.004+uHurt*.012+uFocus*.010);
      vec3 col=vec3(texture2D(tC,vUv+ca).r,texture2D(tC,vUv).g,texture2D(tC,vUv-ca).b);
      if(!(col.r+col.g+col.b<1e6))col=vec3(0.);
      if(uFocus>.01){vec3 s=col;for(int i=1;i<6;i++)s+=texture2D(tC,vUv-c*float(i)*.012*uFocus*smoothstep(.05,.5,r2)).rgb;col=s/6.;}
      float ao=mix(1.,texture2D(tA,vUv).r,uAO);col*=mix(vec3(ao),vec3(1.),vec3(.06,.03,.0));
      col+=texture2D(tB,vUv).rgb*uBloom;col+=texture2D(tR,vUv).r*uSunC*uRays;col*=uExp;col=aces(col*1.12);
      float l=dot(col,vec3(.2126,.7152,.0722));col=mix(vec3(l),col,uSat*(1.-uFocus*.35)*1.06);
      col=mix(col,col*vec3(1.05,1.0,.93),smoothstep(.25,.9,l)*(1.-uNight));col=mix(col,col*vec3(.92,.98,1.08),smoothstep(.35,.0,l)*.6);
      col=mix(col,col*col*(3.-2.*col),.22);
      col*=1.-uVig*smoothstep(.12,.75,r2)*1.2;col=mix(col,vec3(.34,.0,.0),clamp(uHurt,0.,1.)*smoothstep(.08,.62,r2)*.85);
      col*=1.-uFade;col=pow(max(col,0.),vec3(1./2.2));col+=(hh(gl_FragCoord.xy+fract(uT)*91.)-.5)*.018;gl_FragColor=vec4(col,1.);}`, U);
  const run = (m, t, clear = true) => { quad.material = m; renderer.setRenderTarget(t); const a = renderer.autoClear; renderer.autoClear = clear; renderer.render(scene, cam); renderer.autoClear = a; };
  function setSize() {
    const s = renderer.getDrawingBufferSize(new THREE.Vector2()); W = s.x; Hh = s.y; for (const t of [main, ao, ao2, rays, ...mips]) t?.dispose(); const o = (w, h, x = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: H, depthBuffer: false, ...x });
    main = o(W, Hh, { samples: q.msaa, depthBuffer: true, depthTexture: new THREE.DepthTexture(W, Hh, THREE.UnsignedIntType) }); ao = o(W / 2, Hh / 2); ao2 = o(W / 2, Hh / 2); rays = o(W / 4, Hh / 4); mips = []; for (let i = 1; i <= 6; i++) mips.push(o(W >> i, Hh >> i));
  }
  setSize(); const sp = new THREE.Vector3(), white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); white.needsUpdate = black.needsUpdate = true;
  return {
    U, setSize, quality(o) { const ms = o.msaa !== undefined && o.msaa !== q.msaa; Object.assign(q, o); if (ms) setSize(); }, get q() { return q; }, get depth() { return main.depthTexture; },
    render(world, camera, env, dt) {
      U.uT.value += dt; renderer.info.reset(); env.preRender(camera); renderer.setRenderTarget(main); renderer.render(world, camera); env.postRender();
      if (q.ao) { const u = aoM.uniforms; u.tD.value = main.depthTexture; u.uRes.value.set(ao.width, ao.height); u.uP.value.copy(camera.projectionMatrix); u.uPI.value.copy(camera.projectionMatrixInverse); run(aoM, ao); blurM.uniforms.tA.value = ao.texture; blurM.uniforms.uD.value.set(1 / ao.width, 0); run(blurM, ao2); blurM.uniforms.tA.value = ao2.texture; blurM.uniforms.uD.value.set(0, 1 / ao.height); run(blurM, ao); }
      if (q.bloom) { let src = main; for (let i = 0; i < mips.length; i++) { downM.uniforms.tA.value = src.texture; downM.uniforms.uD.value.set(1 / src.width, 1 / src.height); downM.uniforms.uTh.value = i ? 0 : 0.9; run(downM, mips[i]); src = mips[i]; } for (let i = mips.length - 1; i > 0; i--) { upM.uniforms.tA.value = mips[i].texture; upM.uniforms.uD.value.set(1 / mips[i].width, 1 / mips[i].height); run(upM, mips[i - 1], false); } }
      let ra = 0; if (q.rays) { sp.copy(env.sunDir).multiplyScalar(500).add(camera.position).project(camera); if (sp.z < 1 && Math.abs(sp.x) < 1.6 && Math.abs(sp.y) < 1.8) { ra = 0.55 * (1 - THREE.MathUtils.smoothstep(Math.hypot(sp.x, sp.y), 0.7, 1.7)) * (env.night ? 0.3 : 1); rayM.uniforms.tD.value = main.depthTexture; rayM.uniforms.tC.value = mips[1].texture; rayM.uniforms.uS.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5); rayM.uniforms.uA.value = ra; run(rayM, rays); } }
      U.tC.value = main.texture; U.tA.value = q.ao ? ao.texture : white; U.tB.value = q.bloom ? mips[0].texture : black; U.tR.value = ra > 0 ? rays.texture : black; U.uExp.value = env.exposure; U.uSunC.value.set(...env.preset.sun); U.uAsp.value = W / Hh; U.uNight.value = env.night ? 1 : 0; run(outM, null);
    },
  };
}
