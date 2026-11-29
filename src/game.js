// Deadzone3D — 3D top-down shooter engine (Three.js).
import * as THREE from 'three';
import { createWeaponModel, createCharacter } from './models.js';

const $ = id => document.getElementById(id);
const app = $('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0f1923);
scene.fog = new THREE.Fog(0x0f1923, 40, 85);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 200);
camera.position.set(0, 26, 20);
camera.lookAt(0, 0, 0);

scene.add(new THREE.HemisphereLight(0xbfd4e6, 0x1a222c, 1.15));
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(14, 28, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -32; sun.shadow.camera.right = 32;
sun.shadow.camera.top = 32; sun.shadow.camera.bottom = -32;
scene.add(sun);
const redLight = new THREE.PointLight(0xff4655, 1.3, 32);
redLight.position.set(-10, 6, -8);
scene.add(redLight);

const COLORS = { red: 0xff4655, ink: 0xece8e1, blue: 0x4dc9f0, amber: 0xf5c542 };
const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80),
  new THREE.MeshStandardMaterial({ color: 0x18232f, roughness: 0.95, metalness: 0.05 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const grid = new THREE.GridHelper(80, 40, 0x30404e, 0x23303c);
grid.material.opacity = 0.35; grid.material.transparent = true; grid.position.y = 0.02; scene.add(grid);

const wallMat = new THREE.MeshStandardMaterial({ color: 0x24313d, roughness: 0.8 });
const coverMat = new THREE.MeshStandardMaterial({ color: 0x3a2c26, roughness: 0.7 });
const walls = [];
function addWall(x, z, w, d, h = 3) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  m.position.set(x, h / 2, z); m.castShadow = true; m.receiveShadow = true;
  scene.add(m); walls.push({ mesh: m, box: new THREE.Box3().setFromObject(m) });
}
addWall(0, -24, 50, 2); addWall(0, 24, 50, 2); addWall(-24, 0, 2, 50); addWall(24, 0, 2, 50);
const bldMat = new THREE.MeshStandardMaterial({ color: 0x2a3742, roughness: 0.9 });
const carMat = new THREE.MeshStandardMaterial({ color: 0x5a2730, roughness: 0.6, metalness: 0.3 });
const crateMat = new THREE.MeshStandardMaterial({ color: 0x6b5334, roughness: 0.85 });
[[-12,-10,6,2],[10,-12,2,7],[-8,10,7,2],[13,9,3,6],[0,0,4,2]].forEach(([x,z,w,d]) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.6, d), coverMat);
  m.position.set(x, 0.8, z); m.castShadow = true; m.receiveShadow = true;
  scene.add(m); walls.push({ mesh: m, box: new THREE.Box3().setFromObject(m) });
});
// Buildings, wrecked cars and crates give the arena a Deadzone-map feel.
[[-17,-17,7,6,4],[17,-17,7,6,4],[-17,17,7,6,4],[17,17,7,6,4]].forEach(([x,z,w,d,h]) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bldMat);
  m.position.set(x, h / 2, z); m.castShadow = true; m.receiveShadow = true;
  scene.add(m); walls.push({ mesh: m, box: new THREE.Box3().setFromObject(m) });
});
[[-5,-15],[6,-8],[-14,4],[5,14],[15,2]].forEach(([x,z]) => {
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 4.2), carMat);
  body.position.set(x, 0.55, z); body.rotation.y = (x + z) * 0.2;
  body.castShadow = true; body.receiveShadow = true;
  scene.add(body); walls.push({ mesh: body, box: new THREE.Box3().setFromObject(body) });
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.7, 2.0), bldMat);
  cabin.position.set(x, 1.25, z); cabin.rotation.y = body.rotation.y;
  cabin.castShadow = true; scene.add(cabin);
});
[[3,-5],[-7,-4],[9,6],[-3,8]].forEach(([x,z]) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 1.4), crateMat);
  m.position.set(x, 0.7, z); m.castShadow = true; m.receiveShadow = true;
  scene.add(m); walls.push({ mesh: m, box: new THREE.Box3().setFromObject(m) });
});

