// Exact catalog copied from Deadzone2D, adapted for the 3D edition.
export const WEAPONS = [
  { id: 'glock',      name: 'GLOCK-18', kind: 'pistol',  category: 'Pistolas',           damage: 26, mag: 12, fireInterval: 0.17, spread: 0.035, range: 760,  reload: 1.05, price: 40,  tracer: 0xffe296 },
  { id: 'mp40',       name: 'MP40',      kind: 'smg',     category: 'Submetralhadoras',  damage: 18, mag: 32, fireInterval: 0.085, spread: 0.062, range: 650,  reload: 1.35, price: 55,  tracer: 0xffcd78 },
  { id: 'ak47',       name: 'AK-47',     kind: 'rifle',   category: 'Fuzil',              damage: 33, mag: 30, fireInterval: 0.12,  spread: 0.042, range: 980,  reload: 1.55, price: 80,  tracer: 0xffa65c },
  { id: 'sniper_awm', name: 'AWM',       kind: 'sniper',  category: 'Fuzil de Precisão',  damage: 90, mag: 5,  fireInterval: 1.25,  spread: 0.008, range: 1500, reload: 2.5,  price: 200, tracer: 0x96ebff },
  { id: 'mini_uzi',   name: 'MINI UZI',  kind: 'smg',     category: 'Pistolas Subatratais', damage: 15, mag: 32, fireInterval: 0.06, spread: 0.078, range: 560, reload: 1.2, price: 70, tracer: 0xffdc8c }
];

export const BASE_SKINS = [
  { id: 'default',        name: 'Default',        price: 0 },
  { id: 'amber_royal',    name: 'Amber Royal',    price: 0 },
  { id: 'rusty_tactical', name: 'Rusty Tactical', price: 0 },
  { id: 'neon_fury',      name: 'Neon Fury',      price: 0 }
];

export const PREMIUM_SKINS = [
  { id: 'crimson_fang', name: 'Crimson Fang', weapon: 'glock',      price: 900,  rarity: 'Legendary' },
  { id: 'neon_strike',  name: 'Neon Strike',  weapon: 'mp40',       price: 750,  rarity: 'Epic' },
  { id: 'golden_reaper', name: 'Golden Reaper', weapon: 'sniper_awm', price: 1400, rarity: 'Legendary' }
];

export const SHOP_ITEMS = [
  ...PREMIUM_SKINS.map(s => ({ id: s.id, name: s.name, type: 'WeaponSkin', weaponId: s.weapon, skinId: s.id, price: s.price, rarity: s.rarity, icon: '◆', description: 'Weapon skin' })),
  { id: 'icon_sentinela', name: 'Sentinela', type: 'Icon', iconId: 'icon_01', price: 400, rarity: 'Rare', icon: 'S', description: 'Profile icon' },
  { id: 'icon_fenix', name: 'Phoenix', type: 'Icon', iconId: 'icon_02', price: 450, rarity: 'Rare', icon: 'F', description: 'Profile icon' },
  { id: 'icon_espectro', name: 'Espectro', type: 'Icon', iconId: 'icon_03', price: 500, rarity: 'Epic', icon: 'E', description: 'Profile icon' },
  { id: 'icon_calavera', name: 'Calavera', type: 'Icon', iconId: 'icon_04', price: 400, rarity: 'Rare', icon: '☠', description: 'Profile icon' },
  { id: 'icon_lobo', name: 'Lobo', type: 'Icon', iconId: 'icon_05', price: 550, rarity: 'Epic', icon: 'L', description: 'Profile icon' },
  { id: 'icon_corvo', name: 'Corvo', type: 'Icon', iconId: 'icon_06', price: 600, rarity: 'Legendary', icon: 'V', description: 'Profile icon' },
  { id: 'banner_deadzone', name: 'Deadzone', type: 'Banner', bannerId: 'banner_01', price: 500, rarity: 'Rare', icon: '♛', description: 'Profile banner' },
  { id: 'banner_lume', name: 'Lume Studio', type: 'Banner', bannerId: 'banner_02', price: 600, rarity: 'Rare', icon: '♛', description: 'Profile banner' },
  { id: 'banner_royal', name: 'Dead Royal', type: 'Banner', bannerId: 'banner_03', price: 600, rarity: 'Epic', icon: '♛', description: 'Profile banner' },
  { id: 'banner_neon', name: 'Neon Fury', type: 'Banner', bannerId: 'banner_04', price: 750, rarity: 'Epic', icon: '♛', description: 'Profile banner' },
  { id: 'banner_cinza', name: 'Tactical Gray', type: 'Banner', bannerId: 'banner_05', price: 500, rarity: 'Rare', icon: '♛', description: 'Profile banner' },
  { id: 'banner_carmesim', name: 'Carmesim', type: 'Banner', bannerId: 'banner_06', price: 800, rarity: 'Legendary', icon: '♛', description: 'Profile banner' }
];

