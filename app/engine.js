'use strict';
// Motor de vídeo (Sunshine embutido): o TizenCast escreve a configuração, cria a senha e liga/desliga.
const fs = require('fs');
const path = require('path');
const net = require('net');
const crypto = require('crypto');
const cp = require('child_process');

function confText(dir, port, monitor) {
  const d = dir.replace(/\\/g, '/');
  const lines = ['port = ' + port, 'upnp = disabled', 'file_apps = ' + d + '/apps.json', 'file_state = ' + d + '/state.json',
    'credentials_file = ' + d + '/state.json', 'log_path = ' + d + '/sunshine.log', 'pkey = ' + d + '/key.pem', 'cert = ' + d + '/cert.pem',
    'system_tray = disabled',
    'origin_web_ui_allowed = pc', // o painel do motor não fica aberto para a rede
    // sobra de correção enviada junto do vídeo (padrão 20%): a TV remonta o que se perdeu sem pedir de novo
    'fec_percentage = 50'];
  const m = String(monitor || '').split(/[\r\n]/)[0].trim();
  if (m) lines.push('output_name = ' + m);
  return lines.join('\n') + '\n';
}

function defaultPortBusy(port) {
  return new Promise(function (res) {
    const s = net.connect({ port: port, host: '127.0.0.1' });
    s.on('connect', function () { s.destroy(); res(true); });
    s.on('error', function () { res(false); });
  });
}
function defaultRun(exe, args) {
  return new Promise(function (res, rej) {
    cp.execFile(exe, args, { cwd: path.dirname(exe), windowsHide: true, timeout: 30000 }, function (err) { if (err) rej(err); else res(); });
  });
}
// Encerra um motor nosso que tenha sobrado de uma execução anterior (só o do nosso caminho).
function defaultCleanup(exe) {
  const q = exe.replace(/'/g, "''");
  return new Promise(function (res) {
    cp.execFile('powershell.exe', ['-NoProfile', '-Command', "Get-Process sunshine -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq '" + q + "' } | Stop-Process -Force"], { windowsHide: true, timeout: 15000 }, function () { res(); });
  });
}

function createEngine(o) {
  const port = o.port || 47989;
  const portBusy = o.portBusy || defaultPortBusy, run = o.run || defaultRun, cleanup = o.cleanup || defaultCleanup;
  const spawn = o.spawn || cp.spawn;
  const onChange = o.onChange || function () {};
  const stableMs = o.stableMs === undefined ? 60000 : o.stableMs;
  let child = null, state = 'stopped', creds = null, monitor = '', wanted = false, fails = 0, timer = null, queue = Promise.resolve(), generation = 0;

  function set(s) { if (s !== state) { state = s; onChange(s); } }

  async function launch() {
    if (!wanted || child) return;
    set('starting');
    const mine = generation; // um stop() no meio do caminho (troca de monitor) abandona esta partida
    try {
      await cleanup(o.exe);
      if (mine !== generation) return;
      if (await portBusy(port)) { set('conflict'); retry(5); return; }
      fs.mkdirSync(o.dir, { recursive: true });
      const conf = path.join(o.dir, 'sunshine.conf');
      fs.writeFileSync(conf, confText(o.dir, port, monitor));
      creds = { user: 'tizencast', pass: crypto.randomBytes(24).toString('hex') }; // nova a cada início, só em memória
      await run(o.exe, [conf, '--creds', creds.user, creds.pass]);
      if (!wanted || mine !== generation) return;
      const c = spawn(o.exe, [conf], { cwd: path.dirname(o.exe), windowsHide: true, stdio: 'ignore' });
      child = c;
      const since = Date.now();
      const gone = function () {
        if (child !== c) return;
        child = null;
        if (Date.now() - since >= stableMs) fails = 0; // rodou bem um tempo: a contagem recomeça
        if (wanted) { set('error'); retry(1); }
      };
      c.on('exit', gone); c.on('error', gone);
      set('running');
    } catch (e) { set('error'); retry(1); }
  }
  function retry(factor) {
    clearTimeout(timer);
    if (factor === 1 && ++fails > 5) return; // desiste depois de 5 quedas; "porta ocupada" continua tentando
    timer = setTimeout(enqueue, (o.retryMs || 3000) * factor);
    if (timer.unref) timer.unref();
  }
  function enqueue() { queue = queue.then(launch); return queue; }

  function stop() {
    wanted = false; generation++; clearTimeout(timer);
    if (child) { const c = child; child = null; try { c.kill(); } catch (e) {} }
    set('stopped');
  }
  function start(m) { monitor = m || ''; wanted = true; fails = 0; return enqueue(); }

  return {
    start: start, stop: stop, port: port,
    restart: function (m) { stop(); return start(m); },
    state: function () { return state; },
    getCreds: function () { return creds; }
  };
}

module.exports = { createEngine, confText };
