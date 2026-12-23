// Deadzone3D — Electron launcher + Google OAuth (loopback) + local config.
const { app, BrowserWindow, shell, ipcMain } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Software WebGL fallback and full-speed timers.
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');

const REDIRECT = 'http://127.0.0.1:53682/';
const PORT = 53682;

function appPath(...p) { return path.join(__dirname, ...p); }
function userDir() {
  return path.join(process.env.LOCALAPPDATA || app.getPath('userData'), 'Deadzone3D');
}
function readJson(file, fallback) {
  for (const p of [path.join(userDir(), file), appPath('config', file)]) {
    try { if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf8')); } catch {}
  }
  return fallback;
}
function googleConfig() {
  const c = readJson('Google.json', {});
  return { enabled: !!c.Enabled, clientId: c.ClientId || '', clientSecret: c.ClientSecret || '' };
}
function serverUrl() {
  const c = readJson('Server.json', {});
  return (c.url || 'https://deadzone2d.onrender.com').replace(/\/$/, '');
}

function parseQuery(q) {
  const d = {};
  for (const pair of q.split('&')) {
    if (!pair) continue;
    const i = pair.indexOf('=');
    d[decodeURIComponent(i < 0 ? pair : pair.slice(0, i))] = i < 0 ? '' : decodeURIComponent(pair.slice(i + 1));
  }
  return d;
}

async function googleSignIn() {
  const cfg = googleConfig();
  if (!cfg.enabled || !cfg.clientId || !cfg.clientSecret)
    return { ok: false, error: 'Google sign-in is not available on this installation. Use Guest mode.' };

  const state = crypto.randomBytes(16).toString('hex');
  const url = 'https://accounts.google.com/o/oauth2/v2/auth?response_type=code' +
    '&client_id=' + encodeURIComponent(cfg.clientId) +
    '&redirect_uri=' + encodeURIComponent(REDIRECT) +
    '&scope=' + encodeURIComponent('openid email profile') +
    '&state=' + state + '&prompt=select_account&access_type=online';

  return new Promise(resolve => {
    let done = false;
    const finish = r => { if (done) return; done = true; try { srv.close(); } catch {} clearTimeout(timer); resolve(r); };
    const srv = http.createServer((req, res) => {
      const q = parseQuery(req.url.split('?')[1] || '');
      // Browsers request /favicon.ico on the loopback page. Ignore anything that is not
      // the OAuth callback, otherwise the state check fails before Google redirects.
      if (!q.code && !q.state && !q.error) {
        res.writeHead(404); res.end(); return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<html><body style="background:#0F1923;color:#ECE8E1;font-family:Arial;text-align:center;padding:60px">' +
        '<h1 style="color:#ff4655">DEADZONE3D</h1><p>You can close this window and return to the game.</p></body></html>');
      if (q.error) return finish({ ok: false, error: 'Google sign-in was cancelled: ' + q.error });
      if (q.state !== state) return finish({ ok: false, error: 'Invalid OAuth state. Please try again.' });
      if (!q.code) return finish({ ok: false, error: 'Google did not return a code.' });
      (async () => {
        try {
          const body = new URLSearchParams({
            code: q.code, client_id: cfg.clientId, client_secret: cfg.clientSecret,
            redirect_uri: REDIRECT, grant_type: 'authorization_code'
          });
          const tr = await fetch('https://oauth2.googleapis.com/token', {
            method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString()
          });
          const tj = await tr.json();
          if (!tr.ok) return finish({ ok: false, error: 'Google token exchange failed: ' + (tj.error_description || tj.error || '') });
          finish({ ok: true, idToken: tj.id_token || '', accessToken: tj.access_token || '' });
        } catch (e) { finish({ ok: false, error: 'Google sign-in failed: ' + e.message }); }
      })();
    });
    srv.on('error', () => finish({ ok: false, error: 'Could not open the local sign-in port.' }));
    srv.listen(PORT, '127.0.0.1', () => shell.openExternal(url));
    const timer = setTimeout(() => finish({ ok: false, error: 'Timed out waiting for Google sign-in.' }), 5 * 60 * 1000);
  });
}

let win;
function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 720, minWidth: 960, minHeight: 540,
    icon: appPath('assets', 'icon.png'), backgroundColor: '#0f1923',
    webPreferences: { nodeIntegration: true, contextIsolation: false, webSecurity: false }
  });
  win.setMenuBarVisibility(false);
  win.loadFile('game.html');
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
}

app.whenReady().then(() => {
  ipcMain.handle('google-signin', googleSignIn);
  ipcMain.handle('server-url', () => serverUrl());
  ipcMain.handle('app-version', () => require('./package.json').version);
  ipcMain.handle('open-external', (_e, url) => shell.openExternal(url));
  ipcMain.handle('win-min', () => { if (win) win.minimize(); });
  ipcMain.handle('win-close', () => { if (win) win.close(); });
  createWindow();
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });

