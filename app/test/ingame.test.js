const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const source = fs.readFileSync(path.join(__dirname, '../../tv-app/static/js/ingame.js'), 'utf8');

// ingame.js roda no navegador da TV: aqui recebe uma página de mentira que anota o que foi enviado ao PC
function load() {
  const seen = { quality: [], sent: [], launched: [], saver: [], timers: [], listeners: {}, clock: 0 };
  const any = () => {
    const o = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : o), apply: () => o });
    return o;
  };
  const page = any();
  // $(função) roda na hora, como numa página já carregada
  const $ = new Proxy(function () {}, { get: (t, k) => page[k], apply: (t, self, args) => (typeof args[0] === 'function' ? args[0]() : page) });
  const context = {
    console: { log() {}, warn() {}, error() {} },
    window: { addEventListener: (n, f) => { seen.listeners[n] = f; } },
    navigator: {},
    webapis: { appcommon: { AppCommonScreenSaverState: { SCREEN_SAVER_OFF: 'off', SCREEN_SAVER_ON: 'on' }, setScreenSaver: (s) => seen.saver.push(s) } },
    $: $,
    Date: { now: () => seen.clock },
    setTimeout: (f) => { seen.timers.push(f); return seen.timers.length; },
    clearTimeout: (id) => { seen.timers[id - 1] = null; },
    setInterval: (f) => { seen.tick = f; return 1; },
    clearInterval: () => {},
    sendMessage: (m, p) => seen.sent.push([m, Array.from(p)]),
    getData: () => {}, storeData: () => {},
    createTcPad: () => ({ update() {}, release() {} }),
    TcQuality: { isSuper: () => !!seen.superGame, setSuper: (on) => { seen.superGame = on; }, name: () => 'JOGO', label: (w) => w, step: (w, d) => seen.quality.push(w + ':' + d) },
    TcStats: { clear() {}, add() {}, parse() {} },
    TizenCast: { monitors: (h, done) => { seen.asked = h; done([{ name: 'A' }, { name: 'B' }, { name: 'C' }]); }, textFocus: (h, done) => done(!!seen.textField) },
    isGamepadInputEnabled: () => true,
    snackbarLogLong: () => {},
    launchGame: (h, a) => seen.launched.push(a),
    showApps: () => {}, launchFailed: () => {},
    isInGame: true
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../../tv-app/static/js/tcidioma.js'), 'utf8'), context);
  vm.runInContext(source, context);
  const game = vm.runInContext('TcGame', context);
  const down = (k) => game.keydown({ keyCode: k, preventDefault() {} });
  const up = (k) => { const f = seen.listeners.keyup; if (f) f({ keyCode: k }); };
  return { c: context, seen: seen, game: game, down: down, up: up };
}
const settle = () => new Promise((r) => setImmediate(r));
const host = (online) => ({ refreshServerInfo: () => (online ? Promise.resolve() : Promise.reject(-1)) });
const runTimers = async (t) => {
  for (let i = 0; i < t.seen.timers.length; i++) {
    const f = t.seen.timers[i];
    t.seen.timers[i] = null;
    if (f) { f(); await settle(); }
  }
};

test('botão vermelho faz clique direito e não sai do jogo', () => {
  const t = load();
  assert.strictEqual(t.down(403), true);
  assert.deepStrictEqual(t.seen.sent, [['mouseButton', [3, true]], ['mouseButton', [3, false]]]);
});

test('canal + e - rolam a página', () => {
  const t = load();
  t.down(427); t.down(428);
  assert.deepStrictEqual(t.seen.sent, [['mouseScroll', [2]], ['mouseScroll', [-2]]]);
});

test('botão amarelo passa as setas e o OK para o teclado', () => {
  const t = load();
  t.down(405);
  t.seen.sent.length = 0;
  t.down(37); t.down(37); t.up(37);
  t.down(13); t.up(13);
  assert.deepStrictEqual(t.seen.sent.filter((s) => s[0] === 'key'),
    [['key', [37, true]], ['key', [37, false]], ['key', [13, true]], ['key', [13, false]]]);
});

test('tela da TV não descansa durante o jogo', () => {
  const t = load();
  t.game.streamStarting(1);
  t.game.streamEnded(host(true), 0);
  assert.deepStrictEqual(t.seen.saver, ['off', 'on']);
});

test('conexão que cai é refeita sozinha', async () => {
  const t = load();
  t.game.streamStarting(7);
  t.seen.clock = 60000;
  t.c.isInGame = false; // messages.js faz isso antes de avisar o fim
  t.game.streamEnded(host(true), -1);
  await runTimers(t);
  assert.deepStrictEqual(t.seen.launched, [7]);
});

