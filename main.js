import * as THREE from "https://esm.sh/three@0.160.0";
import { OrbitControls } from "https://esm.sh/three@0.160.0/examples/jsm/controls/OrbitControls.js";

const palette = {
  sky: 0x9cc9ee,
  grass: 0x6fae5a,
  brick: 0xb5654a,
  roof: 0x5b4a42,
  door: 0x3a2a22,
  path: 0xc4b9a6,
  marble: 0xe8e2d4,
  dome: 0x5fa89a,
  pad: 0x4a4f57,
  glass: 0x9ccfe8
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
  const position = [], normal = [], uv = [], index = [];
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
      for (const p of f.v) {
        position.push(...p);
        normal.push(n.x, n.y, n.z);
        // texture coordinates (see 5e): along the wall and up the wall, one texture square per 2 m
        uv.push((Math.abs(n.x) > Math.abs(n.z) ? p[2] : p[0]) / 2, p[1] / 2);
      }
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
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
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
// 5c. Task 1b: the main walkway, a curve instead of straight lines
//     A quadratic Bezier curve has three control points P0, P1, P2 and the
//     formula  B(t) = (1-t)^2 * P0 + 2(1-t)t * P1 + t^2 * P2,  for t from 0 to 1.
//     The curve starts at P0, ends at P2, and is only pulled toward P1.
//     One curve bends one way, so the walkway joins two of them into an S.
//     The middle control point is placed on the line between the neighbouring
//     control points, so the two curves meet with the same direction (no kink).
// ----------------------------------------------------------------------------

let normalMode = 0; // 0 smooth, 1 flat, 2 flipped (changed with N, see section 5d)
const PATH_WIDTH = 4;
const pathPts = {
  start:   new THREE.Vector3(28, 0, 40),   // the campus entrance
  control1: new THREE.Vector3(28, 0, 20),
  middle:  new THREE.Vector3(10, 0, 12.3), // on the line from control1 to control2
  control2: new THREE.Vector3(0, 0, 8),
  end:     new THREE.Vector3(0, 0, -6.5)   // in front of the library door
};

const walkway = new THREE.CurvePath();
walkway.add(new THREE.QuadraticBezierCurve3(pathPts.start, pathPts.control1, pathPts.middle));
walkway.add(new THREE.QuadraticBezierCurve3(pathPts.middle, pathPts.control2, pathPts.end));

// Turn the curve into a flat ribbon of triangles lying on the ground.
// The curve is cut into "detail" pieces per Bezier curve: few pieces give a
// visible polygon, many pieces give a smooth bend.
function buildRibbon(detail) {
  const pts = walkway.getPoints(detail);
  const position = [], normal = [], uv = [], index = [];
  const up = normalMode === 2 ? -1 : 1; // flipped normals point down into the ground
  let along = 0;
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(i - 1, 0)];
    const next = pts[Math.min(i + 1, pts.length - 1)];
    const dir = new THREE.Vector3().subVectors(next, prev).normalize();
    const side = new THREE.Vector3(dir.z, 0, -dir.x); // sideways, flat on the ground
    if (i > 0) along += pts[i].distanceTo(pts[i - 1]);
    const left = pts[i].clone().addScaledVector(side, PATH_WIDTH / 2);
    const rightPt = pts[i].clone().addScaledVector(side, -PATH_WIDTH / 2);
    position.push(left.x, 0.05, left.z, rightPt.x, 0.05, rightPt.z);
    normal.push(0, up, 0, 0, up, 0);
    uv.push(0, along / PATH_WIDTH, 1, along / PATH_WIDTH); // one texture square per path width
    if (i > 0) {
      const a = (i - 1) * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); // two triangles per slice, facing up
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

const pathMaterial = new THREE.MeshLambertMaterial({
  color: palette.path, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
});
const pathDetails = [2, 4, 8, 64];
let pathDetail = 3;
const pathMesh = new THREE.Mesh(buildRibbon(pathDetails[pathDetail]), pathMaterial);
scene.add(pathMesh);

function cyclePathDetail() {
  pathDetail = (pathDetail + 1) % pathDetails.length;
  pathMesh.geometry.dispose();
  pathMesh.geometry = buildRibbon(pathDetails[pathDetail]);
}

// Control points: blue = on the curve, red = pulls the curve; dashed line = control polygon
const helpers = new THREE.Group();
const polygon = new THREE.Line(
  new THREE.BufferGeometry().setFromPoints([pathPts.start, pathPts.control1, pathPts.middle, pathPts.control2, pathPts.end]
    .map((p) => p.clone().setY(0.4))),
  new THREE.LineDashedMaterial({ color: 0x222222, dashSize: 1, gapSize: 0.6 })
);
polygon.computeLineDistances();
helpers.add(polygon);
[["start", 0x1d4ed8], ["middle", 0x1d4ed8], ["end", 0x1d4ed8], ["control1", 0xdc2626], ["control2", 0xdc2626]].forEach(([key, color]) => {
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.7, 16, 12), new THREE.MeshBasicMaterial({ color }));
  dot.position.copy(pathPts[key]).setY(0.5);
  helpers.add(dot);
});
helpers.visible = false;
scene.add(helpers);

