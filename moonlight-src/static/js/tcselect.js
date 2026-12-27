'use strict';
// O que já vem selecionado, para abrir o Desktop só apertando OK duas vezes.
var TcSelect = (function () {
  // ids das células da tela de computadores; -1 se ainda não há computador
  function firstHost(ids) {
    for (var i = 0; i < ids.length; i++) if (ids[i] !== 'addHostCell') return i;
    return -1;
  }
  function desktop(titles) {
    for (var i = 0; i < titles.length; i++) if (titles[i].trim().toLowerCase() === 'desktop') return i;
    return titles.length ? 0 : -1;
  }

  function host() {
    if (Navigation.current() !== Views.Hosts) return;
    var cells = document.getElementById('host-grid').children;
    var index = firstHost(Array.prototype.map.call(cells, function (c) { return c.id; }));
    if (index >= 0) Navigation.select(Views.Hosts, index);
  }
  function app() {
    if (Navigation.current() !== Views.Apps) return;
    var cards = document.getElementById('game-grid').children;
    var index = desktop(Array.prototype.map.call(cards, function (c) { return c.title.replace(' (Running)', ''); }));
    if (index < 0) return;
    gameCard = cards[index]; // usado pela navegação (navigation.js)
    Navigation.select(Views.Apps, index);
    gameCard.focus();
  }

  return { firstHost: firstHost, desktop: desktop, host: host, app: app };
})();
if (typeof module !== 'undefined') module.exports = TcSelect;
