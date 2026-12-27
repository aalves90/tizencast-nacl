const test = require('node:test');
const assert = require('node:assert');
const createTcPad = require('../../moonlight-src/static/js/tcpad.js');

const pad = (pressed = [], axes = [0, 0, 0, 0]) => ({
  axes: axes,
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.indexOf(i) >= 0, value: pressed.indexOf(i) >= 0 ? 1 : 0 }))
});
function make() {
  const sent = [];
  return { sent: sent, pad: createTcPad((m, p) => sent.push([m, p])) };
}

test('botão vira tecla uma vez só e solta depois', () => {
  const t = make();
  t.pad.update(pad([0]), 1);
  t.pad.update(pad([0]), 1);
  t.pad.update(pad(), 1);
  assert.deepStrictEqual(t.sent, [['key', [32, true]], ['key', [32, false]]]);
});

test('analógico esquerdo vira WASD e gatilho direito clica', () => {
  const t = make();
  t.pad.update(pad([7], [0, -1, 0, 0]), 1);
  assert.deepStrictEqual(t.sent, [['key', [87, true]], ['mouseButton', [1, true]]]);
});

test('analógico direito move o mouse e a zona morta não', () => {
  const t = make();
  t.pad.update(pad([], [0, 0, 0.1, 0]), 1);
  assert.deepStrictEqual(t.sent, []);
  t.pad.update(pad([], [0, 0, 1, 0]), 1);
  assert.strictEqual(t.sent[0][0], 'mouseMove');
  assert.ok(t.sent[0][1][0] > 0 && t.sent[0][1][1] === 0);
});

test('soltar tudo não deixa tecla presa', () => {
  const t = make();
  t.pad.update(pad([0, 6]), 1);
  t.sent.length = 0;
  t.pad.release();
  assert.deepStrictEqual(t.sent, [['key', [32, false]], ['mouseButton', [3, false]]]);
});
