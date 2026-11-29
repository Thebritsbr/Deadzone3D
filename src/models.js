// 3D weapon models built from primitives — no external assets required.
import * as THREE from 'three';

const mat = (color, metalness = 0.35, roughness = 0.45) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness });

const SKINS = {
  default:          { body: 0x20282f, accent: 0xff4655, metal: 0x8b979f },
  amber_royal:      { body: 0x6b4a16, accent: 0xffc25c, metal: 0xd9a83c },
  rusty_tactical:   { body: 0x5a4032, accent: 0xa06a42, metal: 0x7a5a48 },
  neon_fury:        { body: 0x1b2a33, accent: 0x4dc9f0, metal: 0x2ea9d8 },
  crimson_fang:     { body: 0x8c1224, accent: 0xff4655, metal: 0x5c0c18 },
  neon_strike:      { body: 0x152b26, accent: 0x3ddc97, metal: 0x27a873 },
  golden_reaper:    { body: 0xd9a83c, accent: 0xfff0b0, metal: 0xb8860b }
};

function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
function cyl(r, h, material, x = 0, y = 0, z = 0, axis = 'z') {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 12), material);
  if (axis === 'z') m.rotation.x = Math.PI / 2;
  if (axis === 'x') m.rotation.z = Math.PI / 2;
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

// Returns a group scaled to sit in the player's right hand, pointing +Z.
export function createWeaponModel(kind = 'pistol', skin = 'default') {
  const s = SKINS[skin] || SKINS.default;
  const body = mat(s.body, 0.5, 0.35);
  const accent = mat(s.accent, 0.25, 0.4);
  const metal = mat(s.metal, 0.8, 0.25);
  const g = new THREE.Group();

  if (kind === 'pistol') {
    g.add(box(0.16, 0.18, 0.62, body, 0, 0, 0.16));
    g.add(box(0.14, 0.34, 0.16, metal, 0, -0.22, -0.02));
    g.add(box(0.18, 0.08, 0.18, accent, 0, 0.12, 0.04));
    g.add(cyl(0.045, 0.18, metal, 0, 0.01, 0.52));
  } else if (kind === 'rifle') {
    g.add(box(0.16, 0.18, 0.95, body, 0, 0, 0.05));
    g.add(box(0.12, 0.3, 0.18, metal, 0, -0.22, -0.18));
    g.add(box(0.13, 0.22, 0.3, body, 0, 0.02, -0.5));
    g.add(box(0.18, 0.06, 0.5, accent, 0, 0.12, -0.05));
    g.add(cyl(0.04, 0.34, metal, 0, 0.02, 0.66));
    g.add(box(0.05, 0.14, 0.1, metal, 0, 0.16, 0.3));
  } else if (kind === 'smg') {
    g.add(box(0.15, 0.17, 0.66, body, 0, 0, 0.08));
    g.add(box(0.09, 0.38, 0.09, metal, 0, -0.26, -0.04));
    g.add(box(0.12, 0.2, 0.24, body, 0, 0.02, -0.42));
    g.add(box(0.16, 0.05, 0.34, accent, 0, 0.11, -0.02));
    g.add(cyl(0.035, 0.2, metal, 0, 0.01, 0.5));
  } else if (kind === 'sniper') {
    g.add(box(0.14, 0.16, 1.22, body, 0, 0, 0.12));
    g.add(box(0.12, 0.28, 0.16, metal, 0, -0.2, -0.16));
    g.add(box(0.13, 0.2, 0.32, body, 0, 0.02, -0.62));
    g.add(cyl(0.055, 0.16, metal, 0, 0.16, 0.02, 'y'));
    g.add(box(0.1, 0.1, 0.46, accent, 0, 0.16, 0.36));
    g.add(cyl(0.035, 0.5, metal, 0, 0.01, 0.86));
  } else if (kind === 'shotgun') {
    g.add(box(0.18, 0.18, 1.0, body, 0, 0, 0.1));
    g.add(box(0.16, 0.16, 0.32, metal, 0, -0.03, 0.5));
    g.add(box(0.12, 0.26, 0.18, body, 0, -0.2, -0.22));
    g.add(box(0.2, 0.06, 0.5, accent, 0, 0.12, -0.08));
    g.add(cyl(0.05, 0.3, metal, 0, -0.03, 0.72));
  } else {
    g.add(box(0.16, 0.18, 0.7, body, 0, 0, 0.1));
    g.add(cyl(0.04, 0.24, metal, 0, 0.01, 0.56));
  }
  return g;
}

export function skinList() { return Object.keys(SKINS); }

// Humanoid character with animated limbs. Returns { group, leftLeg, rightLeg, leftArm, rightArm, head }.
export function createCharacter(colors = {}) {
  const bodyColor = colors.body ?? 0xece8e1;
  const accent = colors.accent ?? 0xff4655;
  const skin = colors.skin ?? 0xd8b89a;
  const g = new THREE.Group();
  const M = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.15 });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.0, 0.5), M(bodyColor));
  torso.position.y = 1.85; torso.castShadow = true; g.add(torso);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.87, 0.14, 0.52), M(accent));
  stripe.position.y = 1.95; g.add(stripe);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), M(skin));
  head.position.y = 2.62; head.castShadow = true; g.add(head);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M(bodyColor));
  helmet.position.y = 2.68; helmet.castShadow = true; g.add(helmet);
  const mkLimb = (w, h, d, color, x, y) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(color));
    mesh.position.y = -h / 2; mesh.castShadow = true;
    pivot.add(mesh); g.add(pivot);
    return pivot;
  };
  const leftArm = mkLimb(0.22, 0.85, 0.22, bodyColor, -0.56, 2.2);
  const rightArm = mkLimb(0.22, 0.85, 0.22, bodyColor, 0.56, 2.2);
  const leftLeg = mkLimb(0.26, 0.95, 0.26, 0x2a3540, -0.24, 1.35);
  const rightLeg = mkLimb(0.26, 0.95, 0.26, 0x2a3540, 0.24, 1.35);
  const bootsL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.42), M(0x141c24));
  bootsL.position.set(0, -0.92, 0.08); leftLeg.add(bootsL);
  const bootsR = bootsL.clone(); rightLeg.add(bootsR);
  return { group: g, leftLeg, rightLeg, leftArm, rightArm, head };
}
