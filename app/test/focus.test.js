const test = require('node:test');
const assert = require('node:assert');
const { EventEmitter } = require('events');
const { createFocus } = require('../focus');

function fake(reply) {
  const c = new EventEmitter();
  c.stdout = new EventEmitter();
  c.stdin = new EventEmitter();
  c.stdin.write = () => { if (reply !== null) setImmediate(() => c.stdout.emit('data', reply)); };
  c.kill = () => { c.killed = true; };
  return c;
}

test('responde se o clique caiu num campo de texto', async () => {
  assert.strictEqual(await createFocus({ spawn: () => fake('ready\r\n1\r\n') }).query(), true);
  assert.strictEqual(await createFocus({ spawn: () => fake('0\r\n') }).query(), false);
});

test('ajudante travado vira "não" e é derrubado', async () => {
  const c = fake(null);
  assert.strictEqual(await createFocus({ spawn: () => c, timeoutMs: 20 }).query(), false);
  assert.strictEqual(c.killed, true);
});

test('ajudante demorando para ligar não é derrubado', async () => {
  const c = fake(null);
  c.stdin.write = () => {};
  setTimeout(() => c.stdout.emit('data', 'ready\r\n1\r\n'), 60); // liga depois do limite de resposta
  assert.strictEqual(await createFocus({ spawn: () => c, timeoutMs: 20 }).query(), true);
  assert.strictEqual(c.killed, undefined);
});
