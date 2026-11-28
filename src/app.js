// Deadzone3D — screens, account systems, online client and UI.
const { ipcRenderer } = require('electron');
const $ = id => document.getElementById(id);

const S = {
  token: '', profile: null, online: false, socket: null, server: '', version: '',
  friends: [], requests: [], chat: [], platform: 'computer', mode: 'computer',
  squad: 1, queueing: false, match: null, page: 'play', notifications: [],
  weapons: [
    { id: 'glock', name: 'GLOCK', dmg: 25, mag: 12, cls: 'PISTOL' },
    { id: 'usp', name: 'USP-S', dmg: 28, mag: 12, cls: 'PISTOL' },
    { id: 'deagle', name: 'DESERT EAGLE', dmg: 48, mag: 7, cls: 'PISTOL' },
    { id: 'ak47', name: 'AK-47', dmg: 32, mag: 30, cls: 'RIFLE' },
    { id: 'm4a1', name: 'M4A1-S', dmg: 29, mag: 25, cls: 'RIFLE' },
    { id: 'awp', name: 'AWP', dmg: 90, mag: 5, cls: 'SNIPER' },
    { id: 'mp9', name: 'MP9', dmg: 22, mag: 30, cls: 'SMG' },
    { id: 'p90', name: 'P90', dmg: 21, mag: 50, cls: 'SMG' }
  ],
  equipped: 'glock', owned: ['glock', 'usp', 'deagle', 'ak47', 'm4a1', 'awp', 'mp9', 'p90']
};

const show = id => { $(id).classList.remove('hidden'); };
const hide = id => { $(id).classList.add('hidden'); };
function toast(id, text) { const e = $(id); if (e) e.textContent = text || ''; }

async function api(path, body) {
  const r = await fetch(S.server + path, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {})
  });
  return r.json();
}

// ---------- splash ----------
(async () => {
  S.server = await ipcRenderer.invoke('server-url');
  S.version = await ipcRenderer.invoke('app-version');
  $('serverUrlLabel').textContent = S.server;
  $('versionLabel').textContent = 'v' + S.version;
  const start = performance.now();
  const t = setInterval(() => {
    const p = Math.min(1, (performance.now() - start) / 1000);
    $('loadfill').style.width = (p * 100) + '%';
    $('loadtext').textContent = p < .5 ? 'STARTING' : p < .85 ? 'BUILDING ARENA' : 'READY';
    if (p >= 1) { clearInterval(t); hide('splash'); show('login'); }
  }, 40);
})();

// ---------- login ----------
$('btnGoogle').addEventListener('click', async () => {
  toast('loginStatus', 'Opening Google...');
  const r = await ipcRenderer.invoke('google-signin');
  if (!r.ok) return toast('loginStatus', r.error);
  toast('loginStatus', 'Signing in...');
  const res = await api('/api/google', { idToken: r.idToken });
  if (res.error) return toast('loginStatus', res.error);
  enterLobby(res.token, res.profile);
});
$('btnGuest').addEventListener('click', () => {
  enterLobby('', { id: 'DZ-GUEST', email: 'guest@local', nick: 'GUEST', displayName: 'Guest', coins: 0, level: 1, xp: 0 });
});
$('btnSignout').addEventListener('click', () => {
  if (S.socket) S.socket.close();
  S.online = false; S.token = ''; S.profile = null;
  hide('lobby'); show('login');
});

function enterLobby(token, profile) {
  S.token = token; S.profile = profile;
  $('topNick').textContent = profile.displayName || profile.nick;
  $('topLevel').textContent = profile.level || 1;
  $('topCoins').textContent = profile.coins || 0;
  $('userId').textContent = 'ID: ' + profile.id;
  hide('login'); show('lobby');
  renderAll();
  if (token) connect();
}

