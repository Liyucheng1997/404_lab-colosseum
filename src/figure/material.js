// 角色统一材质：一个着色器覆盖皮肤 / 布 / 皮革 / 金属 / 毛发，靠顶点属性 aMat(金属度, 粗糙度, 类型) 区分；
// 细节法线、汗水、尘土、血污都在绑定空间里程序化生成，不需要 UV。
import * as THREE from 'three';
export const T = { SKIN: 0, CLOTH: 1, LEATHER: 2, METAL: 3, HAIR: 4, WOOD: 5, EYE: 6 };
const NOISE = /* glsl */`
float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float f3(vec3 p){return n3(p)*.5+n3(p*2.03)*.25+n3(p*4.1)*.125+n3(p*8.2)*.0625;}`;
export { NOISE };

export function figureUniforms() { return { uBlood: { value: 0 }, uDirt: { value: 0.35 }, uFlash: { value: 0 }, uSeed: { value: Math.random() * 50 }, uWet: { value: 0 } }; }

export function figureMaterial(u = figureUniforms()) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
  m.userData.u = u;
  m.customProgramCacheKey = () => 'figure-v1';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aMat; varying vec3 vMat; varying vec3 vBP; varying float vAO;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = aMat; vBP = position; vAO = color.a;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vMat; varying vec3 vBP; varying float vAO; uniform float uBlood, uDirt, uFlash, uSeed, uWet;
${NOISE}
float gH; float gGore;
bool isT(float t){return abs(vMat.z-t)<.45;}`)
      .replace('#include <color_fragment>', `
diffuseColor.rgb *= vColor.rgb; diffuseColor.a = 1.0;
float dist_ = length(vViewPosition); float lod_ = 1.0 - smoothstep(6.0, 16.0, dist_);
vec3 bp = vBP; float big = f3(bp*7.0+uSeed); gH = 0.0; gGore = 0.0;
if (isT(0.0)) { gH = (n3(bp*620.0)*.5 + n3(bp*vec3(260.0,190.0,260.0))*.7) * lod_ * .00045; diffuseColor.rgb *= .90 + .22*big; diffuseColor.r *= 1.0 + .06*n3(bp*24.0); }
else if (isT(1.0)) { float w = sin(bp.x*2600.0+bp.z*2600.0)*sin(bp.y*2600.0); gH = (w*.00022 + n3(bp*90.0)*.0012) * lod_; diffuseColor.rgb *= .86 + .26*big; }
else if (isT(2.0)) { gH = (n3(bp*240.0) + n3(bp*90.0))*.0008*lod_; diffuseColor.rgb *= .75 + .5*big; }
else if (isT(3.0)) { float sc = n3(vec3(bp.x*60.0,bp.y*900.0,bp.z*60.0)); gH = (n3(bp*70.0)*.0011 + sc*.00012)*lod_; float tar = smoothstep(.42,.75,f3(bp*18.0+uSeed)) ; diffuseColor.rgb *= mix(vec3(1.0), vec3(.50,.44,.36), tar*.65*(1.0-uWet)); }
else if (isT(4.0)) { gH = n3(vec3(bp.x*420.0,bp.y*90.0,bp.z*420.0))*.0016*lod_; }
else if (isT(5.0)) { gH = n3(vec3(bp.x*300.0,bp.y*18.0,bp.z*300.0))*.0012*lod_; diffuseColor.rgb *= .7+.6*n3(vec3(bp.x*120.0,bp.y*9.0,bp.z*120.0)); }
if (!isT(6.0)) {
  float dust = uDirt * smoothstep(.85,.0,bp.y) * smoothstep(.25,.6,f3(bp*11.0-uSeed)+.25*(1.0-bp.y));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.46,.35,.22), clamp(dust,0.0,.7));
  float g = f3(bp*vec3(9.0,6.0,9.0)+uSeed*3.0); float drip = f3(vec3(bp.x*34.0,bp.y*5.0,bp.z*34.0)+uSeed);
  gGore = smoothstep(1.02 - uBlood*.33, 1.09 - uBlood*.33, g + drip*.42) * step(.01,uBlood);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.105,.006,.005), gGore*.92);
}
diffuseColor.rgb *= mix(.45, 1.0, vAO);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = vMat.y;
if (isT(0.0)) roughnessFactor -= .16*smoothstep(.45,.75,f3(vBP*16.0+uSeed)) + uWet*.25;
if (isT(3.0)) roughnessFactor += .22*smoothstep(.42,.75,f3(vBP*18.0+uSeed));
roughnessFactor = clamp(mix(roughnessFactor,.28,gGore), .06, 1.0);`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.x * (1.0 - gGore);')
      .replace('#include <normal_fragment_maps>', `
{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
  float dhx = dFdx(gH), dhy = dFdy(gH); vec3 gr = sign(det) * (dhx*r1 + dhy*r2); normal = normalize(abs(det)*normal - gr); }`)
      .replace('#include <aomap_fragment>', `
