const test = require('node:test');
const assert = require('node:assert');
const P = require('../../moonlight-src/static/js/tcselect.js');

test('começa no primeiro computador, pulando o botão de adicionar', () => {
  assert.strictEqual(P.firstHost(['addHostCell', 'host-container-a', 'host-container-b']), 1);
  assert.strictEqual(P.firstHost(['addHostCell']), -1);
});

test('na lista de aplicativos começa no Desktop; sem ele, no primeiro', () => {
  assert.strictEqual(P.desktop(['Big Picture', ' desktop ', 'Jogo']), 1);
  assert.strictEqual(P.desktop(['Jogo', 'Outro']), 0);
  assert.strictEqual(P.desktop([]), -1);
});
