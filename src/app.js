// Deadzone3D — full UI and systems ported from Deadzone2D.
import { WEAPONS, BASE_SKINS, PREMIUM_SKINS, SHOP_ITEMS, PROFILE_ICONS, PROFILE_BANNERS,
  RANKS, REGIONS, ADMIN_TAGS, LANGUAGES, GAME_MODES, MAPS, CHARACTERS, SEED_ANNOUNCEMENTS, rankForXp, nextRank } from './data.js';

const { ipcRenderer } = require('electron');
const fs = require('fs');
const path = require('path');
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[<>]/g, '');
const show = id => $(id).classList.remove('hidden');
const hide = id => $(id).classList.add('hidden');
const toast = (id, text) => { const e = $(id); if (e) e.textContent = text || ''; };

const PREFS_KEY = 'dz3d-prefs';
function loadPrefs() {
  try { return JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') || {}; } catch { return {}; }
}
function savePrefs() {
  const p = {
    equipped: S.equipped, skins: S.skins, ownedSkins: S.ownedSkins,
    ownedItems: S.ownedItems, icon: S.icon, banner: S.banner,
    ownedIcons: S.ownedIcons, ownedBanners: S.ownedBanners,
    language: S.language, fps: S.fps, perf: S.perf, platforms: [...S.platforms], gameMode: S.gameMode,
    characterId: S.characterId
  };
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch {}
}

const prefs = loadPrefs();
const S = {
  token: '', profile: null, online: false, socket: null, server: '', version: '',
  platforms: new Set(prefs.platforms || ['computer', 'mobile']), squad: 1,
  gameMode: GAME_MODES.some(item => item.id === prefs.gameMode) ? prefs.gameMode : 'solo',
  characterId: CHARACTERS.some(item => item.id === prefs.characterId) ? prefs.characterId : CHARACTERS[0].id,
  mapIndex: 1, queueing: false, match: null,
  page: 'play', chatScope: 'all', vaultTab: 'Characters', annCat: 'All', cfgSection: 0,
  friends: [], requests: [], chat: [], notifications: [], announcements: [...SEED_ANNOUNCEMENTS],
  equipped: prefs.equipped || 'glock',
  skins: prefs.skins || { glock: 'default', mp40: 'default', ak47: 'default', sniper_awm: 'default', mini_uzi: 'default' },
  ownedSkins: prefs.ownedSkins || ['default', 'amber_royal', 'rusty_tactical', 'neon_fury'],
  ownedItems: prefs.ownedItems || [],
  icon: prefs.icon || 'icon_01', banner: prefs.banner || 'banner_01',
  ownedIcons: prefs.ownedIcons || ['icon_01'], ownedBanners: prefs.ownedBanners || ['banner_01'],
  language: prefs.language || 'en-US', fps: prefs.fps !== false, perf: !!prefs.perf,
  adminAuthed: false, tags: [], region: 'Brazil', description: '', twoFactor: false,
  coins: 0, level: 1, xp: 0, wins: 0, kills: 0
};
S.squad = GAME_MODES.find(item => item.id === S.gameMode).teamSize;
function weapon() { return WEAPONS.find(w => w.id === S.equipped) || WEAPONS[0]; }
function fullWeapon() { const w = weapon(); return { ...w, skin: S.skins[w.id] || 'default' }; }

async function api(p, body) {
  const r = await fetch(S.server + p, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {})
  });
  return r.json();
}

// ---------- splash / login ----------
(async () => {
  S.server = await ipcRenderer.invoke('server-url');
  S.version = await ipcRenderer.invoke('app-version');
  $('loginVersion').textContent = 'v' + S.version;
  $('winMin').addEventListener('click', () => ipcRenderer.invoke('win-min'));
  $('winClose').addEventListener('click', () => ipcRenderer.invoke('win-close'));
  const start = performance.now();
  const t = setInterval(() => {
    const p = Math.min(1, (performance.now() - start) / 1000);
    $('loadfill').style.width = (p * 100) + '%';
    $('loadtext').textContent = p < .5 ? 'STARTING' : p < .85 ? 'BUILDING ARENA' : 'READY';
    if (p >= 1) { clearInterval(t); hide('splash'); show('login'); }
  }, 40);
})();

$('btnGoogle').addEventListener('click', async () => {
  toast('loginStatus', 'Opening Google...');
  const r = await ipcRenderer.invoke('google-signin');
  if (!r.ok) return toast('loginStatus', r.error);
  toast('loginStatus', 'Signing in...');
  const res = await api('/api/google', { idToken: r.idToken });
  if (res.error) return toast('loginStatus', res.error);
  enterLobby(res.token, res.profile);
});
$('btnGuest').addEventListener('click', () => enterLobby('', {
  id: 'DZ-GUEST', email: 'guest@local', nick: 'GUEST', displayName: 'Guest',
  coins: 0, level: 1, xp: 0, wins: 0, kills: 0
}));
$('btnSignout').addEventListener('click', () => {
  if (S.socket) S.socket.close();
  Object.assign(S, { token: '', profile: null, online: false });
  hide('lobby'); show('login');
});

