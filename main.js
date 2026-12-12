import * as THREE from "https://esm.sh/three@0.160.0";
import { OrbitControls } from "https://esm.sh/three@0.160.0/examples/jsm/controls/OrbitControls.js";

const palette = {
  sky: 0x9cc9ee,
  grass: 0x6fae5a,
  brick: 0xb5654a,
  roof: 0x5b4a42,
  door: 0x3a2a22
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
  new THREE.PlaneGeometry(800, 800).rotateX(-Math.PI / 2),
  new THREE.MeshLambertMaterial({ color: palette.grass })
);
scene.add(ground);

// ----------------------------------------------------------------------------
// 5b. Task 1a: the library, a building made of polygons
//     A polygonal mesh is a list of corner points (vertices) plus a list of
//     faces that connect them. We write the points of every face by hand, in
//     counterclockwise order when seen from outside, because that order tells
//     the GPU which side of a face is the front. Each face gets its own
//     corners, so the 90-degree edges of the building stay sharp.
// ----------------------------------------------------------------------------

const HALF_W = 8, HALF_D = 5, WALL_H = 6, RIDGE_H = 9;
const DOOR_W = 1.4, DOOR_H = 3.4, DOOR_Z = HALF_D + 0.02; // door sits just in front of the wall

// The ten corner points of the building
const A = [-HALF_W, 0, HALF_D],  B = [HALF_W, 0, HALF_D];   // front wall, bottom
const C = [HALF_W, 0, -HALF_D],  D = [-HALF_W, 0, -HALF_D]; // back wall, bottom
const E = [-HALF_W, WALL_H, HALF_D],  F = [HALF_W, WALL_H, HALF_D];   // front wall, top
const G = [HALF_W, WALL_H, -HALF_D],  H = [-HALF_W, WALL_H, -HALF_D]; // back wall, top
const R1 = [-HALF_W, RIDGE_H, 0], R2 = [HALF_W, RIDGE_H, 0];          // roof ridge

// mat: 0 = brick wall, 1 = roof, 2 = door
const faces = [
  { name: "front",     mat: 0, v: [A, B, F, E] },
  { name: "back",      mat: 0, v: [C, D, H, G] },
  { name: "right",     mat: 0, v: [B, C, G, F] },
  { name: "left",      mat: 0, v: [D, A, E, H] },
  { name: "gableR",    mat: 0, v: [F, G, R2] },
  { name: "gableL",    mat: 0, v: [H, E, R1] },
  { name: "roofFront", mat: 1, v: [E, F, R2, R1] },
  { name: "roofBack",  mat: 1, v: [G, H, R1, R2] },
  { name: "door",      mat: 2, v: [
    [-DOOR_W, 0, DOOR_Z], [DOOR_W, 0, DOOR_Z], [DOOR_W, DOOR_H, DOOR_Z], [-DOOR_W, DOOR_H, DOOR_Z]] }
];

function buildMesh(faceList) {
  const position = [], normal = [], index = [];
  const groups = [];
  let flawStart = -1; // where one roof triangle starts in the index list (for the defect toggle)

  for (let mat = 0; mat < 3; mat++) {
    const start = index.length;
    for (const f of faceList.filter((f) => f.mat === mat)) {
      const base = position.length / 3;
      // face normal = cross product of two edges (points away from the front side)
      const p0 = new THREE.Vector3(...f.v[0]);
      const p1 = new THREE.Vector3(...f.v[1]);
      const p2 = new THREE.Vector3(...f.v[2]);
      const n = new THREE.Vector3().subVectors(p1, p0).cross(new THREE.Vector3().subVectors(p2, p0)).normalize();
      for (const p of f.v) { position.push(...p); normal.push(n.x, n.y, n.z); }
      // split the polygon into triangles (a fan from its first corner)
      for (let k = 1; k < f.v.length - 1; k++) {
        if (f.name === "roofFront" && k === 2) flawStart = index.length;
        index.push(base, base + k, base + k + 1);
      }
    }
    groups.push({ start, count: index.length - start, mat });
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  groups.forEach((gr) => g.addGroup(gr.start, gr.count, gr.mat));
  return { geometry: g, flawStart };
}

const built = buildMesh(faces);
const libraryGeometry = built.geometry;

// polygonOffset pushes the solid faces back a hair so the mesh lines drawn on top stay visible
const libraryMaterials = [palette.brick, palette.roof, palette.door].map(
  (color) => new THREE.MeshLambertMaterial({ color, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
);
const library = new THREE.Mesh(libraryGeometry, libraryMaterials);
library.position.set(0, 0, -12);
scene.add(library);

// The same triangles drawn as lines, so we can see the polygons
const libraryLines = new THREE.LineSegments(
  new THREE.WireframeGeometry(libraryGeometry),
  new THREE.LineBasicMaterial({ color: 0x111111 })
);
libraryLines.visible = false;
library.add(libraryLines);

// B cycles the mesh view: solid, solid + mesh lines, mesh lines only
const meshViews = ["SOLID", "SOLID + MESH LINES", "MESH LINES ONLY"];
let meshView = 0;
function cycleMeshView() {
  meshView = (meshView + 1) % meshViews.length;
  libraryLines.visible = meshView > 0;
  libraryMaterials.forEach((m) => { m.wireframe = meshView === 2; });
}

// G toggles a deliberate mesh flaw: one roof triangle wound the wrong way round.
// The GPU treats it as facing away and skips it, so a hole appears in the roof.
let meshFlawed = false;
function toggleMeshFlaw() {
  meshFlawed = !meshFlawed;
  const idx = libraryGeometry.index.array;
  const o = built.flawStart;
  [idx[o + 1], idx[o + 2]] = [idx[o + 2], idx[o + 1]]; // swapping two corners reverses the winding
  libraryGeometry.index.needsUpdate = true;
}

// ----------------------------------------------------------------------------
// 6. Camera shortcuts and walking. Number keys jump to a view of one part of
//    the campus. W A S D walk (relative to where the camera looks), Q and E
//    move down and up. The camera and the orbit target move together.
// ----------------------------------------------------------------------------

const views = {
  Digit0: { target: [0, 0, 0], position: [45, 35, 70] },
  Digit1: { target: [0, 4.5, -12], position: [22, 13, 10] }
};

const held = new Set();

window.addEventListener("keydown", (e) => {
  held.add(e.code);
  const v = views[e.code];

  if (v) {
    controls.target.set(...v.target);
    camera.position.set(...v.position);
  }
  
  if (e.code === "KeyB") cycleMeshView();
  if (e.code === "KeyG") toggleMeshFlaw();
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
    "Drag: orbit   Wheel: zoom   W A S D: walk   Q E: down/up   0: overview   1: library\n" +
    "1a  B  mesh view: " + meshViews[meshView] + "\n" +
    "1a  G  mesh quality: " + (meshFlawed ? "FLAWED (one roof triangle wound backward)" : "GOOD (all faces wound outward)") + "\n" +
    "    library mesh: " + faces.length + " polygons, " + libraryGeometry.index.count / 3 + " triangles, " +
    libraryGeometry.attributes.position.count + " vertices";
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
