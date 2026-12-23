// 开发用动作接触表：poses.html?list=murmillo:slash1@0.1,0.25,0.4|retiarius:tri1@0,0.2 ；第 3 段可写 v速度  例：murmillo:-@0.2,0.5:3
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { loadHumans, Figure } from '../figure/gladiator.js';
const q = new URLSearchParams(location.search);
const R = new THREE.WebGLRenderer({ antialias: true }); R.setSize(innerWidth, innerHeight); document.body.append(R.domElement); R.toneMapping = THREE.ACESFilmicToneMapping; R.shadowMap.enabled = true;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8a857a); scene.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.4;
const sun = new THREE.DirectionalLight(0xfff0dd, 3.4); sun.position.set(4, 7, 5); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 }); sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.01; void 0; scene.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb79a6c, roughness: 1 })); floor.receiveShadow = true; scene.add(floor);
await loadHumans(); const { Beast, loadBeasts, BEASTS, BMOVES } = await import('../figure/beast.js'); await loadBeasts();
const rows = (q.get('list') || 'murmillo:-@0').split('|'), ry = (+(q.get('ry') || 35) * Math.PI) / 180, gx = +(q.get('gx') || 1.5), gz = +(q.get('gz') || 2.3); let maxN = 0;
rows.forEach((row, ri) => { const [kind, rest, spd, extra] = row.split(':'), [mv, ts] = (rest || '-@0').split('@'), T = ts.split(',').map(Number); maxN = Math.max(maxN, T.length);
  T.forEach((t, i) => { const f = BEASTS[kind] ? new Beast(kind, {}) : new Figure(kind, { seed: ri + 2, ...(extra ? JSON.parse(extra) : {}) }); const goal = new THREE.Vector3((i - (T.length - 1) / 2) * gx, 0, -ri * gz), v = +(spd || 0); f.root.rotation.y = ry; const dir = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)); scene.add(f.root);
    const warm = v ? 1.2 : 0.3, n = Math.round((warm + (mv === '-' ? t : 0)) * 60); f.root.position.copy(goal).addScaledVector(dir, -v * n / 60); if (mv === 'guard') f.guarding = true;
    for (let k = 0; k < n; k++) { f.root.position.addScaledVector(dir, v / 60); f.update(1 / 60, dir.clone().multiplyScalar(v)); }
    if (MV(mv)) { f.play(mv); for (let k = 0; k < Math.round(t * 60); k++) f.update(1 / 60, null); } }); });
function MV(m) { return m !== '-' && m !== 'guard'; }
const cam = new THREE.PerspectiveCamera(28, innerWidth / innerHeight, 0.05, 100); const c = (q.get('cam') || `0,${2.2 + rows.length * 1.1},${5 + maxN * 0.9 + rows.length}`).split(',').map(Number), tg = (q.get('tgt') || `0,0.75,${-(rows.length - 1) * gz * 0.5}`).split(',').map(Number); cam.position.set(...c); cam.lookAt(...tg);
R.render(scene, cam); window.__ready = true;
