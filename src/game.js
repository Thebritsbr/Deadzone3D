// Deadzone3D — 3D top-down shooter engine (Three.js).
import * as THREE from 'three';
import { createWeaponModel, createCharacter } from './models.js';
import { MAPS, CHARACTERS } from './data.js';

const $ = id => document.getElementById(id);
const app = $('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x140a10);
scene.fog = new THREE.Fog(0x140a10, 40, 85);
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 240);
camera.position.set(1.2, 4.2, -7);
camera.lookAt(0, 1.5, 5);
const lobbyScene = new THREE.Scene();
lobbyScene.background = new THREE.Color(0x1b0d13);
const lobbyCamera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 100);
lobbyCamera.position.set(0, 4.1, 11);
lobbyCamera.lookAt(0, 1.45, 0);
lobbyScene.add(new THREE.HemisphereLight(0xc8d9e8, 0x172129, 1.5));
const lobbyKey = new THREE.DirectionalLight(0xffe6d5, 2.2);
lobbyKey.position.set(-5, 9, 6);
lobbyScene.add(lobbyKey);
const lobbyRim = new THREE.PointLight(0xff4655, 25, 16);
lobbyRim.position.set(3.2, 4, -2);
lobbyScene.add(lobbyRim);
const lobbyFill = new THREE.PointLight(0x4dc9f0, 18, 14);
lobbyFill.position.set(-1.5, 2.5, 3);
lobbyScene.add(lobbyFill);

scene.add(new THREE.HemisphereLight(0xbfd4e6, 0x1a222c, 1.15));
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(14, 28, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -32; sun.shadow.camera.right = 32;
sun.shadow.camera.top = 32; sun.shadow.camera.bottom = -32;
scene.add(sun);
const accentLight = new THREE.PointLight(0xff4655, 1.3, 32);
accentLight.position.set(-10, 6, -8);
scene.add(accentLight);

const COLORS = { accent: 0xff4655, ink: 0xece8e1, blue: 0x4dc9f0, amber: 0xf5c542 };
const arena = new THREE.Group();
scene.add(arena);
const islandProps = new THREE.Group();
arena.add(islandProps);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80),
  new THREE.MeshStandardMaterial({ color: 0x18232f, roughness: 0.95, metalness: 0.05 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; arena.add(ground);
const grid = new THREE.GridHelper(80, 40, 0x30404e, 0x23303c);
grid.material.opacity = 0.28; grid.material.transparent = true; grid.position.y = 0.02; arena.add(grid);

const wallMat = new THREE.MeshStandardMaterial({ color: 0x24313d, roughness: 0.8 });
const trimMat = new THREE.MeshStandardMaterial({ color: 0x121c23, metalness: 0.45, roughness: 0.48 });
const coverMat = new THREE.MeshStandardMaterial({ color: 0x3a3028, roughness: 0.82 });
const coverAccentMat = new THREE.MeshStandardMaterial({ color: 0xb45b36, roughness: 0.72 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0x15262e, metalness: 0.25, roughness: 0.3 });
const tireMat = new THREE.MeshStandardMaterial({ color: 0x111416, roughness: 0.92 });
const tireHubMat = new THREE.MeshStandardMaterial({ color: 0x778087, metalness: 0.72, roughness: 0.32 });
const woodMat = new THREE.MeshStandardMaterial({ color: 0x805b36, roughness: 0.88 });
const woodBandMat = new THREE.MeshStandardMaterial({ color: 0x3b3024, metalness: 0.18, roughness: 0.78 });
const walls = [];
function propBox(parent, w, h, d, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
const lobbyFloor = new THREE.Mesh(new THREE.PlaneGeometry(100, 100),
  new THREE.MeshStandardMaterial({ color: 0x121c25, roughness: 0.88, metalness: 0.14 }));
lobbyFloor.rotation.x = -Math.PI / 2;
lobbyFloor.position.y = -0.08;
lobbyFloor.receiveShadow = true;
lobbyScene.add(lobbyFloor);
const lobbyPlatform = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.45, 0.28, 48),
  new THREE.MeshStandardMaterial({ color: 0x26343e, metalness: 0.62, roughness: 0.38 }));
lobbyPlatform.position.set(3.2, 0.06, 0);
lobbyPlatform.castShadow = true;
lobbyPlatform.receiveShadow = true;
lobbyScene.add(lobbyPlatform);
const lobbyPlatformRing = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.045, 8, 64),
  new THREE.MeshStandardMaterial({ color: 0xff4655, emissive: 0x5c1119, metalness: 0.38, roughness: 0.36 }));
lobbyPlatformRing.rotation.x = Math.PI / 2;
lobbyPlatformRing.position.set(3.2, 0.21, 0);
lobbyScene.add(lobbyPlatformRing);
const lobbyBackdrop = new THREE.Mesh(new THREE.PlaneGeometry(8, 8),
  new THREE.MeshBasicMaterial({ color: 0x17232d, transparent: true, opacity: 0.76, side: THREE.DoubleSide }));
lobbyBackdrop.position.set(3.2, 3.4, -2.35);
lobbyScene.add(lobbyBackdrop);
const lobbyBackdropFrame = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.035, 8, 64),
  new THREE.MeshStandardMaterial({ color: 0x53616b, metalness: 0.7, roughness: 0.35 }));
lobbyBackdropFrame.position.set(3.2, 3.5, -2.25);
lobbyScene.add(lobbyBackdropFrame);
const lobbyAccent = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.025, 8, 64),
  new THREE.MeshBasicMaterial({ color: 0x4dc9f0, transparent: true, opacity: 0.72 }));
lobbyAccent.position.set(3.2, 3.5, -2.2);
lobbyScene.add(lobbyAccent);
let lobbyRig = null;
let lobbyIdle = 0;
function operatorColors(characterId) {
  const character = CHARACTERS.find(item => item.id === characterId) || CHARACTERS[0];
  return { body: character.body, accent: character.accent, skin: character.skinColor, gender: character.gender, role: character.role };
}
function setLobbyCharacter(characterId) {
  if (lobbyRig) lobbyScene.remove(lobbyRig.group);
  lobbyRig = createCharacter(operatorColors(characterId));
  lobbyRig.group.position.set(3.2, 0.2, 0);
  lobbyScene.add(lobbyRig.group);
}
setLobbyCharacter(CHARACTERS[0].id);
function propCylinder(parent, radius, length, material, x, y, z, axis = 'x') {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 16), material);
  if (axis === 'x') mesh.rotation.z = Math.PI / 2;
  if (axis === 'z') mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function addWall(x, z, w, d, h = 3) {
  const core = propBox(arena, w, h, d, wallMat, x, h / 2, z);
  propBox(arena, w + 0.12, 0.14, d + 0.12, trimMat, x, h + 0.04, z);
  walls.push({ mesh: core, box: new THREE.Box3().setFromObject(core) });
}
addWall(0, -24, 50, 2); addWall(0, 24, 50, 2); addWall(-24, 0, 2, 50); addWall(24, 0, 2, 50);
const bldMat = new THREE.MeshStandardMaterial({ color: 0x2a3742, roughness: 0.9 });
const carMat = new THREE.MeshStandardMaterial({ color: 0x5a2730, roughness: 0.6, metalness: 0.3 });
const crateMat = new THREE.MeshStandardMaterial({ color: 0x6b5334, roughness: 0.85 });
const windowMat = new THREE.MeshStandardMaterial({ color: 0x0d171d, metalness: 0.18, roughness: 0.34 });
const frameMat = new THREE.MeshStandardMaterial({ color: 0x46525a, metalness: 0.5, roughness: 0.52 });

function addCover(x, z, w, d, h = 1.6) {
  const core = propBox(arena, w, h, d, coverMat, x, h / 2, z);
  propBox(arena, w + 0.16, 0.12, d + 0.16, trimMat, x, h + 0.04, z);
  const longX = w >= d;
  const ribs = Math.max(2, Math.floor(Math.max(w, d) / 2));
  for (let i = 1; i < ribs; i++) {
    const offset = (i / ribs - 0.5) * (longX ? w : d);
    propBox(
      arena,
      longX ? 0.11 : w + 0.05,
      h - 0.22,
      longX ? d + 0.05 : 0.11,
      frameMat,
      x + (longX ? offset : 0),
      h / 2,
      z + (longX ? 0 : offset)
    );
  }
  propBox(arena, longX ? w : 0.08, 0.1, longX ? 0.08 : d, coverAccentMat, x, 0.45, z + (longX ? d / 2 + 0.025 : 0));
  walls.push({ mesh: core, box: new THREE.Box3().setFromObject(core) });
}
[
  [-12, -10, 6, 2], [10, -12, 2, 7], [-8, 10, 7, 2],
  [13, 9, 3, 6], [0, 0, 4, 2]
].forEach(([x, z, w, d]) => addCover(x, z, w, d));