// ---------- online ----------
function connect() {
  const wsUrl = S.server.replace(/^http/, 'ws') + '/ws?token=' + encodeURIComponent(S.token);
  let ws;
  try { ws = new WebSocket(wsUrl); } catch { return; }
  S.socket = ws;
  ws.onopen = () => { S.online = true; $('onlineDot').classList.add('on'); $('onlineLabel').textContent = 'ONLINE'; };
  ws.onclose = () => { S.online = false; $('onlineDot').classList.remove('on'); $('onlineLabel').textContent = 'OFFLINE'; };
  ws.onmessage = ev => {
    let m; try { m = JSON.parse(ev.data); } catch { return; }
    if (m.type === 'welcome') {
      S.friends = m.friends || []; S.requests = m.requests || []; S.chat = m.chat || [];
      renderFriends(); renderChat();
    }
    if (m.type === 'queue') toast('queueStatus', m.count + ' player(s) searching...');
    if (m.type === 'match:start') {
      toast('queueStatus', 'Match found!');
      S.queueing = false; S.match = m.match;
      startMatch(true);
    }
    if (m.type === 'chat') { S.chat.push(m); renderChat(); }
    if (m.type === 'friend:request') { S.requests.push(m.from); renderFriends(); notify('Friend request from ' + (m.nick || m.from)); }
    if (m.type === 'friend:list') { S.friends = m.friends || []; renderFriends(); }
    if (m.type === 'match:state' && S.match && window.DZ3D) window.DZ3D.remoteState(m);
    if (m.type === 'match:shot' && S.match && window.DZ3D) window.DZ3D.remoteShot(m);
    if (m.type === 'match:end') { toast('result', 'Match ended.'); }
    if (m.type === 'error') toast(m.target === 'friend' ? 'friendStatus' : 'queueStatus', m.message);
  };
}
function send(type, data) {
  if (S.socket && S.socket.readyState === 1) S.socket.send(JSON.stringify({ type, ...data }));
}

// ---------- navigation ----------
document.querySelectorAll('.nav-item').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.nav-item').forEach(x => x.classList.remove('active'));
  b.classList.add('active');
  S.page = b.dataset.page;
  document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
  $('page-' + S.page).classList.remove('hidden');
}));
document.querySelectorAll('[data-platform]').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('[data-platform]').forEach(x => x.classList.remove('active'));
  b.classList.add('active'); S.platform = b.dataset.platform;
}));
document.querySelectorAll('[data-squad]').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('[data-squad]').forEach(x => x.classList.remove('active'));
  b.classList.add('active'); S.squad = +b.dataset.squad;
}));
document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('[data-mode]').forEach(x => x.classList.remove('active'));
  b.classList.add('active'); S.mode = b.dataset.mode;
}));

$('btnFind').addEventListener('click', () => {
  if (!S.online) return toast('queueStatus', 'Go online with Google to find a match.');
  if (S.queueing) {
    S.queueing = false; send('queue:leave', {}); $('btnFind').textContent = 'FIND MATCH';
    toast('queueStatus', 'Search cancelled.'); return;
  }
  S.queueing = true; $('btnFind').textContent = 'CANCEL SEARCH';
  toast('queueStatus', 'Searching...');
  send('queue:join', { mode: S.platform, teamSize: S.squad, gameMode: S.mode });
});

// ---------- friends / chat ----------
$('btnAddFriend').addEventListener('click', () => {
  const value = $('addFriend').value.trim();
  if (!value) return toast('friendStatus', 'Enter a UserID, Nick or Gmail.');
  if (S.online) { send('friend:add', { value }); toast('friendStatus', 'Request sent.'); }
  else toast('friendStatus', 'Go online with Google to add friends.');
});
$('btnChat').addEventListener('click', () => {
  const text = $('chatInput').value.trim();
  if (!text) return;
  send('chat', { text, scope: 'all' }); $('chatInput').value = '';
});
function renderFriends() {
  $('friendList').innerHTML = S.friends.length
    ? S.friends.map(f => `<div class="entry"><span class="grow">${esc(f.displayName || f.nick)} <small>${esc(f.id)}</small></span></div>`).join('')
    : '<div class="entry">No friends yet.</div>';
  $('requestList').innerHTML = S.requests.length
    ? S.requests.map(r => `<div class="entry"><span class="grow">${esc(r.nick || r)}</span><button class="cta small" data-accept="${esc(r.id || r)}">ACCEPT</button></div>`).join('')
    : '<div class="entry">No pending requests.</div>';
  document.querySelectorAll('[data-accept]').forEach(b => b.addEventListener('click', () => {
    send('friend:accept', { id: b.dataset.accept });
  }));
}
function renderChat() {
  $('chatBox').innerHTML = S.chat.slice(-40).map(c =>
    `<div class="${c.from === S.profile?.id ? 'me' : ''}"><b>${esc(c.author)}:</b> ${esc(c.text)}</div>`).join('');
  $('chatBox').scrollTop = $('chatBox').scrollHeight;
}
const esc = s => String(s ?? '').replace(/[<>]/g, '');

