// 开发用模型预览：viewer.html?pack=human&sets=body+head+hair|body+helm_murmillo&cam=0,1.2,3&tgt=0,1,0
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { loadPack, partGeometry } from '../figure/assets.js';
const q = new URLSearchParams(location.search);
const R = new THREE.WebGLRenderer({ antialias: true }); R.setSize(innerWidth, innerHeight); document.body.append(R.domElement); R.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x6a6f76); scene.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35;
const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.01, 100);
const sun = new THREE.DirectionalLight(0xfff0dd, 3); sun.position.set(2.5, 4, 3); const rim = new THREE.DirectionalLight(0xbfd4ff, 1.6); rim.position.set(-3, 2, -3); scene.add(sun, rim);
const V = (s, d) => (s || d).split(',').map(Number);
const METAL = /helm|ocrea|cingulum|galerus|pectorale/;
const pk = await loadPack(q.get('pack') || 'human');
const sets = (q.get('sets') || 'body+head').split('|'), gap = +(q.get('gap') || 1.3), ys = (q.get('rots') || '').split(',').map(Number);
sets.forEach((s, i) => { const g = new THREE.Group(); g.position.x = (i - (sets.length - 1) / 2) * gap; g.rotation.y = ((ys[i] || 0) * Math.PI) / 180;
  for (const n of s.split(/[ +]/)) { const p = pk[n]; if (!p) { console.error('no part', n); continue; } const m = new THREE.Mesh(partGeometry(p), new THREE.MeshStandardMaterial({ vertexColors: true, color: METAL.test(n) ? 0xc79a55 : /body|head/.test(n) ? 0xc98f68 : /hair|beard|brow/.test(n) ? 0x2a1c12 : /pack=beasts/.test(location.search) ? 0xffffff : 0xd8c8a8, metalness: METAL.test(n) ? 0.9 : 0, roughness: METAL.test(n) ? 0.35 : 0.6, wireframe: q.has('wire') })); m.material.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `diffuseColor.rgb *= (${/beasts/.test(location.search)} ? vColor.rgb*vColor.rgb : vColor.rgb) * mix(0.35, 1.0, vColor.a);`); }; g.add(m); }
  scene.add(g); });
window.view = (c, t, f = 30) => { cam.position.set(...c); cam.lookAt(...t); cam.fov = f; cam.updateProjectionMatrix(); R.render(scene, cam); };
view(V(q.get('cam'), '0,1.1,5'), V(q.get('tgt'), '0,0.95,0'));
window.__ready = true;