function addWindow(x, y, z, width) {
  propBox(arena, width, 0.7, 0.08, windowMat, x, y, z);
  for (const side of [-1, 1]) {
    propBox(arena, 0.075, 0.78, 0.12, frameMat, x + side * (width / 2), y, z);
  }
  propBox(arena, width + 0.12, 0.08, 0.12, frameMat, x, y + 0.39, z);
  propBox(arena, width + 0.12, 0.08, 0.12, frameMat, x, y - 0.39, z);
}
function addBuilding(x, z, w, d, h) {
  const core = propBox(arena, w, h, d, bldMat, x, h / 2, z);
  propBox(arena, w + 0.3, 0.18, d + 0.3, trimMat, x, h + 0.08, z);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      propBox(arena, 0.14, h, 0.14, frameMat, x + sx * (w / 2 - 0.07), h / 2, z + sz * (d / 2 - 0.07));
    }
  }
  for (const side of [-1, 1]) {
    const faceZ = z + side * (d / 2 + 0.05);
    addWindow(x - w * 0.22, h * 0.62, faceZ, Math.min(1.35, w * 0.24));
    addWindow(x + w * 0.22, h * 0.62, faceZ, Math.min(1.35, w * 0.24));
  }
  const frontZ = z + d / 2 + 0.06;
  propBox(arena, 0.86, 1.9, 0.1, trimMat, x, 0.98, frontZ);
  propBox(arena, 0.66, 1.68, 0.12, coverMat, x, 0.86, frontZ + 0.055);
  propBox(arena, 0.08, 0.08, 0.05, coverAccentMat, x + 0.22, 0.9, frontZ + 0.13);
  propBox(arena, Math.min(w * 0.48, 2.8), 0.34, 0.13, trimMat, x, h * 0.72, frontZ + 0.07);
  propBox(arena, Math.min(w * 0.42, 2.3), 0.08, 0.035, coverAccentMat, x, h * 0.72, frontZ + 0.15);
  for (const side of [-1, 1]) {
    const vent = propBox(arena, 0.54, 0.24, 0.42, trimMat, x + side * w * 0.28, h + 0.21, z);
    vent.rotation.y = side * 0.18;
    for (let rib = 0; rib < 3; rib++) {
      propBox(arena, 0.42, 0.025, 0.035, frameMat, x + side * w * 0.28, h + 0.32 + rib * 0.045, z + 0.22);
    }
  }
  walls.push({ mesh: core, box: new THREE.Box3().setFromObject(core) });
}
// Multi-piece buildings, wrecked cars and crates replace the placeholder blocks.
[[-17, -17, 7, 6, 4], [17, -17, 7, 6, 4], [-17, 17, 7, 6, 4], [17, 17, 7, 6, 4]]
  .forEach(args => addBuilding(...args));

function addCar(x, z) {
  const car = new THREE.Group();
  const angle = (x + z) * 0.2;
  car.position.set(x, 0, z);
  car.rotation.y = angle;
  const chassis = propBox(car, 2.4, 0.9, 4.2, carMat, 0, 0.55, 0);
  propBox(car, 2.0, 0.72, 2.05, bldMat, 0, 1.22, -0.1);
  propBox(car, 1.76, 0.44, 0.08, glassMat, 0, 1.31, 0.96);
  propBox(car, 1.76, 0.44, 0.08, glassMat, 0, 1.31, -1.16);
  for (const side of [-1, 1]) {
    propBox(car, 0.08, 0.44, 1.55, glassMat, side * 0.93, 1.31, -0.1);
    propBox(car, 0.16, 0.38, 0.14, trimMat, side * 1.12, 1.2, 0.85);
    for (const wheelZ of [-1.25, 1.25]) {
      propCylinder(car, 0.34, 0.2, tireMat, side * 1.18, 0.36, wheelZ, 'x');
      propCylinder(car, 0.16, 0.22, tireHubMat, side * 1.19, 0.36, wheelZ, 'x');
    }
  }
  propBox(car, 2.48, 0.18, 0.18, trimMat, 0, 0.4, 2.11);
  propBox(car, 2.48, 0.18, 0.18, trimMat, 0, 0.4, -2.11);
  propBox(car, 1.1, 0.22, 0.09, trimMat, 0, 0.55, 2.17);
  propBox(car, 0.72, 0.12, 0.06, tireHubMat, 0, 0.6, 2.22);
  for (const side of [-1, 1]) {
    propBox(car, 0.48, 0.2, 0.1, new THREE.MeshStandardMaterial({ color: 0xe9d99b, emissive: 0x8c713b, emissiveIntensity: 0.32 }), side * 0.82, 0.79, 2.11);
    propBox(car, 0.38, 0.15, 0.08, new THREE.MeshStandardMaterial({ color: 0x8c1720, emissive: 0x3d080b, emissiveIntensity: 0.22 }), side * 0.9, 0.65, -2.12);
    propBox(car, 0.08, 0.16, 2.6, trimMat, side * 0.84, 1.68, -0.16);
  }
  propBox(car, 1.48, 0.08, 1.55, trimMat, 0, 1.69, -0.1);
  const roofLamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.12), new THREE.MeshStandardMaterial({ color: 0x4dc9f0, emissive: 0x1c7087, emissiveIntensity: 0.42 }));
  roofLamp.position.set(0, 1.78, -0.1); car.add(roofLamp);
  for (const side of [-1, 1]) {
    propBox(car, 0.32, 0.18, 0.12, coverAccentMat, side * 0.78, 0.64, 2.13);
  }
  arena.add(car);
  walls.push({ mesh: chassis, box: new THREE.Box3().setFromObject(chassis) });
}
[[-5, -15], [6, -8], [-14, 4], [5, 14], [15, 2]].forEach(([x, z]) => addCar(x, z));

function addCrate(x, z) {
  const crate = new THREE.Group();
  const core = propBox(crate, 1.4, 1.4, 1.4, crateMat, 0, 0.7, 0);
  for (const offset of [-0.48, 0, 0.48]) {
    propBox(crate, 0.11, 1.44, 1.46, woodMat, offset, 0.7, 0);
    propBox(crate, 1.46, 1.44, 0.11, woodMat, 0, 0.7, offset);
  }
  propBox(crate, 1.46, 0.1, 1.46, woodBandMat, 0, 1.34, 0);
  propBox(crate, 0.1, 1.46, 1.46, woodBandMat, -0.6, 0.7, 0);
  arena.add(crate);
  crate.position.set(x, 0, z);
  walls.push({ mesh: core, box: new THREE.Box3().setFromObject(core) });
}
[[3, -5], [-7, -4], [9, 6], [-3, 8]].forEach(([x, z]) => addCrate(x, z));

