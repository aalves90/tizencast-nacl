const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { EventEmitter } = require('events');
const { createEngine, confText } = require('../engine');

function fake(busy, extra) {
  const log = [];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-engine-'));
  const engine = createEngine(Object.assign({
    exe: 'C:\\x\\sunshine.exe', dir: dir, port: 48989, retryMs: 1,
    portBusy: async () => busy,
    cleanup: async () => log.push(['cleanup']),
    run: async (exe, args) => log.push(['run', args]),
    spawn: (exe, args) => { const c = new EventEmitter(); c.kill = () => c.emit('exit'); log.push(['spawn', args]); c.pid = 1; fake.child = c; return c; }
  }, extra));
  return { engine, log, dir };
}

test('confText usa barras normais e nao aceita quebra de linha no monitor', () => {
  const t = confText('C:\\Users\\a\\engine', 47989, '{abc}\nupnp = enabled');
  assert.match(t, /^port = 47989$/m);
  assert.match(t, /^file_state = C:\/Users\/a\/engine\/state\.json$/m);
  assert.match(t, /^upnp = disabled$/m);
  assert.match(t, /^fec_percentage = 50$/m);
  assert.doesNotMatch(t, /^upnp = enabled$/m);
});

test('start define a senha antes de abrir o motor', async () => {
  const f = fake(false);
  await f.engine.start('{m}');
  assert.deepStrictEqual(f.log.map((x) => x[0]), ['cleanup', 'run', 'spawn']);
  const args = f.log[1][1];
  assert.strictEqual(args[1], '--creds');
  assert.deepStrictEqual(f.engine.getCreds(), { user: args[2], pass: args[3] });
  assert.ok(args[3].length >= 32);
  assert.match(fs.readFileSync(path.join(f.dir, 'sunshine.conf'), 'utf8'), /output_name = \{m\}/);
  assert.strictEqual(f.engine.state(), 'running');
});

test('porta ocupada por outro programa: nao abre o motor', async () => {
  const f = fake(true);
  await f.engine.start('');
  assert.strictEqual(f.engine.state(), 'conflict');
  assert.ok(!f.log.some((x) => x[0] === 'spawn'));
});

async function crash(times) {
  for (let i = 0; i < times; i++) {
    fake.child.emit('exit');
    await new Promise((r) => setTimeout(r, 60));
  }
}
const spawns = (f) => f.log.filter((x) => x[0] === 'spawn').length;

test('quedas seguidas logo ao abrir: desiste depois de 5', async () => {
  const f = fake(false);
  await f.engine.start('');
  await crash(8);
  assert.strictEqual(spawns(f), 6);
});

test('quedas espaçadas (rodou um tempo antes) não acumulam: sempre reabre', async () => {
  const f = fake(false, { stableMs: 25 });
  await f.engine.start('');
  await crash(8);
  assert.strictEqual(spawns(f), 9);
});

test('stop nao reabre; queda inesperada reabre', async () => {
  const f = fake(false);
  await f.engine.start('');
  fake.child.emit('exit');
  await new Promise((r) => setTimeout(r, 30));
  assert.strictEqual(f.log.filter((x) => x[0] === 'spawn').length, 2);
  f.engine.stop();
  await new Promise((r) => setTimeout(r, 30));
  assert.strictEqual(f.log.filter((x) => x[0] === 'spawn').length, 2);
  assert.strictEqual(f.engine.state(), 'stopped');
});

test('painel do motor só abre no próprio computador', () => {
  assert.match(confText('C:\\x', 47989, ''), /^origin_web_ui_allowed = pc$/m);
});

test('trocar de monitor enquanto o motor inicia usa o monitor novo', async () => {
  let release;
  const first = new Promise((r) => { release = r; });
  let runs = 0;
  const f = fake(false, { run: async () => { if (++runs === 1) await first; } });
  f.engine.start('{a}');
  await new Promise((r) => setTimeout(r, 20));
  const done = f.engine.restart('{b}');
  release();
  await done;
  assert.strictEqual(spawns(f), 1);
  assert.match(fs.readFileSync(path.join(f.dir, 'sunshine.conf'), 'utf8'), /output_name = \{b\}/);
});