// ----------------------------------------------------------------------------
// 5d. Task 1c: surface normals on a mesh (rotunda) and on a curve (entrance arch)
//     A normal is an arrow that points straight out of a surface. Lighting
//     compares it with the direction of the light, so a wrong normal gives
//     wrong shading even when the shape is perfect.
//     N cycles three versions of the same shapes:
//       SMOOTH  - corners shared by neighbouring triangles get one averaged normal
//       FLAT    - every triangle gets its own normal, so the facets show
//       FLIPPED - the normals point into the shape, so lit and dark sides swap
//     V shows the normals as yellow arrows.
// ----------------------------------------------------------------------------

const normalModes = ["SMOOTH (averaged at shared corners)", "FLAT (one per triangle)", "FLIPPED (pointing inward)"];
let normalArrows = false;

// A mesh-based structure: a rotunda, a low-poly cylinder with a low-poly dome
const rotunda = new THREE.Group();
rotunda.position.set(-2, 0, 22);
scene.add(rotunda);

const rotundaWall = new THREE.Mesh(
  new THREE.CylinderGeometry(4, 4, 4.5, 16, 1),
  new THREE.MeshLambertMaterial({ color: palette.marble })
);
rotundaWall.position.y = 2.25;
rotunda.add(rotundaWall);

const rotundaDome = new THREE.Mesh(
  new THREE.SphereGeometry(4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), // the top half of a sphere
  new THREE.MeshLambertMaterial({ color: palette.dome })
);
rotundaDome.position.y = 4.5;
rotunda.add(rotundaDome);

// A curve-based structure: the campus entrance arch, made by sweeping a small
// ring along a quadratic Bezier curve, the same kind of curve as the walkway.
// The curve only reaches half the height of its middle control point,
// so a middle point at height 8 gives an arch 4 tall.
const archCurve = new THREE.QuadraticBezierCurve3(
  new THREE.Vector3(-3.8, 0, 0), new THREE.Vector3(0, 8, 0), new THREE.Vector3(3.8, 0, 0)
);
const arch = new THREE.Mesh(
  new THREE.TubeGeometry(archCurve, 24, 0.35, 8, false),
  new THREE.MeshLambertMaterial({ color: palette.marble })
);
arch.position.copy(pathPts.start); // the arch stands where the walkway begins
scene.add(arch);

// For every shape, prepare the three normal versions once
function makeNormalVersions(geometry) {
  const flat = geometry.toNonIndexed(); // every triangle gets its own three corners...
  flat.computeVertexNormals();          // ...so each corner gets the normal of its triangle
  const flipped = geometry.clone();
  const n = flipped.attributes.normal;
  for (let i = 0; i < n.array.length; i++) n.array[i] *= -1;
  n.needsUpdate = true;
  return [geometry, flat, flipped];
}

