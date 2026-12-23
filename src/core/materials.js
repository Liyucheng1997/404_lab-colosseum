// 材质注册表。UV 约定：石材类几何的 uv 以“米”为单位（bend()/boxUV() 生成），贴图按覆盖米数缩放。
// 石材统一叠加世界空间的大尺度色差、雨痕与墙脚积尘，避免平铺感。
import * as THREE from 'three';
import { TEXTURES, numeralAtlas, waterNormal } from './textures.js';
import { pbrSet } from './pbr.js';
import { NOISE } from '../figure/material.js';

const DEF = {
  travertine: { pbr: 'travertine', color: 0xfff6e6, weather: 1, nrm: 1.0 },
  trav_smooth: { pbr: 'travertine_smooth', color: 0xfff4e2, weather: 0.8, nrm: 0.8 },
  marble: { pbr: 'marble', color: 0xf2ece2, weather: 0.35, nrm: 0.3 },
  marble_col: { pbr: 'colored_marble', color: 0xffffff, weather: 0.15, nrm: 0.3 },
  porphyry: { pbr: 'porphyry', color: 0xffffff, weather: 0.1, nrm: 0.3 },
  verde: { pbr: 'verde', color: 0xffffff, weather: 0.1, nrm: 0.3 },
  fresco: { pbr: 'fresco', color: 0xffffff, weather: 0.3, nrm: 0.8 },
  brick: { pbr: 'brick', color: 0xffffff, weather: 0.8, nrm: 1 },
  tuff: { pbr: 'tuff', color: 0xffffff, weather: 0.8, nrm: 1 },
  stucco: { pbr: 'stucco', color: 0xffffff, weather: 0.7, nrm: 0.8 },
  seat: { pbr: 'seat', color: 0xf6ead4, weather: 0.6, nrm: 0.9 },
  wood_seat: { pbr: 'wood', color: 0xffe9cf, weather: 0.3, nrm: 1 },
  wood: { pbr: 'wood', color: 0xffffff, weather: 0.2, nrm: 1 },
  wood_dark: { pbr: 'wood', color: 0x8a7060, weather: 0.2, nrm: 1 },
  sand: { pbr: 'sand', color: 0xffffff, weather: 0.2, nrm: 1 },
  paving: { pbr: 'paving', color: 0xffffff, weather: 0.6, nrm: 1 },
  basalt: { pbr: 'basalt', color: 0xffffff, weather: 0.2, nrm: 1 },
  ground: { pbr: 'ground', color: 0xffffff, weather: 0, nrm: 1 },
  roof: { pbr: 'roof', color: 0xffffff, weather: 0.5, nrm: 1 },
  tile_floor: { pbr: 'tile_floor', color: 0xffffff, weather: 0.3, nrm: 1 },
  canvas: { tex: 'canvas', color: 0xffffff, roughness: 0.95, side: THREE.DoubleSide, special: 'canvas' },
  bronze: { color: 0xa87a3e, roughness: 0.34, metalness: 1, patina: 1 },
  gilded: { color: 0xe6ae4a, roughness: 0.26, metalness: 1, patina: 0.35 },
  iron: { color: 0x4a4642, roughness: 0.5, metalness: 0.9, patina: 0.4 },
  dark: { color: 0x0c0906, roughness: 1 },
  shadow: { color: 0x1a140f, roughness: 1 },
  purple: { color: 0x4a0d3c, roughness: 0.8, side: THREE.DoubleSide },
  red_cloth: { color: 0x8c1510, roughness: 0.85, side: THREE.DoubleSide },
  rope: { color: 0x8d7a58, roughness: 0.9 },
  foliage: { color: 0x3a4d1e, roughness: 0.85, special: 'leaf' },
  foliage_dark: { color: 0x1c2f14, roughness: 0.88, special: 'leaf' },
  trunk: { color: 0x4a3524, roughness: 0.95, weather: 0.8 },
  plaster_red: { pbr: 'fresco', color: 0xffffff, weather: 0.6, nrm: 0.8 },
  plaster_ochre: { pbr: 'stucco', color: 0xe8b878, weather: 0.8, nrm: 0.9 },
  plaster_white: { pbr: 'stucco', color: 0xffffff, weather: 0.8, nrm: 0.8 },
  vcolor: { color: 0xffffff, roughness: 0.85, vertexColors: true },
  numerals: { color: 0xf0e2c8, roughness: 0.85, special: 'numerals' },
  water: { color: 0x0e2f36, roughness: 0.08, metalness: 0.0, special: 'water', transparent: true, opacity: 0.92 },
  net: { color: 0x5a4a34, roughness: 0.9, transparent: true, opacity: 0.55, side: THREE.DoubleSide },
};
const MATS = new Map();
export function setEnvMap() { /* 环境贴图改由 scene.environment 统一提供 */ }
/** 世界空间风化：大尺度色差 + 竖向雨痕 + 墙脚尘土 */
export function weatherize(m, amt = 1, patina = 0) {
  m.userData.w = { value: amt }; const prev = m.onBeforeCompile;
  m.customProgramCacheKey = () => `w${patina ? 'p' : ''}${m.map ? 1 : 0}`;
  m.onBeforeCompile = (sh, r) => {
    prev?.call(m, sh, r); sh.uniforms.uW = m.userData.w; sh.uniforms.uPat = { value: patina };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wp_ = vec4(transformed,1.0); vec3 wn_ = objectNormal;
      #ifdef USE_INSTANCING
        wp_ = instanceMatrix * wp_; wn_ = mat3(instanceMatrix) * wn_;
      #endif
      vWP = (modelMatrix * wp_).xyz; vWN = normalize(mat3(modelMatrix) * wn_); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform float uW; uniform float uPat;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float big = f3(vWP*.11), mid = f3(vWP*.9); float up = clamp(vWN.y,0.0,1.0); vec2 hv = vec2(atan(vWP.z,vWP.x)*60.0, vWP.y);
        diffuseColor.rgb *= mix(1.0, .72 + .56*big, uW); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.10,.94,.74), uW*.55*smoothstep(.40,.65,mid));
        float streak = n3(vec3(hv.x*1.7,hv.y*.16,3.0))*n3(vec3(hv.x*6.0,hv.y*.4,9.0)); diffuseColor.rgb *= 1.0 - uW*.30*(1.0-up)*smoothstep(.26,.70,streak);
        if (uPat > 0.0) { float t = smoothstep(.38,.66,mid*.6+big*.5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.10,.17,.13), t*uPat*.6); } }`);
  };
  return m;
}
export function mat(key) {
  if (MATS.has(key)) return MATS.get(key);
  const d = DEF[key]; if (!d) throw new Error('unknown material ' + key);
  const p = { color: d.color, roughness: d.roughness ?? 1, metalness: d.metalness ?? 0, side: d.side ?? THREE.FrontSide, vertexColors: !!d.vertexColors };
  if (d.transparent) { p.transparent = true; p.opacity = d.opacity; p.depthWrite = key !== 'net'; }
  if (d.pbr) { const s = pbrSet(d.pbr); const k = 1 / s.m; for (const n of ['map', 'normalMap', 'roughnessMap']) { p[n] = s[n]; s[n].repeat.set(k, k); } p.normalScale = new THREE.Vector2(d.nrm, d.nrm); }
  if (d.tex) p.map = TEXTURES[d.tex]().map;
  if (d.special === 'numerals') p.map = numeralAtlas();
  if (d.special === 'water') { const n = waterNormal(); n.repeat.set(1 / 5, 1 / 5); p.normalMap = n; p.normalScale = new THREE.Vector2(0.5, 0.5); }
  const m = new THREE.MeshStandardMaterial(p); m.name = key;
  if (d.special === 'canvas') m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', '#if NUM_DIR_LIGHTS > 0\n reflectedLight.directDiffuse += diffuseColor.rgb*vec3(1.0,.86,.62)*directionalLights[0].color*.075*clamp(-dot(normal,directionalLights[0].direction)*1.4+.2,0.0,1.0);\n#endif'); };
  else if (d.special === 'leaf') m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 q=vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvWP=(modelMatrix*q).xyz;}'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;${NOISE}`).replace('#include <color_fragment>', '#include <color_fragment>\nfloat lf=n3(vWP*4.2)*.6+n3(vWP*1.1)*.5; diffuseColor.rgb*=.35+1.25*lf; if(n3(vWP*5.5)<.24) discard;'); };
  if (d.weather || d.patina) weatherize(m, d.weather ?? 0, d.patina ?? 0);
  MATS.set(key, m); return m;
}
export function defineMaterial(key, d) { DEF[key] = d; }
export function allMaterials() { return MATS; }