function enterLobby(token, profile) {
  S.token = token; S.profile = profile;
  S.coins = profile.coins || 0; S.level = profile.level || 1; S.xp = profile.xp || 0;
  S.wins = profile.wins || 0; S.kills = profile.kills || 0;
  $('userId').textContent = 'ID: ' + profile.id;
  S.region = profile.region || S.region;
  S.description = profile.description || S.description;
  hide('login'); show('lobby');
  refreshTop(); renderAll();
  if (token) connect();
}
function refreshTop() {
  $('topNick').textContent = S.profile?.displayName || S.profile?.nick || '—';
  $('topLevel').textContent = S.level;
  $('topCoins').textContent = S.coins;
  const tc = $('topCoinsLobby'); if (tc) tc.textContent = S.coins;
}

// ---------- online ----------
function connect() {
  let ws;
  try { ws = new WebSocket(S.server.replace(/^http/, 'ws') + '/ws?token=' + encodeURIComponent(S.token)); } catch { return; }
  S.socket = ws;
  ws.onopen = () => { S.online = true; $('onlineDot').classList.add('on'); $('onlineLabel').textContent = 'ONLINE'; };
  ws.onclose = () => { S.online = false; $('onlineDot').classList.remove('on'); $('onlineLabel').textContent = 'OFFLINE'; };
  ws.onmessage = ev => {
    let m; try { m = JSON.parse(ev.data); } catch { return; }
    if (m.type === 'welcome') { S.friends = m.friends || []; S.requests = m.requests || []; S.chat = m.chat || []; renderFriends(); renderChat(); }
    if (m.type === 'queue') toast('queueStatus', m.count + ' player(s) searching...');
    if (m.type === 'match:start') {
      if (S.match) return; // with both platforms selected we may be in two queues
      S.queueing = false; S.match = m.match; toast('queueStatus', 'Match found!'); startMatch(true);
    }
    if (m.type === 'chat') { S.chat.push(m); renderChat(); }
    if (m.type === 'friend:request') { S.requests.push(m.from || m); renderFriends(); pushNotify('Friend request from ' + (m.nick || 'player')); }
    if (m.type === 'friend:list') { S.friends = m.friends || []; renderFriends(); }
    if (m.type === 'match:state' && S.match && window.DZ3D) window.DZ3D.remoteState(m);
    if (m.type === 'match:shot' && S.match && window.DZ3D) window.DZ3D.remoteShot(m);
    if (m.type === 'error') toast(m.target === 'friend' ? 'friendStatus' : 'queueStatus', m.message);
  };
}
function send(type, data) { if (S.socket && S.socket.readyState === 1) S.socket.send(JSON.stringify({ type, ...data })); }
function pushNotify(text) { S.notifications.unshift({ message: text, author: 'System', createdAt: Date.now() }); renderNotifications(); }

// ---------- navigation ----------
document.querySelectorAll('.nav-item').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.nav-item').forEach(x => x.classList.remove('active'));
  b.classList.add('active'); S.page = b.dataset.page;
  document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
  $('page-' + S.page).classList.remove('hidden');
  const menu = b.closest('details'); if (menu) menu.open = false;
  renderPage(S.page);
}));
function goPage(name) {
  const b = document.querySelector(`.nav-item[data-page="${name}"]`); if (b) b.click();
}
function platformBoxes() {
  const boxes = document.querySelectorAll('[data-platform]');
  boxes.forEach(b => { b.checked = S.platforms.has(b.dataset.platform); });
}
function syncPlatforms() {
  const boxes = [...document.querySelectorAll('[data-platform]')];
  const next = new Set(boxes.filter(b => b.checked).map(b => b.dataset.platform));
  if (!next.size) { const first = boxes[0]; if (first) { first.checked = true; next.add(first.dataset.platform); } }
  S.platforms = next; savePrefs();
}
document.addEventListener('change', e => {
  const b = e.target;
  if (b.matches && b.matches('[data-platform]')) syncPlatforms();
});
$('mapPrev').addEventListener('click', () => { S.mapIndex = (S.mapIndex + MAPS.length - 1) % MAPS.length; renderPlay(); });
$('mapNext').addEventListener('click', () => { S.mapIndex = (S.mapIndex + 1) % MAPS.length; renderPlay(); });
$('btnModeOpen').addEventListener('click', () => show('modePicker'));
$('btnModeClose').addEventListener('click', () => hide('modePicker'));
$('modePicker').addEventListener('click', e => { if (e.target === $('modePicker')) hide('modePicker'); });
$('btnStart').addEventListener('click', () => { hide('modePicker'); S.match = null; startMatch(false); });
$('btnFind').addEventListener('click', () => {
  if (!S.online) return toast('queueStatus', 'Go online with Google to find a match.');
  if (S.queueing) { S.queueing = false; for (const p of S.platforms) send('queue:leave', { mode: p }); $('btnFind').textContent = 'ENCONTRAR PARTIDA'; toast('queueStatus', 'Search cancelled.'); return; }
  S.queueing = true; $('btnFind').textContent = 'CANCELAR BUSCA';
  toast('queueStatus', 'Searching in ' + [...S.platforms].join(' + ') + '...');
  for (const p of S.platforms) send('queue:join', { mode: p, teamSize: S.squad, gameMode: S.gameMode, map: MAPS[S.mapIndex].id });
});

