import * as THREE from "https://esm.sh/three@0.160.0";
import { OrbitControls } from "https://esm.sh/three@0.160.0/examples/jsm/controls/OrbitControls.js";

const palette = {
  sky: 0x9cc9ee,
  grass: 0x6fae5a
};

// ----------------------------------------------------------------------------
// 1. Renderer: draws the scene into a <canvas> inside #app
// ----------------------------------------------------------------------------

const app = document.getElementById("app");
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
app.appendChild(renderer.domElement);

// ----------------------------------------------------------------------------
// 2. Scene: a sky-blue background, as in the earlier campus scene
// ----------------------------------------------------------------------------

const scene = new THREE.Scene();
scene.background = new THREE.Color(palette.sky);

// ----------------------------------------------------------------------------
// 3. Camera and orbit controls (drag to orbit, wheel to zoom, right-drag to pan)
// ----------------------------------------------------------------------------

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(45, 35, 70);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0, 0);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI / 2 - 0.02; // never go below the ground

// ----------------------------------------------------------------------------
// 4. Lights: a sun from one side plus a soft ambient fill.
//    Lit materials need lights, otherwise they render black.
// ----------------------------------------------------------------------------

const ambient = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambient);

const sun = new THREE.DirectionalLight(0xffffff, 1.1);
sun.position.set(40, 60, 30);
scene.add(sun);

// ----------------------------------------------------------------------------
// 5. Ground: a big flat plane (rotated to lie in the x-z plane) for the campus
// ----------------------------------------------------------------------------

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2),
  new THREE.MeshLambertMaterial({ color: palette.grass })
);
scene.add(ground);

// ----------------------------------------------------------------------------
// 6. Camera shortcuts and walking. Number keys jump to a view of one part of
//    the campus. W A S D walk (relative to where the camera looks), Q and E
//    move down and up. The camera and the orbit target move together.
// ----------------------------------------------------------------------------

const views = {
  Digit0: { target: [0, 0, 0], position: [45, 35, 70] }
};

const held = new Set();

window.addEventListener("keydown", (e) => {
  held.add(e.code);
  const v = views[e.code];
  if (v) {
    controls.target.set(...v.target);
    camera.position.set(...v.position);
  }
});
window.addEventListener("keyup", (e) => held.delete(e.code));
window.addEventListener("blur", () => held.clear());

const clock = new THREE.Clock();
const forward = new THREE.Vector3();
const right = new THREE.Vector3();
const step = new THREE.Vector3();

function walk(dt) {
  camera.getWorldDirection(forward);
  forward.y = 0;
  forward.normalize();
  right.crossVectors(forward, camera.up);

  step.set(0, 0, 0);
  if (held.has("KeyW")) step.add(forward);
  if (held.has("KeyS")) step.sub(forward);
  if (held.has("KeyD")) step.add(right);
  if (held.has("KeyA")) step.sub(right);
  if (held.has("KeyE")) step.y += 1;
  if (held.has("KeyQ")) step.y -= 1;

  if (step.lengthSq() > 0) {
    step.normalize().multiplyScalar(25 * dt); // 25 units per second
    if (camera.position.y + step.y < 1) step.y = 0; // stay above the ground
    camera.position.add(step);
    controls.target.add(step);
  }
}

// ----------------------------------------------------------------------------
// 7. HUD: a small text box that shows the controls and current state
// ----------------------------------------------------------------------------

const hud = document.getElementById("hud");

function updateHud() {
  hud.textContent =
    "Smart campus lab\n" +
        "Drag: orbit   Wheel: zoom   W A S D: walk   Q E: down/up   0: overview";
}

// ----------------------------------------------------------------------------
// 8. Resize and render loop
// ----------------------------------------------------------------------------

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate() {
  requestAnimationFrame(animate);
  walk(Math.min(clock.getDelta(), 0.1));
  controls.update();
  updateHud();
  renderer.render(scene, camera);
}
animate();
