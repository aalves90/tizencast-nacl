const test = require('node:test');
const assert = require('node:assert');
const { createTvLink } = require('../tvlink');

function setup(screens) {
  const calls = { pin: [], close: 0 };
  let t = 1000;
  const known = new Set();
  const reqs = [];
  const link = createTvLink({
    sunshine: {
      pendingPairings: async () => [{ id: 'p1', name: 'x', address: '192.168.0.132' }],
      submitPin: async (id, pin, name) => { calls.pin.push([id, pin, name]); return true; },
      closeSession: async () => { calls.close++; return true; }
    },
    store: { has: (id) => known.has(id), add: (id) => known.add(id) },
    now: () => t,
    monitors: () => screens || [],
    textFocus: async () => true,
    onRequest: (r) => reqs.push(r)
  });
  return { link, calls, reqs, tick: (ms) => { t += ms; } };
}
const body = { pin: '0323', deviceId: 'tv1', name: 'TV' };
const ip = '192.168.0.132';

test('caminho feliz: pede, aprova, envia o PIN', async () => {
  const s = setup();
  assert.strictEqual((await s.link.handle('POST', '/pair', body, ip)).status, 202);
  assert.strictEqual(s.calls.pin.length, 0, 'nada antes do clique');
  assert.strictEqual(await s.link.approve(s.reqs[0].id), true);
  assert.deepStrictEqual(s.calls.pin, [['p1', '0323', 'TV']]);
  const st = await s.link.handle('GET', '/pair/status?deviceId=tv1', null, ip);
  assert.strictEqual(st.json.state, 'approved');
});

test('recusa IP de fora e PIN invalido', async () => {
  const s = setup();
  assert.strictEqual((await s.link.handle('POST', '/pair', body, '8.8.8.8')).status, 403);
  assert.strictEqual((await s.link.handle('POST', '/pair', { pin: '12a4', deviceId: 'tv1' }, ip)).status, 400);
  assert.strictEqual((await s.link.handle('POST', '/pair', { pin: '1234' }, ip)).status, 400);
  assert.strictEqual(s.reqs.length, 0);
});

test('pedido expira em 120 s e nao pode ser aprovado depois', async () => {
  const s = setup();
  await s.link.handle('POST', '/pair', body, ip);
  s.tick(121000);
  assert.strictEqual(await s.link.approve(s.reqs[0].id), false);
  assert.strictEqual(s.calls.pin.length, 0);
  assert.strictEqual((await s.link.handle('GET', '/pair/status?deviceId=tv1', null, ip)).json.state, 'expired');
});

test('recusado nao envia PIN', async () => {
  const s = setup();
  await s.link.handle('POST', '/pair', body, ip);
  s.link.deny(s.reqs[0].id);
  assert.strictEqual(await s.link.approve(s.reqs[0].id), false);
  assert.strictEqual((await s.link.handle('GET', '/pair/status?deviceId=tv1', null, ip)).json.state, 'denied');
});

test('release so de aparelho ja aprovado', async () => {
  const s = setup();
  assert.strictEqual((await s.link.handle('POST', '/release', { deviceId: 'tv1' }, ip)).status, 403);
  assert.strictEqual(s.calls.close, 0);
  await s.link.handle('POST', '/pair', body, ip);
  await s.link.approve(s.reqs[0].id);
  assert.strictEqual((await s.link.handle('POST', '/release', { deviceId: 'tv1' }, ip)).status, 200);
  assert.strictEqual(s.calls.close, 1);
});

test('lista de monitores so para aparelho aprovado', async () => {
  const s = setup([{ name: 'A' }, { name: 'B' }]);
  assert.strictEqual((await s.link.handle('GET', '/monitors?deviceId=tv1', null, ip)).status, 403);
  await s.link.handle('POST', '/pair', body, ip);
  await s.link.approve(s.reqs[0].id);
  const r = await s.link.handle('GET', '/monitors?deviceId=tv1', null, ip);
  assert.deepStrictEqual(r.json.monitors, [{ name: 'A' }, { name: 'B' }]);
});

test('campo de texto em foco so para aparelho aprovado', async () => {
  const s = setup();
  assert.strictEqual((await s.link.handle('GET', '/focus?deviceId=tv1', null, ip)).status, 403);
  await s.link.handle('POST', '/pair', body, ip);
  await s.link.approve(s.reqs[0].id);
  assert.deepStrictEqual((await s.link.handle('GET', '/focus?deviceId=tv1', null, ip)).json, { text: true });
});

test('pausa sem resposta do ajudante: a TV não manda tecla nenhuma', async () => {
  const link = createTvLink({ store: { has: () => true }, sunshine: {}, mediaActive: async () => null });
  const r = await link.handle('GET', '/media?deviceId=a', null, '192.168.0.5');
  assert.deepStrictEqual(r.json, { media: true, done: true });
});
