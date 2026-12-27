const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const js = (name) => fs.readFileSync(path.join(__dirname, '../../moonlight-src/static/js', name), 'utf8');

// index.js roda no navegador da TV: aqui recebe uma página de mentira que só anota o que aconteceu
function load() {
  const seen = { messages: [], sent: [], apps: 0, controller: 0 };
  const any = () => {
    const o = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '1280:720' : o), apply: () => o });
    return o;
  };
  const context = {
    console: { log() {}, warn() {}, error() {} },
    window: { addEventListener() {}, localStorage: { getItem: () => null } },
    document: { querySelector: () => any(), getElementById: () => any() },
    createTcPoll: () => ({ start() {}, stop() {} }),
    $: any(),
    Controller: { startWatching: () => seen.controller++, stopWatching() {} },
    Navigation: { start() {}, stop() {}, push() {}, pop() {} },
    TcGame: { streamStarting() {} },
    TizenCast: { release: (h, done) => done(false) },
    sendMessage: (m) => { seen.sent.push(m); return Promise.resolve(); },
    seen: seen
  };
  seen.any = context.$;
  vm.createContext(context);
  vm.runInContext(js('tcidioma.js'), context);
  vm.runInContext(js('index.js'), context);
  vm.runInContext('snackbarLog = snackbarLogLong = function (m) { seen.messages.push(m); }; showApps = function () { seen.apps++; }; showHostsAndSettingsMode = function () { seen.apps++; };', context);
  return { c: context, seen: seen };
}
const settle = () => new Promise((r) => setTimeout(r, 20));
const offline = () => ({ paired: true, currentGame: 0, refreshServerInfo: () => Promise.reject(-1) });
const MESSAGE = /Não consegui falar com o computador/;

test('abrir com o computador desligado mostra aviso', async () => {
  const t = load();
  t.c.startGame(offline(), 1);
  await settle();
  assert.strictEqual(t.seen.messages.length, 1);
  assert.match(t.seen.messages[0], MESSAGE);
});

test('falha depois de já estar na tela de carregando volta para a lista', async () => {
  const t = load();
  const host = offline();
  host.refreshServerInfo = () => Promise.resolve();
  host.getAppById = () => Promise.resolve({ title: 'Desktop' });
  host.launchApp = () => Promise.reject(-1);
  host.address = 'pc';
  t.c.generateRemoteInputKey = () => 'k';
  t.c.generateRemoteInputKeyId = () => 1;
  t.c.getConnectedGamepadMask = () => 0;
  t.c.fullscreenNaclModule = () => {};
  t.c.launchGame(host, 1);
  await settle();
  assert.match(t.seen.messages[0], MESSAGE);
  assert.strictEqual(t.seen.apps, 1);
  assert.strictEqual(t.seen.controller, 1);
  assert.strictEqual(vm.runInContext('isInGame', t.c), false);
});

test('sair durante o carregamento não começa a transmissão depois', async () => {
  const t = load();
  let answer;
  const host = { paired: true, currentGame: 0, address: 'pc', refreshServerInfo: () => Promise.resolve(),
    getAppById: () => Promise.resolve({ title: 'Desktop' }), launchApp: () => new Promise((r) => { answer = r; }) };
  Object.assign(t.c, { generateRemoteInputKey: () => 'k', generateRemoteInputKeyId: () => 1, getConnectedGamepadMask: () => 0, fullscreenNaclModule: () => {} });
  // resposta de sucesso do computador
  const xml = { find: () => ({ attr: () => '200', find: () => ({ text: () => 'rtsp' }) }) };
  t.c.$ = Object.assign((x) => (x === xml ? xml : t.seen.any), { parseXML: () => xml });
  t.c.launchGame(host, 1);
  await settle();
  vm.runInContext('isInGame = false', t.c); // o usuário saiu
  answer('<root status_code="200"/>');
  await settle();
  assert.deepStrictEqual(t.seen.sent, []);
});

test('sair do jogo com o computador fora do ar mostra aviso', async () => {
  const t = load();
  t.c.stopGame(offline());
  await settle();
  assert.match(t.seen.messages[0], MESSAGE);
});

test('computador que não responde conta como falha, não como sucesso', async () => {
  const context = { console: { log() {}, warn() {}, error() {} }, sendMessage: () => Promise.reject(-1), window: {} };
  vm.createContext(context);
  vm.runInContext(js('utils.js') + '\nthis.H = NvHTTP;', context);
  const host = { ppkstr: 'cert', _buildUidStr: () => '', _baseUrlHttps: '', _baseUrlHttp: '' };
  await assert.rejects(context.H.prototype.refreshServerInfo.call(host));
});