export const PROFILE_ICONS = [
  { id: 'icon_01', name: 'Sentinela', glyph: 'S', color: '#ff4655' },
  { id: 'icon_02', name: 'Phoenix', glyph: 'F', color: '#ff8c42' },
  { id: 'icon_03', name: 'Espectro', glyph: 'E', color: '#aa78ff' },
  { id: 'icon_04', name: 'Calavera', glyph: 'C', color: '#4cc9f0' },
  { id: 'icon_05', name: 'Lobo', glyph: 'L', color: '#3ddc97' },
  { id: 'icon_06', name: 'Corvo', glyph: 'V', color: '#f5c542' }
];

export const PROFILE_BANNERS = [
  { id: 'banner_01', name: 'Deadzone', style: 'diag' },
  { id: 'banner_02', name: 'Lume Studio', style: 'grid' },
  { id: 'banner_03', name: 'Dead Royal', style: 'crown' },
  { id: 'banner_04', name: 'Neon Fury', style: 'diag' },
  { id: 'banner_05', name: 'Tactical Gray', style: 'grid' },
  { id: 'banner_06', name: 'Carmesim', style: 'crown' }
];

export const RANKS = [
  { level: 1,  name: 'Ferro',      xp: 0,    color: '#9aa5ae' },
  { level: 2,  name: 'Bronze',     xp: 100,  color: '#cd7f32' },
  { level: 3,  name: 'Prata',      xp: 250,  color: '#c0c8d0' },
  { level: 4,  name: 'Ouro',       xp: 500,  color: '#f5c542' },
  { level: 5,  name: 'Platina',    xp: 850,  color: '#a9e5e8' },
  { level: 6,  name: 'Diamante',   xp: 1300, color: '#4dc9f0' },
  { level: 7,  name: 'Ascendente', xp: 1900, color: '#aa78ff' },
  { level: 8,  name: 'Imortal',    xp: 2700, color: '#ff4655' },
  { level: 9,  name: 'Radiante',   xp: 3800, color: '#ff8c42' },
  { level: 10, name: 'Lenda',      xp: 5200, color: '#ffe296' }
];

export const REGIONS = ['Brazil', 'USA', 'Spain', 'Portugal', 'Mexico', 'Argentina'];
export const ADMIN_TAGS = ['Dev', 'Owner', 'Tester', 'Youtuber'];
export const LANGUAGES = ['en-US', 'pt-BR', 'es-ES'];

export const MAPS = [
  { id: 'deal_duo', name: 'DEAL DUO', mode: 'Deal Duo', teamSize: 2, maxWins: 3 },
  { id: 'squad_battle', name: 'SQUAD BATTLE', mode: 'Squad Battle', teamSize: 4, maxWins: 1 },
  { id: 'dead_royale', name: 'DEAD ROYALE', mode: 'Dead Royale', teamSize: 1, maxPlayers: 30, countdown: 180 }
];

export const SEED_ANNOUNCEMENTS = [
  { id: 'a1', category: 'Updates', title: 'Deadzone3D 1.2.0', body: 'Full 3D edition: arena, weapons, skins, shop, chat, friends and admin console.', author: 'Lume Studio INC', createdAt: Date.now() - 86400000 },
  { id: 'a2', category: 'News', title: 'Cross-play is live', body: 'PC and mobile now share the same matchmaking pool. Choose PLAY WITH COMPUTER or PLAY WITH MOBILE.', author: 'Lume Studio INC', createdAt: Date.now() - 172800000 },
  { id: 'a3', category: 'Patch Notes', title: 'Weapon models', body: 'All five weapons now have unique 3D models and skins.', author: 'Lume Studio INC', createdAt: Date.now() - 259200000 }
];

export function rankForXp(xp) {
  let r = RANKS[0];
  for (const rank of RANKS) if (xp >= rank.xp) r = rank;
  return r;
}
export function nextRank(xp) { return RANKS.find(r => r.xp > xp) || null; }