const playerRig = createCharacter({ body: COLORS.ink, accent: COLORS.red, skin: 0xd8b89a });
const player = playerRig.group;
scene.add(player);
const gunHolder = new THREE.Group();
gunHolder.position.set(0.78, 1.75, 0.55);
player.add(gunHolder);
let gunModel = null;
function setWeaponModel(kind, skin) {
  if (gunModel) gunHolder.remove(gunModel);
  gunModel = createWeaponModel(kind || 'pistol', skin || 'default');
  gunHolder.add(gunModel);
}
setWeaponModel('pistol', 'default');
const ring = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.25, 32),
  new THREE.MeshBasicMaterial({ color: COLORS.blue, side: THREE.DoubleSide, transparent: true, opacity: 0.8 }));
ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; scene.add(ring);

const enemyColors = { body: COLORS.red, accent: 0x7a101c, skin: 0xb98c72 };
const remoteColors = { body: COLORS.blue, accent: 0x2a8fb5, skin: 0xd8b89a };
const bulletGeo = new THREE.SphereGeometry(0.22, 8, 8);
const bulletMat = new THREE.MeshBasicMaterial({ color: COLORS.amber });

let enemies = [], bullets = [], effects = [], remotes = new Map();
let running = false, paused = false, online = false, mode = 'solo', last = 0;
let hp = 100, kills = 0, mag = 12, reserve = 60, fireCd = 0, reloadT = 0, sprint = false;
let spawnTimer = 0, fpsFrames = 0, fpsTime = 0, walkT = 0;
let weapon = { id: 'glock', name: 'GLOCK', dmg: 25, mag: 12 };
let callbacks = { onShot: null, onEnd: null };
const keys = new Set();
const mouse = new THREE.Vector2();
const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const aimPoint = new THREE.Vector3();