function addIslandPalm(x, z, height = 5.4, yaw = 0) {
  const tree = new THREE.Group();
  tree.position.set(x, 0, z); tree.rotation.y = yaw;
  const bark = new THREE.MeshStandardMaterial({ color: 0x765137, roughness: 0.94 });
  const barkLight = new THREE.MeshStandardMaterial({ color: 0x9a7049, roughness: 0.9 });
  const leafMats = [0x2f7850, 0x3e9258, 0x68ad62].map(color =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.82, side: THREE.DoubleSide }));
  for (let i = 0; i < 7; i++) {
    const y = i * (height / 7);
    const radiusBottom = 0.3 - i * 0.025;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(radiusBottom - 0.035, radiusBottom, height / 7 + 0.08, 9), i % 2 ? bark : barkLight);
    trunk.position.set(Math.sin(i * 0.12) * i * 0.04, y + height / 14, 0);
    trunk.rotation.z = 0.035; trunk.castShadow = true; trunk.receiveShadow = true; tree.add(trunk);
    if (i > 1) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(radiusBottom * 0.94, 0.035, 5, 10), bark);
      band.rotation.x = Math.PI / 2; band.position.copy(trunk.position).add(new THREE.Vector3(0, -height / 15, 0)); tree.add(band);
    }
  }
  for (let i = 0; i < 9; i++) {
    const angle = i * Math.PI * 2 / 9;
    const length = 2.4 + (i % 3) * 0.24;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.22, length, 6), leafMats[i % leafMats.length]);
    leaf.position.set(Math.cos(angle) * 0.8, height + Math.sin(i * 2.1) * 0.12, Math.sin(angle) * 0.8);
    leaf.rotation.set(Math.PI / 2 - 0.14, -angle, 0);
    leaf.scale.set(1.15, 1, 0.7); leaf.castShadow = true; tree.add(leaf);
  }
  const trunkCollider = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.37, height, 10), bark);
  trunkCollider.position.y = height / 2; tree.add(trunkCollider);
  islandProps.add(tree);
}
function addIslandRock(x, z, size, seed = 0) {
  const rock = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: seed % 2 ? 0x59675c : 0x6b7564, roughness: 0.96 });
  for (let i = 0; i < 4; i++) {
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(size * (0.42 + (i % 2) * 0.12), 1), mat);
    const angle = i * Math.PI * 0.5;
    stone.position.set(Math.cos(angle) * size * 0.32, size * (0.28 + (i % 2) * 0.1), Math.sin(angle) * size * 0.32);
    stone.scale.set(1.2, 0.62 + (i % 3) * 0.12, 0.9); stone.rotation.set(i * 0.16, angle, i * 0.12);
    stone.castShadow = true; stone.receiveShadow = true; rock.add(stone);
  }
  rock.position.set(x, 0, z); islandProps.add(rock);
}
[[0, -20], [0, 20], [-20, 0], [20, 0], [-13, -19], [13, 19], [19, -13], [-19, 13]]
  .forEach(([x, z], i) => addIslandPalm(x, z, 4.8 + (i % 3) * 0.5, i * 0.7));
[[11, -19, 1.4], [-11, 19, 1.2], [21, 8, 1.1], [-21, -8, 1.5], [5, 22, 0.9], [-5, -22, 1.1]]
  .forEach(([x, z, size], i) => addIslandRock(x, z, size, i));

let playerRig = createCharacter(operatorColors(CHARACTERS[0].id));
let player = playerRig.group;
scene.add(player);
const gunHolder = new THREE.Group();
gunHolder.position.set(0.85, 1.63, 0.48);
player.add(gunHolder);
let gunModel = null;
function setPlayerCharacter(characterId) {
  currentCharacterId = CHARACTERS.some(item => item.id === characterId) ? characterId : CHARACTERS[0].id;
  scene.remove(player);
  playerRig = createCharacter(operatorColors(currentCharacterId));
  player = playerRig.group;
  player.add(gunHolder);
  scene.add(player);
}
function setWeaponModel(kind, skin) {
  if (gunModel) gunHolder.remove(gunModel);
  gunModel = createWeaponModel(kind || 'pistol', skin || 'default');
  gunHolder.add(gunModel);
}
setWeaponModel('pistol', 'default');
const ring = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.25, 32),
  new THREE.MeshBasicMaterial({ color: COLORS.blue, side: THREE.DoubleSide, transparent: true, opacity: 0.8 }));
ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; scene.add(ring);

const enemyColors = { body: COLORS.accent, accent: 0x551c2a, skin: 0xb98c72 };
const remoteColors = { body: COLORS.blue, accent: 0x2a8fb5, skin: 0xd8b89a };
const bulletGeo = new THREE.SphereGeometry(0.22, 8, 8);
const bulletMat = new THREE.MeshBasicMaterial({ color: COLORS.amber });
const ACTOR_RADIUS = playerRig.collision.radius;

let enemies = [], bullets = [], enemyBullets = [], effects = [], remotes = new Map();
let running = false, paused = false, online = false, mode = 'solo', last = 0;
let currentCharacterId = CHARACTERS[0].id;
let hp = 100, kills = 0, mag = 12, reserve = 60, fireCd = 0, reloadT = 0, sprint = false;
let mouseShotQueued = false;
let spawnTimer = 0, fpsFrames = 0, fpsTime = 0, walkT = 0, aimPitch = 0;
let weapon = { id: 'glock', name: 'GLOCK', dmg: 25, mag: 12 };
let callbacks = { onShot: null, onEnd: null };
const keys = new Set();
const bulletRay = new THREE.Raycaster();
const cameraFocus = new THREE.Vector3();
const desiredCamera = new THREE.Vector3();
const cameraRay = new THREE.Raycaster();
const cameraBlockers = walls.map(wall => wall.mesh);
let arenaRadius = 24;
let cameraInitialized = false;
let pointerLocked = false, mouseLookEnabled = false, lastMouseX = 0, lastMouseY = 0;
let aiming = false, recoilKick = 0, hitFeedbackUntil = 0, damageFlashUntil = 0;
let dropState = 'inactive', dropElapsed = 0, jumpHold = 0, spaceHeld = false, fallSpeed = 0;
let transportPlane = null, planePropellers = [], rampHinge = null, parachute = null;
let teamRigs = [], dropTeam = [], rampOpen = 0, jumpReady = false, previousDropY = 0;
let gameFrameTime = performance.now();

function configureArena(mapId) {
  const map = MAPS.find(item => item.id === mapId) || MAPS[1];
  const scale = map.radius / 24;
  const palettes = {
    quarry: { sky: 0x171b1b, ground: 0x24251f, structure: 0x33352f, cover: 0x554b39, accent: 0xc07b43, vehicle: 0x554038 },
    district: { sky: 0x140a10, ground: 0x18232f, structure: 0x2a3742, cover: 0x3a3028, accent: 0xb45b36, vehicle: 0x5a2730 },
    redline: { sky: 0x211815, ground: 0x28211e, structure: 0x40342c, cover: 0x514034, accent: 0xd16b3f, vehicle: 0x694234 },
    outbreak: { sky: 0x121f1c, ground: 0x1d2825, structure: 0x2b3932, cover: 0x354337, accent: 0x8f9b57, vehicle: 0x38483d }
  };
  const colors = palettes[map.theme] || palettes.district;
  islandProps.visible = map.theme === 'outbreak';
  arena.scale.set(scale, 1, scale);
  arenaRadius = map.radius;
  scene.background.set(colors.sky);
  scene.fog.color.set(colors.sky);
  ground.material.color.set(colors.ground);
  wallMat.color.set(colors.structure);
  bldMat.color.set(colors.structure);
  coverMat.color.set(colors.cover);
  coverAccentMat.color.set(colors.accent);
  carMat.color.set(colors.vehicle);
  scene.fog.near = map.radius * 1.35;
  scene.fog.far = map.radius * 3.2;
  arena.updateMatrixWorld(true);
  walls.forEach(wall => wall.box.setFromObject(wall.mesh));
  cameraInitialized = false;
}

function updateCamera(dt) {
  const forwardX = Math.sin(player.rotation.y);
  const forwardZ = Math.cos(player.rotation.y);
  const rightX = Math.cos(player.rotation.y);
  const rightZ = -Math.sin(player.rotation.y);
  cameraFocus.set(
    player.position.x + forwardX * 4.1,
    player.position.y + 1.4 + Math.tan(aimPitch) * 4.1,
    player.position.z + forwardZ * 4.1
  );
  desiredCamera.set(
    player.position.x - forwardX * (aiming ? 4.7 : 6.2) + rightX * (aiming ? 1.35 : 1.15),
    player.position.y + (aiming ? 2.35 : 2.7),
    player.position.z - forwardZ * (aiming ? 4.7 : 6.2) + rightZ * (aiming ? 1.35 : 1.15)
  );
  camera.fov = THREE.MathUtils.damp(camera.fov, aiming ? 43 : 58, 9, dt);
  camera.updateProjectionMatrix();
  if (!cameraInitialized) {
    camera.position.copy(desiredCamera);
    cameraInitialized = true;
  } else {
    camera.position.lerp(desiredCamera, 1 - Math.exp(-10 * dt));
  }

  const fromFocus = new THREE.Vector3().subVectors(camera.position, cameraFocus);
  const distance = fromFocus.length();
  cameraRay.set(cameraFocus, fromFocus.normalize());
  cameraRay.far = distance;
  const hit = cameraRay.intersectObjects(cameraBlockers, false)[0];
  if (hit && hit.distance < distance) {
    camera.position.copy(cameraFocus).addScaledVector(fromFocus, Math.max(0.8, hit.distance - 0.35));
  }
  camera.lookAt(cameraFocus);
}
function updateLobbyPreview(dt) {
  if (!lobbyRig) return;
  lobbyIdle += dt;
  lobbyRig.group.rotation.y = Math.sin(lobbyIdle * 0.32) * 0.12;
  lobbyRig.head.rotation.x = Math.sin(lobbyIdle * 0.8) * 0.025;
  lobbyRig.leftArm.rotation.x = -0.22 + Math.sin(lobbyIdle * 1.2) * 0.025;
  lobbyRig.rightArm.rotation.x = -0.34 - Math.sin(lobbyIdle * 1.2) * 0.025;
  lobbyRig.leftLeg.rotation.x = Math.sin(lobbyIdle * 0.7) * 0.012;
  lobbyRig.rightLeg.rotation.x = -Math.sin(lobbyIdle * 0.7) * 0.012;
  lobbyPlatformRing.rotation.z += dt * 0.12;
  lobbyAccent.rotation.z -= dt * 0.08;
}

