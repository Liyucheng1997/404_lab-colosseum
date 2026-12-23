// 渲染环境：渲染器、程序化天空（云、日晕、星空）、日光、两级阴影（全场静态 + 近处动态）、环境光照、时段预设
import * as THREE from 'three';
import { SUN } from '../config.js';
import { NOISE } from '../figure/material.js';

// 主光 = 第一盏平行光（近处动态阴影）；第二盏强度为 0，只提供全场静态阴影，在这里乘进主光
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap\[ i \][^;]*;/, (m) => `${m}
		#if UNROLLED_LOOP_INDEX == 0 && NUM_DIR_LIGHT_SHADOWS > 1
		directLight.color *= receiveShadow ? getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowIntensity, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ) : 1.0;
		#endif`);

export function createRenderer(parent = document.body, { preserveDrawingBuffer = false } = {}) {
  const r = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer, stencil: false });
  r.setPixelRatio(Math.min(window.devicePixelRatio, 1.75)); r.setSize(window.innerWidth, window.innerHeight);
  r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.localClippingEnabled = true; r.info.autoReset = false;
  parent.appendChild(r.domElement); return r;
}
// 时段：太阳方位/高度、光色、强度、天顶/地平/日晕、环境强度、雾、曝光
export const TIMES = {
  morning: { az: 128, el: 53, sun: [1, 0.86, 0.68], I: 4.6, zen: [0.10, 0.24, 0.52], hor: [0.72, 0.68, 0.60], glow: [1.0, 0.70, 0.40], cloud: 0.50, amb: 1.25, fog: [0.70, 0.66, 0.58], fd: 0.00075, exp: 0.92 },
  noon: { az: 212, el: 63, sun: [1, 0.94, 0.83], I: 5.2, zen: [0.075, 0.22, 0.58], hor: [0.58, 0.68, 0.78], glow: [1.0, 0.90, 0.72], cloud: 0.46, amb: 1.25, fog: [0.62, 0.68, 0.72], fd: 0.0005, exp: 0.86 },
  gold: { az: 238, el: 54, sun: [1, 0.74, 0.46], I: 5.0, zen: [0.11, 0.20, 0.42], hor: [0.92, 0.62, 0.38], glow: [1.0, 0.52, 0.20], cloud: 0.55, amb: 1.2, fog: [0.86, 0.62, 0.42], fd: 0.0011, exp: 1.0 },
  storm: { az: 225, el: 60, sun: [0.80, 0.84, 0.90], I: 2.3, zen: [0.16, 0.19, 0.23], hor: [0.42, 0.44, 0.46], glow: [0.6, 0.62, 0.62], cloud: 0.82, amb: 1.5, fog: [0.42, 0.44, 0.46], fd: 0.0022, exp: 1.02 },
  night: { az: 150, el: 44, sun: [0.42, 0.56, 0.95], I: 1.3, zen: [0.004, 0.008, 0.022], hor: [0.018, 0.026, 0.05], glow: [0.10, 0.14, 0.24], cloud: 0.42, amb: 2.6, fog: [0.02, 0.027, 0.045], fd: 0.0016, exp: 1.25, night: 1 },
};
export function createEnvironment(renderer, scene, { sun = SUN } = {}) {
  const U = { uSun: { value: new THREE.Vector3(0, 1, 0) }, uZen: { value: new THREE.Vector3() }, uHor: { value: new THREE.Vector3() }, uGlow: { value: new THREE.Vector3() }, uSunC: { value: new THREE.Vector3() }, uCloud: { value: 0.5 }, uT: { value: 0 }, uNight: { value: 0 }, uDisc: { value: 1 } };
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: U, vertexShader: 'varying vec3 vD; void main(){vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.0); gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 vD; uniform vec3 uSun,uZen,uHor,uGlow,uSunC; uniform float uCloud,uT,uNight,uDisc; ${NOISE}
    float cl(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n3(vec3(p,float(i)*7.+uT*.02));p=p*2.07+vec2(1.7,9.2);a*=.5;}return s;}
    void main(){vec3 d=normalize(vD);float h=max(d.y,0.0);float sd=max(dot(d,uSun),0.0);
      vec3 c=mix(uHor,uZen,pow(smoothstep(0.0,.75,h),.55));c+=uGlow*(pow(sd,6.0)*.22+pow(sd,48.0)*.45)*(1.0-uNight*.6);
      if(uNight>.5){vec3 q=d*190.0;vec3 id=floor(q);float r=h31(id);float st=smoothstep(.9965,1.0,r)*smoothstep(.5,.1,length(fract(q)-.5));c+=st*vec3(.8,.9,1.1)*smoothstep(.02,.3,h);}
      if(d.y>0.01){vec2 p=d.xz/(d.y+.12)*1.15+uT*.004;float n=cl(p),n2=cl(p+uSun.xz*.11);float cov=smoothstep(1.0-uCloud,1.0-uCloud+.30,n);float lit=clamp(.62+(n-n2)*3.2,0.0,1.25);vec3 cc=mix(uHor*.55+uZen*.25,uSunC*.95+uHor*.25,lit)*(1.0-uNight*.86);cc+=uGlow*pow(sd,10.0)*.5;c=mix(c,cc,cov*smoothstep(.01,.16,d.y)*.92);uDisc;c+=uSunC*uDisc*smoothstep(.99965,.99985,sd)*(1.0-cov)*(uNight>.5?2.5:26.0);}
      if(d.y<0.0)c=mix(c,uHor*.55,smoothstep(0.0,-.15,d.y)*.7);gl_FragColor=vec4(c,1.0);}` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), skyMat); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
  const pmrem = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene(), dome = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { ...U, uDisc: { value: 0 } }, vertexShader: 'varying vec3 vD; void main(){vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}', fragmentShader: skyMat.fragmentShader }));
  // 场内环境反射：下半部用沙色与石色近似看台反光
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(480, 32, 12, 0, Math.PI * 2, Math.PI * 0.40, Math.PI * 0.6), new THREE.MeshBasicMaterial({ color: 0x8f7a5c, side: THREE.BackSide })); envScene.add(dome, bowl);
  let envRT = null;
  function rebuildEnv() { const b = cur.night ? 0.03 : 0.10 * cur.I * Math.sin(THREE.MathUtils.degToRad(cur.el)) + 0.12; bowl.material.color.setRGB(b * 1.12 * cur.sun[0], b * 0.92 * cur.sun[1], b * 0.70 * cur.sun[2]); if (envRT) envRT.dispose(); envRT = pmrem.fromScene(envScene, 0.02, 0.1, 1000); scene.environment = envRT.texture; scene.environmentIntensity = cur.amb; }
  const hemi = new THREE.HemisphereLight(0xfff0d8, 0xc09a64, 0.0); scene.add(hemi);
  const near = new THREE.DirectionalLight(0xffffff, 4); near.castShadow = true; near.shadow.mapSize.set(2048, 2048); near.shadow.bias = -0.00025; near.shadow.normalBias = 0.018; near.shadow.radius = 2.2;
  const far = new THREE.DirectionalLight(0xffffff, 0); far.castShadow = true; far.shadow.mapSize.set(4096, 4096); far.shadow.bias = -0.0005; far.shadow.normalBias = 0.07; far.shadow.radius = 2.6; far.shadow.autoUpdate = false; far.shadow.needsUpdate = true;
  scene.add(near, near.target, far, far.target); near.shadow.camera.near = far.shadow.camera.near = 1; near.shadow.camera.far = 400; far.shadow.camera.far = 900;
  scene.fog = new THREE.FogExp2(0xffffff, 0.0005);
  const sunDir = U.uSun.value; let cur = TIMES.noon, farR = 122, statics = [], pendingStatic = true, api;
  const fit = (l, tgt, R, dist) => { l.target.position.copy(tgt); l.position.copy(tgt).addScaledVector(sunDir, dist); const c = l.shadow.camera; if (c.right !== R) { c.left = c.bottom = -R; c.right = c.top = R; c.updateProjectionMatrix(); } l.target.updateMatrixWorld(); l.updateMatrixWorld(); };
  const zero = new THREE.Vector3(), ft = new THREE.Vector3(), snapQ = new THREE.Quaternion(), snapI = new THREE.Quaternion(), look = new THREE.Matrix4();
  function apply(t) {
    cur = t; const ph = THREE.MathUtils.degToRad(90 - t.el), th = THREE.MathUtils.degToRad(t.az); sunDir.set(Math.sin(th) * Math.sin(ph), Math.cos(ph), -Math.cos(th) * Math.sin(ph));
    U.uZen.value.set(...t.zen); U.uHor.value.set(...t.hor); U.uGlow.value.set(...t.glow); U.uSunC.value.set(...t.sun); U.uCloud.value = t.cloud; U.uNight.value = t.night || 0;
    near.color.setRGB(...t.sun); near.intensity = t.I; hemi.intensity = t.night ? 0.05 : 0.10 * t.I; scene.fog.color.setRGB(...t.fog); scene.fog.density = t.fd; api.exposure = t.exp; api.night = !!t.night; rebuildEnv(); api.refreshStatic();
  }
  api = {
    sky, sun: near, far, hemi, sunDir, exposure: 1, night: false, time: 'noon', get preset() { return cur; },
    /** 登记只进入静态阴影的建筑网格 */
    addStatics(list) { statics.push(...list); }, refreshStatic() { pendingStatic = true; },
    setTime(name) { api.time = name; apply(TIMES[name]); },
    setSun(az, el) { const k = Math.max(0, Math.min(1, (el - 4) / 30)), L = (a, b) => a.map((v, i) => v + (b[i] - v) * k); const g = TIMES.gold, n = TIMES.noon; apply({ ...n, az, el: Math.max(3, el), sun: L(g.sun, n.sun), hor: L(g.hor, n.hor), zen: L(g.zen, n.zen), glow: L(g.glow, n.glow), fog: L(g.fog, n.fog), I: 2.2 + 3 * k }); },
    setFarRadius(r) { farR = r; api.refreshStatic(); },
    updateShadowFocus(tgt, R = 26) { // 贴合纹素网格，避免阴影抖动
      look.lookAt(sunDir, zero, new THREE.Vector3(0, 1, 0)); snapQ.setFromRotationMatrix(look); snapI.copy(snapQ).invert(); const tx = (2 * R) / near.shadow.mapSize.x; ft.copy(tgt).applyQuaternion(snapI); ft.x = Math.round(ft.x / tx) * tx; ft.y = Math.round(ft.y / tx) * tx; ft.applyQuaternion(snapQ); fit(near, ft, R, 160);
    },
    /** 渲染前调用：需要时重烘静态阴影 */
    preRender(cam) {
      U.uT.value += 0.016; sky.position.copy(cam.position);
      if (!pendingStatic) return; pendingStatic = false; fit(far, zero, farR, 420);
      const vis = []; scene.traverse((o) => { if (o.isMesh && o.castShadow && !statics.includes(o)) { vis.push(o); o.castShadow = false; } }); for (const m of statics) m.castShadow = true;
      near.castShadow = true; near.shadow.autoUpdate = false; far.shadow.needsUpdate = true; api._after = () => { for (const m of statics) m.castShadow = false; for (const o of vis) o.castShadow = true; near.shadow.autoUpdate = true; api._after = null; };
    },
    postRender() { api._after?.(); },
  };
  api.sunCfg = sun; api.setTime('noon'); return api;
}