// Yellow arrows: one short line from every corner, along its normal
function arrowGeometry(geometry, length) {
  const pos = geometry.attributes.position, nor = geometry.attributes.normal, pts = [];
  for (let i = 0; i < pos.count; i++) {
    pts.push(pos.getX(i), pos.getY(i), pos.getZ(i),
      pos.getX(i) + nor.getX(i) * length, pos.getY(i) + nor.getY(i) * length, pos.getZ(i) + nor.getZ(i) * length);
  }
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
}

const normalShapes = [[rotundaWall, 1.2], [rotundaDome, 1.2], [arch, 0.9]].map(([mesh, length]) => {
  const arrows = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffd400 }));
  arrows.visible = false;
  mesh.add(arrows);
  return { mesh, length, arrows, versions: makeNormalVersions(mesh.geometry) };
});

function applyNormals() {
  normalShapes.forEach((s) => {
    s.mesh.geometry = s.versions[normalMode];
    s.arrows.geometry.dispose();
    s.arrows.geometry = arrowGeometry(s.mesh.geometry, s.length);
    s.arrows.visible = normalArrows;
  });
  pathMesh.geometry.dispose();
  pathMesh.geometry = buildRibbon(pathDetails[pathDetail]); // the walkway ribbon follows the same mode
}

function cycleNormals() {
  normalMode = (normalMode + 1) % normalModes.length;
  applyNormals();
}

function toggleNormalArrows() {
  normalArrows = !normalArrows;
  applyNormals();
}
applyNormals();

// ----------------------------------------------------------------------------
// 5e. Task 2a: materials with a color or a texture
//     A material says how a surface looks. A color gives one flat tint. A
//     texture is a small picture wrapped onto the surface through its uv
//     coordinates (two numbers per vertex that say which spot of the picture
//     belongs to that corner). The pictures are drawn on a canvas by code, so
//     the project needs no image files. With RepeatWrapping the small picture
//     repeats like tiles, so a brick wall needs only one brick pattern.
//     T switches between the textures and the plain colors.
// ----------------------------------------------------------------------------

let seed = 7;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // same "random" numbers every run

function makeTexture(size, repeat, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  draw(canvas.getContext("2d"), size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; // the picture holds ordinary screen colors
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy(); // keeps it sharp at a slanted view
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// Brick: 8 rows of 4 bricks, every second row shifted by half a brick. One square = 2 m.
const brickTexture = makeTexture(256, true, (ctx, size) => {
  ctx.fillStyle = "#cfc6b8"; // mortar
  ctx.fillRect(0, 0, size, size);
  for (let row = 0; row < 8; row++) {
    for (let i = -1; i < 4; i++) {
      const x = i * 64 + (row % 2) * 32, y = row * 32;
      const shade = (rand() - 0.5) * 36;
      ctx.fillStyle = `rgb(${181 + shade}, ${101 + shade * 0.6}, ${74 + shade * 0.5})`;
      ctx.fillRect(x + 2, y + 2, 60, 28);
    }
  }
});

// Paving: 4 x 4 slabs with joints and speckles. One square = the path width (4 m).
const pavingTexture = makeTexture(256, true, (ctx, size) => {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const shade = 190 + (rand() - 0.5) * 20;
      ctx.fillStyle = `rgb(${shade + 6}, ${shade}, ${shade - 18})`;
      ctx.fillRect(c * 64, r * 64, 64, 64);
    }
  }
  ctx.strokeStyle = "#8f8676";
  ctx.lineWidth = 3;
  for (let k = 0; k <= 4; k++) {
    ctx.beginPath(); ctx.moveTo(k * 64, 0); ctx.lineTo(k * 64, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, k * 64); ctx.lineTo(size, k * 64); ctx.stroke();
  }
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = `rgba(0, 0, 0, ${rand() * 0.12})`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }
});

