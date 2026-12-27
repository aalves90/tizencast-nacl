const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const source = fs.readFileSync(path.join(__dirname, '../../moonlight-src/static/js/tchome.js'), 'utf8');

function load(hosts, quality) {
  const seen = { chosen: [], used: [], clicked: 0, messages: [], panel: null, computers: 0 };
  const any = () => {
    const o = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : o), apply: () => o });
    return o;
  };
  const stack = ['hosts'];
  const Views = { Hosts: 'hosts', HostsNav: 'nav', Home: 'home' };
  const context = {
    console: { log() {}, warn() {}, error() {} },
    $: any(),
    Views: Views,
    Navigation: {
      current: () => stack[stack.length - 1], focusNow() {},
      push: (v) => stack.push(v), pop: () => { if (stack.length > 1) stack.pop(); }, change: (v) => { stack[stack.length - 1] = v; }
    },
    TcQuality: {
      PRESETS: [{ name: 'JOGO' }, { name: 'SUPER JOGO', res: '1920:1080', fps: 60, super: true }, { name: 'JOGO HD' }, { name: 'MÁXIMA' }, { name: 'ECONÔMICA' }],
      index: () => (quality === undefined ? 0 : quality), use: (i) => seen.used.push(i), summary: () => '', mine: () => null, openMine: (start) => { seen.panel = start; }
    },
    TcScreens: { open: (name) => { seen.screen = name; } },
    hosts: hosts,
    hostChosen: (h) => seen.chosen.push(h),
    snackbarLogLong: (m) => seen.messages.push(m),
    getData: () => {}, storeData: () => {},
    gameCard: { click: () => seen.clicked++ }
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../../moonlight-src/static/js/tcidioma.js'), 'utf8'), context);
  vm.runInContext(source, context);
  const home = vm.runInContext('TcHome', context);
  return { home, seen, stack };
}
const pc = (extra) => Object.assign({ serverUid: 'a', hostname: 'PC', online: true, paired: true, pollServer: (done) => done() }, extra);

test('OK no modo aplica a qualidade, conecta e abre a área de trabalho uma vez', () => {
  const host = pc();
  const t = load({ a: host });
  t.home.show();
  t.home.right(); // Super jogo
  t.home.accept();
  assert.deepStrictEqual(t.seen.used, [1]);
  assert.deepStrictEqual(t.seen.chosen, [host]);
  assert.strictEqual(t.stack[t.stack.length - 1], 'hosts');
  t.home.appsReady();
  t.home.appsReady();
  assert.strictEqual(t.seen.clicked, 1);
});

test('o modo usado por último já vem selecionado', () => {
  const t = load({ a: pc() }, 2);
  t.home.show();
  t.home.accept();
  assert.deepStrictEqual(t.seen.used, [2]);
});

test('computador desligado avisa e não tenta abrir', () => {
  const t = load({ a: pc({ online: false }) });
  t.home.show();
  t.home.accept();
  assert.strictEqual(t.seen.chosen.length, 0);
  assert.match(t.seen.messages[0], /desligado/);
  t.home.appsReady();
  assert.strictEqual(t.seen.clicked, 0);
});

test('sem computador salvo, OK leva para a tela de computadores', () => {
  const t = load({});
  t.home.show();
  t.home.accept();
  assert.strictEqual(t.seen.chosen.length, 0);
  assert.strictEqual(t.seen.screen, 'pcs');
});

test('cartão Personalizar abre os ajustes e só inicia quando pedir', () => {
  const t = load({ a: pc() });
  t.home.show();
  for (let i = 0; i < 5; i++) t.home.right();
  t.home.accept();
  assert.strictEqual(t.seen.chosen.length, 0);
  t.seen.panel();
  assert.strictEqual(t.seen.chosen.length, 1);
});

test('seta para baixo chega em Ajustes', () => {
  const t = load({ a: pc() });
  t.home.show();
  t.home.down(); t.home.right();
  t.home.accept();
  assert.strictEqual(t.seen.screen, 'settings');
});

test('do OK até a imagem, a tela de Conectando cobre a lista antiga', () => {
  const t = load({ a: pc() });
  const calls = [];
  t.home.onWait((on) => calls.push(on));
  t.home.show();
  calls.length = 0;
  t.home.accept();
  assert.deepStrictEqual(calls, [true]);
  t.home.show(); // falhou ou saiu: volta ao início e tira a cobertura
  assert.deepStrictEqual(calls, [true, false]);
});