function clearEntities() {
  enemies.forEach(e => scene.remove(e.mesh)); enemies = [];
  bullets.forEach(b => scene.remove(b.mesh)); bullets = [];
  effects.forEach(e => scene.remove(e.mesh)); effects = [];
  remotes.forEach(r => scene.remove(r.mesh)); remotes.clear();
}
function spawnEnemy() {
  const a = Math.random() * Math.PI * 2, r = 17 + Math.random() * 4;
  const rig = createCharacter(enemyColors);
  const mesh = rig.group;
  mesh.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
  scene.add(mesh);
  enemies.push({ mesh, rig, hp: mode === 'royale' ? 70 : 45, speed: 2.4 + Math.random() * 1.4, cd: 0, walking: false, walkT: 0 });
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
function blocked(x, z) { return walls.some(w => w.box.containsPoint(new THREE.Vector3(x, 1, z))); }
function reload() { if (reloadT > 0 || reserve <= 0) return; reloadT = weapon.reload || 1.1; }

function shoot() {
  if (mag <= 0) { reload(); return; }
  mag--; fireCd = weapon.fireInterval || 0.16; updateHud();
  const dir = new THREE.Vector3().subVectors(aimPoint, player.position).setY(0).normalize();
  const spread = weapon.spread || 0.02;
  dir.x += (Math.random() - 0.5) * spread;
  dir.z += (Math.random() - 0.5) * spread;
  dir.normalize();
  const m = new THREE.Mesh(bulletGeo, bulletMat);
  m.position.copy(player.position).addScaledVector(dir, 1.4).setY(1.2);
  scene.add(m);
  bullets.push({ mesh: m, dir, life: 1.4, speed: 34 });
  burst(m.position, COLORS.amber, 4);
  if (callbacks.onShot) callbacks.onShot({
    x: player.position.x, y: player.position.z,
    angle: Math.atan2(dir.x, dir.z), damage: weapon.damage || weapon.dmg || 25
  });
}

function endGame() {
  running = false;
  if (callbacks.onEnd) callbacks.onEnd({ kills, weapon: weapon.id, mode });
}

function loop(now) {
  if (!running) return;
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  fpsFrames++; fpsTime += dt;
  if (fpsTime >= .5) { $('fps').textContent = Math.round(fpsFrames / fpsTime); fpsFrames = 0; fpsTime = 0; }
  if (paused) { renderer.render(scene, camera); requestAnimationFrame(loop); return; }

  const speed = (sprint ? 9 : 6) * dt;
  let dx = 0, dz = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) dz -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) dz += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
  if (dx || dz) {
    const len = Math.hypot(dx, dz);
    const nx = player.position.x + dx / len * speed, nz = player.position.z + dz / len * speed;
    if (!blocked(nx, player.position.z)) player.position.x = THREE.MathUtils.clamp(nx, -22, 22);
    if (!blocked(player.position.x, nz)) player.position.z = THREE.MathUtils.clamp(nz, -22, 22);
  }
  raycaster.setFromCamera(mouse, camera);
  raycaster.ray.intersectPlane(groundPlane, aimPoint);
  const dir = new THREE.Vector3().subVectors(aimPoint, player.position).setY(0);
  if (dir.lengthSq() > 0.001) player.rotation.y = Math.atan2(dir.x, dir.z);
  ring.position.set(player.position.x, 0.06, player.position.z);

  walkT += (dx || dz ? 10 : 3) * dt;
  const sw = Math.sin(walkT) * (dx || dz ? 0.55 : 0.04);
  playerRig.leftLeg.rotation.x = sw;
  playerRig.rightLeg.rotation.x = -sw;
  playerRig.leftArm.rotation.x = -sw * 0.6;
  playerRig.rightArm.rotation.x = sw * 0.6;

  if (fireCd > 0) fireCd -= dt;
  if (reloadT > 0) {
    reloadT -= dt;
    if (reloadT <= 0) { const t = Math.min(weapon.mag - mag, reserve); mag += t; reserve -= t; updateHud(); }
  }
  if (keys.has('Mouse0') && fireCd <= 0 && reloadT <= 0) shoot();

  spawnTimer -= dt;
  const cap = mode === 'royale' ? 16 : mode === 'duo' ? 6 : 9;
  if (spawnTimer <= 0) { spawnTimer = mode === 'royale' ? .6 : 1.1; if (enemies.length < cap) spawnEnemy(); }

  for (const b of bullets) {
    b.mesh.position.addScaledVector(b.dir, b.speed * dt); b.life -= dt;
    for (const e of enemies) {
      if (Math.hypot(b.mesh.position.x - e.mesh.position.x, b.mesh.position.z - e.mesh.position.z) < 1.3) {
        e.hp -= weapon.damage || weapon.dmg || 25; b.life = 0; burst(b.mesh.position, COLORS.red, 5);
        if (e.hp <= 0) { kills++; scene.remove(e.mesh); e.dead = true; burst(e.mesh.position, COLORS.red, 10); updateHud(); }
        break;
      }
    }
  }
  bullets = bullets.filter(b => { if (b.life <= 0) { scene.remove(b.mesh); return false; } return true; });
  enemies = enemies.filter(e => !e.dead);

  for (const e of enemies) {
    const to = new THREE.Vector3().subVectors(player.position, e.mesh.position).setY(0);
    if (to.lengthSq() > 0.01) {
      const step = Math.min(to.length(), e.speed * dt);
      const nx = e.mesh.position.x + to.normalize().x * step;
      const nz = e.mesh.position.z + to.normalize().z * step;
      if (!blocked(nx, e.mesh.position.z)) e.mesh.position.x = nx;
      if (!blocked(e.mesh.position.x, nz)) e.mesh.position.z = nz;
      e.mesh.rotation.y = Math.atan2(to.x, to.z);
      e.walkT += 9 * dt;
      const es = Math.sin(e.walkT) * 0.5;
      e.rig.leftLeg.rotation.x = es;
      e.rig.rightLeg.rotation.x = -es;
      e.rig.leftArm.rotation.x = -es * 0.6;
      e.rig.rightArm.rotation.x = es * 0.6;
    }
    if (Math.hypot(e.mesh.position.x - player.position.x, e.mesh.position.z - player.position.z) < 1.6 && e.cd <= 0) {
      hp -= 12; e.cd = 0.7; updateHud(); burst(player.position, COLORS.red, 6);
      if (hp <= 0) { endGame(); break; }
    }
    if (e.cd > 0) e.cd -= dt;
  }

  for (const fx of effects) {
    fx.life -= dt; fx.mesh.position.x += fx.vx * dt; fx.mesh.position.y += fx.vy * dt; fx.mesh.position.z += fx.vz * dt;
    fx.vy -= 18 * dt;
  }
  effects = effects.filter(fx => { if (fx.life <= 0) { scene.remove(fx.mesh); return false; } return true; });

  camera.position.set(player.position.x, 26, player.position.z + 20);
  camera.lookAt(player.position.x, 0, player.position.z);
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

