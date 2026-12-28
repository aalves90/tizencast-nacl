'use strict';
// Durante o jogo: o controle da TV vira mouse e teclado, e o botão Voltar abre o menu.
var TcGame = (function () {
  var KEY = { left: 37, up: 38, right: 39, down: 40, ok: 13, back: 10009, imeDone: 65376, imeCancel: 65385,
    playPause: 10252, play: 415, pause: 19,
    red: 403, green: 404, yellow: 405, blue: 406, chUp: 427, chDown: 428 };
  var HOLD_MS = 3000; // segurar o OK por este tempo vira clique direito
  var PAD_SPEEDS = [0.5, 0.75, 1, 1.5, 2];
  var SPEEDS = [5, 10, 18, 28, 40]; // velocidade máxima de cada nível, em pixels do PC a cada 16 ms
  // toque anda TAP px; segurando: espera, depois 1 px por vez (precisão) e só então acelera
  var TAP = 3, WAIT_MS = 250, FINE_MS = 700, RAMP_MS = 900;
  var held = {}, moveTimer = null, moveStart = 0;
  var speed = 2, menuOpen = false, selected = 0, typing = false, okDown = false, okTimer = null, dragging = false;
  var qualityChanged = false, reconnectApp = null, lastApp = null, statsOn = false;
  var arrowsType = false, typed = {}, padKeys = false, padTimer = null, startedAt = 0, retry = null;
  var pcHost = null, items = null;
  var autoKeyboard = true, clicks = 0, pausedAt = null;

  function send(method, params) { sendMessage(method, params || []); }
  function click(button) { send('mouseButton', [button, true]); send('mouseButton', [button, false]); }
  function tapKey(vk) { send('key', [vk, true]); send('key', [vk, false]); }

  /* ---------- Mouse ---------- */
  function step(pixels) {
    var dx = 0, dy = 0, now = Date.now(), k, d;
    for (k in held) {
      // segurança: sem repetição nem soltura por 1 s, considera a tecla solta
      if (now - held[k] > 1000) { delete held[k]; continue; }
      d = pixels;
      if (k === String(KEY.left)) dx -= d;
      if (k === String(KEY.right)) dx += d;
      if (k === String(KEY.up)) dy -= d;
      if (k === String(KEY.down)) dy += d;
    }
    if (dx || dy) send('mouseMove', [dx, dy]);
  }
  function tick() {
    if (!Object.keys(held).length) { stopMoving(); return; }
    step(pixelsAt(Date.now() - moveStart));
  }
  function pixelsAt(ms) {
    if (ms < WAIT_MS) return 0;
    var r = Math.min(1, Math.max(0, ms - FINE_MS) / RAMP_MS);
    return Math.round(1 + (SPEEDS[speed] - 1) * r * r);
  }
  function stopMoving() { held = {}; if (moveTimer) { clearInterval(moveTimer); moveTimer = null; } }

  /* ---------- Pausa: vídeo recebe a tecla de mídia; jogo recebe Esc, que abre o menu dele ---------- */
  function pause() {
    var now = Date.now();
    if (pausedAt !== null && now - pausedAt < 500) return; // tecla segurada ou dois eventos do mesmo toque
    pausedAt = now;
    TizenCast.mediaActive(pcHost, function (media, done) { if (isInGame && !done) tapKey(media ? 179 : 27); });
  }

  /* ---------- OK: toque clica, segurar é clique direito, com seta arrasta ---------- */
  function cancelOk() {
    if (okTimer) { clearTimeout(okTimer); okTimer = null; }
  }
  function pressOk() {
    if (okDown || okTimer) return; // repetição enquanto a tecla está apertada
    okDown = true;
    okTimer = setTimeout(function () {
      okTimer = null;
      if (isInGame && !menuOpen) click(3);
    }, HOLD_MS);
  }
  function startDrag() {
    if (!okTimer) return;
    cancelOk();
    send('mouseButton', [1, true]);
    dragging = true;
  }
  function dropOk() { // menu aberto ou fim do jogo: não clica nada, só solta o que estiver preso
    cancelOk();
    if (dragging) send('mouseButton', [1, false]);
    okDown = false; dragging = false;
  }
  function releaseOk() {
    if (!okDown) return;
    okDown = false;
    if (okTimer) { cancelOk(); click(1); offerKeyboard(); }
    else if (dragging) send('mouseButton', [1, false]);
    dragging = false;
  }

  // Depois do clique, pergunta ao computador se caiu num campo de texto
  function offerKeyboard() {
    var mine = ++clicks;
    if (!autoKeyboard) return;
    setTimeout(function () { // tempo para o computador mover o foco
      if (mine !== clicks || !isInGame || menuOpen || typing) return;
      TizenCast.textFocus(pcHost, function (yes) {
        if (yes && mine === clicks && isInGame && !menuOpen && !typing) openKeyboard();
      });
    }, 300);
  }

  /* ---------- Setas como teclado ---------- */
  function releaseTyped() {
    Object.keys(typed).forEach(function (vk) { send('key', [+vk, false]); });
    typed = {};
  }
  function toggleArrows() {
    stopMoving(); releaseTyped();
    arrowsType = !arrowsType;
    snackbarLogLong(tr(arrowsType ? 'Setas e OK: teclado' : 'Setas e OK: mouse'));
  }
  function toggleStats() { statsOn = !statsOn; storeData('tcStatsOn', statsOn, null); showStats(); }

  /* ---------- Monitor (atalho do próprio motor de vídeo: Ctrl+Alt+Shift+F1, F2...) ---------- */
  function monitorLabel(m, i) {
    var text = (i + 1) + ' - ' + m.name;
    if (m.width) text += '  ' + m.width + 'x' + m.height;
    return text + (m.primary ? ' ' + tr('(principal)') : '');
  }
  function monitorItem(m, i) {
    return { label: function () { return monitorLabel(m, i); }, run: function () { showMonitor(i + 1); } };
  }
  /* ---------- Grupos do menu ---------- */
  // Entra num grupo; Voltar retorna ao menu principal, na linha de onde saiu
  function openGroup(list, from) {
    items = list.concat({ label: function () { return tr('Voltar'); }, run: function () { items.back(); } });
    items.back = function () { items = ITEMS; selected = ITEMS.indexOf(from); };
    selected = 0;
  }
  // Submenu com os monitores que o computador tem agora
  function openMonitors() {
    var up = function () { openVideo(); selected = VIDEO_ROWS.indexOf(MONITORS); };
    var back = { label: function () { return tr('Voltar'); }, run: up };
    var waiting = { label: function () { return tr('Procurando os monitores...'); }, run: function () {} };
    var list = items = [waiting, back];
    list.back = up;
    selected = 0;
    TizenCast.monitors(pcHost, function (found) {
      if (!menuOpen || items !== list) return; // o usuário já saiu daqui
      waiting.label = function () { return tr('Não consegui ver os monitores'); };
      if (found && found.length) { items = found.slice(0, 12).map(monitorItem).concat(back); items.back = up; }
      selected = 0;
      draw();
    });
  }
  // Qualidade: esquerda/direita mudam o valor; vale quando o menu fecha
  function qualityRow(what) {
    function adjust(dir) { TcQuality.step(what, dir); qualityChanged = true; }
    return { label: function () { return TcQuality.label(what); }, adjust: adjust, run: function () { adjust(1); } };
  }
  function openVideo() { openGroup(VIDEO_ROWS, VIDEO); }
  function showMonitor(n) {
    closeMenu();
    var mods = [162, 164, 160];
    mods.forEach(function (vk) { send('key', [vk, true]); });
    tapKey(111 + n);
    mods.forEach(function (vk) { send('key', [vk, false]); });
  }

  /* ---------- Controle (gamepad) como teclado e mouse ---------- */
  var pad = createTcPad(send);
  function firstPad() {
    var get = navigator.getGamepads || navigator.webkitGetGamepads;
    var list = get ? get.call(navigator) || [] : [];
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].connected) return list[i];
    return null;
  }
  function pollPad() {
    var g = isInGame && !menuOpen && !typing ? firstPad() : null;
    if (g) pad.update(g, PAD_SPEEDS[speed]); else pad.release();
  }
  function applyPad() {
    if (padTimer) { clearInterval(padTimer); padTimer = null; }
    pad.release();
    // o motor para de mandar o controle enquanto ele estiver virando teclado
    send('setGamepadInputEnabled', [!padKeys && isGamepadInputEnabled() ? 1 : 0]);
    if (padKeys) padTimer = setInterval(pollPad, 16);
  }

  /* ---------- Tela da TV ---------- */
  function screenSaver(on) {
    try {
      var states = webapis.appcommon.AppCommonScreenSaverState;
      webapis.appcommon.setScreenSaver(on ? states.SCREEN_SAVER_ON : states.SCREEN_SAVER_OFF);
    } catch (e) { console.warn('Descanso de tela: ' + e); }
  }

  /* ---------- Reconexão ---------- */
  function cancelRetry() {
    if (!retry) return;
    clearTimeout(retry.timer);
    retry = null;
  }
  function reconnect(host, app) {
    var mine = retry = { left: 5, timer: null };
    function wait() {
      mine.timer = setTimeout(function () {
        if (retry !== mine) return;
        host.refreshServerInfo().then(function () {
          if (retry !== mine) return;
          retry = null;
          if (!isInGame) launchGame(host, app);
        }, function () {
          if (retry !== mine) return;
          if (--mine.left > 0) wait();
          else { retry = null; snackbarLogLong(tr('Não consegui reconectar. Confira o computador.')); }
        });
      }, 5000);
    }
    snackbarLogLong(tr('A conexão caiu. Reconectando... (qualquer botão cancela)'));
    wait();
  }

  /* ---------- Menu ---------- */
  var MONITORS = { label: function () { return tr('Mostrar monitor...'); }, run: openMonitors };
  // Opções de teste do vídeo. De propósito não são guardadas: se travar, fechar o app volta ao normal
  var fastDecoder = false, tvPlayer = false;
  var caps = { fast: true, player: true }; // o que esta TV tem; o motor avisa ao carregar
  function testRow(on, off, get, flip, cap, none, forced, why) {
    function missing() { return !!cap && !caps[cap]; }
    function held() { return !missing() && !!forced && forced(); }
    return { off: function () { return missing() || held(); },
      label: function () { return missing() ? tr(none) : held() ? tr(why) : tr(get() ? on : off) + (qualityChanged ? ' ' + tr('(aplica ao voltar)') : ''); },
      run: function () { if (missing() || held()) return; flip(); qualityChanged = true; } };
  }
  function capabilities(json) {
    try { var c = JSON.parse(json); caps.fast = c.fast !== false; caps.player = c.player !== false; } catch (e) {}
  }
  var VIDEO_ROWS = ['preset', 'res', 'fps', 'mbps'].map(qualityRow).concat(
    MONITORS,
    testRow('Super jogo (ignora falhas): ligado', 'Super jogo (ignora falhas): desligado',
      function () { return TcQuality.isSuper(); }, function () { TcQuality.setSuper(!TcQuality.isSuper()); }),
    testRow('Decodificador rápido (teste): ligado', 'Decodificador rápido (teste): desligado',
      function () { return fastDecoder; }, function () { fastDecoder = !fastDecoder; },
      'fast', 'Decodificador rápido (teste): não compatível com esta TV'),
    testRow('Reprodutor da TV (teste): ligado', 'Reprodutor da TV (teste): desligado',
      function () { return tvPlayer; }, function () { tvPlayer = !tvPlayer; },
      'player', 'Reprodutor da TV (teste): não compatível com esta TV',
      function () { return TcQuality.isSuper(); }, 'Reprodutor da TV: ligado pelo Super jogo'),
    { label: function () { return tr(statsOn ? 'Gráfico de desempenho: ligado' : 'Gráfico de desempenho: desligado'); }, run: toggleStats }
  );
  var VIDEO = { label: function () { return tr(qualityChanged ? 'Vídeo: {0} (aplica ao voltar)...' : 'Vídeo: {0}...', tr(TcQuality.name())); }, run: openVideo };
  var INPUT_ROWS = [
    { label: function () { return tr(arrowsType ? 'Setas e OK: teclado' : 'Setas e OK: mouse'); }, run: toggleArrows },
    { label: function () { return tr('Velocidade do mouse: {0} de {1}', speed + 1, SPEEDS.length); }, run: function () {
      speed = (speed + 1) % SPEEDS.length; storeData('tcMouseSpeed', speed, null);
    } },
    { label: function () { return tr('Clique direito'); }, run: function () { closeMenu(); click(3); } },
    { label: function () { return tr(autoKeyboard ? 'Teclado automático: ligado' : 'Teclado automático: desligado'); }, run: function () {
      autoKeyboard = !autoKeyboard; storeData('tcAutoKb', autoKeyboard, null);
    } },
    { label: function () { return tr('Tecla Enter'); }, run: function () { tapKey(13); } },
    { label: function () { return tr('Tecla Apagar'); }, run: function () { tapKey(8); } },
    { label: function () { return tr(padKeys ? 'Controle (gamepad): vira teclado e mouse' : 'Controle (gamepad): normal'); }, run: function () {
      padKeys = !padKeys; storeData('tcPadKeys', padKeys, null); applyPad();
    } }
  ];
  var INPUT = { label: function () { return tr('Teclado, mouse e controle...'); }, run: function () { openGroup(INPUT_ROWS, INPUT); } };
  var ITEMS = [
    { label: function () { return tr('Voltar ao jogo'); }, run: closeMenu },
    { label: function () { return tr('Teclado'); }, run: openKeyboard },
    VIDEO,
    INPUT,
    { label: function () { return tr('Sair do jogo'); }, run: function () { qualityChanged = false; closeMenu(); send('stopRequest'); } }
  ];

  // anda pelas linhas pulando as que esta TV não tem
  function move(dir) {
    do { selected = (selected + items.length + dir) % items.length; } while (items[selected].off && items[selected].off());
  }
  function draw() {
    var box = $('#tcMenuItems').empty();
    items.forEach(function (item, i) {
      $('<div class="tc-item"></div>').text(item.label()).toggleClass('tc-sel', i === selected)
        .toggleClass('tc-off', !!(item.off && item.off()))
        .on('click', function () { if (item.off && item.off()) return; selected = i; item.run(); if (menuOpen) draw(); }).appendTo(box);
    });
  }
  function openMenu() {
    stopMoving(); releaseTyped(); dropOk();
    menuOpen = true; selected = 0; items = ITEMS;
    send('menuOpen', [true]);
    draw();
    $('#tcMenu').show();
  }
  function closeMenu() {
    menuOpen = false;
    $('#tcMenu').hide();
    send('menuOpen', [false]);
    if (qualityChanged && lastApp) { // mudar a qualidade exige reconectar (o jogo continua aberto no PC)
      qualityChanged = false;
      reconnectApp = lastApp;
      send('stopRequest');
    }
  }

  /* ---------- Gráfico ---------- */
  function showStats() { $('#tcStats').toggle(statsOn && isInGame); }
  function stats(json) {
    var sample = TcStats.parse(json);
    if (!sample || !isInGame) return;
    TcStats.add(sample); // guarda o histórico mesmo escondido
    showStats();
  }

  /* ---------- Teclado da TV ---------- */
  function openKeyboard() {
    closeMenu();
    typing = true;
    send('menuOpen', [true]); // o motor não captura o teclado enquanto digitamos
    $('#tcTextBox').show();
    $('#tcText').val('').focus();
  }
  function closeKeyboard(sendIt) {
    if (!typing) return;
    typing = false;
    var text = $('#tcText').val();
    $('#tcText').blur();
    $('#tcTextBox').hide();
    send('menuOpen', [false]);
    if (sendIt && text) send('text', [text]);
  }

  /* ---------- Teclas ---------- */
  // Devolve true quando a tecla foi usada aqui (o resto do app não deve tratá-la).
  function keydown(e) {
    var k = e.keyCode;
    if (!isInGame) { cancelRetry(); return false; }
    if (typing) {
      if (k === KEY.imeDone || k === KEY.ok) { e.preventDefault(); closeKeyboard(true); }
      else if (k === KEY.imeCancel || k === KEY.back) { e.preventDefault(); closeKeyboard(false); }
      return true;
    }
    if (k === KEY.back) {
      e.preventDefault();
      if (!menuOpen) openMenu();
      else if (items !== ITEMS) { items.back(); draw(); }
      else closeMenu();
      return true;
    }
    if (k === KEY.playPause || k === KEY.play || k === KEY.pause) {
      e.preventDefault();
      if (!menuOpen) pause();
      return true;
    }
    if (menuOpen) {
      if (k === KEY.up) move(-1);
      else if (k === KEY.down) move(1);
      else if (k === KEY.ok) items[selected].run();
      else if ((k === KEY.left || k === KEY.right) && items[selected].adjust) items[selected].adjust(k === KEY.left ? -1 : 1);
      else return false;
      e.preventDefault();
      if (menuOpen) draw();
      return true;
    }
    // botões coloridos e de canal são sempre nossos durante o jogo (o vermelho não encerra mais)
    if (k === KEY.red || k === KEY.green || k === KEY.yellow || k === KEY.blue || k === KEY.chUp || k === KEY.chDown) {
      e.preventDefault();
      if (menuOpen) return true;
      if (k === KEY.red) click(3);
      else if (k === KEY.green) openKeyboard();
      else if (k === KEY.yellow) toggleArrows();
      else if (k === KEY.blue) toggleStats();
      else send('mouseScroll', [k === KEY.chUp ? 2 : -2]);
      return true;
    }
    if (arrowsType && ((k >= KEY.left && k <= KEY.down) || k === KEY.ok)) {
      e.preventDefault();
      if (!typed[k]) { typed[k] = true; send('key', [k, true]); }
      return true;
    }
    if (k >= KEY.left && k <= KEY.down) {
      e.preventDefault();
      startDrag();
      var first = !held[k];
      held[k] = Date.now();
      if (first) {
        if (!moveTimer) { moveStart = Date.now(); moveTimer = setInterval(tick, 16); }
        step(TAP); // um toque curto anda sempre o mesmo tanto
      }
      return true;
    }
    if (k === KEY.ok) {
      e.preventDefault();
      pressOk();
      return true;
    }
    return false;
  }
  function keyup(e) {
    delete held[e.keyCode];
    if (!Object.keys(held).length) stopMoving(); // o próximo toque começa devagar de novo
    if (typed[e.keyCode]) { delete typed[e.keyCode]; send('key', [e.keyCode, false]); }
    if (e.keyCode === KEY.ok) releaseOk();
  }

  /* ---------- Ligação com o resto do app ---------- */
  function streamStarting(appID, host) {
    cancelRetry();
    pcHost = host;
    lastApp = appID; startedAt = Date.now();
    screenSaver(false);
    applyPad();
  }
  function reset() {
    screenSaver(true);
    if (padTimer) { clearInterval(padTimer); padTimer = null; }
    pad.release(); releaseTyped(); dropOk(); arrowsType = false;
    stopMoving(); menuOpen = false; typing = false; qualityChanged = false;
    $('#tcMenu, #tcTextBox, #tcStats').hide();
    TcStats.clear();
  }
  // Chamado quando a transmissão termina. true = vamos reconectar, não voltar à lista.
  function streamEnded(host, errorCode) {
    var app = reconnectApp;
    reconnectApp = null;
    // queda no meio do jogo (e não uma falha logo ao conectar): tenta de novo sozinho
    var dropped = !!errorCode && lastApp !== null && Date.now() - startedAt >= 20000;
    reset();
    if (app === null) {
      if (dropped) reconnect(host, lastApp);
      return false;
    }
    $('#loadingMessage').text(tr('Aplicando a nova qualidade...'));
    // espera o motor terminar de fechar a conexão anterior
    setTimeout(function () { host.refreshServerInfo().then(function () { launchGame(host, app); }, function () {
      launchFailed(host);
    }); }, 1500);
    return true;
  }

  $(function () {
    window.addEventListener('keyup', keyup);
    getData('tcMouseSpeed', function (saved) { if (saved && saved.tcMouseSpeed != null) speed = saved.tcMouseSpeed % SPEEDS.length; });
    getData('tcPadKeys', function (saved) { padKeys = !!(saved && saved.tcPadKeys); });
    getData('tcAutoKb', function (saved) { autoKeyboard = !(saved && saved.tcAutoKb === false); });
    getData('tcStatsOn', function (saved) { statsOn = !!(saved && saved.tcStatsOn); });
    $('#tcText').on('blur', function () { closeKeyboard(false); });
  });

  // valores que vão junto do pedido de início da transmissão
  // O Super jogo também usa o reprodutor da TV (se a TV não tiver, o vídeo segue no modo normal)
  function videoOptions() {
    var superGame = TcQuality.isSuper();
    return [fastDecoder && caps.fast ? '1' : '0', (tvPlayer || superGame) && caps.player ? '1' : '0', superGame ? '1' : '0'];
  }
  return { capabilities: capabilities, videoOptions: videoOptions, keydown: keydown, stats: stats, streamStarting: streamStarting, streamEnded: streamEnded, reset: reset };
})();