// ---------- renderers ----------
function renderPage(p) {
  ({ play: renderPlay, weapons: renderWeapons, skins: renderSkins, announcements: renderAnnouncements,
     vault: renderVault, shop: renderShop, friends: renderFriends, notifications: renderNotifications,
     ranks: renderRanks, settings: renderSettings, admin: renderAdmin })[p]?.();
}
function renderAll() {
  if (window.DZ3D) window.DZ3D.setLobbyCharacter(S.characterId);
  refreshTop(); platformBoxes(); renderPlay(); renderWeapons(); renderSkins(); renderAnnouncements();
  renderVault(); renderShop(); renderFriends(); renderNotifications(); renderRanks();
  renderSettings(); renderProfile(); renderRank(); renderChat();
  $('pUserId').textContent = S.profile?.id || '—';
  $('pAge').textContent = S.profile ? 'new' : '—';
  $('pLevel').textContent = S.level;
  $('pDesc').textContent = S.description || '—';
}
function renderPlay() {
  const m = MAPS[S.mapIndex] || MAPS[0];
  const selectedMode = GAME_MODES.find(item => item.id === S.gameMode) || GAME_MODES[0];
  const character = CHARACTERS.find(item => item.id === S.characterId) || CHARACTERS[0];
  $('selectedModeDock').textContent = selectedMode.name.toUpperCase();
  $('modeGrid').innerHTML = GAME_MODES.map((item, index) => `
    <button class="mode-card ${S.gameMode === item.id ? 'active' : ''}" data-mode="${item.id}" aria-pressed="${S.gameMode === item.id}">
      <span class="mode-banner mode-banner-${item.id}"><i>0${index + 1}</i><b>${item.name.toUpperCase()}</b></span>
      <span class="mode-card-copy"><b>${item.name}</b><small>${item.detail}</small><span class="mode-card-players">${item.opponents}</span></span>
    </button>`).join('');
  $('mapGrid').innerHTML = MAPS.map((item, index) => `
    <button class="map-card theme-${item.theme} ${S.mapIndex === index ? 'active' : ''}" data-map="${index}" aria-pressed="${S.mapIndex === index}">
      <span class="map-art"><i></i><i></i><i></i><b>${String(index + 1).padStart(2, '0')}</b></span>
      <span class="map-card-info"><b>${item.name}</b><small>${item.location}</small><span class="map-size">${item.size}</span></span>
    </button>`).join('');
  $('missionMap').textContent = m.name.toUpperCase();
  $('missionMeta').textContent = m.size + ' · ' + m.location;
  $('missionDescription').textContent = m.description;
  $('missionMode').textContent = selectedMode.name.toUpperCase();
  $('missionPlayers').textContent = selectedMode.opponents;
  $('dzCoins').querySelector('b').textContent = S.coins;
  $('selectedOperator').textContent = character.name.toUpperCase();
  $('selectedOperatorMeta').textContent = character.gender.toUpperCase() + ' · ' + character.role.toUpperCase();
  const nick = $('dzNick'); if (nick) nick.textContent = (S.profile?.nick || 'GUEST').toUpperCase();
  const desc = $('pDesc'); if (desc) desc.textContent = S.description || S.profile?.displayName || 'Guest session';
  const dot = $('dzDot'), lab = $('dzOnline');
  if (dot) dot.classList.toggle('on', S.online);
  if (lab) lab.textContent = S.online ? 'ONLINE' : (S.token ? 'LOCAL' : 'OFFLINE');
}
function renderWeapons() {
  $('weaponList').innerHTML = WEAPONS.map(w => {
    const skin = S.skins[w.id] || 'default';
    return `<div class="tile ${S.equipped === w.id ? 'equipped' : ''}" data-weapon="${w.id}"><b>${w.name}</b><small>${w.category} · ${BASE_SKINS.length + PREMIUM_SKINS.length} SKINS · ${skin}</small></div>`;
  }).join('');
  const w = weapon();
  $('previewTitle').textContent = 'WEAPON PREVIEW — ' + w.name;
  $('previewStats').textContent = `${w.damage} DMG · ${w.mag} rounds · ${(1 / w.fireInterval).toFixed(1)}/s · ${w.range} range · skin: ${S.skins[w.id] || 'default'}`;
}
function renderSkins() {
  const all = [...BASE_SKINS, ...PREMIUM_SKINS.map(s => ({ id: s.id, name: s.name, price: s.price, weapon: s.weapon }))];
  $('skinList').innerHTML = all.map(k => {
    const owned = S.ownedSkins.includes(k.id);
    const active = (S.skins[weapon().id] || 'default') === k.id;
    return `<div class="tile ${active ? 'equipped' : ''}" data-skin="${k.id}"><b>${k.name}</b><small>${owned ? (active ? 'EQUIPPED' : 'Owned') : k.price + ' coins'}${k.weapon ? ' · ' + k.weapon.toUpperCase() : ''}</small></div>`;
  }).join('');
}
function renderAnnouncements() {
  $('annCats').innerHTML = ['All', 'Updates', 'News', 'Events', 'Patch Notes'].map(c =>
    `<button class="chip ${S.annCat === c ? 'active' : ''}" data-anncat="${c}">${c.toUpperCase()}</button>`).join('');
  const list = S.announcements.filter(a => S.annCat === 'All' || a.category === S.annCat);
  $('newsList').innerHTML = list.length ? list.map(a => `<div class="entry"><b class="red">${a.category}</b><span class="grow"><b>${esc(a.title)}</b><br><small>${esc(a.body)}</small></span><small>${esc(a.author)} · ${new Date(a.createdAt).toLocaleDateString()}</small></div>`).join('') : '<div class="entry">NO ANNOUNCEMENTS HERE</div>';
}
function renderVault() {
  document.querySelectorAll('[data-vault]').forEach(b => b.classList.toggle('active', b.dataset.vault === S.vaultTab));
  if (S.vaultTab === 'Characters') {
    $('vaultContent').className = 'character-grid';
    $('vaultContent').innerHTML = CHARACTERS.map(character => `
      <button class="character-card ${S.characterId === character.id ? 'selected' : ''}" data-character="${character.id}"
        style="--operator-body:#${character.body.toString(16).padStart(6, '0')};--operator-accent:#${character.accent.toString(16).padStart(6, '0')}">
        <span class="character-swatch"></span><b>${esc(character.name)}</b><small>${esc(character.gender)} · ${esc(character.role)}</small>
        <em>${S.characterId === character.id ? 'EQUIPADO' : 'SKIN PADRÃO'}</em>
      </button>`).join('') + '<p class="vault-note">Escolha um operador antes da partida. Cada personagem usa sua aparência padrão; apenas um fica equipado por vez.</p>';
  } else if (S.vaultTab === 'Skins') {
    $('vaultContent').className = 'character-grid';
    $('vaultContent').innerHTML = CHARACTERS.map(character => `
      <button class="character-card skin-card ${S.characterId === character.id ? 'selected' : ''}" data-character-skin="${character.id}"
        style="--operator-body:#${character.body.toString(16).padStart(6, '0')};--operator-accent:#${character.accent.toString(16).padStart(6, '0')}">
        <span class="character-swatch"></span><b>${esc(character.name)} · ${esc(character.skin)}</b>
        <small>${esc(character.gender)} · VISUAL ORIGINAL</small><em>${S.characterId === character.id ? 'EQUIPADA' : 'PADRÃO'}</em>
      </button>`).join('') + '<p class="vault-note">Por enquanto, cada operador tem somente sua skin padrão. Equipar uma skin seleciona o personagem correspondente.</p>';
  } else if (S.vaultTab === 'Profile') {
    $('vaultContent').className = 'grid';
    $('vaultContent').innerHTML = `<div class="card"><div class="row"><span class="key">BANNER EQUIPADO</span><span class="value">${esc(PROFILE_BANNERS.find(b => b.id === S.banner)?.name || S.banner)}</span></div>
      <div class="row"><span class="key">USERID</span><span class="value">${esc(S.profile?.id || '—')}</span></div>
      <div class="row"><span class="key">DEAD COINS</span><span class="value gold">${S.coins}</span></div>
      <div class="row"><span class="key">ICON</span><span class="value">${esc(PROFILE_ICONS.find(i => i.id === S.icon)?.name || S.icon)}</span></div>
      <div class="row"><span class="key">BANNER</span><span class="value">${esc(S.banner)}</span></div></div>`;
  } else {
    $('vaultContent').className = 'grid';
    const items = S.vaultTab === 'Icons' ? PROFILE_ICONS.filter(i => S.ownedIcons.includes(i.id)) : PROFILE_BANNERS.filter(b => S.ownedBanners.includes(b.id));
    $('vaultContent').innerHTML = items.map(i => `<div class="tile ${(S.vaultTab === 'Icons' ? S.icon : S.banner) === i.id ? 'equipped' : ''}" data-vaultitem="${i.id}" data-kind="${S.vaultTab}"><b>${esc(i.name)}</b><small>${(S.vaultTab === 'Icons' ? S.icon : S.banner) === i.id ? 'EQUIPADO' : 'EQUIP'}</small></div>`).join('') || '<div class="entry">No items yet.</div>';
  }
}
function renderShop() {
  $('shopList').innerHTML = SHOP_ITEMS.map(i => {
    const owned = S.ownedItems.includes(i.id);
    return `<div class="tile"><b style="color:${i.rarity === 'Legendary' ? '#f5c542' : i.rarity === 'Epic' ? '#c9a0ff' : '#4dc9f0'}">${i.icon} ${esc(i.name)}</b><small>${i.rarity} · ${i.type}<br>${owned ? 'OWNED' : i.price + ' DC'}</small><button class="cta small" data-buy="${i.id}" data-owned="${owned}">${owned ? 'EQUIP' : 'BUY • ' + i.price}</button></div>`;
  }).join('');
}
function renderFriends() {
  const onlineN = S.friends.length;
  $('onlineCount').textContent = 'ONLINE — ' + onlineN;
  $('friendList').innerHTML = S.friends.length ? S.friends.map(f => `<div class="entry"><span class="grow">${esc(f.displayName || f.nick)} <small>${esc(f.id)}</small></span><button class="chip" data-invite="${esc(f.id)}">INVITE</button><button class="chip" data-remove="${esc(f.id)}">REMOVE</button></div>`).join('') : '<div class="entry">NO FRIENDS YET — Use ADD FRIEND to get started.</div>';
  $('requestList').innerHTML = S.requests.length ? S.requests.map(r => `<div class="entry"><span class="grow">${esc(r.nick || r)}</span><button class="chip" data-accept="${esc(r.id || r)}">ACCEPT</button><button class="chip" data-decline="${esc(r.id || r)}">DECLINE</button></div>`).join('') : '<div class="entry">No pending requests.</div>';
}
function renderNotifications() {
  $('notifList').innerHTML = S.notifications.length ? S.notifications.map(n => `<div class="entry"><span class="grow">${esc(n.message)}</span><small>${esc(n.author || 'System')} · ${new Date(n.createdAt || Date.now()).toLocaleDateString()}</small></div>`).join('') : '<div class="entry">NO NOTIFICATIONS</div>';
}
function renderRanks() {
  const r = rankForXp(S.xp), nx = nextRank(S.xp);
  $('rankLevel').textContent = S.level;
  $('rankXp').textContent = S.xp;
  $('rankNext').textContent = nx ? nx.name + ' (' + nx.xp + ' XP)' : 'MAX';
  $('rankStats').textContent = S.wins + ' / ' + S.kills;
  $('leaderList').innerHTML = `<div class="entry"><span class="grow">${esc(S.profile?.nick || '—')}</span><b>${r.name}</b><small>${S.xp} XP</small></div>`;
  $('rankLadder').innerHTML = RANKS.map(x => `<div class="entry"><span class="grow" style="color:${x.color}">${x.name}</span><small>${x.xp} XP</small></div>`).join('');
}
function renderSettings() {
  document.querySelectorAll('[data-cfg]').forEach(b => b.classList.toggle('active', +b.dataset.cfg === S.cfgSection));
  if (S.cfgSection === 0) $('cfgContent').innerHTML = `<h3>ACCOUNT INFORMATION</h3>
    <div class="row"><span class="key">NICK</span><span class="value">${esc(S.profile?.nick || '—')}</span></div>
    <div class="row"><span class="key">DISPLAY NAME</span><span class="value">${esc(S.profile?.displayName || '—')}</span></div>
    <div class="row"><span class="key">GMAIL</span><span class="value">${esc(S.profile?.email || '—')}</span></div>
    <div class="row"><span class="key">USER ID</span><span class="value">${esc(S.profile?.id || '—')}</span></div>
    <div class="row"><span class="key">LOGIN METHOD</span><span class="value">${S.token ? 'Google' : 'Guest'}</span></div>
    <div class="row"><span class="key">REGION</span><span class="value">${esc(S.region)}</span></div>
    <div class="row"><span class="key">LANGUAGE</span><span class="value">${esc(S.language)}</span></div>`;
  else if (S.cfgSection === 1) $('cfgContent').innerHTML = `<h3>SECURITY SETTINGS</h3>
    <div class="row"><span class="key">ACCOUNT</span><span class="value">${S.token ? 'Protected by Google' : 'Guest session'}</span></div>
    <button class="chip" id="btn2fa">2FA: ${S.twoFactor ? 'ENABLED' : 'DISABLED'}</button>`;
  else $('cfgContent').innerHTML = `<h3>APPLICATION</h3>
    <div class="row"><span class="key">VERSION</span><span class="value">${S.version}</span></div>
    <div class="row"><span class="key">PUBLISHER</span><span class="value">Lume Studio INC</span></div>
    <div class="row"><span class="key">THEME</span><span class="value">DeadTheme</span></div>
    <div class="row"><span class="key">PLATFORM</span><span class="value">Windows · 3D</span></div>
    <div class="row"><span class="key">SERVER</span><span class="value">${esc(S.server)}</span></div>
    <div class="row"><span class="key">FPS</span><span class="value">${S.fps ? 'ON' : 'OFF'}</span></div>
    <div class="row"><span class="key">PERFORMANCE MODE</span><span class="value">${S.perf ? 'ON' : 'OFF'}</span></div>
    <div class="row"><span class="key">PLAY WITH</span><span class="value"><label class="chip check"><input type="checkbox" data-platform="computer" ${S.platforms.has('computer') ? 'checked' : ''}> COMPUTER</label> <label class="chip check"><input type="checkbox" data-platform="mobile" ${S.platforms.has('mobile') ? 'checked' : ''}> MOBILE</label></span></div>
    <button class="chip" id="btnLang">LANGUAGE: ${S.language}</button><button class="chip" id="btnFps">FPS TOGGLE</button><button class="chip" id="btnPerf">PERFORMANCE MODE</button>`;
}
function renderAdmin() {
  if (!S.adminAuthed) { show('adminLogin'); hide('adminPanel'); return; }
  hide('adminLogin'); show('adminPanel');
  const body = $('adminBody');
  const target = `<div class="row"><input id="adminTarget" placeholder="GMAIL / USERID / PLAYER NICK"></div>`;
  if (S.adminAction === 'notify') body.innerHTML = `<h3>NOTIFY / SEND NOTIFICATION</h3>${target}<div class="row"><input id="adminMessage" placeholder="MESSAGE"><button class="cta small" id="btnNotifySend">SEND NOTIFICATION</button></div><p id="adminResult" class="status"></p>`;
  else if (S.adminAction === 'announce') body.innerHTML = `<h3>ANNOUNCE / PUBLISH ANNOUNCEMENT</h3><div class="row"><input id="annTitle" placeholder="TITLE"><input id="annAuthor" placeholder="AUTHOR" value="Lume Studio INC"></div><div class="row"><input id="annBody" placeholder="TEXTO"><button class="cta small" id="btnAnnPublish">PUBLISH</button></div><p id="adminResult" class="status"></p>`;
  else if (S.adminAction === 'gmail') body.innerHTML = `<h3>ADMIN GMAIL / ADD ADMINISTRATOR</h3><div class="row"><input id="adminGmail" placeholder="GMAIL ALLOWED TO OPEN ADMIN"><button class="cta small" id="btnGmailAdd">ADD</button></div><p id="adminResult" class="status"></p>`;
  else body.innerHTML = `<h3>GIVE / ITENS • STATUS • TAGS</h3>${target}
    <div class="row"><button class="chip" data-give="item">ITEM</button><button class="chip" data-give="stats">STATUS</button><button class="chip" data-give="tag">TAG</button></div>
    <div id="giveBody"><div class="row"><input id="giveItem" placeholder="SEARCH ITEM (ID OR NAME)"><button class="cta small" id="btnGiveItem">DAR ITEM</button></div></div>
    <p id="adminResult" class="status"></p>`;
}
function renderProfile() {
  $('profileBody').innerHTML = `<div class="row"><span class="key">USERID</span><span class="value">${esc(S.profile?.id || '—')}</span></div>
    <div class="row"><span class="key">GMAIL</span><span class="value">${esc(S.profile?.email || '—')}</span></div>
    <div class="row"><span class="key">REGION</span><span class="value">${esc(S.region)}</span></div>
    <div class="row"><span class="key">NICK (LOCKED)</span><span class="value">${esc(S.profile?.nick || '—')}</span></div>
    <div class="row"><span class="key">DEAD COINS</span><span class="value gold">${S.coins}</span></div>
    <div class="row"><span class="key">RANK</span><span class="value">${rankForXp(S.xp).name}</span></div>
    <div class="row"><span class="key">TAGS</span><span class="value">${S.tags.join(', ') || '—'}</span></div>
    <h3>EDITAR PROFILE</h3>
    <div class="row"><input id="editDisplay" value="${esc(S.profile?.displayName || '')}" placeholder="DISPLAYNAME"></div>
    <div class="row"><input id="editDesc" value="${esc(S.description)}" placeholder="DESCRIPTION"></div>
    <div class="row"><select id="editRegion">${REGIONS.map(r => `<option ${r === S.region ? 'selected' : ''}>${r}</option>`).join('')}</select></div>`;
}
function renderRank() {
  const r = rankForXp(S.xp), nx = nextRank(S.xp);
  $('rankBody').innerHTML = `<div class="row"><span class="key">LEVEL</span><span class="value">${S.level}</span></div>
    <div class="row"><span class="key">XP ATUAL</span><span class="value">${S.xp}</span></div>
    <div class="row"><span class="key">NEXT RANK</span><span class="value">${nx ? nx.name : 'MAX'}</span></div>
    <div class="row"><span class="key">WINS / KILLS</span><span class="value">${S.wins} / ${S.kills}</span></div>`;
}
function renderChat() {
  $('chatBox').innerHTML = S.chat.slice(-60).map(c => `<div class="${c.from === S.profile?.id ? 'me' : ''}"><b>${esc(c.author)}:</b> ${esc(c.text)}</div>`).join('');
  $('chatBox').scrollTop = $('chatBox').scrollHeight;
}