function clearEntities() {
  enemies.forEach(e => scene.remove(e.mesh)); enemies = [];
  bullets.forEach(b => scene.remove(b.mesh)); bullets = [];
  enemyBullets.forEach(b => scene.remove(b.mesh)); enemyBullets = [];
  effects.forEach(e => scene.remove(e.mesh)); effects = [];
  remotes.forEach(r => scene.remove(r.mesh)); remotes.clear();
}
function spawnEnemy() {
  const a = Math.random() * Math.PI * 2, r = arenaRadius * (0.68 + Math.random() * 0.16);
  const rig = createCharacter(enemyColors);
  const mesh = rig.group;
  mesh.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
  scene.add(mesh);
  enemies.push({ mesh, rig, hp: mode === 'royale' ? 70 : 45, speed: 2.4 + Math.random() * 1.4,
    cd: 0, attackCd: 0.7 + Math.random() * 1.2, walking: false, walkT: 0 });
}
function burst(pos, color, n = 6) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18),
      new THREE.MeshBasicMaterial({ color }));
    m.position.copy(pos); scene.add(m);
    effects.push({ mesh: m, life: 0.4, vx: (Math.random() - .5) * 8, vy: 4 + Math.random() * 5, vz: (Math.random() - .5) * 8 });
  }
}
function updateHud() {
  $('hp').textContent = Math.max(0, Math.round(hp));
  $('kills').textContent = kills;
  $('ammo').textContent = mag + ' / ' + reserve;
}
function blocked(x, z, radius = ACTOR_RADIUS) {
  return walls.some(({ box }) =>
    box.min.y < 2.2 && box.max.y > 0 &&
    x + radius > box.min.x && x - radius < box.max.x &&
    z + radius > box.min.z && z - radius < box.max.z
  );
}
function blockedInAir(x, z, y) {
  const radius = playerRig.collision.radius;
  const height = playerRig.collision.height;
  return walls.some(({ box }) =>
    y < box.max.y && y + height > box.min.y &&
    x + radius > box.min.x && x - radius < box.max.x &&
    z + radius > box.min.z && z - radius < box.max.z
  );
}
function landingSurface(x, z, fromY, toY) {
  let landingY = toY <= 0 && fromY >= 0 ? 0 : null;
  const radius = playerRig.collision.radius;
  for (const { box } of walls) {
    const overlaps = x + radius > box.min.x && x - radius < box.max.x &&
      z + radius > box.min.z && z - radius < box.max.z;
    if (overlaps && fromY >= box.max.y && toY <= box.max.y &&
        (landingY === null || box.max.y > landingY)) landingY = box.max.y;
  }
  return landingY;
}
function blockedByActors(x, z, except = null) {
  if (except && Math.hypot(x - player.position.x, z - player.position.z) <
      except.rig.collision.radius + playerRig.collision.radius) return true;
  return enemies.some(enemy => enemy.mesh !== except &&
    Math.hypot(x - enemy.mesh.position.x, z - enemy.mesh.position.z) <
      (except ? except.rig.collision.radius : playerRig.collision.radius) + enemy.rig.collision.radius);
}
function blockedBullet(from, to) {
  const delta = new THREE.Vector3().subVectors(to, from);
  const distance = delta.length();
  if (distance <= 0) return false;
  bulletRay.set(from, delta.normalize());
  bulletRay.far = distance;
  return bulletRay.intersectObjects(cameraBlockers, false).length > 0;
}
function segmentHitsCharacter(from, to, target, radius = ACTOR_RADIUS) {
  const dx = to.x - from.x, dz = to.z - from.z;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq ? THREE.MathUtils.clamp(((target.x - from.x) * dx + (target.z - from.z) * dz) / lengthSq, 0, 1) : 0;
  const x = from.x + dx * t, z = from.z + dz * t, y = from.y + (to.y - from.y) * t;
  const hitRadius = radius + 0.12;
  const horizontal = Math.hypot(x - target.x, z - target.z);
  return horizontal < hitRadius && Math.abs(y - (target.y + 1.05)) < 0.7;
}
function reload() { if (reloadT > 0 || reserve <= 0) return; reloadT = weapon.reload || 1.1; }

function shoot() {
  if (mag <= 0) { reload(); return; }
  mag--; fireCd = weapon.fireInterval || 0.16; updateHud();
  const pitch = aimPitch + recoilKick;
  const dir = new THREE.Vector3(Math.sin(player.rotation.y), Math.tan(pitch), Math.cos(player.rotation.y)).normalize();
  const spread = (weapon.spread || 0.02) * (aiming ? 0.38 : 1) + recoilKick * 0.22;
  dir.x += (Math.random() - 0.5) * spread;
  dir.y += (Math.random() - 0.5) * spread * 0.7;
  dir.z += (Math.random() - 0.5) * spread;
  dir.normalize();
  recoilKick = Math.min(0.14, recoilKick + (aiming ? 0.012 : 0.02));
  gunHolder.position.z -= 0.045;
  const m = new THREE.Mesh(bulletGeo, bulletMat);
  m.position.copy(player.position).add(new THREE.Vector3(0, 1.12, 0)).addScaledVector(dir, 1.0);
  scene.add(m);
  bullets.push({ mesh: m, dir, life: 1.4, speed: 34 });
  burst(m.position, COLORS.amber, 4);
  document.body.classList.add('weapon-firing');
  window.clearTimeout(window.__dzFireTimer);
  window.__dzFireTimer = window.setTimeout(() => document.body.classList.remove('weapon-firing'), 90);
  if (callbacks.onShot) callbacks.onShot({
    x: player.position.x, y: player.position.z,
    angle: Math.atan2(dir.x, dir.z), damage: weapon.damage || weapon.dmg || 25
  });
}

function endGame() {
  running = false;
  aiming = false;
  document.exitPointerLock?.();
  $('aimHint').classList.add('hidden');
  if (callbacks.onEnd) callbacks.onEnd({ kills, weapon: weapon.id, mode });
}

