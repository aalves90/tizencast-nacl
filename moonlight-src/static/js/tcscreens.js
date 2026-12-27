'use strict';
// Telas de Computadores e Ajustes, no mesmo estilo da tela inicial.
var TcScreens = (function () {
  var TITLES = { pcs: 'Computadores', settings: 'Ajustes' };
  var HINTS = {
    pcs: 'OK usa o computador escolhido. Para baixo: remover.',
    settings: 'OK muda a opção escolhida.'
  };
  var page = 'pcs', row = 0, col = 0, chosen = null;

  function visible() { return Navigation.current() === Views.Page; }
  function toggle(id) {
    document.getElementById(id).click(); // o app já guarda a opção ao clicar
    setTimeout(draw, 200);
  }
  function onOff(value) { return tr(value ? 'Ligado' : 'Desligado'); }
  function checked(id) { return !!document.getElementById(id).checked; }

  function computers() {
    var current = TcHome.current();
    var list = Object.keys(hosts || {}).map(function (k) {
      var h = hosts[k];
      return {
        host: h,
        title: h.hostname,
        text: onOff(h.online) + ' · ' + h.address,
        badge: current && current.serverUid === h.serverUid ? tr('EM USO') : '',
        run: function () { TcHome.use(h); leave(); }
      };
    });
    list.push({ title: tr('+ Adicionar'), text: tr('novo computador'), badge: '', run: function () { addHost(); } });
    return list;
  }
  function settings() {
    return [
      { title: tr('Qualidade'), text: TcQuality.summary(), run: function () { TcQuality.open(); } },
      { title: tr('Som também no computador'), text: onOff(checked('remoteAudioEnabledSwitch')), run: function () { toggle('remoteAudioEnabledSwitch'); } },
      { title: tr('Prender o mouse USB na tela'), text: onOff(checked('mouseLockEnabledSwitch')), run: function () { toggle('mouseLockEnabledSwitch'); } },
      { title: tr('Controle (gamepad) no computador'), text: onOff(isGamepadInputEnabled()), run: function () { setGamepadInputEnabled(!isGamepadInputEnabled()); draw(); } },
      // o nome aparece nos dois idiomas para achar o caminho de volta
      { title: TcLang.get() === 'en' ? 'Language / Idioma' : 'Idioma / Language', text: TcLang.name(), run: function () { TcLang.next(); TcQuality.refresh(); } }
    ];
  }
  // linhas de opções que o controle percorre
  function rows() {
    var out = [];
    if (page === 'pcs') {
      var cards = computers();
      var picked = row === 0 ? cards[Math.min(col, cards.length - 1)] : chosen;
      chosen = picked;
      var links = [{ title: tr('Voltar'), run: leave }];
      if (picked && picked.host) links.unshift({ title: tr('Remover {0}', picked.host.hostname), run: function () { row = 0; col = 0; removeClicked(picked.host); } });
      out = [cards, links];
    } else {
      out = settings().map(function (item) { return [item]; });
      out.push([{ title: tr('Voltar'), run: leave }]);
    }
    return out;
  }

  function draw() {
    if (!visible()) return;
    var all = rows();
    row = Math.min(row, all.length - 1);
    col = Math.min(col, all[row].length - 1);
    $('#tcPageTitle').text(tr(TITLES[page]));
    $('#tcPageHint').text(tr(HINTS[page]));
    var body = $('#tcPageBody').empty().attr('class', 'tc-' + page);
    all.forEach(function (items, r) {
      var line = $('<div class="tc-line"></div>').appendTo(body);
      items.forEach(function (item, c) {
        var box = $('<div></div>').addClass(item.text === undefined ? 'tc-link' : 'tc-box').toggleClass('tc-sel', r === row && c === col);
        $('<b></b>').text(item.title).appendTo(box);
        if (item.text !== undefined) $('<span></span>').text(item.text).appendTo(box);
        if (item.badge) $('<i></i>').text(item.badge).appendTo(box);
        box.on('click', function () { row = r; col = c; accept(); }).appendTo(line);
      });
    });
  }

  function open(name) {
    page = name; row = 0; col = 0; chosen = null;
    if (!visible()) { Navigation.push(Views.Page); Navigation.focusNow(); }
    $('#tcPage').show();
    draw();
  }
  function leave() {
    if (!visible()) return;
    Navigation.pop();
    $('#tcPage').hide();
    TcHome.show();
  }
  function move(dx) {
    var length = rows()[row].length;
    col = (col + dx + length) % length;
    draw();
  }
  function vertical(dy) {
    var length = rows().length;
    var next = (row + dy + length) % length;
    if (next !== row) { row = next; col = page === 'pcs' && next === 0 && chosen ? computers().map(function (i) { return i.host; }).indexOf(chosen.host) : 0; }
    draw();
  }
  function accept() {
    var all = rows();
    var item = all[row] && all[row][col];
    if (item) item.run();
    draw();
  }

  return {
    open: open, back: leave, draw: draw, refresh: draw, accept: accept,
    left: function () { move(-1); }, right: function () { move(1); },
    up: function () { vertical(-1); }, down: function () { vertical(1); }
  };
})();