// ---------- catalog ----------
function renderAll() {
  $('weaponList').innerHTML = S.weapons.map(w => tile(w.id, w.name, `${w.cls} · ${w.dmg} DMG · ${w.mag} rounds`, S.equipped === w.id, 'equip')).join('');
  $('vaultList').innerHTML = S.owned.map(id => tile(id, id.toUpperCase(), 'Owned', false, '')).join('');
  $('shopList').innerHTML = S.weapons.filter(w => !S.owned.includes(w.id)).map(w => tile(w.id, w.name, '500 coins', false, 'buy')).join('') || '<div class="entry">Everything owned.</div>';
  $('newsList').innerHTML = [
    ['UPDATE', 'Deadzone3D v' + S.version + ' — full 3D release.'],
    ['NEWS', 'Cross-play: PC and mobile share the same matchmaking.'],
    ['PATCH NOTES', 'Google sign-in, friends, chat, ranks and shop.']
  ].map(([c, t]) => `<div class="entry"><b class="red">${c}</b><span class="grow">${esc(t)}</span></div>`).join('');
  $('leaderList').innerHTML = `<div class="entry"><span class="grow">${esc(S.profile?.nick || '—')}</span><b>LV ${S.profile?.level || 1}</b></div>`;
  $('notifList').innerHTML = S.notifications.length ? S.notifications.map(n => `<div class="entry">${esc(n)}</div>`).join('') : '<div class="entry">No notifications.</div>';
  renderFriends(); renderChat();
}
function tile(id, name, sub, equipped, action) {
  return `<div class="tile ${equipped ? 'equipped' : ''}" data-id="${esc(id)}" data-action="${action}"><b>${esc(name)}</b><small>${esc(sub)}</small></div>`;
}
document.querySelectorAll('#weaponList,#vaultList,#shopList').forEach(el => el.addEventListener('click', e => {
  const t = e.target.closest('.tile'); if (!t) return;
  if (t.dataset.action === 'equip') {
    S.equipped = t.dataset.id;
    toast('friendStatus', '');
    renderAll();
    if (window.DZ3D) window.DZ3D.setWeapon(S.weapons.find(w => w.id === S.equipped));
  }
  if (t.dataset.action === 'buy') toast('friendStatus', 'Purchase requires the online shop service.');
}));
$('btnGive').addEventListener('click', () => toast('adminStatus', 'Admin tools require server-side permissions.'));

function notify(text) { S.notifications.push(text); if (S.page === 'notifications') renderAll(); }

// ---------- match ----------
let stateTimer = null;
function startMatch(online) {
  hide('lobby');
  window.DZ3D.start({
    online,
    mode: S.mode === 'royale' ? 'royale' : 'duo',
    weapon: S.weapons.find(w => w.id === S.equipped),
    onShot: d => { if (online) send('match:shot', d); },
    onEnd: stats => {
      if (online) send('match:end', stats);
      $('result').textContent = stats.kills + ' kills · ' + (S.match ? S.match.id : 'SOLO');
    }
  });
  $('hudMode').textContent = (S.platform === 'mobile' ? 'MOBILE' : 'PC') + ' · ' + (S.mode === 'royale' ? 'ROYALE' : 'NORMAL');
  if (online) {
    clearInterval(stateTimer);
    stateTimer = setInterval(() => {
      if (window.DZ3D && S.match) send('match:state', window.DZ3D.state());
    }, 100);
  }
}
$('btnPause').addEventListener('click', () => { if (window.DZ3D) window.DZ3D.togglePause(); });
$('resume').addEventListener('click', () => { hide('pause'); if (window.DZ3D) window.DZ3D.togglePause(); });
$('again').addEventListener('click', () => { hide('gameover'); startMatch(!!S.match); });
function quitToLobby() {
  clearInterval(stateTimer);
  if (window.DZ3D) window.DZ3D.quit();
  if (S.match) { send('match:leave', {}); S.match = null; }
  hide('hud'); hide('pause'); hide('gameover'); show('lobby');
}
$('quit').addEventListener('click', quitToLobby);
$('quit2').addEventListener('click', quitToLobby);
