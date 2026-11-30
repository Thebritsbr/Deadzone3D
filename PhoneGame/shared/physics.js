import { NEUTRAL_INPUT } from './weapons.js';

export const STEP = 1 / 60;
export const SHAPE = {radius:0.34, stand:1.74, crouch:1.11, eye:1.58, lowEye:0.99};
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));
export const direction = (yaw, pitch) => ({
  x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch),
});

export function sanitizeInput(data) {
  if (!data || typeof data !== 'object') return NEUTRAL_INPUT;
  const bounded = (value, min, max) => Number.isFinite(value) ? clamp(value,min,max) : 0;
  return {
    x: bounded(data.x,-1,1), z: bounded(data.z,-1,1), yaw: wrapAngle(bounded(data.yaw,-1e6,1e6)),
    pitch: bounded(data.pitch,-1.48,1.48), aim:data.aim === true, fire:data.fire === true,
    press:data.press === true, jump:data.jump === true, crouch:data.crouch === true,
    sprint:data.sprint === true, reload:data.reload === true, use:data.use === true,
    slot: data.slot === 0 || data.slot === 1 ? data.slot : null,
    seq: Number.isSafeInteger(data.seq) && data.seq > 0 ? data.seq : 0,
  };
}

export const bodyHeight = p => p.crouching ? SHAPE.crouch : SHAPE.stand;
export const eyeHeight = p => p.crouching ? SHAPE.lowEye : SHAPE.eye;
export function bodyAt([x,z,yaw], y = 0) {
  return {x,y,z,yaw,pitch:0,vx:0,vy:0,vz:0,grounded:true,crouching:false,jumpHeld:false,walking:false,sprinting:false};
}

function overlaps(b,x,z,margin = SHAPE.radius) {
  return x + margin > b.minX && x - margin < b.maxX && z + margin > b.minZ && z - margin < b.maxZ;
}
const hitsVertically = (b,y,h) => y + h > b.b + 0.015 && y < b.top - 0.012;
function slide(p, world, axis, delta, h) {
  const x = p.x + (axis === 'x' ? delta : 0);
  const z = p.z + (axis === 'z' ? delta : 0);
  let stepTo = p.y;
  for (const solid of world.solids) {
    if (!overlaps(solid,x,z) || !hitsVertically(solid,p.y,h)) continue;
    if (p.grounded && solid.top <= p.y + 0.27) {
      stepTo = Math.max(stepTo, solid.top);
      continue;
    }
    p[axis === 'x' ? 'vx' : 'vz'] = 0;
    return;
  }
  if (stepTo > p.y && world.solids.some(b => overlaps(b,x,z) && hitsVertically(b,stepTo,h))) return;
  p.x = x;
  p.z = z;
  p.y = stepTo;
}

export function move(p, input, world, dt = STEP) {
  p.yaw = input.yaw;
  p.pitch = input.pitch;
  p.crouching = input.crouch || (p.crouching && world.solids.some(b => overlaps(b,p.x,p.z) && hitsVertically(b,p.y,SHAPE.stand)));
  const h = bodyHeight(p);
  const length = Math.max(1,Math.hypot(input.x,input.z));
  const s = Math.sin(p.yaw);
  const c = Math.cos(p.yaw);
  p.sprinting = input.sprint && !p.crouching && !input.aim && !input.fire && input.z > 0.05;
  const speed = p.crouching ? 2.2 : input.aim ? 3.15 : p.sprinting ? 7.7 : 5.35;
  const smooth = 1 - Math.exp(-dt * (p.grounded ? 22 : 9));
  p.vx += ((input.x*c - input.z*s)*speed/length - p.vx) * smooth;
  p.vz += ((-input.x*s - input.z*c)*speed/length - p.vz) * smooth;
  if (input.jump && !p.jumpHeld && p.grounded && !p.crouching) {
    p.vy = 6.05;
    p.grounded = false;
  }
  p.jumpHeld = input.jump;
  slide(p,world,'x',p.vx*dt,h);
  slide(p,world,'z',p.vz*dt,h);
  p.vy -= 17.4*dt;
  let nextY = p.y + p.vy*dt;
  p.grounded = false;
  if (p.vy <= 0) {
    let floor = 0;
    for (const b of world.solids) {
      if (p.y >= b.top - 0.016 && nextY <= b.top && overlaps(b,p.x,p.z)) floor = Math.max(floor,b.top);
    }
    if (nextY <= floor) {
      nextY = floor;
      p.vy = 0;
      p.grounded = true;
    }
  } else {
    for (const b of world.solids) {
      if (p.y + h <= b.b + 0.012 && nextY + h >= b.b && overlaps(b,p.x,p.z)) {
        nextY = Math.min(nextY,b.b - h - 0.015);
        p.vy = 0;
      }
    }
  }
  p.y = nextY;
  p.walking = Math.hypot(p.vx,p.vz) > 0.55;
  return p;
}

export function rayBox(origin, dir, box, maxDistance) {
  let near = 0;
  let far = maxDistance;
  for (const [axis, min, max] of [['x',box.minX,box.maxX],['y',box.b,box.top],['z',box.minZ,box.maxZ]]) {
    const pos = origin[axis];
    const v = dir[axis];
    if (Math.abs(v) < 1e-8) {
      if (pos < min || pos > max) return Infinity;
      continue;
    }
    let a = (min - pos) / v;
    let b = (max - pos) / v;
    if (a > b) [a,b] = [b,a];
    near = Math.max(near,a);
    far = Math.min(far,b);
    if (near > far) return Infinity;
  }
  return near;
}

function raySphere(origin, dir, x, y, z, radius, limit) {
  const ox = origin.x - x, oy = origin.y - y, oz = origin.z - z;
  const along = ox * dir.x + oy * dir.y + oz * dir.z;
  const c = ox*ox + oy*oy + oz*oz - radius*radius;
  const discr = along*along - c;
  if (c <= 0) return 0;
  if (along >= 0 || discr < 0) return Infinity;
  const distance = -along - Math.sqrt(discr);
  return distance <= limit ? distance : Infinity;
}

export function rayTarget(origin, dir, target, limit) {
  if (target.target) {
    const center = target.y + 1.47;
    const upper = raySphere(origin,dir,target.x,center+0.16,target.z,0.17,limit);
    const chest = raySphere(origin,dir,target.x,center-0.11,target.z,0.31,limit);
    return upper < chest ? {distance:upper, head:true} : {distance:chest,head:false};
  }
  const h = bodyHeight(target);
  const head = raySphere(origin,dir,target.x,target.y + h - 0.155,target.z,0.15,limit);
  const base = {minX:target.x - 0.25, maxX:target.x + 0.25, minZ:target.z - 0.22,maxZ:target.z + 0.22,
    b:target.y+h*0.43,top:target.y+h-0.265};
  const torso = rayBox(origin,dir,base,limit);
  const legs = rayBox(origin,dir,{...base,b:target.y,top:target.y+h*0.45,minX:target.x-0.19,maxX:target.x+0.19},limit);
  const body = Math.min(torso,legs);
  return head < body ? {distance:head,head:true} : {distance:body,head:false};
}

export function coverDistance(world, origin, dir, limit) {
  let closest = limit;
  for (const b of world.solids) closest = Math.min(closest,rayBox(origin,dir,b,closest));
  if (dir.y < -0.001) closest = Math.min(closest, -origin.y / dir.y);
  return closest;
}