// ---------- input ----------
addEventListener('keydown', e => {
  keys.add(e.code);
  if (e.code === 'KeyR') reload();
  if (e.code === 'Escape' && running) window.DZ3D.togglePause();
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') sprint = true;
});
addEventListener('keyup', e => {
  keys.delete(e.code);
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') sprint = false;
});
addEventListener('mousemove', e => {
  mouse.x = (e.clientX / innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / innerHeight) * 2 + 1;
});
addEventListener('mousedown', e => { if (e.button === 0) keys.add('Mouse0'); });
addEventListener('mouseup', e => { if (e.button === 0) keys.delete('Mouse0'); });
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------- public API ----------
window.DZ3D = {
  start(opts) {
    Object.assign(callbacks, { onShot: opts?.onShot, onEnd: opts?.onEnd });
    online = !!opts?.online;
    mode = opts?.mode || 'solo';
    if (opts?.weapon) weapon = opts.weapon;
    setWeaponModel(weapon.kind || 'pistol', weapon.skin || 'default');
    mag = weapon.mag; reserve = weapon.mag * 5;
    clearEntities();
    running = true; paused = false;
    hide('hud'); show('hud'); hide('pause'); hide('gameover');
    player.position.set(0, 0, 0);
    hp = 100; kills = 0; fireCd = 0; reloadT = 0; spawnTimer = 0;
    updateHud();
    last = performance.now();
    requestAnimationFrame(loop);
  },
  quit() {
    running = false; paused = false; clearEntities();
    hide('pause'); hide('gameover');
  },
  togglePause() {
    if (!running) return;
    paused = !paused;
    $('pause').classList.toggle('hidden', !paused);
  },
  setWeapon(w) {
    weapon = w || weapon;
    setWeaponModel(weapon.kind || 'pistol', weapon.skin || 'default');
    mag = weapon.mag; reserve = weapon.mag * 5; updateHud();
  },
  state() {
    return {
      x: +player.position.x.toFixed(2), y: +player.position.z.toFixed(2),
      angle: +player.rotation.y.toFixed(2), weapon: weapon.id,
      firing: keys.has('Mouse0')
    };
  },
  remoteState(m) {
    if (!running) return;
    const id = m.from || m.id || 'remote';
    let r = remotes.get(id);
    if (!r) {
      const rig = createCharacter(remoteColors);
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
    burst(b.position, COLORS.red, 4);
  }
};

function show(id) { $(id).classList.remove('hidden'); }
function hide(id) { $(id).classList.add('hidden'); }

renderer.render(scene, camera);
