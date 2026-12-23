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

  // Shared high-contrast hardware details keep each weapon readable in the hand.
  const railLength = kind === 'pistol' ? 0.38 : kind === 'sniper' ? 0.9 : 0.72;
  group.add(box(0.075, 0.045, railLength, dark, 0, 0.19, kind === 'pistol' ? 0.15 : 0.35));
  for (let i = 0; i < (kind === 'pistol' ? 3 : 7); i++) {
    const z = (kind === 'pistol' ? -0.02 : -0.04) + i * (kind === 'pistol' ? 0.11 : 0.14);
    group.add(box(0.11, 0.035, 0.045, metal, 0, 0.215, z));
  }
  const magDepth = kind === 'pistol' ? 0.18 : kind === 'sniper' ? 0.28 : 0.3;
  const mag = box(kind === 'pistol' ? 0.13 : 0.18, kind === 'pistol' ? 0.25 : 0.36, magDepth, grip,
    0, kind === 'pistol' ? -0.3 : -0.31, kind === 'pistol' ? -0.08 : -0.12, 0.06, 0.8);
  mag.rotation.x = -0.08;
  group.add(mag);
  for (const side of [-1, 1]) {
    const rail = box(0.035, 0.1, kind === 'pistol' ? 0.24 : 0.46, metal,
      side * (kind === 'pistol' ? 0.105 : 0.115), 0.02, kind === 'pistol' ? 0.31 : 0.42, 0.65, 0.34);
    group.add(rail);
  }
  if (kind === 'rifle' || kind === 'sniper') {
    const stock = box(0.16, 0.19, kind === 'sniper' ? 0.48 : 0.4, grip, 0, 0.025, -0.83);
    stock.rotation.x = -0.04;
    group.add(stock);
    group.add(box(0.18, 0.055, 0.14, accent, 0, 0.09, -0.95, 0.18, 0.48));
  } else if (kind === 'smg') {
    group.add(box(0.12, 0.18, 0.28, grip, 0, -0.18, -0.67));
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
  const support = /support|suporte|medic/i.test(colors.role || '');
  const assault = /assault|assalto/i.test(colors.role || '');
  const armorColor = 0x26343b;
  const fabricColor = 0x303c42;
  const group = new THREE.Group();
  const materials = new Map();
  const M = (color, metalness = 0.08, roughness = 0.72) => {
    if (!materials.has(color)) materials.set(color, material(color, metalness, roughness));
    return materials.get(color);
  };
  const addBox = (w, h, d, color, x, y, z, metalness = 0.08, roughness = 0.72) => {
    const mesh = box(w, h, d, M(color, metalness, roughness), x, y, z);
    group.add(mesh);
    return mesh;
  };
  const addSphere = (radius, color, x, y, z, scale = [1, 1, 1], metalness = 0.08, roughness = 0.72) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 20, 14), M(color, metalness, roughness));
    mesh.position.set(x, y, z);
    mesh.scale.set(scale[0], scale[1], scale[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const capsule = (parent, radius, length, color, position, scale = [1, 1, 1], metalness = 0.05, roughness = 0.78) => {
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 5, 14), M(color, metalness, roughness));
    mesh.position.set(...position); mesh.scale.set(...scale); mesh.castShadow = true; mesh.receiveShadow = true;
    parent.add(mesh); return mesh;
  };
  const childBox = (parent, w, h, d, color, x, y, z, metalness = 0.08, roughness = 0.72) => {
    const mesh = box(w, h, d, M(color, metalness, roughness), x, y, z);
    parent.add(mesh); return mesh;
  };

  // Smooth, layered hero armor replaces the old uniform block silhouette.
  capsule(group, feminineFrame ? 0.34 : 0.37, 0.66, bodyColor, [0, 1.78, 0], [1.12, 1, 0.76]);
  capsule(group, 0.31, 0.52, armorColor, [0, 1.82, 0.245], [1.04, 1, 0.52], 0.2, 0.5);
  addSphere(0.38, bodyColor, 0, 1.93, 0.385, [0.82, 0.63, 0.2], 0.12, 0.58);
  addSphere(0.25, accent, 0, 2.13, 0.39, [1.25, 0.24, 0.22], 0.22, 0.38);
  addBox(0.14, 0.45, 0.07, 0x11191e, -0.14, 1.88, 0.53, 0.1, 0.6).rotation.z = -0.24;
  addBox(0.14, 0.45, 0.07, 0x11191e, 0.14, 1.88, 0.53, 0.1, 0.6).rotation.z = 0.24;
  addSphere(0.13, 0xf2c45c, 0, 1.88, 0.59, [1, 1, 0.28], 0.68, 0.3);
  addBox(0.72, 0.1, 0.11, 0x172126, 0, 1.39, 0.31, 0.24, 0.55);
  addBox(0.22, 0.13, 0.05, accent, 0, 1.39, 0.38, 0.18, 0.46);

  // Distinct shoulder shells and a compact field pack make the operators readable at range.
  for (const side of [-1, 1]) {
    addSphere(0.23, assault ? accent : armorColor, side * 0.48, 2.18, 0.02, [1.22, 0.9, 1.02], 0.16, 0.5);
    addBox(0.09, 0.42, 0.06, accent, side * 0.49, 2.17, 0.2, 0.14, 0.5).rotation.z = side * -0.1;
    addBox(0.19, 0.2, 0.12, fabricColor, side * 0.26, 1.52, 0.32, 0.04, 0.8);
    addBox(0.16, 0.1, 0.1, 0x11191e, side * 0.26, 1.52, 0.395, 0.08, 0.68);
  }
  addBox(0.5, 0.54, 0.25, 0x1b272c, 0, 1.92, -0.35, 0.1, 0.8);
  addBox(0.38, 0.34, 0.14, bodyColor, 0, 1.94, -0.52, 0.08, 0.7);
  addBox(0.09, 0.31, 0.045, accent, 0, 1.94, -0.6, 0.2, 0.4);
  addBox(0.13, 0.21, 0.1, support ? 0x3ddc97 : 0xf2c45c, 0.22, 1.72, 0.42, 0.18, 0.48);

  const head = new THREE.Group();
  head.position.set(0, 2.52, 0.015);
  group.add(head);
  const headSkin = new THREE.Mesh(new THREE.SphereGeometry(0.285, 24, 18), M(skinColor, 0.02, 0.8));
  headSkin.scale.set(0.86, 1.08, 0.88); headSkin.position.y = 0.015; headSkin.castShadow = true; head.add(headSkin);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), M(bodyColor, 0.16, 0.52));
  helmet.position.y = 0.11; helmet.castShadow = true; head.add(helmet);
  const helmetLip = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.045, 8, 28, Math.PI), M(0x182329, 0.36, 0.4));
  helmetLip.rotation.z = Math.PI; helmetLip.position.set(0, 0.045, 0.07); head.add(helmetLip);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 12, 0, Math.PI * 2, 0.7, 0.48), M(0x10252d, 0.58, 0.23));
  visor.scale.set(1, 0.42, 0.78); visor.position.set(0, 0.1, 0.14); visor.castShadow = true; head.add(visor);
  const visorGlow = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.035, 0.025), M(accent, 0.2, 0.32));
  visorGlow.position.set(0, 0.105, 0.345); head.add(visorGlow);
  const faceMask = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 10), M(armorColor, 0.1, 0.58));
  faceMask.scale.set(1.12, 0.56, 0.65); faceMask.position.set(0, -0.115, 0.18); head.add(faceMask);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 16), M(0x182329, 0.24, 0.54));
    ear.rotation.z = Math.PI / 2; ear.position.set(side * 0.28, 0.01, 0); head.add(ear);
    const earLight = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), M(accent, 0.18, 0.3));
    earLight.position.set(side * 0.335, 0.01, 0); head.add(earLight);
  }
  if (feminineFrame) {
    for (let i = 0; i < 3; i++) {
      const braid = capsule(head, 0.055, 0.24, 0x182329, [0.19 + i * 0.055, -0.18 - i * 0.08, -0.13], [1, 1, 1]);
      braid.rotation.x = -0.18;
    }
  }

  const mkLimb = (x, y, length, radius, color, front = 0) => {
    const pivot = new THREE.Group(); pivot.position.set(x, y, 0); group.add(pivot);
    capsule(pivot, radius, length * 0.58, color, [0, -length * 0.28, 0], [1, 1, 0.88]);
    capsule(pivot, radius * 0.86, length * 0.4, fabricColor, [0, -length * 0.69, front], [1.05, 1, 0.94]);
    return pivot;
  };
  const shoulder = feminineFrame ? 0.48 : 0.53;
  const leftArm = mkLimb(-shoulder, 2.15, 0.86, 0.16, bodyColor, 0.03);
  const rightArm = mkLimb(shoulder, 2.15, 0.86, 0.16, bodyColor, 0.03);
  leftArm.rotation.z = -0.12; rightArm.rotation.z = 0.22;
  for (const [pivot, side] of [[leftArm, -1], [rightArm, 1]]) {
    capsule(pivot, 0.115, 0.11, armorColor, [side * 0.015, -0.38, 0.06], [1.04, 0.82, 0.86], 0.18, 0.5);
    childBox(pivot, 0.27, 0.18, 0.23, accent, side * -0.01, -0.47, 0.12, 0.16, 0.48).rotation.z = side * -0.08;
    capsule(pivot, 0.13, 0.14, 0x11191e, [0, -0.77, 0.09], [1, 1, 1], 0.06, 0.72);
  }

  const leftLeg = mkLimb(-0.23, 1.34, 0.94, 0.18, 0x37434a, 0.02);
  const rightLeg = mkLimb(0.23, 1.34, 0.94, 0.18, 0x37434a, 0.02);
  for (const [leg, side] of [[leftLeg, -1], [rightLeg, 1]]) {
    childBox(leg, 0.22, 0.32, 0.12, fabricColor, 0, -0.25, 0.14, 0.02, 0.84);
    capsule(leg, 0.16, 0.12, armorColor, [0, -0.55, 0.19], [1.05, 0.8, 0.55], 0.18, 0.54);
    childBox(leg, 0.12, 0.24, 0.09, accent, side * 0.11, -0.77, 0.12, 0.12, 0.5);
    capsule(leg, 0.16, 0.12, 0x171e22, [0, -1.08, 0.12], [1.2, 0.72, 1.6], 0.12, 0.66);
    childBox(leg, 0.34, 0.075, 0.43, 0x0e1418, 0, -1.17, 0.13, 0.05, 0.84);
  }

  if (support) {
    addBox(0.15, 0.48, 0.08, 0xe7ece9, -0.32, 1.96, 0.48, 0.04, 0.56);
    addBox(0.34, 0.15, 0.08, 0xe7ece9, -0.32, 1.96, 0.48, 0.04, 0.56);
  }

  group.scale.setScalar(0.66);
  const collision = { radius: 0.36, height: 2.0 };
  group.userData.collision = collision;
  return { group, leftLeg, rightLeg, leftArm, rightArm, head, collision };
}