// ---------- delegated clicks ----------
document.addEventListener('click', e => {
  const t = e.target.closest('[data-weapon],[data-skin],[data-vaultitem],[data-buy],[data-anncat],[data-vault],[data-cfg],[data-give],[data-scope],[data-invite],[data-remove],[data-accept],[data-decline],[data-mode],[data-map],[data-character],[data-character-skin],[data-page-link]');
  if (!t) return;
  if (t.dataset.pageLink) { goPage(t.dataset.pageLink); return; }
  if (t.dataset.character || t.dataset.characterSkin) {
    S.characterId = t.dataset.character || t.dataset.characterSkin;
    if (window.DZ3D) window.DZ3D.setLobbyCharacter(S.characterId);
    savePrefs(); renderVault(); renderPlay();
  }
  if (t.dataset.mode) {
    S.gameMode = t.dataset.mode;
    S.squad = GAME_MODES.find(item => item.id === S.gameMode)?.teamSize || 1;
    savePrefs(); renderPlay(); hide('modePicker');
  }
  if (t.dataset.map !== undefined) { S.mapIndex = Number(t.dataset.map); renderPlay(); }
  if (t.dataset.weapon) { S.equipped = t.dataset.weapon; if (window.DZ3D) window.DZ3D.setWeapon(fullWeapon()); savePrefs(); renderWeapons(); renderSkins(); }
  if (t.dataset.skin) {
    const id = t.dataset.skin, item = SHOP_ITEMS.find(i => i.skinId === id);
    if (!S.ownedSkins.includes(id)) { if (item && S.ownedItems.includes(item.id)) { S.ownedSkins.push(id); } else return toast('friendStatus', 'COMPRE NA DEAD ROYAL'); }
    S.skins[weapon().id] = id; if (window.DZ3D) window.DZ3D.setWeapon(fullWeapon()); savePrefs(); renderSkins(); renderWeapons();
  }
  if (t.dataset.vaultitem) {
    if (t.dataset.kind === 'Icons') S.icon = t.dataset.vaultitem; else S.banner = t.dataset.vaultitem;
    savePrefs(); renderVault();
  }
  if (t.dataset.buy) {
    const item = SHOP_ITEMS.find(i => i.id === t.dataset.buy);
    if (!item) return;
    if (S.ownedItems.includes(item.id)) {
      if (item.iconId) { S.icon = item.iconId; S.ownedIcons.push(item.iconId); }
      if (item.bannerId) { S.banner = item.bannerId; S.ownedBanners.push(item.bannerId); }
      if (item.skinId) { S.ownedSkins.push(item.skinId); S.skins[item.weaponId] = item.skinId; if (window.DZ3D) window.DZ3D.setWeapon(fullWeapon()); }
      toast('friendStatus', item.name + ' equipped.');
    } else if (S.coins >= item.price) {
      S.coins -= item.price; S.ownedItems.push(item.id);
      if (item.iconId) S.ownedIcons.push(item.iconId);
      if (item.bannerId) S.ownedBanners.push(item.bannerId);
      toast('friendStatus', item.name + ' purchased.'); refreshTop();
    } else toast('friendStatus', 'Not enough Dead Coins.');
    savePrefs(); renderShop(); renderVault(); renderSkins();
  }
  if (t.dataset.anncat) { S.annCat = t.dataset.anncat; renderAnnouncements(); }
  if (t.dataset.vault) { S.vaultTab = t.dataset.vault; renderVault(); }
  if (t.dataset.cfg) { S.cfgSection = +t.dataset.cfg; renderSettings(); }
  if (t.dataset.give) { S.adminAction = t.dataset.give; renderAdmin(); }
  if (t.dataset.scope) {
    S.chatScope = t.dataset.scope;
    document.querySelectorAll('[data-scope]').forEach(x => x.classList.toggle('active', x === t));
  }
  if (t.dataset.invite) { toast('friendStatus', 'Invite sent.'); send('chat', { text: '[group invite]', scope: 'team' }); }
  if (t.dataset.remove) { toast('friendStatus', 'Friend removed locally.'); S.friends = S.friends.filter(f => f.id !== t.dataset.remove); renderFriends(); }
  if (t.dataset.accept) { send('friend:accept', { id: t.dataset.accept }); }
  if (t.dataset.decline) { send('friend:decline', { id: t.dataset.decline }); }
});