function createWarplane(team = []) {
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x8f2333, metalness: 0.48, roughness: 0.36 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x14191d, metalness: 0.38, roughness: 0.38 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x162c36, metalness: 0.36, roughness: 0.24, transparent: true, opacity: 0.82 });
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0x20282c, metalness: 0.5, roughness: 0.54 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x343b3e, metalness: 0.12, roughness: 0.78 });
  const plane = new THREE.Group();
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.22, 15.8, 24), bodyMat);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.position.z = -0.35;
  fuselage.castShadow = true;
  fuselage.receiveShadow = true;
  plane.add(fuselage);
  propBox(plane, 23, 0.3, 3.8, bodyMat, 0, 0, 0.25);
  propBox(plane, 6.4, 0.24, 1.8, bodyMat, 0, 0.12, -6.65);
  propBox(plane, 0.32, 2.25, 1.9, bodyMat, 0, 0.92, -6.75);
  propBox(plane, 0.2, 0.1, 13.2, stripeMat, 0, 0.95, -0.15);
  propBox(plane, 22.8, 0.05, 0.18, stripeMat, 0, 0.2, 0.25);
  propBox(plane, 6.7, 0.18, 12.6, cabinMat, 0, -1.02, -0.8);
  propBox(plane, 5.9, 0.1, 11.6, seatMat, 0, -0.91, -0.85);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.15, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), glass);
  canopy.scale.set(1.05, 1.2, 1.8);
  canopy.position.set(0, 0.72, 4.2);
  plane.add(canopy);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.8, 20), stripeMat);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = 8.25;
  plane.add(nose);
  propBox(plane, 6.7, 0.24, 1.55, bodyMat, 0, 0.04, -6.85);
  propBox(plane, 0.25, 1.75, 1.7, stripeMat, 0, 0.95, -6.88);
  propBox(plane, 21.8, 0.08, 0.12, stripeMat, 0, 0.19, 0.42);
  for (const side of [-1, 1]) {
    const navLight = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), new THREE.MeshStandardMaterial({
      color: side < 0 ? 0xff4655 : 0x3ddc97, emissive: side < 0 ? 0x851d26 : 0x126c42, emissiveIntensity: 0.85
    }));
    navLight.position.set(side * 11.25, 0.15, 0.32); plane.add(navLight);
    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.7, 2.1, 18), cabinMat);
    nacelle.rotation.x = Math.PI / 2; nacelle.position.set(side * 6.4, -0.18, 2.52); nacelle.castShadow = true; plane.add(nacelle);
    propBox(plane, 0.25, 0.18, 1.6, stripeMat, side * 6.4, -0.18, 2.5);
  }
  for (const x of [-1, 1]) {
    propBox(plane, 0.14, 2.05, 0.14, cabinMat, x * 3.15, -0.05, -6.3);
    for (const z of [-3.6, -1.2, 1.2, 3.6]) {
      const windowMesh = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.68, 0.9), glass);
      windowMesh.position.set(x * 1.08, 0.22, z);
      plane.add(windowMesh);
      propBox(plane, 0.14, 0.82, 0.11, cabinMat, x * 1.1, 0.22, z - 0.49);
      propBox(plane, 0.14, 0.82, 0.11, cabinMat, x * 1.1, 0.22, z + 0.49);
    }
  }
  for (const x of [-1.6, 1.6]) {
    for (const z of [-4.6, -1.7, 1.2]) {
      propBox(plane, 0.92, 0.72, 0.92, seatMat, x, -0.47, z);
      propBox(plane, 0.92, 0.12, 0.13, stripeMat, x, -0.1, z - 0.37);
    }
  }
  planePropellers = [];
  for (const x of [-6.4, 6.4]) {
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.7, 18),
      new THREE.MeshStandardMaterial({ color: 0xd7d9d7, metalness: 0.78, roughness: 0.28 }));
    hub.rotation.x = Math.PI / 2;
    hub.position.set(x, 0.12, 2.5);
    plane.add(hub);
    const propeller = new THREE.Group();
    propeller.position.set(x, 0.12, 2.93);
    for (let i = 0; i < 4; i++) {
      const blade = propBox(propeller, 0.3, 2.7, 0.14, stripeMat, 0, 0, 0);
      blade.rotation.z = i * Math.PI / 2;
    }
    plane.add(propeller);
    planePropellers.push(propeller);
  }
  const ramp = new THREE.Group();
  ramp.position.set(0, -0.82, -7.3);
  propBox(ramp, 5.6, 0.2, 3.8, bodyMat, 0, -0.1, -1.75);
  propBox(ramp, 5.5, 0.08, 0.14, stripeMat, 0, 0.02, -3.55);
  for (const side of [-1, 1]) {
    propBox(ramp, 0.12, 0.28, 3.8, stripeMat, side * 2.68, 0.04, -1.75);
    const rampLight = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.3), new THREE.MeshStandardMaterial({ color: 0xf5c542, emissive: 0x8c711d, emissiveIntensity: 0.55 }));
    rampLight.position.set(side * 2.62, 0.13, -0.12); ramp.add(rampLight);
  }
  for (let rib = 0; rib < 7; rib++) propBox(ramp, 5.1, 0.035, 0.07, cabinMat, 0, 0.015, -3.1 + rib * 0.43);
  plane.add(ramp);
  rampHinge = ramp;
  teamRigs = [];
  const poses = ['AGACHADO', 'SENTADO', 'EM GUARDA', 'JOELHO NO CHÃO'];
  const positions = [[-1.6, -4.4], [1.6, -4.4], [-1.6, -1.1], [1.6, -1.1]];
  for (let index = 0; index < 4; index++) {
    const member = team[index] || {};
    const colors = operatorColors(member.characterId || CHARACTERS[index % CHARACTERS.length].id);
    const rig = createCharacter(colors);
    const [x, z] = positions[index];
    rig.group.position.set(x, -0.87, z);
    rig.group.rotation.y = Math.PI;
    if (index === 0 || index === 3) {
      rig.group.position.y -= 0.18;
      rig.leftLeg.rotation.x = 0.65;
      rig.rightLeg.rotation.x = 0.65;
      rig.leftArm.rotation.x = -1.05;
      rig.rightArm.rotation.x = -1.15;
      rig.group.rotation.x = -0.12;
    } else if (index === 1) {
      rig.group.position.y -= 0.32;
      rig.leftLeg.rotation.x = -0.78;
      rig.rightLeg.rotation.x = -0.78;
      rig.leftArm.rotation.x = -0.28;
      rig.rightArm.rotation.x = -0.35;
    } else {
      rig.leftArm.rotation.x = -0.72;
      rig.rightArm.rotation.x = -0.84;
    }
    plane.add(rig.group);
    teamRigs.push({ rig, pose: poses[index], index });
  }
  const logo = document.createElement('canvas');
  logo.width = 512; logo.height = 128;
  const ctx = logo.getContext('2d');
  ctx.fillStyle = '#151a1e'; ctx.fillRect(0, 0, logo.width, logo.height);
  ctx.fillStyle = '#f5f2ee'; ctx.font = 'bold 54px Arial'; ctx.textAlign = 'center';
  ctx.fillText('DEADZONE', 256, 81);
  ctx.strokeStyle = '#ff4655'; ctx.lineWidth = 9; ctx.strokeRect(5, 5, 502, 118);
  const logoMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(logo), side: THREE.DoubleSide });
  for (const side of [-1, 1]) {
    const logoPlate = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), logoMat);
    logoPlate.rotation.y = side * Math.PI / 2;
    logoPlate.position.set(side * 1.17, 0.1, -0.5);
    plane.add(logoPlate);
  }
  return plane;
}

function createParachute() {
  const panelMats = [0x5a2531, 0xece8e1, 0x202a30, 0xff4655].map(color =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.64, metalness: 0.05, side: THREE.DoubleSide }));
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x171d20, metalness: 0.24, roughness: 0.58 });
  const lineMat = new THREE.LineBasicMaterial({ color: 0xe6e1d8 });
  const rig = new THREE.Group();
  const panelCount = 12;
  for (let i = 0; i < panelCount; i++) {
    const panel = new THREE.Mesh(new THREE.SphereGeometry(3, 5, 12, i * Math.PI * 2 / panelCount,
      Math.PI * 2 / panelCount + 0.008, 0, Math.PI / 2), panelMats[i % panelMats.length]);
    panel.scale.set(1, 0.62, 0.82); panel.position.y = 4.1; panel.castShadow = true; rig.add(panel);
  }
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 8), trimMat);
  crown.position.y = 5.91; crown.scale.set(1, 0.48, 0.82); rig.add(crown);
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    const x = Math.cos(angle) * 2.65, z = Math.sin(angle) * 2.15;
    const points = [new THREE.Vector3(x, 4.1 + Math.sqrt(Math.max(0, 9 - x * x)) * 0.62, z * 0.82),
      new THREE.Vector3(x * 0.12, 1.25, z * 0.08)];
      rig.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), lineMat));
  }
  for (const x of [-0.28, 0.28]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 0.08), trimMat);
    strap.position.set(x, 0.78, 0); strap.rotation.z = x * 0.18; rig.add(strap);
  }
  const chestHarness = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.1, 0.09), trimMat);
  chestHarness.position.set(0, 0.98, 0.08); rig.add(chestHarness);
  scene.add(rig);
  return rig;
}

