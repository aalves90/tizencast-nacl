'use strict';
// Cliente da API local do motor de vídeo.
const https = require('https');

function makeRequest(port) {
  return function (method, path, body, headers) {
    return new Promise(function (resolve, reject) {
      const data = body ? JSON.stringify(body) : null;
      const h = Object.assign({ Origin: 'https://localhost:' + port }, headers);
      if (data) { h['Content-Type'] = 'application/json'; h['Content-Length'] = Buffer.byteLength(data); }
      // certificado autoassinado: aceito apenas porque o destino é sempre localhost
      const req = https.request({ host: 'localhost', port: port, path: path, method: method, headers: h, rejectUnauthorized: false, timeout: 5000 }, function (res) {
        let s = '';
        res.on('data', function (d) { s += d; });
        res.on('end', function () { let json = null; try { json = JSON.parse(s); } catch (e) {} resolve({ status: res.statusCode, json: json }); });
      });
      req.on('timeout', function () { req.destroy(new Error('tempo esgotado')); });
      req.on('error', reject);
      if (data) req.write(data);
      req.end();
    });
  };
}

function createSunshine(opts) {
  const request = opts.request || makeRequest(opts.port || 47990);
  function call(method, path, body) {
    const c = opts.getCreds() || { user: '', pass: '' };
    return request(method, path, body || null, { Authorization: 'Basic ' + Buffer.from(c.user + ':' + c.pass).toString('base64') });
  }
  function ok(r) { return r.status === 200 && !!r.json && r.json.status !== false; }

  return {
    check: async function () {
      let r;
      try { r = await call('GET', '/api/config'); } catch (e) { return 'offline'; }
      return r.status === 200 ? 'ok' : 'auth';
    },
    pendingPairings: async function () {
      const r = await call('GET', '/api/pin');
      return (r.status === 200 && r.json && r.json.pairings) || [];
    },
    submitPin: async function (pairingId, pin, name) {
      const r = await call('POST', '/api/pin', { pairing_id: pairingId, pin: pin, name: name });
      return r.status === 200 && !!r.json && (r.json.status === true || r.json.status === 'true');
    },
    closeSession: async function () { return ok(await call('POST', '/api/apps/close', {})); }
  };
}

// Lista de monitores que o Sunshine escreve no log ao iniciar (usa a mais recente).
function parseDisplays(log) {
  const text = String(log || '').replace(/\r/g, '');
  const at = text.lastIndexOf('Currently available display devices:');
  if (at < 0) return [];
  const start = text.indexOf('[\n', at), end = text.indexOf('\n]', start);
  if (start < 0 || end < 0) return [];
  try {
    // só os ligados, na ordem do Windows (DISPLAY1, DISPLAY2...), que é a dos atalhos de troca
    return JSON.parse(text.slice(start, end + 2)).filter(function (d) { return d.display_name !== ''; }).sort(function (a, b) {
      return String(a.display_name || '').localeCompare(String(b.display_name || ''), 'en', { numeric: true });
    }).map(function (d) {
      const i = d.info || {}, r = i.resolution || {};
      return { id: d.device_id, name: d.friendly_name || d.display_name, primary: !!i.primary, width: r.width, height: r.height };
    });
  } catch (e) { return []; }
}

// O que a TV mostra no menu. A lista é de quando o motor iniciou: se a quantidade mudou, vai só a numeração.
function monitorsForTv(list, liveCount) {
  if (liveCount && liveCount !== list.length) {
    return Array.from({ length: liveCount }, function (_, i) { return { name: 'Monitor ' + (i + 1) }; });
  }
  return list.map(function (m) { return { name: m.name, primary: m.primary, width: m.width, height: m.height }; });
}

module.exports = { createSunshine, parseDisplays, monitorsForTv };
