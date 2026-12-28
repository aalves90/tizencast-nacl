'use strict';
// TizenCast para Windows: gerencia a ponte (captura de tela), acha a TV na rede,
// guia o Modo Desenvolvedor e instala o app na TV usando o sdb.
const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, shell, clipboard, powerSaveBlocker } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const net = require('net');
const http = require('http');
const { spawn, execFile } = require('child_process');
const { createSunshine, parseDisplays, monitorsForTv } = require('./sunshine');
const { createFocus } = require('./focus');
const { createEngine } = require('./engine');
const { createTvLink } = require('./tvlink');
const i18n = require('./renderer/i18n');
const tr = i18n.tr;

if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }
app.setAppUserModelId('com.tizencast.app');

const hiddenStart = process.argv.indexOf('--hidden') >= 0;
const packaged = app.isPackaged;
const base = packaged ? process.resourcesPath : __dirname;
const P = {
  sdb: packaged ? path.join(base, 'sdb', 'sdb.exe') : path.join(__dirname, 'vendor', 'sdb', 'sdb.exe'),
  wgt: packaged ? path.join(base, 'wgt', 'TizenCast.wgt') : path.join(__dirname, 'vendor', 'wgt', 'TizenCast.wgt'),
  icon: path.join(__dirname, 'build', 'icon.png'),
  engine: packaged ? path.join(base, 'engine', 'sunshine.exe') : path.join(__dirname, 'vendor', 'sunshine', 'sunshine.exe')
};
const DATA = app.getPath('userData');
const PORT = 47995; // serviço que a TV usa para parear e liberar a sessão
const TV_APP_ID = 'TzCast0001';
const TV_APP_FULL = 'TzCast0001.TizenCast';
const TV_TMP = '/home/owner/share/tmp/sdk_tools/tmp/TizenCast.wgt';
try { fs.mkdirSync(DATA, { recursive: true }); } catch (e) {}

/* ---------- Configurações do app ---------- */
const SETTINGS_FILE = path.join(DATA, 'settings.json');
let settings = { autostart: true, keepAwake: true, setupDone: false, lastTv: null };
try { Object.assign(settings, JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'))); } catch (e) {}
i18n.set(settings.lang);
function saveSettings() { try { fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2)); } catch (e) {} }
// Impede o PC de entrar em suspensão enquanto o TizenCast roda (a TV não consegue acordar o PC sozinha)
let psbId = null;
function applyKeepAwake() {
  try {
    if (settings.keepAwake !== false && psbId === null) psbId = powerSaveBlocker.start('prevent-app-suspension');
    else if (settings.keepAwake === false && psbId !== null) { powerSaveBlocker.stop(psbId); psbId = null; }
  } catch (e) {}
}
function applyAutostart() {
  try { app.setLoginItemSettings({ openAtLogin: !!settings.autostart, args: ['--hidden'] }); } catch (e) {}
}

/* ---------- Estado e janela ---------- */
const st = { sun: 'checking', pair: [], monitors: [], monitor: '', log: [] };
let win = null, tray = null, quitting = false;

function lanIps() {
  const out = [], ifs = os.networkInterfaces();
  Object.keys(ifs).forEach(function (name) {
    if (/vEthernet|WSL|Tailscale|VirtualBox|VMware|Hyper-V|Loopback|Bluetooth|Docker|VPN/i.test(name)) return;
    ifs[name].forEach(function (a) {
      if (a.family !== 'IPv4' || a.internal) return;
      const p = a.address.split('.').map(Number);
      const priv = p[0] === 10 || (p[0] === 192 && p[1] === 168) || (p[0] === 172 && p[1] >= 16 && p[1] <= 31);
      if (priv) out.push({ name: name, address: a.address });
    });
  });
  out.sort(function (a, b) { return (b.address.indexOf('192.168') === 0) - (a.address.indexOf('192.168') === 0); });
  return out;
}
function getState() {
  return {
    version: app.getVersion(), sun: st.sun, pair: st.pair, monitors: st.monitors, monitor: st.monitor,
    ips: lanIps(), settings: { autostart: settings.autostart, keepAwake: settings.keepAwake, setupDone: settings.setupDone, lastTv: settings.lastTv }, lang: i18n.get(), log: st.log.slice(-80)
  };
}
function push() { if (win && !win.isDestroyed()) win.webContents.send('state', getState()); updateTray(); }
let logFile = null;
function addLog(line) {
  st.log.push(line); if (st.log.length > 400) st.log.shift();
  try {
    if (!logFile) { logFile = path.join(DATA, 'tizencast.log'); try { if (fs.statSync(logFile).size > 2e6) fs.renameSync(logFile, logFile + '.old'); } catch (e) {} }
    fs.appendFileSync(logFile, new Date().toISOString().slice(11, 23) + ' ' + line + '\n');
  } catch (e) {}
}