float ao_ = mix(.25, 1.0, vAO); reflectedLight.indirectDiffuse *= ao_; reflectedLight.indirectSpecular *= ao_*ao_;
#if NUM_DIR_LIGHTS > 0
if (isT(0.0)) { float nl = dot(normal, directionalLights[0].direction); float wr = clamp((nl+.45)/1.45,0.0,1.0) - clamp(nl,0.0,1.0); reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * vec3(.42,.12,.06) * wr * .22 * vAO; }
#endif
float fr_ = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)),0.0,1.0), 3.0);
if (isT(1.0)||isT(4.0)) reflectedLight.indirectDiffuse += diffuseColor.rgb*fr_*.35;
totalEmissiveRadiance += vec3(1.0,.72,.5)*uFlash*(.12+fr_);`)
      .replace('#include <opaque_fragment>', 'if (!(outgoingLight.r + outgoingLight.g + outgoingLight.b < 1e5)) outgoingLight = diffuseColor.rgb * .2; outgoingLight = clamp(outgoingLight, 0.0, 9.0);\n#include <opaque_fragment>');
  };
  return m;
}

/** 几何体补齐统一材质所需属性。opts: { color, metal, rough, type }，或逐顶点 ao */
export function dress(g, { color = 0xffffff, metal = 0, rough = 0.7, type = T.CLOTH, sq = false } = {}) {
  g = g.index ? g : g;
  const n = g.attributes.position.count, c = new THREE.Color(color), C = new Float32Array(n * 4), M = new Float32Array(n * 3), o = g.attributes.color;
  for (let i = 0; i < n; i++) {
    let r = 1, gg = 1, b = 1, a = 1; if (o) { r = o.getX(i); gg = o.getY(i); b = o.getZ(i); a = o.itemSize > 3 ? o.getW(i) : 1; if (sq) { r *= r; gg *= gg; b *= b; } }
    C[i * 4] = r * c.r; C[i * 4 + 1] = gg * c.g; C[i * 4 + 2] = b * c.b; C[i * 4 + 3] = a; M[i * 3] = metal; M[i * 3 + 1] = rough; M[i * 3 + 2] = type;
  }
  g.setAttribute('color', new THREE.BufferAttribute(C, 4)); g.setAttribute('aMat', new THREE.BufferAttribute(M, 3)); return g;
}
/** 刚性绑定到一根骨骼 */
export function rigid(g, bone) {
  const n = g.attributes.position.count, I = new Uint8Array(n * 4), W = new Float32Array(n * 4); for (let i = 0; i < n; i++) { I[i * 4] = bone; W[i * 4] = 1; }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); return g;
}
/** 合并（全部转为同一套属性、带索引） */
export function fuse(list, skinned = true) {
  const names = ['position', 'normal', 'color', 'aMat', ...(skinned ? ['skinIndex', 'skinWeight'] : [])], size = { position: 3, normal: 3, color: 4, aMat: 3, skinIndex: 4, skinWeight: 4 };
  let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const out = new THREE.BufferGeometry(), idx = new Uint32Array(ni);
  for (const k of names) { const A = k === 'skinIndex' ? new Uint8Array(nv * 4) : new Float32Array(nv * size[k]); let o = 0; for (const g of list) { A.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(A, size[k])); }
  let vo = 0, io = 0; for (const g of list) { const c = g.attributes.position.count; if (g.index) for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.getX(i) + vo; else for (let i = 0; i < c; i++) idx[io++] = i + vo; vo += c; }
  out.setIndex(new THREE.BufferAttribute(idx, 1)); return out;
}
