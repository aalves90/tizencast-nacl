'use strict';
// Escolha de qualidade antes de conectar: perfis prontos ou resolução, quadros e Mbps à vontade.
var TcQuality = (function () {
  // TVs com Tizen 2 e 3 (até 2017) não dão conta de 1080p: o Super jogo delas usa 720p
  var OLD_TV = typeof navigator !== 'undefined' && /Tizen [23]\./.test(navigator.userAgent || '');
  var PRESETS = [
    { name: 'JOGO', res: '1280:720', fps: 60, mbps: 10 },
    // ignora as falhas em vez de parar; "super" é um modo, então vale mesmo se os valores forem ajustados
    { name: 'SUPER JOGO', res: OLD_TV ? '1280:720' : '1920:1080', fps: 60, mbps: OLD_TV ? 10 : 20, super: true },
    { name: 'JOGO HD', res: '1920:1080', fps: 60, mbps: 20 },
    { name: 'MÁXIMA', res: '1920:1080', fps: 60, mbps: 40 },
    { name: 'ECONÔMICA', res: '1280:720', fps: 30, mbps: 5 }
  ];
  var RES = ['858:480', '1280:720', '1920:1080', '2560:1440', '3840:2160'];
  var RES_LABEL = { '858:480': '480p', '1280:720': '720p', '1920:1080': '1080p', '2560:1440': '1440p', '3840:2160': '4K' };
  var FPS = [30, 60];
  var MBPS = [2, 3, 5, 8, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100];
  var ROWS = ['preset', 'res', 'fps', 'mbps', 'done'];
  var row = 0, opened = false, custom = null, then = null, superOn = false;

  function copy(s) {
    var c = { res: s.res, fps: Number(s.fps), mbps: Number(s.mbps) };
    if (s.super) c.super = true;
    return c;
  }
  function same(a, b) { return a.res === b.res && Number(a.fps) === Number(b.fps) && Number(a.mbps) === Number(b.mbps); }
  function matches(a, b) { return a.super || b.super ? !!a.super === !!b.super : same(a, b); }
  function presetIndex(s) {
    for (var i = 0; i < PRESETS.length; i++) if (matches(PRESETS[i], s)) return i;
    return -1;
  }
  function nameOf(s) { var i = presetIndex(s); return i < 0 ? 'PERSONALIZADA' : PRESETS[i].name; }
  function around(list, value, dir) { return list[(list.indexOf(value) + dir + list.length) % list.length]; }

  // Novo conjunto de valores ao apertar esquerda (-1) ou direita (+1) numa linha
  function change(s, what, dir, mine) {
    var next = copy(s), i;
    if (what === 'preset') {
      var list = PRESETS.concat(mine && presetIndex(mine) < 0 ? [mine] : []);
      for (i = 0; i < list.length && !matches(list[i], s); i++) {}
      if (i === list.length) i = dir > 0 ? -1 : 0;
      return copy(list[(i + dir + list.length) % list.length]);
    }
    if (what === 'res') next.res = around(RES, next.res, dir);
    if (what === 'fps') next.fps = around(FPS, next.fps, dir);
    if (what === 'mbps') {
      var steps = dir > 0 ? MBPS : MBPS.slice().reverse();
      for (i = 0; i < steps.length; i++) {
        if (dir > 0 ? steps[i] > next.mbps : steps[i] < next.mbps) { next.mbps = steps[i]; break; }
      }
    }
    return next;
  }

  /* ---------- Na tela ---------- */
  function current() {
    return copy({ res: $('#selectResolution').data('value'), fps: $('#selectFramerate').data('value'), mbps: $('#bitrateSlider').val(), super: superOn });
  }
  function setSuper(on) {
    superOn = !!on;
    storeData('tcSuper', superOn, null);
  }
  function apply(s) {
    setSuper(s.super);
    $('#selectResolution').text(RES_LABEL[s.res]).data('value', s.res);
    $('#selectFramerate').text(s.fps + ' FPS').data('value', s.fps);
    $('#bitrateSlider')[0].MaterialSlider.change(String(s.mbps));
    storeData('resolution', s.res, null);
    storeData('frameRate', s.fps, null); // número: é assim que o app lê de volta
    updateBitrateField(); // grava o Mbps e atualiza o botão
  }
  function step(what, dir) {
    var now = current();
    if (presetIndex(now) < 0) { custom = now; storeData('tcCustom', custom, null); }
    apply(change(now, what, dir, custom));
  }
  function summary() {
    var s = current();
    return tr(nameOf(s)) + ' · ' + RES_LABEL[s.res] + ' ' + s.fps + ' · ' + s.mbps + ' Mbps';
  }
  function draw() {
    var s = current();
    var text = {
      preset: tr('Perfil:  ◀ {0} ▶', tr(nameOf(s))),
      res: tr('Resolução:  ◀ {0} ▶', RES_LABEL[s.res]),
      fps: tr('Quadros por segundo:  ◀ {0} ▶', s.fps),
      mbps: tr('Velocidade:  ◀ {0} Mbps ▶', s.mbps),
      done: tr(then ? 'Iniciar' : 'Pronto')
    };
    var box = $('#tcQualityItems').empty();
    ROWS.forEach(function (what, i) {
      $('<div class="tc-item"></div>').text(text[what]).toggleClass('tc-sel', i === row)
        .on('click', function () { row = i; if (what === 'done') accept(); else { step(what, 1); draw(); } }).appendTo(box);
    });
  }
  function refresh() {
    if (!$('#selectResolution').data('value')) return;
    $('#presetBtn').text(tr('QUALIDADE: {0}', summary()));
    if (opened) draw();
    if (typeof TcHome !== 'undefined') TcHome.refresh();
  }
  // start: quando aberto pela tela inicial, o último item inicia a transmissão
  function open(start) {
    if (opened) return;
    then = typeof start === 'function' ? start : null;
    opened = true; row = 0;
    $('#tcQuality').show();
    draw();
    Navigation.push(Views.Quality);
  }
  function close() {
    if (!opened) return;
    opened = false;
    $('#tcQuality').hide();
    Navigation.pop();
  }
  function move(dir) { row = (row + dir + ROWS.length) % ROWS.length; draw(); }
  function turn(dir) { if (ROWS[row] !== 'done') { step(ROWS[row], dir); draw(); } }
  function accept() {
    if (ROWS[row] !== 'done') { turn(1); return; }
    var start = then;
    close();
    if (start) start();
  }

  if (typeof $ === 'function') {
    $(function () {
      $('#presetBtn').on('click', open);
      getData('tcSuper', function (saved) { superOn = !!(saved && saved.tcSuper); refresh(); });
      getData('tcCustom', function (saved) { custom = (saved && saved.tcCustom) || null; });
    });
  }

  function short(s) { return RES_LABEL[s.res] + ' · ' + s.fps + ' · ' + s.mbps + ' Mbps'; }
  return {
    PRESETS: PRESETS,
    summary: summary,
    // os valores que você escolheu (ou null, se nunca mudou nada)
    mine: function () {
      var now = current();
      if (presetIndex(now) < 0) return short(now);
      return custom ? short(custom) : null;
    },
    openMine: function (start) {
      if (presetIndex(current()) >= 0 && custom) apply(custom);
      open(start);
    },
    index: function () { var i = presetIndex(current()); return i < 0 ? PRESETS.length : i; },
    use: function (i) {
      var now = current();
      if (presetIndex(now) < 0) { custom = now; storeData('tcCustom', custom, null); }
      apply(PRESETS[i]);
    },
    nameOf: nameOf, change: change, step: step,
    isSuper: function () { return superOn; },
    setSuper: function (on) { setSuper(on); refresh(); },
    // texto de uma linha (perfil, res, fps ou mbps) com o valor atual
    label: function (what) {
      var s = current();
      if (what === 'preset') return tr('Perfil:  ◀ {0} ▶', tr(nameOf(s)));
      if (what === 'res') return tr('Resolução:  ◀ {0} ▶', RES_LABEL[s.res]);
      if (what === 'fps') return tr('Quadros por segundo:  ◀ {0} ▶', s.fps);
      return tr('Velocidade:  ◀ {0} Mbps ▶', s.mbps);
    }, refresh: refresh, open: open, close: close,
    move: move, turn: turn, accept: accept,
    next: function () { step('preset', 1); },
    name: function () { return nameOf(current()); }
  };
})();
if (typeof module !== 'undefined') module.exports = TcQuality;
