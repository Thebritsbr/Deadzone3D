const catalog = {
  arena: {
    id: 'arena', name: 'Arena Industrial', subtitle: 'Galpão de carga', size: [62, 82],
    ambience: 47, sky: 0x95a2a6, fog: [34, 107], ground: 'floor', style: 'indoor',
    spawns: [[0, 32, 0], [0, -32, Math.PI], [-7, 32, 0], [7, -32, Math.PI]],
    targets: [[-16, -14], [-8, 12], [0, 13], [8, 12], [19, -9]],
    supplies: [[-18, -13], [18, 13], [16, -8], [-17, 11], [1, 22], [-1, -22]],
  },
  base: {
    id: 'base', name: 'Base Fantasma', subtitle: 'Depósito militar', size: [102, 112],
    ambience: 39, sky: 0xa4a286, fog: [50, 134], ground: 'earth', style: 'base',
    spawns: [[5, 47, 0], [-5, -47, Math.PI], [-8, 47, 0], [8, -47, Math.PI]],
    targets: [[-16, 8], [12, -12], [0, -25], [27, 1], [-29, -6]],
    supplies: [[-30, 13], [25, -7], [0, 18], [15, 27], [-11, -28], [-26, -4]],
  },
  valley: {
    id: 'valley', name: 'Vale da Morte', subtitle: 'Travessia da serra', size: [144, 152],
    ambience: 53, sky: 0x819582, fog: [48, 168], ground: 'moss', style: 'valley',
    spawns: [[-5, 65, 0], [5, -65, Math.PI], [-12, 65, 0], [12, -65, Math.PI]],
    targets: [[-20, 8], [20, -9], [5, -43], [38, -13], [-35, -19]],
    supplies: [[-26, 21], [24, -22], [-6, 16], [3, -17], [35, 26], [-39, -23]],
  },
  district: {
    id: 'district', name: 'Distrito Zero', subtitle: 'Bairro evacuado', size: [152, 156],
    ambience: 33, sky: 0xa19088, fog: [63, 178], ground: 'asphalt', style: 'city',
    spawns: [[0, 66, 0], [0, -66, Math.PI], [-10, 64, 0], [10, -64, Math.PI]],
    targets: [[5, -17], [-8, 23], [0, -49], [27, -1], [-25, 14]],
    supplies: [[-47, -40], [-47, 40], [47, -40], [47, 40], [-52, 0], [52, 0], [-13, 30], [13, -30], [3, 0], [-11, -2]],
  },
};
export const MAPS = catalog;
export const MAP_ORDER = ['arena', 'base', 'valley', 'district'];