// Landing pad: dark surface, white ring and a white H. Drawn once and not repeated.
const padTexture = makeTexture(512, false, (ctx, size) => {
  ctx.fillStyle = "#4a4f57";
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 12;
  ctx.beginPath(); ctx.arc(size / 2, size / 2, size * 0.45, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(size * 0.33, size * 0.25, 36, size * 0.5);   // left bar of the H
  ctx.fillRect(size * 0.67 - 36, size * 0.25, 36, size * 0.5); // right bar
  ctx.fillRect(size * 0.33, size / 2 - 18, size * 0.34, 36);   // crossbar
});

// The heliport pad from the Unit 3 campus, on the far east side of the campus
const padMaterial = new THREE.MeshLambertMaterial({
  color: palette.pad, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
});
const pad = new THREE.Mesh(new THREE.CircleGeometry(6, 48).rotateX(-Math.PI / 2), padMaterial);
pad.position.set(35, 0.05, -12);
scene.add(pad);

// Every textured material keeps its plain color too, so T can switch between them.
// With a texture the material color must be white, otherwise it tints the picture.
const texturedMaterials = [
  { material: libraryMaterials[0], map: brickTexture, color: palette.brick },
  { material: pathMaterial, map: pavingTexture, color: palette.path },
  { material: padMaterial, map: padTexture, color: palette.pad }
];
let texturesOn = true;

function applyTextures() {
  texturedMaterials.forEach((t) => {
    t.material.map = texturesOn ? t.map : null;
    t.material.color.set(texturesOn ? 0xffffff : t.color);
    t.material.needsUpdate = true; // the shader changes when a map is added or removed
  });
}
applyTextures();

// ----------------------------------------------------------------------------
// 5f. Task 2b: transparency with the opacity property
//     opacity is a number from 1 (solid) down to 0 (invisible). It only
//     works when the material also has transparent: true, because the
//     renderer then blends the object with whatever is already drawn behind
//     it. The renderer draws all solid objects first and the transparent ones
//     afterwards, farthest first, so each glass pane blends with the right
//     background, even when one pane is seen through another.
//     The heliport passenger shelter has three glass walls, a solid roof and
//     a bench inside. All three panes share one glass material, so changing
//     it changes the whole shelter. O steps through four opacity values,
//     F turns the transparent flag on or off.
// ----------------------------------------------------------------------------

const glassMaterial = new THREE.MeshLambertMaterial({
  color: palette.glass, transparent: true, opacity: 0.5, side: THREE.DoubleSide
});
const metalMaterial = new THREE.MeshLambertMaterial({ color: palette.door });
const woodMaterial = new THREE.MeshLambertMaterial({ color: palette.roof });

const SHELTER_W = 4.4, SHELTER_D = 2.6, SHELTER_H = 2.6; // along z, along x, height (meters)

const shelter = new THREE.Group();
shelter.position.set(33, 0, 34); // beside the walkway, open side facing the path
scene.add(shelter);

function addBox(w, h, d, x, y, z, material) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  shelter.add(m);
}

// four corner posts and a flat roof
for (const px of [-SHELTER_D / 2, SHELTER_D / 2]) {
  for (const pz of [-SHELTER_W / 2, SHELTER_W / 2]) addBox(0.1, SHELTER_H, 0.1, px, SHELTER_H / 2, pz, metalMaterial);
}
addBox(SHELTER_D + 0.5, 0.14, SHELTER_W + 0.5, 0, SHELTER_H + 0.07, 0, woodMaterial);

// the bench stands against the back glass wall
addBox(0.55, 0.08, SHELTER_W - 0.8, SHELTER_D / 2 - 0.4, 0.5, 0, woodMaterial); // seat
addBox(0.5, 0.5, 0.1, SHELTER_D / 2 - 0.4, 0.25, -SHELTER_W / 2 + 0.6, metalMaterial); // two legs
addBox(0.5, 0.5, 0.1, SHELTER_D / 2 - 0.4, 0.25, SHELTER_W / 2 - 0.6, metalMaterial);

