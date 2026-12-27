const test = require('node:test');
const assert = require('node:assert');
const create = require('../../moonlight-src/static/js/tcpoll.js');

function setup() {
  const timers = new Map();
  let seq = 0;
  const poll = create((fn) => { timers.set(++seq, fn); return seq; }, (id) => timers.delete(id));
  const asked = [];
  const pending = [];
  const ask = (done) => { asked.push(1); pending.push(done); };
  return { poll, timers, asked, pending, ask };
}

test('começar duas vezes não deixa duas repetições', () => {
  const s = setup();
  s.poll.start('pc', true, s.ask, () => {});
  s.poll.start('pc', true, s.ask, () => {});
  assert.strictEqual(s.timers.size, 1);
  s.poll.stop('pc');
  assert.strictEqual(s.timers.size, 0);
});

test('computador desligado: pergunta na hora e só depois repete', () => {
  const s = setup();
  let results = 0;
  s.poll.start('pc', false, s.ask, () => results++);
  assert.strictEqual(s.asked.length, 1);
  assert.strictEqual(s.timers.size, 0);
  s.pending[0]();
  assert.strictEqual(results, 1);
  assert.strictEqual(s.timers.size, 1);
});

test('parar antes da primeira resposta: nada continua perguntando durante o jogo', () => {
  const s = setup();
  let results = 0;
  s.poll.start('pc', false, s.ask, () => results++);
  s.poll.stop('pc');
  s.pending[0]();
  assert.strictEqual(s.timers.size, 0);
  assert.strictEqual(results, 0);
});