test('sair de propósito ou falhar logo no começo não reconecta', async () => {
  const t = load();
  t.game.streamStarting(7);
  t.seen.clock = 60000;
  t.game.streamEnded(host(true), 0);
  t.game.streamStarting(7);
  t.seen.clock = 61000;
  t.game.streamEnded(host(true), -100);
  await runTimers(t);
  assert.deepStrictEqual(t.seen.launched, []);
});

test('apertar qualquer botão cancela a reconexão', async () => {
  const t = load();
  t.game.streamStarting(7);
  t.seen.clock = 60000;
  t.game.streamEnded(host(true), -1);
  t.c.isInGame = false;
  t.down(40);
  await runTimers(t);
  assert.deepStrictEqual(t.seen.launched, []);
});

test('com o computador fora do ar tenta 5 vezes e desiste', async () => {
  const t = load();
  let asked = 0;
  t.game.streamStarting(7);
  t.seen.clock = 60000;
  t.game.streamEnded({ refreshServerInfo: () => { asked++; return Promise.reject(-1); } }, -1);
  await runTimers(t);
  assert.strictEqual(asked, 5);
  assert.deepStrictEqual(t.seen.launched, []);
});

test('Mostrar monitor abre a lista do computador e troca para o escolhido', () => {
  const t = load();
  const pc = { address: 'pc' };
  t.game.streamStarting(1, pc);
  t.seen.sent.length = 0;
  t.down(10009);
  for (let i = 0; i < 2; i++) t.down(40); // Vídeo
  t.down(13);
  for (let i = 0; i < 4; i++) t.down(40); // Mostrar monitor
  t.down(13);
  assert.strictEqual(t.seen.asked, pc);
  t.down(40); t.down(40); // terceiro monitor
  t.down(13);
  assert.deepStrictEqual(t.seen.sent.filter((s) => s[0] === 'key' && s[1][1]).map((s) => s[1][0]), [162, 164, 160, 114]);
});

const clicks = (t) => t.seen.sent.filter((s) => s[0] === 'mouseButton').map((s) => s[1].join(':'));

test('toque curto no OK é clique esquerdo', async () => {
  const t = load();
  t.down(13); t.up(13);
  await runTimers(t);
  assert.deepStrictEqual(clicks(t), ['1:true', '1:false']);
});

test('segurar o OK vira clique direito', async () => {
  const t = load();
  t.down(13); t.down(13);
  await runTimers(t);
  t.up(13);
  assert.deepStrictEqual(clicks(t), ['3:true', '3:false']);
});

test('OK mais setas continua arrastando', async () => {
  const t = load();
  t.down(13); t.down(39);
  await runTimers(t);
  assert.deepStrictEqual(clicks(t), ['1:true']);
  t.up(39); t.up(13);
  assert.deepStrictEqual(clicks(t), ['1:true', '1:false']);
});

// segura uma seta por ms milissegundos e devolve os passos horizontais enviados em cada intervalo
function hold(t, ms) {
  const steps = [];
  for (let end = t.seen.clock + ms; t.seen.clock < end;) {
    t.seen.clock += 16;
    t.down(39); // o controle repete a tecla enquanto ela está apertada
    t.seen.sent.length = 0;
    t.seen.tick();
    steps.push(t.seen.sent.length ? t.seen.sent[0][1][0] : 0);
  }
  return steps;
}

test('toque curto na seta anda só 3 pixels', () => {
  const t = load();
  t.down(39);
  const tapped = t.seen.sent.slice();
  const after = hold(t, 200);
  assert.deepStrictEqual(tapped, [['mouseMove', [3, 0]]]);
  assert.ok(after.every((d) => d === 0));
});

test('segurando a seta o mouse começa em 1 pixel e acelera até o máximo', () => {
  const t = load();
  t.down(39);
  hold(t, 256);
  assert.ok(hold(t, 400).every((d) => d === 1)); // faixa de precisão
  const ramp = hold(t, 1600);
  assert.ok(ramp.every((d, i) => i === 0 || d >= ramp[i - 1])); // nunca freia enquanto segura
  assert.strictEqual(ramp[ramp.length - 1], 18);
});

test('soltar a seta volta ao passo de precisão', () => {
  const t = load();
  t.down(39);
  hold(t, 2500);
  t.up(39);
  t.seen.sent.length = 0;
  t.down(39);
  assert.deepStrictEqual(t.seen.sent, [['mouseMove', [3, 0]]]);
  assert.ok(hold(t, 200).every((d) => d === 0));
});


const menuOpens = (t) => t.seen.sent.filter((m) => m[0] === 'menuOpen' && m[1][0] === true).length;

