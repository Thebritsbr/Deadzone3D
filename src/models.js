import * as THREE from 'three';

const SKINS = {
  default:        { body: 0x39464d, accent: 0x4dc9f0, metal: 0xb6c4ca },
  amber_royal:    { body: 0x6b4a16, accent: 0xffc25c, metal: 0xe1b84e },
  rusty_tactical: { body: 0x5a4032, accent: 0xa06a42, metal: 0x9a755a },
  neon_fury:      { body: 0x14242b, accent: 0x4dc9f0, metal: 0x45b9dd },
  crimson_fang:   { body: 0x54101b, accent: 0xff4655, metal: 0xd33849 },
  neon_strike:    { body: 0x142b25, accent: 0x3ddc97, metal: 0x35b87d },
  golden_reaper:  { body: 0x5b4518, accent: 0xffe296, metal: 0xe0b83f }
};

function material(color, metalness = 0.35, roughness = 0.45) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function cylinder(radius, length, mat, x = 0, y = 0, z = 0, axis = 'z') {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 16), mat);
  if (axis === 'z') mesh.rotation.x = Math.PI / 2;
  if (axis === 'x') mesh.rotation.z = Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function addGunSight(group, metal, dark, z) {
  group.add(box(0.06, 0.09, 0.08, metal, 0, 0.19, z));
  group.add(box(0.045, 0.13, 0.05, dark, 0, 0.22, z));
}

export function createWeaponModel(kind = 'pistol', skin = 'default') {
  const colors = SKINS[skin] || SKINS.default;
  const body = material(colors.body, 0.48, 0.38);
  const accent = material(colors.accent, 0.35, 0.34);
  const metal = material(colors.metal, 0.82, 0.24);
  const dark = material(0x11171b, 0.18, 0.72);
  const grip = material(0x25292a, 0.08, 0.82);
  const group = new THREE.Group();

  if (kind === 'pistol') {
    group.add(box(0.2, 0.2, 0.72, body, 0, 0.02, 0.12));
    group.add(box(0.2, 0.09, 0.57, metal, 0, 0.15, 0.15));
    group.add(box(0.17, 0.34, 0.2, grip, 0, -0.22, -0.07));
    group.add(box(0.12, 0.035, 0.18, accent, 0, 0.205, 0.31));
    group.add(cylinder(0.055, 0.27, metal, 0, 0.03, 0.57));
    group.add(box(0.08, 0.1, 0.18, dark, 0, -0.04, -0.04));
    group.add(box(0.035, 0.09, 0.035, metal, 0.11, 0.03, 0.12));
    addGunSight(group, metal, dark, 0.32);
  } else if (kind === 'rifle') {
    group.add(box(0.2, 0.22, 0.72, body, 0, 0.02, 0.04));
    group.add(box(0.16, 0.16, 0.52, grip, 0, 0.01, -0.54));
    group.add(box(0.14, 0.29, 0.2, dark, 0, -0.24, -0.13));
    group.add(box(0.16, 0.36, 0.24, body, 0, -0.28, 0.08));
    group.add(box(0.18, 0.16, 0.56, body, 0, 0.01, 0.57));
    group.add(box(0.21, 0.055, 0.66, accent, 0, 0.15, 0.25));
    group.add(cylinder(0.045, 0.62, metal, 0, 0.02, 1.15));
    group.add(cylinder(0.085, 0.12, dark, 0, 0.02, 1.46));
    group.add(box(0.055, 0.08, 0.42, metal, 0, 0.15, 0.68));
    addGunSight(group, metal, dark, 0.0);
    addGunSight(group, metal, dark, 0.87);
  } else if (kind === 'smg') {
    group.add(box(0.19, 0.2, 0.69, body, 0, 0.02, 0.06));
    group.add(box(0.15, 0.18, 0.31, grip, 0, 0.02, -0.41));
    group.add(box(0.12, 0.34, 0.16, dark, 0, -0.25, -0.08));
    group.add(box(0.13, 0.4, 0.19, body, 0, -0.26, 0.12));
    group.add(box(0.2, 0.06, 0.43, accent, 0, 0.145, 0.12));
    group.add(box(0.17, 0.13, 0.27, metal, 0, 0.01, 0.55));
    group.add(cylinder(0.04, 0.34, metal, 0, 0.02, 0.84));
    group.add(cylinder(0.07, 0.1, dark, 0, 0.02, 1.04));
    addGunSight(group, metal, dark, 0.02);
    addGunSight(group, metal, dark, 0.56);
  } else if (kind === 'sniper') {
    group.add(box(0.18, 0.18, 0.86, body, 0, 0.02, 0.05));
    group.add(box(0.16, 0.17, 0.56, grip, 0, 0.01, -0.61));
    group.add(box(0.13, 0.3, 0.18, dark, 0, -0.22, -0.17));
    group.add(box(0.14, 0.27, 0.25, body, 0, -0.2, -0.08));
    group.add(box(0.2, 0.13, 0.58, body, 0, 0.01, 0.63));
    group.add(box(0.22, 0.055, 0.58, accent, 0, 0.13, 0.53));
    group.add(cylinder(0.045, 0.92, metal, 0, 0.02, 1.35));
    group.add(cylinder(0.075, 0.14, dark, 0, 0.02, 1.85));
    group.add(cylinder(0.09, 0.34, dark, 0, 0.22, 0.23, 'y'));
    group.add(cylinder(0.11, 0.07, metal, 0, 0.22, 0.23, 'y'));
    group.add(box(0.07, 0.1, 0.16, metal, 0, 0.15, 0.23));
    addGunSight(group, metal, dark, 0.1);
    addGunSight(group, metal, dark, 0.95);
  } else {
    group.add(box(0.19, 0.2, 0.78, body, 0, 0.02, 0.08));
    group.add(box(0.16, 0.19, 0.42, grip, 0, 0.01, -0.48));
    group.add(box(0.14, 0.31, 0.22, dark, 0, -0.23, -0.14));
    group.add(box(0.22, 0.14, 0.42, metal, 0, -0.05, 0.62));
    group.add(box(0.2, 0.06, 0.5, accent, 0, 0.14, 0.14));
    group.add(cylinder(0.055, 0.35, metal, 0, -0.05, 1.0));
    group.add(cylinder(0.075, 0.12, dark, 0, -0.05, 1.22));
    addGunSight(group, metal, dark, 0.04);
  }

  return group;
}

