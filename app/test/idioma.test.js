const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const TcLang = require('../../moonlight-src/static/js/tcidioma.js');

const tv = path.join(__dirname, '../../moonlight-src');
const read = (f) => fs.readFileSync(path.join(tv, f), 'utf8');
const holes = (s) => (s.match(/\{\d\}/g) || []).sort().join();

// frases que o código passa ao tradutor, mais as marcadas na página
function used() {
  const out = new Set();
  ['index.js', 'messages.js', 'common.js', 'tchome.js', 'tcscreens.js', 'tcquality.js', 'ingame.js', 'tcstats.js'].forEach((f) => {
    const code = read('static/js/' + f);
    const calls = code.match(/\btr\((?:[^()]|\([^()]*\))*\)/g) || [];
    calls.forEach((c) => (c.match(/'(?:[^'\\]|\\.)*'/g) || []).forEach((q) => { const s = q.slice(1, -1); if (/[A-Za-zÀ-ÿ]{2}/.test(s) && !/^status_code$/.test(s)) out.add(s); }));
  });
  const html = read('index.html');
  const marked = /<(\w+)\b[^<>]*\sdata-tr(?=[\s>])[^<>]*>([^<]*)<\/\1>/g;
  let m;
  while ((m = marked.exec(html))) out.add(m[2].replace(/\s+/g, ' ').trim());
  return out;
}

test('toda frase usada na TV tem inglês e espanhol', () => {
  const all = used();
  ['Jogo', 'Jogo HD', 'Máxima', 'Econômica', 'Personalizar', 'você escolhe', 'Computadores', 'Ajustes',
    'JOGO', 'JOGO HD', 'MÁXIMA', 'ECONÔMICA', 'PERSONALIZADA'].forEach((s) => all.add(s));
  assert.ok(all.size > 100, 'poucas frases encontradas: ' + all.size);
  assert.deepStrictEqual([...all].filter((s) => !TcLang.WORDS[s]), []);
  Object.keys(TcLang.WORDS).forEach((k) => TcLang.WORDS[k].forEach((v) => {
    assert.ok(v, k);
    assert.strictEqual(holes(v), holes(k), k);
  }));
});

test('troca de idioma e volta para o português', () => {
  TcLang.set('en');
  assert.strictEqual(TcLang.tr('Conectando ao {0}...', 'PC'), 'Connecting to PC...');
  TcLang.next();
  assert.strictEqual(TcLang.get(), 'es');
  assert.strictEqual(TcLang.tr('Voltar'), 'Volver');
  TcLang.next();
  assert.strictEqual(TcLang.tr('Voltar'), 'Voltar');
  TcLang.set('xx');
  assert.strictEqual(TcLang.get(), 'pt');
});

test('toda frase da janela do computador tem inglês e espanhol', () => {
  const pc = require('../renderer/i18n.js');
  const app = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const missing = [];
  ['main.js', 'renderer/renderer.js'].forEach((f) => {
    for (const m of app(f).matchAll(/\btr\('((?:[^'\\]|\\.)*)'/g)) if (!pc.WORDS[m[1]]) missing.push(m[1]);
  });
  assert.deepStrictEqual(missing, []);
  Object.keys(pc.WORDS).forEach((k) => pc.WORDS[k].forEach((v) => {
    assert.ok(v, k);
    assert.strictEqual(holes(v), holes(k), k);
  }));
  pc.set('es');
  assert.strictEqual(pc.tr('Testando {0}...', '1.2.3.4'), 'Probando 1.2.3.4...');
  pc.set(undefined);
  assert.strictEqual(pc.tr('Sair'), 'Sair');
});
