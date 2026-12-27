const test = require('node:test');
const assert = require('node:assert');
const { createSunshine, parseDisplays } = require('../sunshine');

function fake(handler) {
  const calls = [];
  const sun = createSunshine({
    getCreds: () => ({ user: 'u', pass: 'p' }),
    request: async (method, path, body, headers) => {
      calls.push({ method, path, body, headers });
      return handler(method, path, body);
    }
  });
  return { sun, calls };
}

test('check distingue parado, senha errada e ok', async () => {
  const off = fake(() => { throw Object.assign(new Error('x'), { code: 'ECONNREFUSED' }); });
  assert.strictEqual(await off.sun.check(), 'offline');
  assert.strictEqual(await fake(() => ({ status: 401, json: null })).sun.check(), 'auth');
  assert.strictEqual(await fake(() => ({ status: 200, json: {} })).sun.check(), 'ok');
});

test('submitPin envia pareamento com autenticacao basica', async () => {
  const f = fake(() => ({ status: 200, json: { status: true } }));
  assert.strictEqual(await f.sun.submitPin('abc', '1234', 'TV'), true);
  const c = f.calls[0];
  assert.strictEqual(c.method + ' ' + c.path, 'POST /api/pin');
  assert.deepStrictEqual(c.body, { pairing_id: 'abc', pin: '1234', name: 'TV' });
  assert.strictEqual(c.headers.Authorization, 'Basic ' + Buffer.from('u:p').toString('base64'));
});

test('submitPin devolve false quando o Sunshine recusa', async () => {
  assert.strictEqual(await fake(() => ({ status: 200, json: { status: false } })).sun.submitPin('a', '1', 'TV'), false);
});

test('pendingPairings devolve a lista ou vazio', async () => {
  const list = [{ id: 'a', name: 'TV', address: '192.168.0.132' }];
  assert.deepStrictEqual(await fake(() => ({ status: 200, json: { pairings: list } })).sun.pendingPairings(), list);
  assert.deepStrictEqual(await fake(() => ({ status: 200, json: {} })).sun.pendingPairings(), []);
});

test('parseDisplays le a ultima lista de monitores do log', () => {
  const block = (n) => '[2026-12-25 12:00:00.000]: Info: Currently available display devices:\n[\n  {\n    "device_id": "{' + n + '}",\n    "display_name": "\\\\\\\\.\\\\DISPLAY1",\n    "friendly_name": "Mon ' + n + '",\n    "info": { "primary": true, "resolution": { "width": 1920, "height": 1080 } }\n  }\n]\n[2026-12-25 12:00:01.000]: Info: fim\n';
  assert.deepStrictEqual(parseDisplays(block('a') + block('b')), [{ id: '{b}', name: 'Mon b', primary: true, width: 1920, height: 1080 }]);
  assert.deepStrictEqual(parseDisplays('nada'), []);
});

test('lista da TV segue a numeracao do Windows e ignora monitor desligado', () => {
  const { parseDisplays, monitorsForTv } = require('../sunshine');
  const devices = [
    { device_id: 'b', display_name: '\\\\.\\DISPLAY10', friendly_name: 'C', info: {} },
    { device_id: 'x', display_name: '', friendly_name: 'Desligado' },
    { device_id: 'a', display_name: '\\\\.\\DISPLAY2', friendly_name: 'B', info: { primary: true, resolution: { width: 1920, height: 1080 } } }
  ];
  const list = parseDisplays('Currently available display devices:\n' + JSON.stringify(devices, null, 2) + '\n');
  assert.deepStrictEqual(list.map((m) => m.name), ['B', 'C']);
  assert.deepStrictEqual(monitorsForTv(list, 2)[0], { name: 'B', primary: true, width: 1920, height: 1080 });
  // ligaram outro monitor depois que o motor iniciou: mostra a quantidade certa, sem nomes
  assert.deepStrictEqual(monitorsForTv(list, 3).map((m) => m.name), ['Monitor 1', 'Monitor 2', 'Monitor 3']);
});