function layoutFor(map) {
  const solids = [];
  const props = [];
  const [width, depth] = map.size;
  const add = (kind, x, z, w, d, h, b = 0, label = '') => solids.push({
    kind, x, z, w, d, h, b, label, minX: x - w / 2, maxX: x + w / 2,
    minZ: z - d / 2, maxZ: z + d / 2, top: b + h,
  });
  const prop = (kind, x, z, yaw = 0, scale = 1) => props.push({kind, x, z, yaw, scale});
  const pair = (kind, x, z, w, d, h, b = 0) => {
    add(kind, x, z, w, d, h, b);
    add(kind, -x, -z, w, d, h, b);
  };
  const stairs = (x, z, count, direction = 1, width = 3.2) => {
    for (let n = 1; n <= count; n++) {
      add('step', x, z + n * 0.7 * direction, width, 0.7, n * 0.245);
    }
  };
  const hall = (x, z, w, d, h, roof = true) => {
    add('facade', x - w / 2, z, 0.52, d, h);
    add('facade', x + w / 2, z, 0.52, d, h);
    for (const sign of [-1, 1]) {
      add('facade', x - (w + 4.2) / 4, z + sign * d / 2, (w - 4.2) / 2, 0.55, h);
      add('facade', x + (w + 4.2) / 4, z + sign * d / 2, (w - 4.2) / 2, 0.55, h);
      add('lintel', x, z + sign * d / 2, 4.2, 0.55, h - 3.05, 3.05);
    }
    if (roof) add('deck', x, z, w + 0.7, d + 0.7, 0.25, h);
  };

  const edge = map.style === 'indoor' ? 'wall' : 'perimeter';
  const wallHeight = map.style === 'indoor' ? 9.2 : 3.3;
  for (const sign of [-1, 1]) {
    add(edge, sign * width / 2, 0, 0.65, depth + 0.6, wallHeight);
    add(edge, 0, sign * depth / 2, width, 0.65, wallHeight);
  }

  if (map.id === 'arena') {
    pair('container-red', -10.9, -3.7, 5.2, 12.8, 3.5);
    pair('container-blue', -21.4, 14, 4.3, 12.6, 3.1);
    pair('container-steel', 16, 23, 9.7, 3.9, 3.3);
    pair('crate', -8.3, 22, 2.7, 2.4, 1.9);
    pair('crate', 4.5, -8.7, 2.8, 2.8, 1.42);
    pair('crate', -20, -18, 2.6, 2.3, 2.35);
    pair('crate', 24, 5, 2.2, 3.2, 1.45);
    pair('tank', 24, -22, 3.5, 3.5, 4.1);
    add('crate', 0, 0, 4.3, 3.6, 1.2);
    add('crate', 0, 0, 2.9, 2.7, 1.12, 1.2);
    for (const sign of [-1, 1]) {
      add('deck', sign * 26.7, 0, 7.7, 11.6, 0.22, 2.72);
      stairs(sign * 26.7, sign * 13.35, 11, -sign, 3.25);
      add('rail', sign * 22.85, 0, 0.12, 10.9, 0.87, 2.94);
      for (const z of [-33, -21, -9, 3, 15, 27, 37]) {
        add('pillar', sign * 29.7, z, 0.83, 0.95, 9.4);
      }
      prop('forklift', sign * 20, sign * 30.4, sign * 1.1);
      prop('pipework', sign * 28.6, sign * 15, sign * Math.PI / 2);
      prop('barrels', sign * 13.1, sign * 19, sign);
      prop('barrels', sign * 19, -sign * 21, sign * 1.4);
    }
  }

  if (map.id === 'base') {
    for (const sign of [-1, 1]) {
      hall(sign * 25, sign * 21, 19, 20, 4.9);
      hall(sign * 34, -sign * 27, 11, 13, 3.7);
      add('deck', sign * 15, -sign * 31, 6, 6.5, 0.24, 3.68);
      stairs(sign * 15, -sign * 44.7, 15, sign, 3.4);
      for (const n of [-1, 1]) add('pillar', sign * 15 + n * 2.7, -sign * 32.7, 0.3, 0.3, 3.7);
      prop('barrels', sign * 28, sign * 3, 0.6);
      prop('antenna', sign * 38, sign * 10, 0);
      prop('forklift', sign * 20, sign * 32, sign * -1.6);
    }
    pair('container-blue', 13, 2, 4, 13, 3.15);
    pair('container-red', 32, 10, 12, 4, 3.15);
    pair('crate', -6, 27, 3.4, 3, 1.7);
    pair('tank', -3, 10, 5.1, 5.1, 3.7);
    pair('barrier', -26, 5, 5.8, 1.2, 0.86);
    pair('barrier', 15, 38, 6.8, 1.2, 0.86);
  }

  if (map.id === 'valley') {
    for (const sign of [-1, 1]) {
      hall(sign * 16, sign * 52, 12, 11, 3.15);
      hall(sign * 40, -sign * 21, 9, 13, 3.65);
      add('deck', sign * 10, sign * 15, 7.5, 21.5, 0.25, 2.2);
      stairs(sign * 10, sign * 32.75, 9, -sign, 4.4);
      stairs(sign * 10, -sign * 2.75, 9, sign, 4.4);
      add('rail', sign * 13.7, sign * 15, 0.12, 21, 0.8, 2.45);
      for (const z of [-58, -45, -29, -11, 1, 13, 33, 47, 58]) {
        add('rock', sign * (39 + Math.abs(Math.sin(z)) * 19), z, 8.5, 7.2, 3.8 + Math.abs(z % 3));
        prop('forest', sign * (16 + Math.abs(Math.sin(z * 2)) * 23), z + 2, z, 1.1);
        prop('forest', sign * (55 + Math.abs(Math.sin(z * 6)) * 10), z - 1, -z, 1.65);
      }
    }
    pair('rock', 12, 40, 6.1, 4.5, 3.1);
    pair('rock', -14, 14, 8.6, 5.5, 4.4);
    pair('barricade', 3.5, 2.8, 3, 1.3, 1.1);
    pair('barricade', 20.5, 30.4, 3.8, 1.6, 1.2);
  }

  if (map.id === 'district') {
    for (const sign of [-1, 1]) {
      for (const z of [-46, 0, 46]) {
        const x = sign * (z === 0 ? 40 : 31);
        const h = z === 0 ? 4.4 : 5.15;
        hall(x, z, z === 0 ? 23 : 19, 19, h);
        add('facade', x, z + 4, z === 0 ? 10 : 9, 8.5, 3.3, h + 0.25);
        add('deck', x + sign * 12, z, 5.5, 10.2, 0.25, h);
        const steps = Math.floor(h / 0.245) + 1;
        stairs(x + sign * 12, z + 5.16 + steps * 0.7, steps, -1, 3.9);
        prop('streetlight', sign * 11.6, z - 11, sign * Math.PI / 2);
        prop('streetlight', sign * 51.6, z + 10, -sign * Math.PI / 2);
        add('car', sign * 7.7, -z + sign * 12, 2.25, 4.25, 1.36);
        add('car', sign * 61.4, z + 4, 2.2, 4.25, 1.3);
      }
    }
    pair('barrier', 0, 21, 7, 1.3, 0.9);
    pair('container-red', 15, -9, 4, 12, 3.2);
    pair('container-blue', 61, -16, 4, 11, 3.2);
    pair('crate', 19, 20, 3.3, 3, 1.8);
  }

  for(const p of props){
    if(p.kind==='forklift')add('prop-solid',p.x,p.z,1.7,1.9,1);
    if(p.kind==='barrels')add('prop-solid',p.x+0.5,p.z+0.23,1.39,0.94,0.94);
    if(p.kind==='streetlight')add('prop-solid',p.x,p.z,0.12,0.12,5.45);
    if(p.kind==='forest')for(const dx of [-2.1,0,2.1])add('prop-solid',p.x+dx,p.z,0.46*p.scale,0.54*p.scale,3.9*p.scale);
  }
  return { ...map, solids, props };
}
export const WORLDS = Object.fromEntries(MAP_ORDER.map(id => [id, layoutFor(MAPS[id])]));
export const MODES = {
  duel: {name:'Duelo 1v1', min:2, max:2, map:'arena', rounds:5, limit:70},
  ranked: {name:'Ranqueada', min:2, max:2, map:'arena', rounds:5, limit:70},
  duo: {name:'Duelo 2v2', min:4, max:4, map:'base', rounds:5, limit:80},
  sniper: {name:'Duelo de snipers', min:2, max:2, map:'valley', rounds:5, limit:75, restriction:'sniper'},
  royale: {name:'Battle Royale', min:2, max:10, map:'district', rounds:1, limit:190},
  private: {name:'Sala privada', min:2, max:2, map:'arena', rounds:5, limit:70},
  practice: {name:'Treinamento', min:1, max:1, map:'arena', limit:90},
};
