import * as THREE from '../vendor/three/build/three.module.js';
import { GLTFLoader } from '../vendor/three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from '../vendor/three/addons/environments/RoomEnvironment.js';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const FIT_MARGIN = 1.25;
const FLOAT_AMOUNT = 0.04;
const FLOAT_SPEED = 0.9;
const POINTER_TILT = 0.35;
const SMOOTHING = 0.08;
const SCREEN_NAME = /screen/i;

const pointer = { x: 0, y: 0 };
addEventListener('pointermove', (e) => {
  pointer.x = (e.clientX / innerWidth) * 2 - 1;
  pointer.y = (e.clientY / innerHeight) * 2 - 1;
}, { passive: true });

function webglAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

async function loadFirst(loader, sources) {
  for (const src of sources) {
    try {
      return { gltf: await loader.loadAsync(src), src };
    } catch {}
  }
  return null;
}

function applyScreen(root, imageUrl) {
  if (!imageUrl) return;
  const texture = new THREE.TextureLoader().load(imageUrl);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false;
  root.traverse((node) => {
    if (!node.isMesh) return;
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    materials.forEach((material, i) => {
      if (!SCREEN_NAME.test(material.name || '') && !SCREEN_NAME.test(node.name || '')) return;
      const screen = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
      if (Array.isArray(node.material)) node.material[i] = screen;
      else node.material = screen;
    });
  });
}

function frame(camera, object) {
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  object.position.sub(center);
  const radius = size.length() / 2;
  const distance = (radius * FIT_MARGIN) / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2));
  camera.position.set(0, radius * 0.15, distance);
  camera.near = distance / 100;
  camera.far = distance * 100;
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
}

export async function mountModel(el) {
  const sources = (el.dataset.model || '').split(',').map((s) => s.trim()).filter(Boolean);
  const fallback = el.querySelector('.model-fallback');
  if (!sources.length || !webglAvailable()) return;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = Number(el.dataset.exposure || 1);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(3, 5, 4);
  scene.add(key);

  const camera = new THREE.PerspectiveCamera(Number(el.dataset.fov || 30), 1, 0.01, 100);
  const loaded = await loadFirst(new GLTFLoader(), sources);
  if (!loaded) {
    renderer.dispose();
    return;
  }

  const pivot = new THREE.Group();
  const model = loaded.gltf.scene;
  applyScreen(model, el.dataset.screen);
  pivot.add(model);
  scene.add(pivot);
  frame(camera, model);
  const [baseX, baseY, baseZ] = (el.dataset.rotation || '0,0,0').split(',').map((v) => THREE.MathUtils.degToRad(Number(v) || 0));
  pivot.rotation.set(baseX, baseY, baseZ);

  renderer.domElement.className = 'model-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  el.append(renderer.domElement);
  el.classList.add('has-model');
  el.dataset.loaded = loaded.src;
  if (fallback) fallback.setAttribute('aria-hidden', 'true');

  const resize = () => {
    const { width, height } = el.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(el);
  resize();

  const spinPerScreen = THREE.MathUtils.degToRad(Number(el.dataset.scrollSpin || 0));
  const autoSpin = THREE.MathUtils.degToRad(Number(el.dataset.autoSpin || 0));
  const current = { x: 0, y: 0 };
  let visible = false;
  let running = false;
  let spun = 0;
  const clock = new THREE.Clock();

  const render = () => {
    if (!visible) {
      running = false;
      return;
    }
    const dt = clock.getDelta();
    const t = clock.elapsedTime;
    const still = reducedMotion.matches;
    const rect = el.getBoundingClientRect();
    const scrolled = still ? 0 : (innerHeight / 2 - (rect.top + rect.height / 2)) / innerHeight;
    const target = {
      x: still ? 0 : pointer.y * POINTER_TILT * 0.5,
      y: still ? 0 : pointer.x * POINTER_TILT + scrolled * spinPerScreen,
    };
    current.x += (target.x - current.x) * SMOOTHING;
    current.y += (target.y - current.y) * SMOOTHING;
    if (!still) spun += autoSpin * dt;
    pivot.rotation.set(baseX + current.x, baseY + current.y + spun, baseZ);
    pivot.position.y = still ? 0 : Math.sin(t * FLOAT_SPEED) * FLOAT_AMOUNT * camera.position.z * 0.1;
    renderer.render(scene, camera);
    requestAnimationFrame(render);
  };

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !running) {
      running = true;
      clock.getDelta();
      requestAnimationFrame(render);
    }
  }, { rootMargin: '100px' }).observe(el);
}

document.querySelectorAll('[data-model]').forEach((el) => {
  mountModel(el).catch(() => {});
});
