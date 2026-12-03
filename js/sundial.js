import * as THREE from '../vendor/three/build/three.module.js';
import { GLTFLoader } from '../vendor/three/addons/loaders/GLTFLoader.js';

const LATITUDE_DEG = 40;
const DECLINATION_DEG = 16;
const FIRST_HOUR = 12;
const LAST_HOUR = 18;
const WORLD_COLOR = [0.6938719749450684, 0.06480327993631363, 0.0047769551165401936];
const SUN_COLOR = [1, 0.96, 0.9];
const SUNSET_COLOR = [1, 0.62, 0.36];
const STILL_HOUR = 15;
const WARM_BELOW_ALTITUDE = 0.35;
const SUN_STRENGTH = 3.15;
const CAMERA_FROM = new THREE.Vector3(0.729, 1.912, 4.042);
const FOV_DEG = 41.9;
const FIT_MARGIN = 0.8;
const AIM_BELOW_CENTER = 0.14;
const POINTER_TILT = 0.22;
const SMOOTHING = 0.1;
const DOCK_WHEN_BOTTOM_ABOVE = 80;

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const fixedHour = Number(new URLSearchParams(location.search).get('hour')) || null;
const pointer = { x: 0, y: 0 };
addEventListener('pointermove', (e) => {
  pointer.x = (e.clientX / innerWidth) * 2 - 1;
  pointer.y = (e.clientY / innerHeight) * 2 - 1;
}, { passive: true });

const rad = THREE.MathUtils.degToRad;

export function sunDirection(hour, latitude = LATITUDE_DEG, declination = DECLINATION_DEG) {
  const h = rad((hour - 12) * 15);
  const phi = rad(latitude);
  const delta = rad(declination);
  const east = -Math.cos(delta) * Math.sin(h);
  const north = Math.sin(delta) * Math.cos(phi) - Math.cos(delta) * Math.cos(h) * Math.sin(phi);
  const up = Math.sin(delta) * Math.sin(phi) + Math.cos(delta) * Math.cos(h) * Math.cos(phi);
  return new THREE.Vector3(north, up, east).normalize();
}

export function clockText(hour) {
  const total = Math.round(hour * 60);
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

function pageProgress() {
  const max = document.documentElement.scrollHeight - innerHeight;
  return max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
}

function enableShadows(root) {
  root.traverse((node) => {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.receiveShadow = true;
  });
}

function solidEnvironment(renderer) {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color().setRGB(...WORLD_COLOR, THREE.LinearSRGBColorSpace);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(envScene, 0).texture;
  pmrem.dispose();
  return texture;
}

export async function mountSundial(el) {
  const canvasTest = document.createElement('canvas');
  if (!(canvasTest.getContext('webgl2') || canvasTest.getContext('webgl'))) return;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.environment = solidEnvironment(renderer);

  const sun = new THREE.DirectionalLight(new THREE.Color(...SUN_COLOR), SUN_STRENGTH);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.01;
  sun.shadow.radius = 2;
  const shadowCam = sun.shadow.camera;
  shadowCam.left = -1.6;
  shadowCam.right = 1.6;
  shadowCam.top = 1.6;
  shadowCam.bottom = -1.6;
  shadowCam.near = 0.1;
  shadowCam.far = 12;
  scene.add(sun, sun.target);

  const gltf = await new GLTFLoader().loadAsync(el.dataset.sundial);
  const model = gltf.scene;
  enableShadows(model);
  const pivot = new THREE.Group();
  pivot.add(model);
  scene.add(pivot);

  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.sub(center);
  const radius = box.getSize(new THREE.Vector3()).length() / 2;
  const camera = new THREE.PerspectiveCamera(FOV_DEG, 1, 0.01, 100);
  const distance = (radius * FIT_MARGIN) / Math.sin(rad(FOV_DEG / 2));
  camera.position.copy(CAMERA_FROM).normalize().multiplyScalar(distance);
  camera.lookAt(0, -radius * AIM_BELOW_CENTER, 0);
  camera.updateProjectionMatrix();

  const canvas = renderer.domElement;
  canvas.className = 'model-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  el.append(canvas);
  el.classList.add('has-model');

  const dock = document.querySelector(el.dataset.dock || '.sundial-dock');
  const dockSlot = dock?.querySelector('.sundial-dock-canvas');
  const timeLabels = [...document.querySelectorAll('[data-sundial-time]')];
  let host = el;

  const resize = () => {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(el);
  if (dockSlot) ro.observe(dockSlot);

  const current = { x: 0, y: 0 };
  const render = () => {
    const still = reducedMotion.matches;
    const progress = pageProgress();
    const hour = fixedHour ?? (still ? STILL_HOUR : FIRST_HOUR + (LAST_HOUR - FIRST_HOUR) * progress);
    const dir = sunDirection(hour);
    const warmth = Math.min(1, Math.max(0, 1 - dir.y / WARM_BELOW_ALTITUDE));
    sun.color.setRGB(...SUN_COLOR.map((c, i) => c + (SUNSET_COLOR[i] - c) * warmth));
    sun.position.copy(dir).multiplyScalar(6);
    sun.target.position.set(0, 0, 0);
    for (const label of timeLabels) label.textContent = clockText(hour);

    const docked = Boolean(dockSlot) && el.getBoundingClientRect().bottom < DOCK_WHEN_BOTTOM_ABOVE;
    if (dock) dock.classList.toggle('show', docked);
    const wanted = docked ? dockSlot : el;
    if (host !== wanted) {
      host = wanted;
      host.append(canvas);
      resize();
    }

    current.x += ((still || docked ? 0 : pointer.y * POINTER_TILT * 0.4) - current.x) * SMOOTHING;
    current.y += ((still || docked ? 0 : pointer.x * POINTER_TILT) - current.y) * SMOOTHING;
    pivot.rotation.set(current.x, current.y, 0);
    renderer.render(scene, camera);
    requestAnimationFrame(render);
  };
  requestAnimationFrame(render);
}

document.querySelectorAll('[data-sundial]').forEach((el) => {
  mountSundial(el).catch(() => {});
});
