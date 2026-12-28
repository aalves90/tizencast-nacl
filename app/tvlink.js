'use strict';
// Serviço HTTP na rede local para a TV: pedir pareamento (com clique no PC) e liberar a sessão.
const http = require('http');
const EXPIRES_MS = 120000;

function isLan(ip) {
  const a = String(ip || '').replace(/^::ffff:/, '');
  return /^(10\.|192\.168\.|127\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a) || a === '::1';
}

function createTvLink(opts) {
  const sunshine = opts.sunshine, store = opts.store, now = opts.now || Date.now;
  const onRequest = opts.onRequest || function () {};
  const requests = new Map(); // deviceId -> { id, deviceId, name, pin, address, at, state }
  let seq = 0;

  function current(r) {
    if (r && r.state === 'pending' && now() - r.at > EXPIRES_MS) r.state = 'expired';
    return r;
  }
  function byId(id) { for (const r of requests.values()) if (r.id === id) return current(r); return null; }

  async function handle(method, url, body, ip) {
    if (!isLan(ip)) return { status: 403, json: { error: 'fora da rede local' } };
    const u = new URL(url, 'http://x');
    body = body || {};
    const deviceId = String(body.deviceId || u.searchParams.get('deviceId') || '').slice(0, 64);
    if (method === 'POST' && u.pathname === '/pair') {
      if (!deviceId || !/^\d{4}$/.test(String(body.pin || ''))) return { status: 400, json: { error: 'pedido inválido' } };
      const r = { id: 'r' + (++seq), deviceId: deviceId, name: String(body.name || 'TV').slice(0, 40), pin: String(body.pin), address: String(ip).replace(/^::ffff:/, ''), at: now(), state: 'pending' };
      if (requests.size >= 8 && !requests.has(deviceId)) requests.clear(); // limita memória contra pedidos em massa
      requests.set(deviceId, r);
      onRequest({ id: r.id, name: r.name, address: r.address });
      return { status: 202, json: { state: 'pending' } };
    }
    if (method === 'GET' && u.pathname === '/pair/status') {
      const r = current(requests.get(deviceId));
      return { status: 200, json: { state: r ? r.state : 'none' } };
    }
    if (method === 'GET' && u.pathname === '/monitors') {
      if (!deviceId || !store.has(deviceId)) return { status: 403, json: { error: 'aparelho não aprovado' } };
      return { status: 200, json: { monitors: opts.monitors ? opts.monitors() : [] } };
    }
    if (method === 'GET' && u.pathname === '/focus') {
      if (!deviceId || !store.has(deviceId)) return { status: 403, json: { error: 'aparelho não aprovado' } };
      return { status: 200, json: { text: opts.textFocus ? await opts.textFocus() : false } };
    }
    if (method === 'GET' && u.pathname === '/media') {
      if (!deviceId || !store.has(deviceId)) return { status: 403, json: { error: 'aparelho não aprovado' } };
      const yes = opts.mediaActive ? await opts.mediaActive() : true;
      // done: o computador já pausou, a TV não precisa mandar tecla
      // null: não deu para saber, então a TV não manda nada (Esc no meio de um vídeo atrapalha)
      return { status: 200, json: { media: yes !== false, done: !!opts.mediaActive && yes !== false } };
    }
    if (method === 'POST' && u.pathname === '/release') {
      if (!deviceId || !store.has(deviceId)) return { status: 403, json: { error: 'aparelho não aprovado' } };
      const done = await sunshine.closeSession();
      return { status: done ? 200 : 502, json: { ok: done } };
    }
    return { status: 404, json: { error: 'não encontrado' } };
  }

  async function approve(id) {
    const r = byId(id);
    if (!r || r.state !== 'pending') return false;
    const list = await sunshine.pendingPairings();
    const p = list.find(function (x) { return String(x.address || '').replace(/^::ffff:/, '') === r.address; }) || (list.length === 1 ? list[0] : null);
    if (!p || !(await sunshine.submitPin(p.id, r.pin, r.name))) { r.state = 'denied'; return false; }
    r.state = 'approved';
    store.add(r.deviceId);
    return true;
  }
  function deny(id) { const r = byId(id); if (r && r.state === 'pending') r.state = 'denied'; }

  function listen(port) {
    const server = http.createServer(function (req, res) {
      const headers = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' };
      if (req.method === 'OPTIONS') { res.writeHead(204, headers); return res.end(); }
      let s = '';
      req.on('data', function (d) { s += d; if (s.length > 2000) req.destroy(); });
      req.on('end', function () {
        let body = null;
        try { body = s ? JSON.parse(s) : null; } catch (e) {}
        handle(req.method, req.url, body, req.socket.remoteAddress)
          .catch(function () { return { status: 502, json: { error: 'Sunshine indisponível' } }; })
          .then(function (r) { res.writeHead(r.status, headers); res.end(JSON.stringify(r.json)); });
      });
    });
    server.listen(port || 47995, '0.0.0.0');
    return server;
  }

  return { handle: handle, approve: approve, deny: deny, listen: listen };
}

module.exports = { createTvLink, isLan };