// three glass panes: the back wall (east) and the two sides (north and south)
const backPane = new THREE.Mesh(new THREE.PlaneGeometry(SHELTER_W, SHELTER_H), glassMaterial);
backPane.rotation.y = -Math.PI / 2;
backPane.position.set(SHELTER_D / 2, SHELTER_H / 2, 0);
const sidePaneA = new THREE.Mesh(new THREE.PlaneGeometry(SHELTER_D, SHELTER_H), glassMaterial);
sidePaneA.position.set(0, SHELTER_H / 2, -SHELTER_W / 2);
const sidePaneB = sidePaneA.clone();
sidePaneB.position.z = SHELTER_W / 2;
shelter.add(backPane, sidePaneA, sidePaneB);

const opacityLevels = [1, 0.5, 0.25, 0.1];
let opacityIndex = 1;
let transparentFlag = true;

function applyOpacity() {
  glassMaterial.opacity = opacityLevels[opacityIndex];
  glassMaterial.transparent = transparentFlag;
  glassMaterial.needsUpdate = true;
}
applyOpacity();

// ----------------------------------------------------------------------------
// 5g. Task 2c: visual realism from texture plus transparency
//     Real surfaces are rarely flat and clear. Two small additions combine
//     what the last two steps showed separately:
//       - relief: a bump map is a grey picture where light means high and dark
//         means low. The renderer uses it to tilt the surface normals pixel by
//         pixel, so the brick joints and paving gaps catch the light as if they
//         were grooves. The triangles stay flat; only the shading changes.
//       - frosted glass: a texture with its own transparent pixels (alpha) lies
//         over the shelter panes. The milky band blocks the view, the rest of the
//         glass stays clear.
//     R switches both on or off.
// ----------------------------------------------------------------------------

// Relief maps use the same layout as the brick and paving pictures, in grey
const brickBump = makeTexture(256, true, (ctx, size) => {
  ctx.fillStyle = "#282828"; // mortar: low
  ctx.fillRect(0, 0, size, size);
  for (let row = 0; row < 8; row++) {
    for (let i = -1; i < 4; i++) {
      const shade = 200 + (rand() - 0.5) * 30; // bricks: high, each a little different
      ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
      ctx.fillRect(i * 64 + (row % 2) * 32 + 2, row * 32 + 2, 60, 28);
    }
  }
});
const pavingBump = makeTexture(256, true, (ctx, size) => {
  ctx.fillStyle = "#c8c8c8"; // slabs: high
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = "#303030"; // joints: low
  ctx.lineWidth = 4;
  for (let k = 0; k <= 4; k++) {
    ctx.beginPath(); ctx.moveTo(k * 64, 0); ctx.lineTo(k * 64, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, k * 64); ctx.lineTo(size, k * 64); ctx.stroke();
  }
});
[brickBump, pavingBump].forEach((t) => { t.colorSpace = THREE.NoColorSpace; }); // heights are data, not colors

// Frosted band with transparent pixels around it
function makeFrost(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d");
  const y0 = h * 0.38, bandH = h * 0.22;
  ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
  ctx.fillRect(0, y0, w, bandH);
  for (let i = 0; i < 2500; i++) { // fine grain inside the band
    ctx.fillStyle = `rgba(255, 255, 255, ${rand() * 0.25})`;
    ctx.fillRect(rand() * w, y0 + rand() * bandH, 2, 2);
  }
  ctx.strokeStyle = "rgba(255, 255, 255, 0.55)"; // thin border near the edge of the pane
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, w - 24, h - 24);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// A frost layer is a copy of a pane, a hair in front of it, with its own transparent material
const frostMaterial = new THREE.MeshLambertMaterial({
  map: makeFrost(256, 256), transparent: true, depthWrite: false, side: THREE.DoubleSide
});
const frostLayers = [sidePaneA, sidePaneB, backPane].map((pane) => {
  const layer = new THREE.Mesh(pane.geometry, frostMaterial);
  layer.position.z = 0.012;
  pane.add(layer);
  return layer;
});

let realismOn = true;

