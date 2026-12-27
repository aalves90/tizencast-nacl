'use strict';
// Tela inicial: escolhe o modo de uso, aperta OK e a área de trabalho do computador abre.
var TcHome = (function () {
  var CARDS = [
    { icon: 'pad', title: 'Jogo', text: '720p · 60' },
    { icon: 'bolt', title: 'Super jogo', text: '' },
    { icon: 'tv', title: 'Jogo HD', text: '1080p · 60' },
    { icon: 'film', title: 'Máxima', text: '1080p · 40 Mbps' },
    { icon: 'leaf', title: 'Econômica', text: '720p · 30' },
    { icon: 'sliders', title: 'Personalizar', text: 'você escolhe' }
  ];
  var LINKS = ['Computadores', 'Ajustes'];
  var ICONS = {
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    pad: '<path d="M7 8h10a5 5 0 0 1 4 8c-1.5 2-3 1-5-2H8c-2 3-3.5 4-5 2a5 5 0 0 1 4-8z"/><path d="M8 10v3M6.5 11.5h3M16 11h.01M18 12.5h.01"/>',
    tv: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M8 3l4 3 4-3M8 21h8"/>',
    film: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M17 5v14M3 9h4M3 15h4M17 9h4M17 15h4"/>',
    leaf: '<path d="M5 19c0-9 6-14 15-14 0 9-5 15-13 14zM5 19l8-8"/>',
    sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'
  };
  var row = 0, col = 0, pending = false, moved = false, lastHost = null;

  function host() {
    var list = Object.keys(hosts || {}).map(function (k) { return hosts[k]; });
    var i;
    for (i = 0; i < list.length; i++) if (list[i].serverUid === lastHost) return list[i];
    for (i = 0; i < list.length; i++) if (list[i].paired) return list[i];
    return list[0] || null;
  }

  function draw() {
    var h = host();
    $('#tcHomeHost').text(h ? tr(h.online ? '{0} · ligado' : '{0} · desligado', h.hostname) : tr('Nenhum computador salvo'))
      .toggleClass('tc-on', !!(h && h.online));
    var cards = $('#tcHomeCards').empty();
    CARDS.forEach(function (c, i) {
      var fast = c.icon === 'bolt' ? TcQuality.PRESETS[i] : null; // os valores dependem da TV
      var text = i === CARDS.length - 1 ? TcQuality.mine() || tr(c.text)
        : fast ? (fast.res === '1280:720' ? '720p' : '1080p') + ' · ' + fast.fps : c.text;
      $('<div class="tc-card"></div>')
        .html('<svg viewBox="0 0 24 24">' + ICONS[c.icon] + '</svg><b>' + tr(c.title) + '</b><span>' + text + '</span>')
        .toggleClass('tc-sel', row === 0 && col === i)
        .on('click', function () { row = 0; col = i; accept(); }).appendTo(cards);
    });
    var links = $('#tcHomeLinks').empty();
    LINKS.forEach(function (name, i) {
      $('<span class="tc-link"></span>').text(tr(name)).toggleClass('tc-sel', row === 1 && col === i)
        .on('click', function () { row = 1; col = i; accept(); }).appendTo(links);
    });
  }

  // Cobre o que o app monta por baixo (lista antiga de apps, barra de carregamento) até a imagem chegar
  var listener = null;
  function wait(on) {
    var h = on ? host() : null;
    if (on) $('#tcWaitText').text(h ? tr('Conectando ao {0}...', h.hostname) : tr('Conectando...'));
    $('#tcWait').toggle(!!on);
    if (listener) listener(!!on);
  }

  function visible() { return Navigation.current() === Views.Home; }
  function show() {
    pending = false;
    wait(false);
    if (visible()) { draw(); return; }
    if (Navigation.current() === Views.HostsNav) Navigation.change(Views.Hosts);
    row = 0;
    col = TcQuality.index(); // o modo usado por último; personalizada cai em "Meu"
    moved = false;
    Navigation.push(Views.Home);
    Navigation.focusNow();
    $('#tcHome').show();
    draw();
  }
  function hide() {
    if (!visible()) return;
    Navigation.pop();
    $('#tcHome').hide();
  }
  function screen(name) { hide(); TcScreens.open(name); }
  function use(h) { lastHost = h.serverUid; storeData('tcLastHost', lastHost, null); }

  function open() {
    var h = host();
    if (!h) {
      screen('pcs');
      snackbarLogLong(tr('Escolha "Adicionar" e digite o IP do computador.'));
      return;
    }
    function go() {
      use(h);
      hide();
      pending = true;
      wait(true);
      hostChosen(h); // se precisar parear, o app pede antes de abrir
    }
    if (h.online) { go(); return; }
    h.pollServer(function () {
      if (!visible()) return;
      if (h.online) go();
      else snackbarLogLong(tr('Computador desligado ou fora da rede.'));
      draw();
    });
  }

  function accept() {
    moved = true;
    draw();
    if (row === 1) {
      screen(col === 0 ? 'pcs' : 'settings');
      return;
    }
    if (col === CARDS.length - 1) { TcQuality.openMine(open); return; }
    TcQuality.use(col);
    open();
  }

  function move(dx) {
    var total = row === 0 ? CARDS.length : LINKS.length;
    moved = true;
    col = (col + dx + total) % total;
    draw();
  }
  function down() { if (row === 0) { moved = true; row = 1; col = 0; draw(); } }
  function up() { if (row === 1) { row = 0; col = TcQuality.index(); draw(); } }
  function exit() { try { tizen.application.getCurrentApplication().exit(); } catch (e) { console.warn(e); } }

  // Chamado quando a lista de apps do computador chega (a Área de trabalho já está selecionada)
  function appsReady() {
    if (!pending) return;
    pending = false;
    if (gameCard) gameCard.click();
  }

  if (typeof $ === 'function') {
    $(function () {
      getData('tcLastHost', function (saved) { lastHost = (saved && saved.tcLastHost) || null; });
    });
  }

  return {
    current: host, use: use, wait: wait,
    onWait: function (f) { listener = f; },
    show: show, hide: hide, exit: exit, accept: accept, up: up, down: down,
    left: function () { move(-1); }, right: function () { move(1); },
    // a qualidade salva chega depois que a tela abre: acompanha enquanto ninguém mexeu
    refresh: function () {
      if (!visible()) return;
      if (!moved) col = TcQuality.index();
      draw();
    },
    cancel: function () { pending = false; },
    waiting: function () { return pending; },
    appsReady: appsReady
  };
})();