/* ---------- Motor de vídeo e pareamento ---------- */
const ENGINE_DATA = path.join(DATA, 'engine');
// TC_ENGINE_PORT só serve para testar com outro servidor já ocupando as portas padrão
const engine = createEngine({ exe: P.engine, dir: ENGINE_DATA, port: Number(process.env.TC_ENGINE_PORT) || 47989, onChange: function (s) { addLog('[motor] ' + s); refreshEngine(); } });
const sunshine = createSunshine({ getCreds: engine.getCreds, port: engine.port + 1 });
const store = {
  has: function (id) { return (settings.approved || []).indexOf(id) >= 0; },
  add: function (id) { settings.approved = (settings.approved || []).filter(function (x) { return x !== id; }).concat(id).slice(-20); saveSettings(); }
};
const focus = createFocus();
focus.start(); // já deixa ligado, para o primeiro clique não esperar
// mesmo ajudante, outro roteiro: se o que está na frente é vídeo, pausa ou continua; se não é, a TV manda Esc
const media = createFocus({ script: 'media.ps1', fallback: null, onDetail: function (t) { addLog('[controle] ' + t); } });
media.start();
const link = createTvLink({
  sunshine: sunshine, store: store,
  textFocus: async function () {
    const yes = await focus.query();
    addLog('[teclado] clique na TV: ' + (yes ? 'campo de texto' : 'não é campo de texto'));
    return yes;
  },
  mediaActive: async function () {
    const yes = await media.query();
    addLog('[controle] pausa na TV: ' + (yes === null ? 'sem resposta, nada enviado' : yes ? 'vídeo' : 'jogo (Esc)'));
    return yes;
  },
  monitors: function () { return monitorsForTv(st.monitors, require('electron').screen.getAllDisplays().length); },
  onRequest: function (r) { st.pair = st.pair.filter(function (x) { return x.address !== r.address; }).concat(r); addLog('[pareamento] pedido de ' + r.name + ' (' + r.address + ')'); push(); showWin(); }
});
async function refreshEngine() {
  const before = JSON.stringify([st.sun, st.monitors, st.monitor]);
  let s = engine.state();
  if (s === 'running' && (await sunshine.check()) !== 'ok') s = 'starting'; // ainda testando o codificador
  st.sun = s; st.monitor = settings.monitor || '';
  try { st.monitors = parseDisplays(fs.readFileSync(path.join(ENGINE_DATA, 'sunshine.log'), 'utf8')); } catch (e) {}
  if (JSON.stringify([st.sun, st.monitors, st.monitor]) !== before) push();
}

function createWindow() {
  win = new BrowserWindow({
    width: 980, height: 720, minWidth: 820, minHeight: 600, show: false, backgroundColor: '#0f1620',
    title: 'TizenCast NaCl', icon: P.icon, autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  win.setMenu(null);
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.once('ready-to-show', function () { if (!hiddenStart || !settings.setupDone) win.show(); });
  win.on('close', function (e) { if (!quitting) { e.preventDefault(); win.hide(); } });
  win.webContents.setWindowOpenHandler(function (d) { shell.openExternal(d.url); return { action: 'deny' }; });
}
function showWin() { if (!win) createWindow(); win.show(); win.focus(); }

function updateTray() {
  if (!tray) return;
  const label = tr({ running: 'pronto', conflict: 'portas ocupadas', error: 'motor de vídeo com problema' }[st.sun] || 'iniciando');
  tray.setToolTip('TizenCast NaCl: ' + label);
}
function createTray() {
  tray = new Tray(nativeImage.createFromPath(P.icon).resize({ width: 32, height: 32 }));
  tray.on('click', showWin);
  trayMenu();
}
function trayMenu() {
  if (!tray) return;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: tr('Abrir TizenCast'), click: showWin },
    { type: 'separator' },
    { label: tr('Sair'), click: function () { quitting = true; app.quit(); } }
  ]));
  updateTray();
}

