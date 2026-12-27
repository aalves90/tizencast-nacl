const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('todo botão da janela tem a função correspondente no programa', () => {
  const asked = [...read('preload.js').matchAll(/call\('(\w+)'\)/g)].map((m) => m[1]);
  const handled = [...read('main.js').matchAll(/ipcMain\.handle\('(\w+)'/g)].map((m) => m[1]);
  assert.ok(asked.length > 10);
  assert.deepStrictEqual(asked.filter((c) => handled.indexOf(c) < 0), []);
});

test('a TV abre direto numa tela do TizenCast, sem mostrar a tela antiga', () => {
  const html = read('../moonlight-src/index.html');
  const wait = /<div id="tcWait"[^>]*>/.exec(html)[0];
  assert.ok(wait.indexOf('display: none') < 0, wait);
  assert.ok(html.indexOf('id="tcWait"') > html.indexOf('</main>'), 'a cobertura precisa ficar fora do conteúdo que o app esconde');
});

test('a TV não mostra mensagens em inglês', () => {
  const code = ['index.js', 'messages.js'].map((f) => read('../moonlight-src/static/js/' + f)).join('\n');
  const shown = code.split('\n').filter((l) => /snackbarLog(Long)?\((tr\()?["']|DialogText'\)\.(html|innerHTML)|\$\('#\w*Message'\)\.text\(|^\s*' Are you/.test(l));
  assert.ok(shown.length > 10);
  const english = /Failed|Error|Pairing successful|Loading|Starting|Stopping|Nothing was|Unable|Are you sure|No video|Your network|is busy/;
  assert.deepStrictEqual(shown.filter((l) => english.test(l.replace(/launchFailed|failed\w*[,)]/g, ''))), []);
});

test('os nomes e as telas avisam que é somente para TVs NaCl', () => {
  assert.match(read('../moonlight-src/config.xml'), /<name>TizenCast NaCl<\/name>/);
  const tv = read('../moonlight-src/index.html');
  assert.strictEqual((tv.match(/by aalves90(?! · somente TVs NaCl)/g) || []).length, 0);
  assert.match(read('renderer/index.html'), /<title>TizenCast NaCl<\/title>/);
  assert.match(read('renderer/index.html'), /somente TVs com NaCl/);
  const pkg = JSON.parse(read('package.json'));
  assert.match(pkg.description, /NaCl/);
  assert.match(JSON.stringify(pkg.build), /TizenCast NaCl/);
});

test('o título da tela de conexão não encavala no subtítulo', () => {
  const css = read('../moonlight-src/static/css/style.css');
  assert.match(css, /#tcWait b, #tcWait small, #tcWait p \{ line-height: 1\.35; \}/);
});