function applyRealism() {
  libraryMaterials[0].bumpMap = realismOn ? brickBump : null;
  libraryMaterials[0].bumpScale = 50;
  pathMaterial.bumpMap = realismOn ? pavingBump : null;
  pathMaterial.bumpScale = 20;
  frostLayers.forEach((layer) => { layer.visible = realismOn; });
  [libraryMaterials[0], pathMaterial].forEach((m) => { m.needsUpdate = true; });
}

applyRealism();

// ----------------------------------------------------------------------------
// 5h. Task 3: low-poly and high-poly lamp posts, drawn many times
//     A lamp post is a pole (a cylinder) with a round lamp on top. The same
//     shape can be built with few triangles (6 sides) or many (48 sides).
//     Instancing draws one shape many times with a single draw call: the GPU
//     keeps one copy of the triangles plus one position per lamp. Eight lamps
//     stand along the walkway, four on each side.
//       H  low poly / high poly
//     The HUD shows the triangles per lamp, the triangles and draw calls the
//     renderer reports for the whole frame, and the time per frame.
// ----------------------------------------------------------------------------

const lampPositions = [];
const LAMPS_PER_SIDE = 4;
for (let i = 0; i < LAMPS_PER_SIDE; i++) {
  const u = (i + 0.5) / LAMPS_PER_SIDE;
  const p = walkway.getPointAt(u), t = walkway.getTangentAt(u);
  for (const side of [-1, 1]) {
    lampPositions.push(new THREE.Vector3(p.x + t.z * side * (PATH_WIDTH / 2 + 0.9), 0, p.z - t.x * side * (PATH_WIDTH / 2 + 0.9)));
  }
}

const lampPoleMaterial = new THREE.MeshLambertMaterial({ color: palette.door });
const lampHeadMaterial = new THREE.MeshLambertMaterial({ color: 0xfff1b0, emissive: 0xffd45c, emissiveIntensity: 0.6 });

// One lamp post of a given detail: pole sides, and the segments of the round lamp
function makeLamps(sides, rings) {
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.16, 5, sides).translate(0, 2.5, 0), lampPoleMaterial, lampPositions.length);
  const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.45, sides, rings).translate(0, 5.3, 0), lampHeadMaterial, lampPositions.length);
  const m = new THREE.Matrix4();
  lampPositions.forEach((p, i) => {
    m.makeTranslation(p.x, 0, p.z);
    pole.setMatrixAt(i, m);
    head.setMatrixAt(i, m);
  });
  const group = new THREE.Group();
  group.add(pole, head);
  scene.add(group);
  return { group, pole, head };
}

const lampSets = [makeLamps(6, 4), makeLamps(48, 24)]; // low poly, high poly
const lampDetailNames = ["LOW POLY (6 sides)", "HIGH POLY (48 sides)"];
let lampDetail = 0;

function triangleCount(geometry) {
  return geometry.index ? geometry.index.count / 3 : geometry.attributes.position.count / 3;
}

function applyLamps() {
  lampSets.forEach((set, i) => {
    set.group.visible = i === lampDetail;
    set.pole.count = set.head.count = lampPositions.length;
  });
}
applyLamps();

// ----------------------------------------------------------------------------
// 6. Camera shortcuts and walking. Number keys jump to a view of one part of
//    the campus. W A S D walk (relative to where the camera looks), Q and E
//    move down and up. The camera and the orbit target move together.
// ----------------------------------------------------------------------------

