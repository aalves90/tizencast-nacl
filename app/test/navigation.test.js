const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function element(id) {
  const classes = new Set();
  return {
    id: id,
    classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) },
    dispatchEvent: () => {}, focus: () => {}, blur: () => {},
    marked: () => classes.has('hovered')
  };
}

// navigation.js roda no navegador: aqui ele recebe uma página de mentira
function load(cells) {
  const file = path.join(__dirname, '../../moonlight-src/static/js/navigation.js');
  const context = {
    document: { getElementById: () => ({ children: cells }) },
    window: { addEventListener() {}, removeEventListener() {} },
    Event: function () {}
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(file, 'utf8') + '\nthis.N = Navigation; this.V = Views;', context);
  return context;
}

test('pré-selecionar um computador desmarca o botão de adicionar', () => {
  const cells = [element('addHostCell'), element('host-container-a')];
  const c = load(cells);
  c.N.push(c.V.Hosts); // como na abertura: o primeiro item é marcado
  c.N.select(c.V.Hosts, 1);
  assert.deepStrictEqual(cells.map((x) => x.marked()), [false, true]);
});

// o app mostra tudo que está dentro de <main> ao voltar para as telas; os painéis do jogo ficam fora
test('menu, gráfico e caixa de texto do jogo não ficam dentro da área das telas', () => {
  const html = fs.readFileSync(path.join(__dirname, '../../moonlight-src/index.html'), 'utf8');
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  for (const id of ['tcMenu', 'tcStats', 'tcTextBox']) {
    assert.ok(html.includes('id="' + id + '"'), id + ' existe');
    assert.ok(!main.includes('id="' + id + '"'), id + ' fora de <main>');
  }
});