$('annAdminBtn').addEventListener('click', () => goPage('admin'));
$('btnProfileClose').addEventListener('click', () => hide('modalProfile'));
$('btnRankClose').addEventListener('click', () => hide('modalRank'));
$('btnSaveProfile').addEventListener('click', () => {
  S.description = $('editDesc').value.slice(0, 140);
  if (S.profile) S.profile.displayName = $('editDisplay').value;
  S.region = $('editRegion').value;
  savePrefs(); renderAll(); hide('modalProfile');
});
$('btnLogout').addEventListener('click', () => { hide('modalProfile'); $('btnSignout').click(); });
$('btnAddFriend').addEventListener('click', () => {
  const v = $('addFriend').value.trim();
  if (v.length < 2) return toast('friendStatus', 'TYPE AT LEAST 2 CHARACTERS');
  if (!S.online) return toast('friendStatus', 'Go online with Google to add friends.');
  send('friend:add', { value: v }); toast('friendStatus', 'REQUEST SENT');
});
$('btnChatOpen').addEventListener('click', () => show('modalChat'));
$('btnChatClose').addEventListener('click', () => hide('modalChat'));
function sendChat() {
  const input = $('chatInput'); const text = input.value.trim(); if (!text) return;
  send('chat', { text, scope: S.chatScope }); input.value = '';
}
$('btnChat').addEventListener('click', sendChat);
$('chatInput').addEventListener('keydown', e => { if (e.key === 'Enter') sendChat(); });