test('clique num campo de texto abre o teclado da TV', async () => {
  const t = load();
  t.seen.textField = true;
  t.down(13); t.up(13);
  await runTimers(t);
  assert.strictEqual(menuOpens(t), 1);
});

test('clique fora de campo de texto não abre o teclado', async () => {
  const t = load();
  t.down(13); t.up(13);
  await runTimers(t);
  assert.strictEqual(menuOpens(t), 0);
});

test('menu Qualidade ajusta perfil, resolução, quadros e velocidade durante a transmissão', () => {
  const t = load();
  t.game.streamStarting(1, { address: 'pc' });
  t.down(10009);
  t.down(40); t.down(40); // grupo Vídeo
  t.down(13);
  t.down(39); // perfil seguinte
  t.down(40); t.down(37); // resolução anterior
  t.down(40); t.down(13); // OK também avança os quadros
  t.down(40); t.down(39);
  assert.deepStrictEqual(t.seen.quality, ['preset:1', 'res:-1', 'fps:1', 'mbps:1']);
  t.seen.sent.length = 0;
  t.down(10009); t.down(10009); // volta ao menu principal e ao jogo: reconecta com os valores novos
  assert.ok(t.seen.sent.some((m) => m[0] === 'stopRequest'));
});

test('pausa do controle: com vídeo manda a tecla de mídia, no jogo manda Esc', () => {
  const t = load();
  let media = true;
  t.c.TizenCast.mediaActive = (h, done) => done(media);
  assert.strictEqual(t.down(10252), true);
  assert.deepStrictEqual(t.seen.sent, [['key', [179, true]], ['key', [179, false]]]);
  t.seen.sent.length = 0; media = false; t.seen.clock = 1000;
  t.down(19);
  assert.deepStrictEqual(t.seen.sent, [['key', [27, true]], ['key', [27, false]]]);
});

test('pausa segurada não repete', () => {
  const t = load();
  t.c.TizenCast.mediaActive = (h, done) => done(true);
  t.down(415); t.seen.clock = 100; t.down(415);
  assert.strictEqual(t.seen.sent.length, 2);
});

test('pausa: se o computador já pausou o vídeo, a TV não manda tecla', () => {
  const t = load();
  t.c.TizenCast.mediaActive = (h, done) => done(true, true);
  t.down(10252);
  assert.deepStrictEqual(t.seen.sent, []);
});

test('o que a TV não tem fica apagado, é pulado pelas setas e não é pedido ao computador', () => {
  const t = load();
  t.game.capabilities('{"player":false,"fast":false}');
  t.c.TcQuality.setSuper(true);
  assert.deepStrictEqual(Array.from(t.game.videoOptions()), ['0', '0', '1']);
  const drawn = [];
  const real = t.c.$;
  t.c.$ = (sel) => (typeof sel === 'string' && sel.indexOf('<div') === 0 ? (() => {
    const row = {};
    const o = { text(v) { row.text = v; return o; }, toggleClass(c, on) { row[c] = on; return o; }, on() { return o; }, appendTo() { drawn.push(row); return o; } };
    return o;
  })() : real(sel));
  const redraw = (k) => { drawn.length = 0; t.down(k); return drawn; };
  redraw(10009); // abre o menu
  redraw(40); redraw(40); redraw(13); // entra em Vídeo
  const off = drawn.filter((r) => r['tc-off']).map((r) => r.text);
  assert.deepStrictEqual(off, ['Decodificador rápido (teste): não compatível com esta TV', 'Reprodutor da TV (teste): não compatível com esta TV']);
  for (let i = 0; i < drawn.length + 2; i++) assert.ok(!redraw(40).some((r) => r['tc-sel'] && r['tc-off']), 'seta parou numa opção apagada');
});

test('com o Super jogo ligado, o reprodutor aparece como ligado por ele e não muda', () => {
  const t = load();
  t.c.TcQuality.setSuper(true);
  const drawn = [];
  const real = t.c.$;
  t.c.$ = (sel) => (typeof sel === 'string' && sel.indexOf('<div') === 0 ? (() => {
    const row = {};
    const o = { text(v) { row.text = v; return o; }, toggleClass(c, on) { row[c] = on; return o; }, on() { return o; }, appendTo() { drawn.push(row); return o; } };
    return o;
  })() : real(sel));
  t.down(10009); t.down(40); t.down(40); drawn.length = 0; t.down(13);
  assert.deepStrictEqual(drawn.filter((r) => r['tc-off']).map((r) => r.text), ['Reprodutor da TV: ligado pelo Super jogo']);
});
