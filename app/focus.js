'use strict';
// Diz se o clique caiu num campo de texto. Mantém um PowerShell aberto (abrir a cada clique demora).
const fs = require('fs');
const path = require('path');
const cp = require('child_process');

function defaultSpawn() {
  const script = fs.readFileSync(path.join(__dirname, 'focus.ps1'), 'utf8');
  return cp.spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')],
    { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
}

function createFocus(o) {
  o = o || {};
  const spawn = o.spawn || defaultSpawn, timeoutMs = o.timeoutMs || 2000;
  let child = null, waiting = [], rest = '', ready = false;
  const startMs = o.startMs || 15000; // ligar o PowerShell leva alguns segundos

  function answer(yes) { const w = waiting.shift(); if (w) { clearTimeout(w.timer); w.done(yes); } }
  function stop() {
    const c = child;
    child = null; rest = ''; ready = false;
    if (c) { try { c.kill(); } catch (e) {} }
    while (waiting.length) answer(false);
  }
  function start() {
    if (child) return;
    const c = child = spawn();
    c.stdout.on('data', function (d) {
      if (child !== c) return;
      const lines = (rest + d).split(/\r?\n/);
      rest = lines.pop();
      lines.forEach(function (l) {
        if (l === 'ready') {
          ready = true; // a partir daqui o limite de resposta é o curto
          waiting.forEach(function (w) { clearTimeout(w.timer); w.timer = setTimeout(stop, timeoutMs); });
        } else if (l === '0' || l === '1') answer(l === '1');
      });
    });
    const gone = function () { if (child === c) stop(); };
    c.on('exit', gone); c.on('error', gone); c.stdin.on('error', gone);
  }
  function query() {
    return new Promise(function (done) {
      try {
        start();
        // demorou demais: derruba o ajudante para as respostas não ficarem fora de ordem
        waiting.push({ done: done, timer: setTimeout(stop, ready ? timeoutMs : startMs) });
        child.stdin.write('?\n');
      } catch (e) { stop(); done(false); }
    });
  }

  return { start: start, query: query, stop: stop };
}

module.exports = { createFocus };