function renderTeamIntro(team) {
  const cards = $('teamCards');
  cards.replaceChildren();
  team.slice(0, 4).forEach((member, index) => {
    const character = CHARACTERS.find(item => item.id === member.characterId) || CHARACTERS[index % CHARACTERS.length];
    const card = document.createElement('div');
    card.className = 'team-card';
    const name = document.createElement('b');
    name.textContent = member.name || `OPERADOR ${index + 1}`;
    const role = document.createElement('small');
    role.textContent = character.role.toUpperCase();
    const pose = document.createElement('em');
    pose.textContent = ['AGACHADO', 'SENTADO', 'EM GUARDA', 'JOELHO NO CHÃO'][index];
    card.append(name, role, pose);
    cards.appendChild(card);
  });
}

function beginRoyaleDrop(team = []) {
  clearRoyaleDrop();
  dropTeam = team.slice(0, 4);
  while (dropTeam.length < 4) {
    const index = dropTeam.length;
    dropTeam.push({ name: `OPERADOR ${index + 1}`, characterId: CHARACTERS[index % CHARACTERS.length].id });
  }
  renderTeamIntro(dropTeam);
  dropState = 'intro'; dropElapsed = 0; jumpHold = 0; fallSpeed = 0; spaceHeld = false;
  rampOpen = 0; jumpReady = false;
  $('dropTitle').innerHTML = 'SEGURE <kbd>SPACE</kbd> PARA SALTAR';
  $('dropStatus').textContent = 'SEGURE POR 3 SEGUNDOS';
  $('dropFill').style.width = '0%';
  transportPlane = createWarplane(dropTeam);
  transportPlane.position.set(0, 48, -arenaRadius - 16);
  scene.add(transportPlane);
  player.visible = false;
  cameraInitialized = false;
  show('royaleIntro'); show('teamIntro'); hide('dropPrompt'); hide('hud');
}

function clearRoyaleDrop() {
  if (transportPlane) scene.remove(transportPlane);
  if (parachute) scene.remove(parachute);
  transportPlane = null; planePropellers = []; rampHinge = null; teamRigs = [];
  parachute = null; dropTeam = [];
  dropState = 'inactive'; jumpHold = 0; spaceHeld = false;
  rampOpen = 0; jumpReady = false;
  hide('royaleIntro'); hide('teamIntro'); hide('dropPrompt');
  if (player) player.visible = true;
}

function updateRoyaleDrop(dt) {
  if (dropState === 'intro') {
    dropElapsed += dt;
    transportPlane.position.x = Math.sin(dropElapsed * 0.32) * 2.2;
    transportPlane.position.y = 48 + Math.sin(dropElapsed * 0.7) * 0.3;
    transportPlane.position.z += dt * 8;
    transportPlane.rotation.y = Math.sin(dropElapsed * 0.24) * 0.025;
    transportPlane.rotation.z = Math.sin(dropElapsed * 0.55) * 0.035;
    transportPlane.rotation.x = Math.sin(dropElapsed * 0.4) * 0.012;
    planePropellers.forEach(propeller => { propeller.rotation.z += dt * 36; });
    teamRigs.forEach(({ rig, index }) => {
      rig.head.rotation.x = Math.sin(dropElapsed * 1.1 + index) * 0.035;
      rig.leftArm.rotation.z += Math.sin(dropElapsed * 0.8 + index) * dt * 0.03;
    });
    camera.position.set(
      transportPlane.position.x + 19,
      transportPlane.position.y + 10,
      transportPlane.position.z - 17
    );
    camera.lookAt(transportPlane.position);
    if (dropElapsed >= 4.5) {
      dropState = 'awaiting';
      transportPlane.position.set(0, 48, 0);
      transportPlane.rotation.set(0, 0, 0);
      transportPlane.visible = true;
      player.position.set(0, 47.2, -4);
      player.rotation.y = Math.PI;
      player.visible = false;
      rampOpen = 0;
      jumpReady = false;
      dropElapsed = 0;
      camera.position.set(0, 49.1, -2.3);
      camera.lookAt(0, 48.4, -11);
      hide('royaleIntro'); hide('teamIntro'); hide('dropPrompt');
    }
  } else if (dropState === 'awaiting') {
    dropElapsed += dt;
    rampOpen = THREE.MathUtils.clamp(dropElapsed / 1.5, 0, 1);
    if (rampHinge) rampHinge.rotation.x = -1.05 * rampOpen;
    teamRigs.forEach(({ rig, index }) => {
      rig.head.rotation.x = Math.sin(dropElapsed * 1.4 + index) * 0.025;
      rig.group.rotation.y = Math.PI + Math.sin(dropElapsed * 0.6 + index) * 0.025;
    });
    if (rampOpen >= 1 && !jumpReady) {
      jumpReady = true;
      show('dropPrompt');
    }
    if (jumpReady && spaceHeld) jumpHold = Math.min(3, jumpHold + dt);
    else jumpHold = 0;
    $('dropFill').style.width = `${(jumpHold / 3) * 100}%`;
    $('dropStatus').textContent = jumpHold > 0 ? `${(3 - jumpHold).toFixed(1)} SEGUNDOS` : 'SEGURE POR 3 SEGUNDOS';
    camera.position.set(0, 49.1, -2.3);
    camera.lookAt(0, 48.4, -11);
    if (jumpHold >= 3) {
      dropState = 'falling'; fallSpeed = -1; previousDropY = 47.2;
      player.position.set(0, previousDropY, -8.7);
      player.rotation.y = Math.PI;
      player.visible = true;
      if (teamRigs[0]) teamRigs[0].rig.group.visible = false;
      hide('dropPrompt');
      cameraInitialized = false;
    }
  } else if (dropState === 'falling' || dropState === 'parachuting') {
    let forwardInput = 0, strafeInput = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) forwardInput += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) forwardInput -= 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) strafeInput -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) strafeInput += 1;
    let dx = Math.sin(player.rotation.y) * forwardInput + Math.cos(player.rotation.y) * strafeInput;
    let dz = Math.cos(player.rotation.y) * forwardInput - Math.sin(player.rotation.y) * strafeInput;
    const inputLength = Math.hypot(dx, dz);
    if (inputLength) { dx /= inputLength; dz /= inputLength; }
    const horizontalSpeed = dropState === 'parachuting' ? 7.2 : 5.4;
    const moveX = dx * horizontalSpeed * dt;
    const moveZ = dz * horizontalSpeed * dt;
    const nextY = player.position.y;
    const nextX = THREE.MathUtils.clamp(player.position.x + moveX, -arenaRadius + 1, arenaRadius - 1);
    const nextZ = THREE.MathUtils.clamp(player.position.z + moveZ, -arenaRadius + 1, arenaRadius - 1);
    if (!blockedInAir(nextX, player.position.z, nextY)) player.position.x = nextX;
    if (!blockedInAir(player.position.x, nextZ, nextY)) player.position.z = nextZ;
    if (dropState === 'falling') fallSpeed = Math.max(-28, fallSpeed - 18 * dt);
    else fallSpeed = Math.max(-6.2, fallSpeed - 2.2 * dt);
    const fromY = player.position.y;
    const toY = Math.max(0, fromY + fallSpeed * dt);
    const landedAt = landingSurface(player.position.x, player.position.z, fromY, toY);
    if (landedAt !== null) {
      player.position.y = landedAt;
      fallSpeed = 0;
    } else {
      player.position.y = toY;
    }
    if (dropState === 'falling' && player.position.y <= 25) {
      dropState = 'parachuting';
      fallSpeed = -5;
      parachute = createParachute();
      $('dropTitle').textContent = 'PARAQUEDAS ABERTO';
      $('dropStatus').textContent = 'DESCIDA CONTROLADA';
      $('dropFill').style.width = '100%';
      show('dropPrompt');
    }
    if (parachute) parachute.position.set(player.position.x, player.position.y, player.position.z);
    playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(playerRig.leftLeg.rotation.x, 0.72, 5, dt);
    playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(playerRig.rightLeg.rotation.x, 0.82, 5, dt);
    playerRig.leftArm.rotation.x = THREE.MathUtils.damp(playerRig.leftArm.rotation.x, -1.12, 5, dt);
    playerRig.rightArm.rotation.x = THREE.MathUtils.damp(playerRig.rightArm.rotation.x, -1.12, 5, dt);
    player.rotation.z = THREE.MathUtils.damp(player.rotation.z, -strafeInput * 0.16, 5, dt);
    player.rotation.x = THREE.MathUtils.damp(player.rotation.x, dropState === 'falling' ? -0.12 : 0, 4, dt);
    if (parachute) {
      parachute.rotation.z = THREE.MathUtils.damp(parachute.rotation.z, -strafeInput * 0.1, 4, dt);
      parachute.rotation.x = THREE.MathUtils.damp(parachute.rotation.x, forwardInput * 0.06, 4, dt);
    }
    updateCamera(dt);
    if (landedAt !== null) {
      if (transportPlane) scene.remove(transportPlane);
      if (parachute) scene.remove(parachute);
      transportPlane = null; planePropellers = []; rampHinge = null; teamRigs = [];
      parachute = null;
      dropState = 'active';
      hide('dropPrompt'); show('hud');
      cameraInitialized = false;
      updateAimHint();
    }
  }
}

