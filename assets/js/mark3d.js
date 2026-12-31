/* AF monogram — real 3D, no addons */
import * as THREE from './three.module.min.js';

const stage = document.getElementById('markStage');
const canvas = document.getElementById('markCanvas');

function fail() { if (stage) stage.classList.add('nogl'); }

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) { fail(); throw e; }
if (!renderer || !renderer.getContext()) { fail(); throw new Error('no webgl'); }

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
camera.position.set(0, 0.35, 6.4);
camera.lookAt(0, 0, 0);

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

/* soft red studio environment from a canvas gradient */
(function env() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, '#1a0206');
  grd.addColorStop(0.45, '#3a0509');
  grd.addColorStop(0.55, '#0a0a0c');
  grd.addColorStop(1, '#050506');
  g.fillStyle = grd; g.fillRect(0, 0, 512, 256);
  const rad = g.createRadialGradient(150, 70, 4, 150, 70, 150);
  rad.addColorStop(0, 'rgba(255,60,60,.95)');
  rad.addColorStop(1, 'rgba(255,60,60,0)');
  g.fillStyle = rad; g.fillRect(0, 0, 512, 256);
  const rad2 = g.createRadialGradient(390, 120, 4, 390, 120, 130);
  rad2.addColorStop(0, 'rgba(120,170,255,.55)');
  rad2.addColorStop(1, 'rgba(120,170,255,0)');
  g.fillStyle = rad2; g.fillRect(0, 0, 512, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  scene.environment = tex;
})();

/* letters as extruded polygons */
const A = [
  [0.00, 0.00], [0.30, 0.00], [0.50, 0.38], [0.70, 0.00], [1.00, 0.00],
  [0.66, 1.00], [0.34, 1.00]
];
const F = [
  [0.00, 0.00], [0.30, 0.00], [0.30, 0.44], [0.82, 0.44], [0.82, 0.62],
  [0.30, 0.62], [0.30, 0.78], [1.00, 0.78], [1.00, 1.00], [0.00, 1.00]
];

const mat = new THREE.MeshStandardMaterial({
  color: 0xec0613,
  metalness: 0.62,
  roughness: 0.26,
  envMapIntensity: 1.35
});
const matDark = new THREE.MeshStandardMaterial({
  color: 0x1a1a1d,
  metalness: 0.5,
  roughness: 0.42,
  envMapIntensity: 0.9
});

function makeLetter(pts, opts = {}) {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.035,
    bevelSegments: 3,
    curveSegments: 2
  });
  geo.center();
  const mesh = new THREE.Mesh(geo, opts.material || mat);
  return mesh;
}

const group = new THREE.Group();
const scale = 1.55;
const a = makeLetter(A);
const f = makeLetter(F, { material: mat });
a.scale.setScalar(scale);
f.scale.setScalar(scale);
a.position.set(-1.12, 0, 0);
f.position.set(0.95, 0, 0);
group.add(a, f);

/* thin red slab behind the letters, like a plinth */
const plinthGeo = new THREE.BoxGeometry(3.55, 0.05, 0.9);
const plinth = new THREE.Mesh(plinthGeo, matDark);
plinth.position.set(-0.15, -1.24, 0);
group.add(plinth);

/* outline ring for depth cue */
const ringGeo = new THREE.TorusGeometry(2.15, 0.008, 8, 96);
const ringMat = new THREE.MeshBasicMaterial({ color: 0xec0613, transparent: true, opacity: 0.28 });
const ring = new THREE.Mesh(ringGeo, ringMat);
ring.position.set(-0.15, -0.05, -0.6);
group.add(ring);

group.rotation.set(-0.06, -0.30, 0);
scene.add(group);

/* lights */
scene.add(new THREE.AmbientLight(0x2a0308, 2.2));
const key = new THREE.DirectionalLight(0xfff0ec, 3.1);
key.position.set(3.4, 4.6, 4.2);
scene.add(key);
const rim = new THREE.PointLight(0xff0a18, 26, 14, 2);
rim.position.set(-3.2, 0.6, 2.2);
scene.add(rim);
const cool = new THREE.PointLight(0x6f9dff, 14, 16, 2);
cool.position.set(2.6, -1.6, -2.4);
scene.add(cool);
const top = new THREE.SpotLight(0xffffff, 40, 14, 0.7, 0.5, 1.6);
top.position.set(-1.2, 5.2, 1.4);
scene.add(top);

/* sizing */
function resize() {
  const r = stage.getBoundingClientRect();
  const w = Math.max(1, Math.round(r.width));
  const h = Math.max(1, Math.round(r.height));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
resize();
if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage);
else window.addEventListener('resize', resize);

/* drag + inertia */
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let dragging = false, px = 0, py = 0, velY = 0, velX = 0;
let rotY = group.rotation.y, rotX = group.rotation.x;

function down(e) {
  dragging = true;
  px = e.clientX; py = e.clientY;
  stage.classList.add('grabbing');
  if (stage.setPointerCapture) stage.setPointerCapture(e.pointerId);
}
function move(e) {
  if (!dragging) return;
  const dx = e.clientX - px, dy = e.clientY - py;
  px = e.clientX; py = e.clientY;
  velY = dx * 0.006;
  velX = dy * 0.004;
  rotY += velY;
  rotX = Math.max(-0.9, Math.min(0.9, rotX + velX));
}
function up() { dragging = false; stage.classList.remove('grabbing'); }
stage.addEventListener('pointerdown', down);
window.addEventListener('pointermove', move);
window.addEventListener('pointerup', up);
window.addEventListener('pointercancel', up);

/* scroll-linked lean */
let scrollLean = 0;
window.addEventListener('scroll', () => {
  const r = stage.getBoundingClientRect();
  const p = (window.innerHeight / 2 - (r.top + r.height / 2)) / window.innerHeight;
  scrollLean = Math.max(-0.5, Math.min(0.5, p));
}, { passive: true });

/* render loop, only while visible */
let visible = true;
if ('IntersectionObserver' in window) {
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; }, { threshold: 0.02 }).observe(stage);
}
let t = 0;
function frame() {
  requestAnimationFrame(frame);
  if (!visible) return;
  t += 0.016;
  if (!dragging) {
    velY *= 0.94; velX *= 0.94;
    rotY += velY + (reduce ? 0 : 0.0022);
    rotX += velX;
    rotX += ((-0.06 + scrollLean * 0.25) - rotX) * 0.02;
  }
  group.rotation.y += (rotY - group.rotation.y) * 0.18;
  group.rotation.x += (rotX - group.rotation.x) * 0.18;
  group.position.y = reduce ? 0 : Math.sin(t * 0.9) * 0.045;
  ring.rotation.z = t * 0.12;
  renderer.render(scene, camera);
}
frame();
