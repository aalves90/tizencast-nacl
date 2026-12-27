const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const source = fs.readFileSync(path.join(__dirname, '../../moonlight-src/static/js/tcscreens.js'), 'utf8');

function load(hosts) {
  const seen = { used: [], removed: [], added: 0, home: 0, clicks: [], gamepad: [], quality: 0 };
  const any = () => {
    const o = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : o), apply: () => o });
    return o;
  };
  const stack = ['hosts'];
  const context = {
    console: { log() {}, warn() {} },
    $: any(),
    document: { getElementById: (id) => ({ checked: false, click: () => seen.clicks.push(id), innerText: '' }) },
    setTimeout: (f) => f(),
    Views: { Page: 'page' },
    Navigation: { current: () => stack[stack.length - 1], push: (v) => stack.push(v), pop: () => stack.pop(), focusNow() {} },
    hosts: hosts,
    TcHome: { show: () => seen.home++, current: () => Object.values(hosts)[0] || null, use: (h) => seen.used.push(h) },
    TcQuality: { summary: () => 'JOGO', open: () => seen.quality++ },
    addHost: () => seen.added++,
    removeClicked: (h) => seen.removed.push(h),
    isGamepadInputEnabled: () => true,
    setGamepadInputEnabled: (v) => seen.gamepad.push(v)
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../../moonlight-src/static/js/tcidioma.js'), 'utf8'), context);
  vm.runInContext(source, context);
  return { s: vm.runInContext('TcScreens', context), seen, stack };
}
const a = { serverUid: 'a', hostname: 'PC', address: '1', online: true };
const b = { serverUid: 'b', hostname: 'Sala', address: '2', online: false };

test('OK num computador passa a usar ele e volta para o início', () => {
  const t = load({ a, b });
  t.s.open('pcs');
  t.s.right();
  t.s.accept();
  assert.deepStrictEqual(t.seen.used, [b]);
  assert.strictEqual(t.seen.home, 1);
  assert.deepStrictEqual(t.stack, ['hosts']);
});

test('adicionar e remover computador usam as janelas do app', () => {
  const t = load({ a });
  t.s.open('pcs');
  t.s.right(); t.s.accept();
  assert.strictEqual(t.seen.added, 1);
  t.s.left(); t.s.down(); t.s.accept(); // remover o primeiro
  assert.deepStrictEqual(t.seen.removed, [a]);
});

test('ajustes ligam e desligam as opções', () => {
  const t = load({ a });
  t.s.open('settings');
  t.s.accept(); // qualidade
  t.s.down(); t.s.accept(); // som no computador
  t.s.down(); t.s.accept(); // mouse
  t.s.down(); t.s.accept(); // controle
  assert.strictEqual(t.seen.quality, 1);
  assert.deepStrictEqual(t.seen.clicks, ['remoteAudioEnabledSwitch', 'mouseLockEnabledSwitch']);
  assert.deepStrictEqual(t.seen.gamepad, [false]);
});

test('Voltar retorna à tela inicial', () => {
  const t = load({ a });
  t.s.open('settings');
  t.s.back();
  assert.strictEqual(t.seen.home, 1);
  assert.deepStrictEqual(t.stack, ['hosts']);
});