const views = {
  Digit0: { target: [0, 0, 0], position: [45, 35, 70] },
  Digit1: { target: [0, 8, -12], position: [22, 13, 10] },
  Digit2: { target: [12, 0, 8], position: [62, 58, 84] },
  Digit3: { target: [-2, 7.5, 22], position: [-19, 8, 39] },
  Digit4: { target: [18.4, 3.6, 25.1], position: [27.7, 6.2, 53.5] },
  Digit5: { target: [30, 4, -26], position: [24, 12, 64] },
  Digit6: { target: [33, 4, 34], position: [46, 3.5, 40] },
  Digit7: { target: [32, 2.5, 34], position: [22, 5, 28] },
  Digit8: { target: [21, 7, 20], position: [15, 5.5, 27] }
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
  if (e.code === "KeyK") cyclePathDetail();
  if (e.code === "KeyC") helpers.visible = !helpers.visible;
  if (e.code === "KeyN") cycleNormals();
  if (e.code === "KeyV") toggleNormalArrows();
  if (e.code === "KeyT") { texturesOn = !texturesOn; applyTextures(); }
  if (e.code === "KeyO") { opacityIndex = (opacityIndex + 1) % opacityLevels.length; applyOpacity(); }
  if (e.code === "KeyF") { transparentFlag = !transparentFlag; applyOpacity(); }
  if (e.code === "KeyR") { realismOn = !realismOn; applyRealism(); }
  if (e.code === "KeyH") { lampDetail = 1 - lampDetail; applyLamps(); }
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

let frameMs = 16.7; // smoothed time between frames
let lastFrame = performance.now();

function updateHud() {
  hud.textContent =
    "Smart campus lab\n" +
    "Drag: orbit   Wheel: zoom   W A S D: walk   Q E: down/up   0: overview" + "\n" +
    "   1: library   2: walkway   3: rotunda   4: arch   5: heliport   6: shelter" + "\n" +
    "   7: shelter + path   8: lamps\n" +
    "1a  B  mesh view: " + meshViews[meshView] + "\n" +
    "1a  G  mesh quality: " + (meshFlawed ? "FLAWED (one roof triangle wound backward)" : "GOOD (all faces wound outward)") + "\n" +
    "    library mesh: " + faces.length + " polygons, " + libraryGeometry.index.count / 3 + " triangles, " +
    libraryGeometry.attributes.position.count + " vertices\n" +
    "1b  K  walkway detail: " + pathDetails[pathDetail] + " pieces per curve " +
    (pathDetail === 3 ? "(smooth)" : pathDetail === 0 ? "(almost straight)" : "(visibly angular)") + "\n" +
    "1b  C  control points: " + (helpers.visible ? "SHOWN (red = pull the curve, blue = on the curve)" : "HIDDEN") + "\n" +
    "    walkway: " + walkway.getLength().toFixed(1) + " m long, " +
    (pathMesh.geometry.index.count / 3) + " triangles\n" +
    "1c  N  surface normals: " + normalModes[normalMode] + "\n" +
    "1c  V  normal arrows: " + (normalArrows ? "SHOWN (yellow)" : "HIDDEN") + "\n" +
    "    normal vectors stored (rotunda + arch): " +
        normalShapes.reduce((sum, s) => sum + s.mesh.geometry.attributes.normal.count, 0) + "\n" +
    "2a  T  materials: " + (texturesOn ? "TEXTURES (brick walls, paving, pad marking)" : "PLAIN COLORS") + "\n" +
    "2b  O  glass opacity: " + opacityLevels[opacityIndex].toFixed(2) + "\n" +
    "2b  F  transparent flag: " + (transparentFlag ? "ON (opacity is used)" : "OFF (opacity is ignored)") + "\n" +
    "2c  R  realism: " + (realismOn ? "ON (brick and paving relief, frosted shelter glass)" : "OFF (no relief, clear glass)") + "\n" +
    "3   H  lamp posts: " + lampDetailNames[lampDetail] + "\n" +
    "    lamps drawn: " + lampSets[lampDetail].pole.count + "\n" +
    "    triangles per lamp: " + (triangleCount(lampSets[lampDetail].pole.geometry) + triangleCount(lampSets[lampDetail].head.geometry)) + "\n" +
    "    triangles per frame: " + renderer.info.render.triangles.toLocaleString() + "   draw calls: " + renderer.info.render.calls + "\n" +
    "    time per frame: " + frameMs.toFixed(1) + " ms (" + (1000 / frameMs).toFixed(0) + " fps)";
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
  const now = performance.now();
  frameMs += (now - lastFrame - frameMs) * 0.05;
  lastFrame = now;
  walk(Math.min(clock.getDelta(), 0.1));
  controls.update();
  updateHud();
  renderer.render(scene, camera);
}
animate();