// settings sub-actions
$('cfgContent').addEventListener('click', e => {
  const id = e.target.id;
  if (id === 'btn2fa') { S.twoFactor = !S.twoFactor; renderSettings(); }
  if (id === 'btnFps') { S.fps = !S.fps; savePrefs(); renderSettings(); }
  if (id === 'btnPerf') { S.perf = !S.perf; savePrefs(); renderSettings(); }
  if (id === 'btnLang') { S.language = LANGUAGES[(LANGUAGES.indexOf(S.language) + 1) % LANGUAGES.length]; savePrefs(); renderSettings(); }
});

// ---------- admin ----------
function adminConfig() {
  try {
    const local = path.join(process.env.LOCALAPPDATA || '', 'Deadzone3D', 'admin.json');
    if (fs.existsSync(local)) return JSON.parse(fs.readFileSync(local, 'utf8'));
  } catch {}
  return { User: 'sr.idev', Password: '', Allowed: ['sr.idev', 'sr.idev@gmail.com'] };
}
$('btnAdminAuth').addEventListener('click', () => {
  const c = adminConfig();
  const u = $('adminUser').value.trim(), p = $('adminPass').value;
  if ((u === c.User || (c.Allowed || []).some(a => a.toLowerCase() === u.toLowerCase())) && (!c.Password || p === c.Password)) {
    S.adminAuthed = true; S.adminAction = 'give'; renderAdmin();
  } else toast('adminStatus', 'Acesso administrativo restrito.');
});
document.querySelectorAll('[data-admin]').forEach(b => b.addEventListener('click', () => { S.adminAction = b.dataset.admin; renderAdmin(); }));
$('adminBody').addEventListener('click', e => {
  const id = e.target.id;
  if (id === 'btnGiveItem') {
    const q = $('giveItem').value.trim().toLowerCase();
    const item = SHOP_ITEMS.find(i => i.id.toLowerCase().includes(q) || i.name.toLowerCase().includes(q));
    if (item) { S.ownedItems.push(item.id); if (item.iconId) S.ownedIcons.push(item.iconId); if (item.bannerId) S.ownedBanners.push(item.bannerId); if (item.skinId) S.ownedSkins.push(item.skinId); toast('adminResult', 'Item given: ' + item.name); savePrefs(); renderShop(); renderVault(); }
    else toast('adminResult', 'Item not found.');
  }
  if (id === 'btnNotifySend') { const msg = $('adminMessage').value.trim(); if (msg) { pushNotify(msg); toast('adminResult', 'Notification sent.'); } }
  if (id === 'btnAnnPublish') {
    const title = $('annTitle').value.trim(), body = $('annBody').value.trim();
    if (title) { S.announcements.unshift({ id: String(Date.now()), category: 'Updates', title, body, author: $('annAuthor').value || 'Lume Studio INC', createdAt: Date.now() }); toast('adminResult', 'Announcement published.'); renderAnnouncements(); }
  }
  if (id === 'btnGmailAdd') { toast('adminResult', 'Administrator saved locally.'); }
});
$('adminTerminal').addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); $('btnAdminCmd').click(); }
});
$('btnAdminCmd').addEventListener('click', () => {
  const cmd = $('adminCmd').value.trim(); if (!cmd) return;
  const out = $('adminTerminal');
  const line = c => { out.innerHTML += `<div>&gt; ${esc(c)}</div>`; out.scrollTop = out.scrollHeight; };
  line(cmd);
  if (cmd === 'help') line('version, clear, logout, accounts, coins <n>, notify <message>, announce <title>');
  else if (cmd === 'version') line('Deadzone3D ' + S.version);
  else if (cmd === 'clear') out.innerHTML = '';
  else if (cmd === 'logout') { S.adminAuthed = false; renderAdmin(); }
  else if (cmd === 'accounts') line('Local session: ' + (S.profile?.nick || 'guest'));
  else if (cmd.startsWith('coins ')) { S.coins += parseInt(cmd.split(' ')[1]) || 0; refreshTop(); line('Coins: ' + S.coins); }
  else if (cmd.startsWith('notify ')) { pushNotify(cmd.slice(7)); line('Notification sent.'); }
  else if (cmd.startsWith('announce ')) { S.announcements.unshift({ id: String(Date.now()), category: 'Updates', title: cmd.slice(9), body: '', author: 'Lume Studio INC', createdAt: Date.now() }); renderAnnouncements(); line('Announcement published.'); }
  else line('Unknown command.');
  $('adminCmd').value = '';
});
document.addEventListener('keydown', e => {
  if (e.ctrlKey && e.shiftKey && (e.code === 'KeyP' || (e.key || '').toLowerCase() === 'p')) {
    e.preventDefault(); e.stopPropagation();
    if (S.adminAuthed) goPage('admin'); else { goPage('admin'); toast('adminStatus', 'Acesso administrativo restrito.'); }
  }
  if (e.code === 'KeyT' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName) && !$('hud').classList.contains('hidden')) show('modalChat');
});

