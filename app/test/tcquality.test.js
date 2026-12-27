const test = require('node:test');
const assert = require('node:assert');
require('../../moonlight-src/static/js/tcidioma.js');
const Q = require('../../moonlight-src/static/js/tcquality.js');

const jogo = { res: '1280:720', fps: 60, mbps: 10 };

test('reconhece o perfil pelos valores e chama o resto de personalizada', () => {
  assert.strictEqual(Q.nameOf(jogo), 'JOGO');
  assert.strictEqual(Q.nameOf({ res: '1280:720', fps: '60', mbps: '10' }), 'JOGO');
  assert.strictEqual(Q.nameOf({ res: '1280:720', fps: 60, mbps: 15 }), 'PERSONALIZADA');
});

test('cada linha muda só o seu valor', () => {
  assert.deepStrictEqual(Q.change(jogo, 'res', 1), { res: '1920:1080', fps: 60, mbps: 10 });
  assert.deepStrictEqual(Q.change(jogo, 'fps', 1), { res: '1280:720', fps: 30, mbps: 10 });
  assert.deepStrictEqual(Q.change(jogo, 'mbps', 1), { res: '1280:720', fps: 60, mbps: 15 });
  assert.deepStrictEqual(Q.change(jogo, 'mbps', -1), { res: '1280:720', fps: 60, mbps: 8 });
});

test('perfis passam em ordem e a personalizada continua disponível', () => {
  const mine = { res: '1920:1080', fps: 30, mbps: 15 };
  assert.strictEqual(Q.nameOf(Q.change(jogo, 'preset', 1, mine)), 'SUPER JOGO');
  assert.deepStrictEqual(Q.change(jogo, 'preset', -1, mine), mine);
  assert.strictEqual(Q.nameOf(Q.change(mine, 'preset', 1, mine)), 'JOGO');
  assert.strictEqual(Q.nameOf(Q.change(jogo, 'preset', -1, null)), 'ECONÔMICA');
});

test('Super jogo é um modo: continua sendo ele com outros valores, e sair dele pelo perfil desliga', () => {
  const sup = Q.PRESETS[1];
  assert.strictEqual(sup.name, 'SUPER JOGO');
  assert.strictEqual(Q.nameOf(sup), 'SUPER JOGO');
  assert.strictEqual(Q.nameOf(Q.change(sup, 'mbps', 1, null)), 'SUPER JOGO');
  assert.strictEqual(Q.change(sup, 'preset', 1, null).super, undefined);
  assert.strictEqual(Q.nameOf({ res: sup.res, fps: sup.fps, mbps: sup.mbps }), 'JOGO HD');
});

