// 罗马斗兽场 · 角斗士 — 启动：渲染器、场景总装、标题画面 → 角斗士生涯 / 导览参观
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createRenderer, createEnvironment } from './core/env.js';
import { createPost } from './core/post.js';
import { initPBR } from './core/pbr.js';
import { buildWorld } from './model/world.js';
import { VIEWS } from './ui/views.js';

const q = new URLSearchParams(location.search), vec = (s) => (s ? s.split(',').map(Number) : null), isShot = q.has('shot'), ff = +(q.get('ff') || 1); // ff：自动试玩时的快进倍率
const renderer = createRenderer(document.body, { preserveDrawingBuffer: isShot }); initPBR(renderer);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.12, 5000), env = createEnvironment(renderer, scene, {}), post = createPost(renderer);
const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = !isShot; controls.dampingFactor = 0.08; controls.maxPolarAngle = Math.PI * 0.497; controls.minDistance = 2; controls.maxDistance = 1800; controls.enabled = false;
function setView(cam, tgt) { camera.position.set(...cam); controls.target.set(...tgt); controls.update(); }
const v0 = VIEWS[q.get('view') || 'overview'] || VIEWS.overview; setView(vec(q.get('cam')) || v0.cam, vec(q.get('tgt')) || v0.tgt);
if (q.get('time')) env.setTime(q.get('time'));
Object.assign(window, { __setView: setView, __scene: scene, __env: env, __post: post, __camera: camera, __setAO: (on) => post.quality({ ao: on }) });

const bar = document.getElementById('bar'), stage = document.getElementById('stage'); let world = null, update = null, focus = null, booted = false;
const app = { renderer, scene, camera, env, post, controls, setView, get world() { return world; }, setUpdate(f) { update = f; }, setFocus(f) { focus = f; } };
window.__app = app;
async function openGuide() { controls.enabled = true; const m = await import('./ui/app.js'); update = m.initUI({ scene, camera, controls, renderer, world, env, setView }); const b = document.createElement('button'); b.textContent = '返回角斗场'; b.onclick = () => { location.href = location.pathname; }; document.querySelector('.panel-toggle')?.after(b); }
buildWorld(scene, { renderer, env, lite: q.has('lite'), onProgress: (s, p) => { stage.textContent = s; bar.style.width = `${(p * 100).toFixed(0)}%`; } }).then(async (w) => {
  world = w; window.__world = w; window.__stats = { ...w.stats }; console.log('world', JSON.stringify(w.stats));
  if (q.has('hypo')) w.arena.setHypogeum(true); if (q.get('velum') === '0') w.velarium.setVisible(false); if (q.has('furl')) { w.velarium.setTarget(0); for (let i = 0; i < 200; i++) w.velarium.update(0.1); }
  w.decor.setNight(env.night);
  if (q.has('raw')) controls.enabled = true;
  else if (isShot && q.get('show')) { const { createShow } = await import('./actors/show.js'), show = createShow({ scene, world: w }); show.play(q.get('show'), { skipTo: +(q.get('skip') || 0) }); update = (dt) => show.update(dt); window.__show = show; }
  else if (['view', 'cam', 'show', 'hypo'].some((k) => q.has(k)) || q.get('mode') === 'guide') { if (!isShot || q.get('ui') === '1') await openGuide(); }
  else { const { startGame } = await import('./game/game.js'); update = startGame(app, { openGuide, q }); }
  booted = true; document.getElementById('loading').style.opacity = 0; setTimeout(() => document.getElementById('loading')?.remove(), 900);
}).catch((e) => { console.error(e); window.__error = String(e.stack || e); window.__ready = true; stage.textContent = '载入失败：' + e.message; });

const clock = new THREE.Clock(); let frames = 0, lastT = performance.now(), sf = 0; const ft = [], fdir = new THREE.Vector3(), fp = new THREE.Vector3();
function frame() {
  const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime; let sdt = dt;
  if (update) { for (let i = 1; i < ff; i++) update(1 / 60, t); const r = update(dt, t); if (typeof r === 'number') sdt = r; }
  if (controls.enabled) controls.update();
  if (world) { world.crowd.update(t, dt); const d0 = world.velarium.deploy; world.velarium.update(dt); if (world.velarium.deploy !== d0 && ++sf % 20 === 0) env.refreshStatic(); world.arena.update(t); world.sur.update(t); { const c = camera.position, inside = Math.hypot(c.x / 80, c.z / 64) < 1 && c.y < 34; world.sur.group.visible = !inside; if (world._in !== inside) { world._in = inside; world.crowd.setInside(inside || c.y > 60); } } world.decor.update(t, dt); world.arena.sand.flush(); }
  if (focus) env.updateShadowFocus(focus.p, focus.r); else { const dist = camera.position.distanceTo(controls.target); camera.getWorldDirection(fdir); fp.copy(controls.target).lerp(camera.position, 0.15); env.updateShadowFocus(fp, THREE.MathUtils.clamp(dist * 0.75, 18, 90)); }
  post.render(scene, camera, env, sdt);
  const now = performance.now(); ft.push(now - lastT); lastT = now; if (ft.length > 60) ft.shift(); window.__fps = 1000 / (ft.reduce((a, b) => a + b, 0) / ft.length); window.__drawCalls = renderer.info.render.calls; window.__frameTris = renderer.info.render.triangles;
  if (booted && ++frames === 8) window.__ready = true;
}
app.frame = frame; renderer.setAnimationLoop(frame);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); post.setSize(); });