export function skinList() {
  return Object.keys(SKINS);
}

export function createCharacter(colors = {}) {
  const bodyColor = colors.body ?? 0x858b79;
  const accent = colors.accent ?? 0xff4655;
  const skinColor = colors.skin ?? colors.skinColor ?? 0xd8b89a;
  const feminineFrame = colors.gender === 'Feminino' || colors.gender === 'female';
  const torsoWidth = feminineFrame ? 0.74 : 0.82;
  const armorColor = 0x263137;
  const fabricColor = 0x303a3e;
  const group = new THREE.Group();
  const materials = new Map();
  const M = (color, metalness = 0.08, roughness = 0.72) => {
    if (!materials.has(color)) materials.set(color, material(color, metalness, roughness));
    return materials.get(color);
  };
  const addBox = (w, h, d, color, x, y, z, metalness, roughness) => {
    const mesh = box(w, h, d, M(color, metalness, roughness), x, y, z);
    group.add(mesh);
    return mesh;
  };
  const addSphere = (radius, color, x, y, z, scale, metalness = 0.08, roughness = 0.72) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 12), M(color, metalness, roughness));
    mesh.position.set(x, y, z);
    mesh.scale.set(scale[0], scale[1], scale[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  addBox(torsoWidth, 0.98, 0.48, bodyColor, 0, 1.84, 0, 0.04, 0.8);
  addBox(0.7, 0.68, 0.18, 0x28333a, 0, 1.88, 0.31);
  addBox(0.55, 0.48, 0.105, armorColor, 0, 1.9, 0.43, 0.28, 0.54);
  addBox(0.39, 0.27, 0.045, bodyColor, 0, 1.94, 0.503, 0.12, 0.66);
  addBox(0.55, 0.12, 0.08, accent, 0, 2.08, 0.415, 0.18, 0.52);
  addBox(feminineFrame ? 0.82 : 0.76, 0.14, 0.54, 0x202a30, 0, 1.38, 0, 0.12, 0.62);
  for (const side of [-1, 1]) {
    const strap = addBox(0.075, 0.68, 0.08, 0x1a2328, side * 0.2, 1.91, 0.404, 0.08, 0.78);
    strap.rotation.z = side * -0.12;
    addBox(0.18, 0.2, 0.14, fabricColor, side * 0.25, 1.51, 0.39);
    addBox(0.12, 0.16, 0.1, armorColor, side * 0.25, 1.52, 0.47, 0.22, 0.55);
    addBox(0.11, 0.13, 0.1, 0x202a30, side * 0.17, 1.14, 0.29);
  }
  addBox(0.62, 0.1, 0.58, 0x202a30, 0, 1.39, 0, 0.14, 0.58);
  addBox(0.2, 0.12, 0.08, accent, 0, 1.39, 0.31, 0.16, 0.48);
  addBox(0.28, 0.46, 0.22, 0x202a30, 0, 1.87, -0.39, 0.12, 0.72);
  addBox(0.34, 0.36, 0.16, bodyColor, 0, 1.91, -0.52, 0.08, 0.82);
  addBox(0.1, 0.34, 0.1, accent, 0, 1.92, -0.62, 0.24, 0.48);
  addBox(0.16, 0.13, 0.08, 0xd3a951, 0, 1.38, 0.3, 0.7, 0.28);
  for (const x of [-0.23, 0, 0.23]) {
    addBox(0.16, 0.19, 0.12, 0x39464b, x, 1.68, 0.405);
    addBox(0.12, 0.035, 0.025, accent, x, 1.76, 0.47, 0.18, 0.48);
  }
  addBox(0.27, 0.54, 0.22, 0x303a3e, 0, 1.85, -0.31);
  addBox(0.27, 0.15, 0.25, 0x202a30, 0, 1.56, -0.31);

  const head = new THREE.Group();
  head.position.set(0, 2.53, 0.02);
  group.add(head);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.285, 18, 14), M(skinColor));
  face.scale.set(0.92, 1.08, 0.92);
  face.position.y = 0.03;
  face.castShadow = true;
  head.add(face);
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.33, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    M(bodyColor, 0.12, 0.62)
  );
  helmet.position.y = 0.11;
  helmet.castShadow = true;
  head.add(helmet);
  const helmetBand = box(0.62, 0.07, 0.3, M(0x202a30), 0, 0.13, 0.015);
  head.add(helmetBand);
  const helmetPlate = box(0.24, 0.08, 0.09, M(accent, 0.18, 0.52), 0, 0.34, -0.01);
  head.add(helmetPlate);
  if (feminineFrame) {
    const braid = box(0.16, 0.46, 0.16, M(0x202a30), 0.22, -0.22, -0.12);
    braid.rotation.x = -0.18;
    head.add(braid);
  }
  const visor = box(0.59, 0.075, 0.22, M(0x202a30), 0, 0.115, 0.17);
  visor.castShadow = true;
  head.add(visor);
  for (const x of [-0.1, 0.1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), M(0x22201d));
    eye.position.set(x, 0.015, 0.255);
    eye.scale.set(1, 0.8, 0.55);
    head.add(eye);
  }
  const mask = box(0.31, 0.15, 0.075, M(0x39464b), 0, -0.105, 0.255);
  head.add(mask);
  const headset = cylinder(0.09, 0.1, M(0x202a30), 0, 0.035, 0, 'x');
  headset.position.x = 0.29;
  head.add(headset);
  const mic = box(0.055, 0.055, 0.32, M(0x202a30), 0.2, -0.09, 0.2);
  mic.rotation.y = -0.24;
  head.add(mic);
  const headsetOther = headset.clone();
  headsetOther.position.x = -0.29;
  head.add(headsetOther);

  const mkLimb = (w, h, d, color, x, y) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    const limb = box(w, h, d, M(color), 0, -h / 2, 0);
    pivot.add(limb);
    group.add(pivot);
    return pivot;
  };
  const shoulderWidth = feminineFrame ? 0.49 : 0.54;
  const leftArm = mkLimb(0.23, 0.82, 0.24, bodyColor, -shoulderWidth, 2.18);
  const rightArm = mkLimb(0.23, 0.82, 0.24, bodyColor, shoulderWidth, 2.18);
  leftArm.rotation.z = -0.12;
  rightArm.rotation.z = 0.24;
  for (const [pivot, side] of [[leftArm, -1], [rightArm, 1]]) {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), M(0x303a3e));
    shoulder.position.set(side * 0.025, -0.04, 0);
    shoulder.scale.set(1.2, 0.72, 1.18);
    shoulder.castShadow = true;
    pivot.add(shoulder);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), M(0x202a30));
    glove.position.set(side * 0.015, -0.76, 0.035);
    glove.scale.set(0.88, 0.8, 1);
    glove.castShadow = true;
    pivot.add(glove);
    const forearmGuard = box(0.25, 0.24, 0.28, M(armorColor, 0.16, 0.64), 0, -0.48, 0.025);
    pivot.add(forearmGuard);
    const cuff = box(0.25, 0.08, 0.25, M(accent, 0.12, 0.66), 0, -0.62, 0.02);
    pivot.add(cuff);
  }

  const leftLeg = mkLimb(0.29, 0.95, 0.29, 0x394047, -0.235, 1.33);
  const rightLeg = mkLimb(0.29, 0.95, 0.29, 0x394047, 0.235, 1.33);
  for (const leg of [leftLeg, rightLeg]) {
    const thighPanel = box(0.25, 0.34, 0.09, M(fabricColor), 0, -0.23, 0.16);
    leg.add(thighPanel);
    const knee = box(0.25, 0.24, 0.1, M(0x202a30), 0, -0.56, 0.17);
    leg.add(knee);
    const kneePlate = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), M(armorColor, 0.18, 0.62));
    kneePlate.position.set(0, -0.56, 0.225);
    kneePlate.scale.set(1, 0.72, 0.42);
    leg.add(kneePlate);
    const shinGuard = box(0.22, 0.32, 0.1, M(bodyColor), 0, -0.84, 0.17);
    leg.add(shinGuard);
    const boot = box(0.34, 0.34, 0.46, M(0x171d20, 0.12, 0.78), 0, -1.14, 0.09);
    leg.add(boot);
    const bootCap = box(0.29, 0.12, 0.17, M(armorColor, 0.22, 0.5), 0, -1.15, 0.29);
    leg.add(bootCap);
    const sole = box(0.35, 0.055, 0.47, M(0x0d1113), 0, -1.29, 0.09);
    leg.add(sole);
  }

  group.scale.setScalar(0.66);
  const collision = { radius: 0.36, height: 2.0 };
  group.userData.collision = collision;
  return { group, leftLeg, rightLeg, leftArm, rightArm, head, collision };
}