/* ---------- Firewall ---------- */
const FW_RULES = ['TizenCast TV (rede privada)', 'TizenCast Motor (rede privada)'];
const FW_OLD = ['TizenCast TV', 'TizenCast Motor']; // liberavam também em rede pública
function hasRule(name) {
  return new Promise(function (res) {
    execFile('netsh', ['advfirewall', 'firewall', 'show', 'rule', 'name=' + name, 'verbose'], { windowsHide: true, timeout: 20000 }, function (err, out) {
      res(!err && (name !== FW_RULES[1] || String(out).toLowerCase().indexOf(P.engine.toLowerCase()) >= 0));
    });
  });
}
function firewallOk() { return Promise.all(FW_RULES.map(hasRule)).then(function (r) { return r.every(Boolean); }); }
function openFirewall() {
  const q = function (s) { return "'" + String(s).replace(/'/g, "''") + "'"; };
  const script = FW_OLD.concat(FW_RULES).map(function (n) { return "netsh advfirewall firewall delete rule name=" + q(n) + " | Out-Null"; }).concat(
    "netsh advfirewall firewall add rule name=" + q(FW_RULES[0]) + " dir=in action=allow protocol=TCP localport=" + PORT + " profile=private,domain",
    "netsh advfirewall firewall add rule name=" + q(FW_RULES[1]) + " dir=in action=allow profile=private,domain program=" + q(P.engine)).join('; ');
  // -EncodedCommand evita problemas de aspas com caminhos que têm espaço
  const enc = Buffer.from(script, 'utf16le').toString('base64');
  const ps = "Start-Process powershell -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '-NoProfile','-EncodedCommand','" + enc + "'";
  return new Promise(function (res) {
    execFile('powershell.exe', ['-NoProfile', '-Command', ps], { windowsHide: true }, function () { firewallOk().then(res); });
  });
}
function networkCategory() {
  return new Promise(function (res) {
    execFile('powershell.exe', ['-NoProfile', '-Command', 'Get-NetConnectionProfile | Select-Object InterfaceAlias,NetworkCategory | ConvertTo-Json -Compress'], { windowsHide: true, timeout: 20000 }, function (err, out) {
      try { let j = JSON.parse(out); if (!Array.isArray(j)) j = [j]; res(j); } catch (e) { res([]); }
    });
  });
}

/* ---------- Busca da TV na rede ---------- */
function probe(ip, port, ms) {
  return new Promise(function (res) {
    const s = new net.Socket(); let done = false;
    function f(ok) { if (!done) { done = true; s.destroy(); res(ok); } }
    s.setTimeout(ms); s.on('connect', function () { f(true); }); s.on('timeout', function () { f(false); }); s.on('error', function () { f(false); });
    s.connect(port, ip);
  });
}
function getText(url, ms) {
  return new Promise(function (res) {
    const rq = http.get(url, { timeout: ms }, function (r) { let b = ''; r.setEncoding('utf8'); r.on('data', function (d) { if (b.length < 20000) b += d; }); r.on('end', function () { res(b); }); });
    rq.on('timeout', function () { rq.destroy(); res(''); }); rq.on('error', function () { res(''); });
  });
}
async function inspectTv(ip, loose) {
  const txt = await getText('http://' + ip + ':8001/api/v2/', 2000);
  if (!/amsung/i.test(txt) && !loose) return null;
  let name = tr(loose && !/amsung/i.test(txt) ? 'Possível TV Samsung' : 'TV Samsung'), model = '';
  try { const j = JSON.parse(txt); const d = j.device || {}; name = (d.name || j.name || name).replace(/^\[TV\]\s*/, ''); model = d.modelName || ''; } catch (e) {}
  return { ip: ip, name: name, model: model, devMode: await probe(ip, 26101, 900) };
}
async function scanLan() {
  const mine = lanIps(), targets = [], seen = {};
  mine.forEach(function (m) {
    const p = m.address.split('.'); const b = p[0] + '.' + p[1] + '.' + p[2];
    for (let i = 1; i < 255; i++) { const ip = b + '.' + i; if (ip !== m.address && !seen[ip]) { seen[ip] = 1; targets.push(ip); } }
  });
  const open = []; let idx = 0;
  // Portas típicas de TV Samsung: 8001/8002 (API) e 26101 (Modo Desenvolvedor)
  async function worker() { while (idx < targets.length) { const ip = targets[idx++]; const r = await Promise.all([probe(ip, 8001, 800), probe(ip, 8002, 800), probe(ip, 26101, 800)]); if (r[0] || r[1] || r[2]) open.push(ip); } }
  await Promise.all(Array.apply(null, Array(120)).map(worker));
  const tvs = [];
  for (let i = 0; i < open.length; i++) { const t = await inspectTv(open[i], true); if (t) tvs.push(t); }
  return tvs;
}

/* ---------- Instalação na TV (sdb) ---------- */
function runSdb(args, onLine, timeoutMs) {
  return new Promise(function (res) {
    let out = '', done = false;
    const c = spawn(P.sdb, args, { cwd: path.dirname(P.sdb), windowsHide: true });
    const t = setTimeout(function () { if (!done) { try { c.kill(); } catch (e) {} } }, timeoutMs || 30000);
    function data(d) { const s = d.toString('utf8'); out += s; if (onLine) s.split(/\r?\n/).forEach(function (l) { if (l.trim()) onLine(l.trim()); }); }
    c.stdout.on('data', data); c.stderr.on('data', data);
    c.on('error', function (e) { out += String(e); });
    c.on('close', function (code) { done = true; clearTimeout(t); res({ code: code, out: out }); });
  });
}
async function installTv(ip, send) {
  const tgt = ip + ':26101';
  function fail(code, msg) { send({ done: true, ok: false, code: code, text: msg }); return { ok: false, code: code, message: msg }; }
  if (!fs.existsSync(P.wgt)) return fail('nowgt', tr('Pacote do app da TV não encontrado na instalação.'));
  send({ step: 1, pct: 5, text: tr('Conectando à TV {0}...', ip) });
  await runSdb(['start-server'], null, 10000);
  let r = await runSdb(['connect', ip], null, 15000);
  if (!/connected to|already connected/i.test(r.out) || /failed|cannot/i.test(r.out)) {
    return fail('connect', tr('Não consegui conectar na TV. O Modo Desenvolvedor precisa estar ligado com o IP deste PC e a TV reiniciada (desligue da tomada por 30 segundos).'));
  }
  send({ step: 2, pct: 20, text: tr('Lendo informações da TV...') });
  r = await runSdb(['-s', tgt, 'shell', '0', 'getduid'], null, 15000);
  const duid = r.out.trim().split(/\s+/)[0] || '';
  send({ step: 3, pct: 35, text: tr('Enviando o app para a TV...') });
  r = await runSdb(['-s', tgt, 'push', P.wgt, TV_TMP], null, 60000);
  if (!/pushed/i.test(r.out) || /error|failed/i.test(r.out)) return fail('push', tr('Falha ao enviar o arquivo para a TV: {0}', r.out.trim().slice(0, 200)));
  send({ step: 4, pct: 50, text: tr('Instalando na TV...') });
  let result = '';
  r = await runSdb(['-s', tgt, 'shell', '0', 'vd_appinstall', TV_APP_ID, TV_TMP], function (l) {
    const m = /installing\[(\d+)\]/.exec(l);
    if (m) send({ step: 4, pct: 50 + Math.round(Number(m[1]) * 0.45), text: tr('Instalando na TV... {0}%', m[1]) });
    if (/install completed/i.test(l)) result = 'ok';
    const f = /install failed\[(\d+)\]/i.exec(l); if (f) result = 'fail' + f[1];
    if (/WAS_FALSE/.test(l)) result = result || 'wasfalse';
  }, 90000);
  if (result === 'ok' || /install completed/i.test(r.out)) {
    settings.lastTv = { ip: ip }; saveSettings();
    send({ step: 5, pct: 100, text: tr('App instalado na TV.'), done: true, ok: true, duid: duid });
    return { ok: true, duid: duid };
  }
  if (result === 'wasfalse' || /WAS_FALSE/.test(r.out)) return fail('wasfalse', tr('O instalador da TV não respondeu. Reinicie a TV (desligue da tomada por 30 segundos) e tente de novo.'));
  if (/fail(\d+)/.test(result)) return fail(result, tr('A TV recusou o pacote (erro {0}). Reinicie a TV e tente de novo. Se persistir, confira se o Modo Desenvolvedor está ligado.', result.slice(4)));
  return fail('unknown', tr('A instalação não terminou. Reinicie a TV e tente de novo.'));
}
async function launchTv(ip) {
  await runSdb(['connect', ip], null, 15000);
  const r = await runSdb(['-s', ip + ':26101', 'shell', '0', 'was_execute', TV_APP_FULL], null, 20000);
  return /launch start/i.test(r.out);
}

/* ---------- IPC ---------- */
ipcMain.handle('state', function () { return getState(); });
ipcMain.handle('firewallStatus', async function () { return { ok: await firewallOk(), net: await networkCategory() }; });
ipcMain.handle('netPrivate', function (e, alias) {
  // so aceita o nome de uma interface real deste PC (evita injecao de comando)
  if (!alias || !Object.prototype.hasOwnProperty.call(os.networkInterfaces(), alias) || !/^[\w .()-]+$/.test(alias)) return false;
  const ps = "Start-Process powershell -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '-NoProfile','-Command','Set-NetConnectionProfile -InterfaceAlias ''" + alias + "'' -NetworkCategory Private'";
  return new Promise(function (res) { execFile('powershell.exe', ['-NoProfile', '-Command', ps], { windowsHide: true }, function () { res(true); }); });
});
ipcMain.handle('hide', function () { if (win) win.hide(); return true; });
ipcMain.handle('copy', function (e, text) { clipboard.writeText(String(text)); return true; });
ipcMain.handle('openFirewall', function () { return openFirewall(); });
ipcMain.handle('scanTv', function () { return scanLan(); });
ipcMain.handle('checkTv', async function (e, ip) { const ok = /^\d+\.\d+\.\d+\.\d+$/.test(ip); return { devMode: ok && await probe(ip, 26101, 1200), online: ok && (await probe(ip, 8001, 1200) || await probe(ip, 8002, 1200)) }; });
ipcMain.handle('inspectTv', function (e, ip) { return /^\d+\.\d+\.\d+\.\d+$/.test(ip) ? inspectTv(ip) : null; });
ipcMain.handle('installTv', function (e, ip) {
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(ip)) return { ok: false, message: tr('IP inválido') };
  return installTv(ip, function (p) { if (win && !win.isDestroyed()) win.webContents.send('install', p); });
});
ipcMain.handle('launchTv', function (e, ip) { return /^\d+\.\d+\.\d+\.\d+$/.test(ip) ? launchTv(ip) : false; });
ipcMain.handle('setKeepAwake', function (e, v) { settings.keepAwake = !!v; saveSettings(); applyKeepAwake(); push(); return true; });
ipcMain.handle('setAutostart', function (e, v) { settings.autostart = !!v; saveSettings(); applyAutostart(); push(); return true; });
ipcMain.handle('setLang', function (e, v) { settings.lang = i18n.set(v); saveSettings(); trayMenu(); push(); return settings.lang; });
ipcMain.handle('setupDone', function () { settings.setupDone = true; saveSettings(); push(); return true; });
ipcMain.handle('pairApprove', async function (e, id) {
  let ok = false;
  try { ok = await link.approve(id); } catch (err) { addLog('[pareamento] erro: ' + err.message); }
  st.pair = st.pair.filter(function (x) { return x.id !== id; }); addLog('[pareamento] ' + (ok ? 'aprovado' : 'falhou')); push(); return ok;
});
ipcMain.handle('pairDeny', function (e, id) { link.deny(id); st.pair = st.pair.filter(function (x) { return x.id !== id; }); push(); return true; });
ipcMain.handle('setMonitor', async function (e, id) {
  if (!st.monitors.some(function (m) { return m.id === id; })) return false;
  settings.monitor = id; saveSettings(); await engine.restart(id); refreshEngine(); return true;
});

/* ---------- Ciclo de vida ---------- */
app.on('second-instance', showWin);
app.whenReady().then(function () {
  applyAutostart(); applyKeepAwake();
  createTray();
  createWindow();
  link.listen(PORT).on('error', function (e) { addLog('[rede] porta ' + PORT + ' indisponível: ' + e.message); });
  engine.start(settings.monitor);
  setInterval(refreshEngine, 3000);
});
app.on('before-quit', function () { quitting = true; engine.stop(); });
app.on('window-all-closed', function (e) { e.preventDefault(); });