function loop(now) {
  const dt = Math.min(.05, (now - gameFrameTime) / 1000);
  gameFrameTime = now;
  if (!running) {
    updateLobbyPreview(dt);
    renderer.render(lobbyScene, lobbyCamera);
    requestAnimationFrame(loop);
    return;
  }
  last = now;
  fpsFrames++; fpsTime += dt;
  if (fpsTime >= .5) { $('fps').textContent = Math.round(fpsFrames / fpsTime); fpsFrames = 0; fpsTime = 0; }
  if (paused) { renderer.render(scene, camera); requestAnimationFrame(loop); return; }
  if (mode === 'royale' && dropState !== 'active') {
    updateRoyaleDrop(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
    return;
  }

  const forwardX = Math.sin(player.rotation.y), forwardZ = Math.cos(player.rotation.y);
  const rightX = Math.cos(player.rotation.y), rightZ = -Math.sin(player.rotation.y);
  let forwardInput = 0, strafeInput = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) forwardInput += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) forwardInput -= 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) strafeInput -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) strafeInput += 1;
  let dx = forwardX * forwardInput + rightX * strafeInput;
  let dz = forwardZ * forwardInput + rightZ * strafeInput;
  const moving = dx !== 0 || dz !== 0;
  if (moving) {
    const len = Math.hypot(dx, dz);
    const speed = (sprint ? 8.2 : 5.4) * (aiming ? 0.62 : 1) * dt;
    dx /= len; dz /= len;
    const nx = player.position.x + dx * speed, nz = player.position.z + dz * speed;
    if (!blocked(nx, player.position.z) && !blockedByActors(nx, player.position.z)) {
      player.position.x = THREE.MathUtils.clamp(nx, -arenaRadius + 2, arenaRadius - 2);
    }
    if (!blocked(player.position.x, nz) && !blockedByActors(player.position.x, nz)) {
      player.position.z = THREE.MathUtils.clamp(nz, -arenaRadius + 2, arenaRadius - 2);
    }
  }
  ring.position.set(player.position.x, 0.06, player.position.z);

  const stride = moving ? (sprint ? 0.72 : 0.5) : 0.025;
  walkT += (moving ? (sprint ? 13 : 9) : 1.4) * dt;
  const sw = Math.sin(walkT) * stride;
  playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(playerRig.leftLeg.rotation.x, sw, 12, dt);
  playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(playerRig.rightLeg.rotation.x, -sw, 12, dt);
  playerRig.leftArm.rotation.x = THREE.MathUtils.damp(playerRig.leftArm.rotation.x, -0.3 - sw * 0.7, 10, dt);
  playerRig.rightArm.rotation.x = THREE.MathUtils.damp(playerRig.rightArm.rotation.x, -0.65 + sw * 0.25, 10, dt);
  player.rotation.z = THREE.MathUtils.damp(player.rotation.z, moving ? -strafeInput * 0.045 : 0, 7, dt);
  playerRig.head.rotation.x = THREE.MathUtils.damp(playerRig.head.rotation.x, Math.sin(walkT * 2) * (moving ? 0.025 : 0.008), 7, dt);

  if (fireCd > 0) fireCd -= dt;
  if (reloadT > 0) {
    reloadT -= dt;
    if (reloadT <= 0) { const t = Math.min(weapon.mag - mag, reserve); mag += t; reserve -= t; updateHud(); }
  }
  if ((keys.has('Mouse0') || mouseShotQueued) && fireCd <= 0 && reloadT <= 0) shoot();
  mouseShotQueued = false;

  spawnTimer -= dt;
  const cap = mode === 'royale' ? 16 : mode === 'squad' ? 12 : mode === 'duo' ? 8 : 6;
  if (spawnTimer <= 0) { spawnTimer = mode === 'royale' ? .6 : mode === 'squad' ? .85 : 1.1; if (enemies.length < cap) spawnEnemy(); }

  for (const b of bullets) {
    const previousPosition = b.mesh.position.clone();
    b.mesh.position.addScaledVector(b.dir, b.speed * dt); b.life -= dt;
    if (blockedBullet(previousPosition, b.mesh.position)) { b.life = 0; continue; }
    for (const e of enemies) {
      if (segmentHitsCharacter(previousPosition, b.mesh.position, e.mesh.position, e.rig.collision.radius)) {
        const headshot = b.mesh.position.y > e.mesh.position.y + 1.42;
        e.hp -= (weapon.damage || weapon.dmg || 25) * (headshot ? 1.65 : 1);
        hitFeedbackUntil = performance.now() + (headshot ? 210 : 130);
        $('aim').classList.toggle('critical-hit', headshot);
        b.life = 0; burst(b.mesh.position, headshot ? 0xffd166 : COLORS.accent, headshot ? 8 : 5);
        if (e.hp <= 0) { kills++; scene.remove(e.mesh); e.dead = true; burst(e.mesh.position, COLORS.accent, 10); updateHud(); }
        break;
      }
    }
  }
  bullets = bullets.filter(b => { if (b.life <= 0) { scene.remove(b.mesh); return false; } return true; });
  enemies = enemies.filter(e => !e.dead);

  for (const e of enemies) {
    const to = new THREE.Vector3().subVectors(player.position, e.mesh.position).setY(0);
    const distance = to.length();
    if (distance > 0.01) {
      const direction = to.clone().normalize();
      if (distance > 8.5) {
      const step = Math.min(distance - 7.8, e.speed * dt * (distance > 16 ? 1 : 0.55));
      const nx = e.mesh.position.x + direction.x * step;
      const nz = e.mesh.position.z + direction.z * step;
      if (!blocked(nx, nz) && !blockedByActors(nx, nz, e)) {
        e.mesh.position.x = nx; e.mesh.position.z = nz;
      } else {
        if (!blocked(nx, e.mesh.position.z) && !blockedByActors(nx, e.mesh.position.z, e)) e.mesh.position.x = nx;
        if (!blocked(e.mesh.position.x, nz) && !blockedByActors(e.mesh.position.x, nz, e)) e.mesh.position.z = nz;
      }
      }
      e.mesh.rotation.y = Math.atan2(to.x, to.z);
      e.walkT += 9 * dt;
      const es = Math.sin(e.walkT) * 0.5;
      e.rig.leftLeg.rotation.x = THREE.MathUtils.damp(e.rig.leftLeg.rotation.x, es, 10, dt);
      e.rig.rightLeg.rotation.x = THREE.MathUtils.damp(e.rig.rightLeg.rotation.x, -es, 10, dt);
      e.rig.leftArm.rotation.x = THREE.MathUtils.damp(e.rig.leftArm.rotation.x, -es * 0.6, 8, dt);
      e.rig.rightArm.rotation.x = THREE.MathUtils.damp(e.rig.rightArm.rotation.x, es * 0.6, 8, dt);
    }
    const range = Math.hypot(e.mesh.position.x - player.position.x, e.mesh.position.z - player.position.z);
    if (range < 22 && range > 1.05 && e.attackCd <= 0) {
      const origin = e.mesh.position.clone().add(new THREE.Vector3(0, 1.12, 0));
      const target = player.position.clone().add(new THREE.Vector3(0, 1.12, 0));
      if (!blockedBullet(origin, target)) {
        const dir = target.sub(origin).normalize();
        dir.x += (Math.random() - 0.5) * 0.1; dir.y += (Math.random() - 0.5) * 0.07; dir.z += (Math.random() - 0.5) * 0.1; dir.normalize();
        const shot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), new THREE.MeshBasicMaterial({ color: COLORS.accent }));
        shot.position.copy(origin); scene.add(shot);
        enemyBullets.push({ mesh: shot, dir, life: 1.6, speed: 19 });
        burst(origin, COLORS.accent, 2);
      }
      e.attackCd = 1.15 + Math.random() * 0.65;
    }
    if (e.attackCd > 0) e.attackCd -= dt;
    if (range < 1.05 && e.cd <= 0) {
      hp -= 12; e.cd = 0.7; updateHud(); burst(player.position, COLORS.accent, 6);
      damageFlashUntil = performance.now() + 160;
      if (hp <= 0) { endGame(); break; }
    }
    if (e.cd > 0) e.cd -= dt;
  }

  for (const b of enemyBullets) {
    const previousPosition = b.mesh.position.clone();
    b.mesh.position.addScaledVector(b.dir, b.speed * dt); b.life -= dt;
    if (blockedBullet(previousPosition, b.mesh.position)) { b.life = 0; continue; }
    if (segmentHitsCharacter(previousPosition, b.mesh.position, player.position, playerRig.collision.radius)) {
      hp = Math.max(0, hp - 8); updateHud(); burst(b.mesh.position, COLORS.accent, 6);
      damageFlashUntil = performance.now() + 180; b.life = 0;
      if (hp <= 0) endGame();
    }
  }
  enemyBullets = enemyBullets.filter(b => { if (b.life <= 0) { scene.remove(b.mesh); return false; } return true; });

  for (const fx of effects) {
    fx.life -= dt; fx.mesh.position.x += fx.vx * dt; fx.mesh.position.y += fx.vy * dt; fx.mesh.position.z += fx.vz * dt;
    fx.vy -= 18 * dt;
  }
  effects = effects.filter(fx => { if (fx.life <= 0) { scene.remove(fx.mesh); return false; } return true; });

  recoilKick = THREE.MathUtils.damp(recoilKick, 0, 5.5, dt);
  gunHolder.position.z = THREE.MathUtils.damp(gunHolder.position.z, aiming ? 0.38 : 0.48, 14, dt);
  document.body.classList.toggle('aim-down-sights', aiming);
  document.body.classList.toggle('damage-flash', performance.now() < damageFlashUntil);
  $('aim').classList.toggle('hit-confirm', performance.now() < hitFeedbackUntil);
  if (performance.now() >= hitFeedbackUntil) $('aim').classList.remove('critical-hit');
  updateCamera(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

// ---------- input ----------
addEventListener('keydown', e => {
  keys.add(e.code);
  if (e.code === 'Space' && dropState === 'awaiting' && jumpReady) {
    spaceHeld = true;
    e.preventDefault();
  }
  if (e.code === 'KeyR' && dropState === 'active') reload();
  if (e.code === 'Escape' && running) {
    window.DZ3D.togglePause();
    if (paused) document.exitPointerLock?.();
  }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') sprint = true;
});
addEventListener('keyup', e => {
  keys.delete(e.code);
  if (e.code === 'Space') spaceHeld = false;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') sprint = false;
});
function updateAimHint() {
  const active = running && !paused && dropState === 'active';
  $('aimHint').classList.toggle('hidden', !active || pointerLocked || mouseLookEnabled);
  document.body.classList.toggle('aiming', active && mouseLookEnabled);
}
renderer.domElement.addEventListener('click', e => {
  const canLook = dropState === 'active' || dropState === 'falling' || dropState === 'parachuting';
  if (!running || paused || !canLook) return;
  if (!pointerLocked) {
    mouseLookEnabled = true;
    lastMouseX = e.clientX; lastMouseY = e.clientY;
    renderer.domElement.requestPointerLock?.();
  }
  updateAimHint();
});
document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === renderer.domElement;
  if (!pointerLocked) mouseLookEnabled = false;
  updateAimHint();
});
addEventListener('mousemove', e => {
  const canLook = dropState === 'active' || dropState === 'falling' || dropState === 'parachuting';
  if (!mouseLookEnabled || !running || paused || !canLook) return;
  const movementX = pointerLocked ? e.movementX : e.clientX - lastMouseX;
  const movementY = pointerLocked ? e.movementY : e.clientY - lastMouseY;
  lastMouseX = e.clientX; lastMouseY = e.clientY;
  player.rotation.y -= movementX * 0.0025;
  aimPitch = THREE.MathUtils.clamp(aimPitch - movementY * 0.0016, -0.38, 0.28);
});
addEventListener('mousedown', e => {
  if (e.button === 0 && dropState === 'active' && !paused) {
    keys.add('Mouse0');
    mouseShotQueued = true;
  }
});
addEventListener('mousedown', e => { if (e.button === 2 && running && !paused && dropState === 'active') { aiming = true; e.preventDefault(); } });
addEventListener('mouseup', e => { if (e.button === 0) keys.delete('Mouse0'); if (e.button === 2) aiming = false; });
renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  lobbyCamera.aspect = innerWidth / innerHeight; lobbyCamera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------- public API ----------
window.DZ3D = {
  start(opts) {
    Object.assign(callbacks, { onShot: opts?.onShot, onEnd: opts?.onEnd });
    online = !!opts?.online;
    mode = opts?.mode || 'solo';
    setPlayerCharacter(opts?.characterId);
    configureArena(opts?.mapId);
    if (opts?.weapon) weapon = opts.weapon;
    setWeaponModel(weapon.kind || 'pistol', weapon.skin || 'default');
    mag = weapon.mag; reserve = weapon.mag * 5;
    clearEntities();
    clearRoyaleDrop();
    running = true; paused = false; sprint = false; aiming = false; recoilKick = 0; keys.clear(); mouseLookEnabled = false; mouseShotQueued = false;
    gunHolder.position.z = 0.48;
    document.exitPointerLock?.();
    hide('hud'); show('hud'); hide('pause'); hide('gameover');
    player.position.set(0, 0, -4);
    player.visible = true;
    player.rotation.set(0, 0, 0);
    aimPitch = 0;
    hp = 100; kills = 0; fireCd = 0; reloadT = 0; spawnTimer = 0;
    updateHud();
    if (mode === 'royale') beginRoyaleDrop(opts?.team || []);
    else { dropState = 'active'; updateAimHint(); }
    last = performance.now();
    gameFrameTime = last;
  },
  quit() {
    running = false; paused = false; aiming = false; clearEntities();
    clearRoyaleDrop();
    mouseLookEnabled = false; mouseShotQueued = false;
    document.exitPointerLock?.();
    $('aimHint').classList.add('hidden');
    hide('pause'); hide('gameover');
  },
  togglePause() {
    if (!running) return;
    paused = !paused;
    if (paused) aiming = false;
    $('pause').classList.toggle('hidden', !paused);
    if (paused) document.exitPointerLock?.();
    updateAimHint();
  },
  setLobbyCharacter,
  setWeapon(w) {
    weapon = w || weapon;
    setWeaponModel(weapon.kind || 'pistol', weapon.skin || 'default');
    mag = weapon.mag; reserve = weapon.mag * 5; updateHud();
  },
  state() {
    return {
      x: +player.position.x.toFixed(2), y: +player.position.z.toFixed(2),
      angle: +player.rotation.y.toFixed(2), weapon: weapon.id, characterId: currentCharacterId,
      firing: keys.has('Mouse0')
    };
  },
  remoteState(m) {
    if (!running) return;
    const id = m.from || m.id || 'remote';
    let r = remotes.get(id);
    if (!r) {
      const rig = createCharacter(m.characterId ? operatorColors(m.characterId) : remoteColors);
      const mesh = rig.group; scene.add(mesh);
      r = { mesh, rig }; remotes.set(id, r);
    }
    r.mesh.position.set(m.x || 0, 0, m.y || 0);
    r.mesh.rotation.y = m.angle || 0;
  },
  remoteShot(m) {
    if (!running) return;
    const dir = new THREE.Vector3(Math.sin(m.angle || 0), 0, Math.cos(m.angle || 0));
    const b = new THREE.Mesh(bulletGeo, bulletMat);
    b.position.set(m.x || 0, 1.2, m.y || 0); scene.add(b);
    bullets.push({ mesh: b, dir, life: 0.8, speed: 34 });
    burst(b.position, COLORS.accent, 4);
  }
};

function show(id) { $(id).classList.remove('hidden'); }
function hide(id) { $(id).classList.add('hidden'); }

renderer.render(lobbyScene, lobbyCamera);
requestAnimationFrame(loop);
