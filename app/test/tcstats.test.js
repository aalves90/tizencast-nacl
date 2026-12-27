const test = require('node:test');
const assert = require('node:assert');
require('../../moonlight-src/static/js/tcidioma.js');
const S = require('../../moonlight-src/static/js/tcstats.js');

const sample = { fps: 59.6, recv: 60, lost: 2, mbps: 14.25, rtt: 6, dec: 8.4, host: 3.1 };

test('parse aceita amostra e recusa lixo', () => {
  assert.deepStrictEqual(S.parse(JSON.stringify(sample)), sample);
  assert.strictEqual(S.parse('nao e json'), null);
});

test('atraso estimado soma PC, metade da rede e decodificação', () => {
  assert.strictEqual(S.delay(sample), 15); // 3.1 + 3 + 8.4 = 14.5
  assert.strictEqual(S.delay(Object.assign({}, sample, { rtt: -1 })), null);
});

test('textos mostram os números e a perda em porcentagem', () => {
  const t = S.lines(sample);
  assert.strictEqual(t.fps, '60 FPS');
  assert.strictEqual(t.delay, '15 ms');
  assert.strictEqual(t.detail, 'Rede 6 ms · 14.3 Mb/s · perda 3.2% · decodificação 8 ms');
  assert.strictEqual(S.lines(Object.assign({}, sample, { rtt: -1 })).delay, '-- ms');
});

test('histórico guarda só os últimos valores', () => {
  const h = [];
  for (let i = 0; i < 70; i++) S.push(h, i, 60);
  assert.strictEqual(h.length, 60);
  assert.strictEqual(h[0], 10);
});

test('pontos do gráfico ficam dentro da área e o mais novo encosta na direita', () => {
  const p = S.points([0, 30, 999], 120, 40, 60, 60);
  assert.strictEqual(p.length, 3);
  assert.strictEqual(p[2].x, 120);
  assert.strictEqual(p[0].y, 40);
  assert.strictEqual(p[1].y, 20);
  assert.strictEqual(p[2].y, 0);
});

test('diagnóstico do som diz em que ponto ele para', () => {
  const ok = { aRecv: 200, aDec: 200, aCb: 200, aPlay: 198, aPeak: 16384, aErr: 0, aOut: 1 };
  const say = (change) => S.audio(Object.assign({}, ok, change));
  assert.strictEqual(S.audio({}), '');
  assert.strictEqual(say({ aRecv: 0 }), 'Som: nada chega do computador');
  assert.strictEqual(say({ aOut: 0 }), 'Som: a TV não abriu a saída de áudio');
  assert.strictEqual(say({ aCb: 0, aDec: 0 }), 'Som: a saída de áudio da TV não está tocando');
  assert.strictEqual(say({ aDec: 0, aErr: -2 }), 'Som: chega, mas não decodifica (erro -2)');
  assert.strictEqual(say({ aPeak: 3 }), 'Som: o computador está mandando silêncio');
  assert.strictEqual(say({}), 'Som: tocando na TV (pico 50%)');
});

test('gráfico compara quadros que chegam com os que aparecem', () => {
  assert.strictEqual(S.lines(Object.assign({}, sample, { fps: 13, rfps: 29.6, dfps: 29.9, draw: 61.5 })).frames, 'Quadros: chegam 30 · prontos 30 · aparecem 13 · desenho 62 ms');
});

test('gráfico diz se as opções de teste do vídeo entraram', () => {
  const line = o => S.lines(Object.assign({}, sample, o)).test;
  assert.strictEqual(line({ fast: 1, screen: 0, tv: '' }), 'Rápido: sim · Reprodutor: desligado · Tela direta: não');
  assert.match(line({ tv: 'on' }), /Reprodutor: ligado/);
  assert.match(line({ tv: 'tocar -2' }), /falhou em "tocar -2", usando o normal/);
});