// ---------- match ----------
let stateTimer = null;
function startMatch(online) {
  hide('lobby');
  document.body.classList.add('in-match');
  const roster = Array.isArray(S.match?.players) ? S.match.players : [];
  const localName = S.profile?.nick || 'OPERADOR';
  const team = Array.from({ length: 4 }, (_, index) => ({
    name: index === 0 ? localName : roster[index]?.nick || CHARACTERS[(index - 1) % CHARACTERS.length].name,
    characterId: index === 0 ? S.characterId : CHARACTERS[(index - 1) % CHARACTERS.length].id
  }));
  window.DZ3D.start({
    online, mode: S.gameMode, mapId: MAPS[S.mapIndex].id, weapon: fullWeapon(), characterId: S.characterId, team,
    onShot: d => { if (online) send('match:shot', d); },
    onEnd: stats => {
      if (online) send('match:end', stats);
      S.kills += stats.kills || 0; S.xp += (stats.kills || 0) * 10 + 25;
      $('result').textContent = stats.kills + ' kills · ' + (S.match ? S.match.id : 'SOLO');
      refreshTop();
    }
  });
  $('hudMode').textContent = S.gameMode.toUpperCase() + ' · ' + MAPS[S.mapIndex].name;
  if (online) {
    clearInterval(stateTimer);
    stateTimer = setInterval(() => { if (window.DZ3D && S.match) send('match:state', window.DZ3D.state()); }, 100);
  }
}
$('btnPause').addEventListener('click', () => { if (window.DZ3D) window.DZ3D.togglePause(); $('scoreboard').classList.add('hidden'); });
$('resume').addEventListener('click', () => { hide('pause'); if (window.DZ3D) window.DZ3D.togglePause(); });
$('again').addEventListener('click', () => { hide('gameover'); startMatch(!!S.match); });
function quitToLobby() {
  clearInterval(stateTimer);
  if (window.DZ3D) window.DZ3D.quit();
  document.body.classList.remove('in-match');
  if (S.match) { send('match:leave', {}); S.match = null; }
  hide('hud'); hide('pause'); hide('gameover'); hide('scoreboard'); show('lobby'); renderAll();
}
$('quit').addEventListener('click', quitToLobby);
$('quit2').addEventListener('click', quitToLobby);

let tabDown = false;
addEventListener('keydown', e => {
  if (e.code === 'Tab' && !$('hud').classList.contains('hidden')) {
    e.preventDefault(); tabDown = true;
    $('scoreRows').innerHTML = `<div class="entry"><span class="grow">PLAYER</span><b>KILLS</b><small>DAMAGE</small></div>` +
      `<div class="entry"><span class="grow">${esc(S.profile?.nick || 'YOU')}</span><b id="sbKills">0</b><small>${esc(weapon().name)}</small></div>`;
    show('scoreboard');
  }
  if (e.code === 'Enter' && !$('gameChat').classList.contains('hidden')) {
    const i = $('gameChatInput'); if (i.value.trim()) { send('chat', { text: i.value.trim(), scope: 'team' }); i.value = ''; }
  }
});
addEventListener('keyup', e => { if (e.code === 'Tab') { tabDown = false; hide('scoreboard'); } });
