/* TizenCast - cliente para Tizen 3 (Chromium 47): apenas ES5, sem async/await. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var isWeb = location.protocol.indexOf('http') === 0;

  // Códigos de teclas do controle remoto Samsung
  var K = { BACK: 10009, RED: 403, GREEN: 404, YELLOW: 405, BLUE: 406, CHUP: 427, CHDOWN: 428,
    ENTER: 13, LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, F10: 121,
    PLAY: 415, PAUSE: 19, STOP: 413, FF: 417, RW: 412 };

  // Presets de qualidade (a ponte conhece as mesmas chaves)
  var QUALS = [
    { k: 'jogo', n: 'JOGO (720p 60 fps, 5 Mbps, menor latência)', game: true },
    { k: 'jogohd', n: 'JOGO HD (1080p 60 fps, 8 Mbps)', game: true },
    { k: 'max', n: 'Máxima (1080p 60 fps, 12 Mbps)' },
    { k: 'alta', n: 'Alta (1080p 30 fps, 8 Mbps)' },
    { k: 'media', n: 'Média (720p 30 fps, 4 Mbps)' },
    { k: 'baixa', n: 'Baixa (720p 30 fps, 2 Mbps)' },
    { k: 'min', n: 'Mínima (480p 24 fps, 1 Mbps)' }
  ];
  var VERSION = '1.0.13';
  var qi = 3;
  var mon = 0, mons = [];
  try { mon = parseInt(localStorage.getItem('tc.mon'), 10) || 0; } catch (e) {}
  (function () {
    var s = null; try { s = localStorage.getItem('tc.q'); } catch (e) {}
    for (var i = 0; i < QUALS.length; i++) if (QUALS[i].k === s) qi = i;
  })();

  var ws = null, ms = null, sb = null, queue = [];
  var mode = 'mouse', menuOpen = false, textOpen = false, bytes = 0, lastBytes = 0;
  var hold = {}, clickDown = false, curBadge = null;
  var frs = 0, lastFrs = 0, pkts = 0, lastPkts = 0, lastFrames = 0, curFps = 30, tick = 0, hist = [];
  var HN = 60;

  /* ---------- Teclas especiais ---------- */
  try {
    if (window.tizen && tizen.tvinputdevice) {
      ['ColorF0Red', 'ColorF1Green', 'ColorF2Yellow', 'ColorF3Blue', 'ChannelUp', 'ChannelDown',
        'MediaPlay', 'MediaPause', 'MediaStop', 'MediaFastForward', 'MediaRewind'].forEach(function (n) {
        try { tizen.tvinputdevice.registerKey(n); } catch (e) {}
      });
    }
  } catch (e) {}
  try { webapis.appcommon.setScreenSaver(webapis.appcommon.AppCommonScreenSaverState.SCREEN_SAVER_OFF); } catch (e) {}

  /* ---------- Log remoto (a ponte imprime no console do PC) ---------- */
  function rlog(s) { try { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ t: 'log', s: s })); } catch (e) {} }
  window.onerror = function (m, u, l) { rlog('JSERR ' + m + ' @' + l); };

  /* ---------- Tela de conexão ---------- */
  var hostIn = $('host'), pinIn = $('pin'), goBtn = $('go'), msg = $('msg');
  var order = [hostIn, pinIn, goBtn];
  hostIn.value = isWeb ? location.host : (localStorage.getItem('tc.host') || '');
  pinIn.value = localStorage.getItem('tc.pin') || '';
  (hostIn.value ? goBtn : hostIn).focus();

  function connectKeys(e) {
    if (autoTimer) { cancelAuto(); msg.textContent = 'Conexão automática cancelada'; if (e.keyCode === K.BACK) return; }
    var i = order.indexOf(document.activeElement);
    if (e.keyCode === K.DOWN && i < order.length - 1) { order[i + 1].focus(); e.preventDefault(); }
    else if (e.keyCode === K.UP && i > 0) { order[i - 1].focus(); e.preventDefault(); }
    else if (e.keyCode === K.ENTER && document.activeElement === goBtn) { connect(); e.preventDefault(); }
    else if (e.keyCode === K.BACK) { exitApp(); }
  }
  goBtn.onclick = connect;

  function exitApp() {
    try { tizen.application.getCurrentApplication().exit(); } catch (e) { try { window.close(); } catch (e2) {} }
  }

  var pending = null, autoTimer = null;
  var retryTimer = null, retryTick = null;
  function cancelAuto() { if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; } cancelRetry(); }
  function cancelRetry() { clearTimeout(retryTimer); clearInterval(retryTick); retryTimer = retryTick = null; }
  // Explica o motivo da falha e tenta de novo sozinho (para quando o PC voltar ou o TizenCast for aberto)
  var RETRY_S = 6, attempts = 0;
  function explain(kind, host) {
    var ip = host.split(':')[0];
    if (kind === 'refused') return 'O PC está ligado, mas o TizenCast não está rodando nele.\nNo PC, abra o TizenCast (atalho na área de trabalho ou no Menu Iniciar).';
    if (kind === 'lost') return 'A conexão com o PC caiu.\nO TizenCast pode ter sido fechado ou o PC entrou em suspensão. Ligue/acorde o PC (mexa no mouse) e abra o TizenCast.';
    return 'Não consegui falar com o PC (' + ip + ').\n1) Ligue ou acorde o PC (mexa no mouse).\n2) Confira o IP do PC no app TizenCast; se mudou, digite o novo aqui.\n3) A TV e o PC precisam estar na mesma rede.';
  }
  function giveUp(kind, host, pin) {
    showConnect();
    attempts++;
    var base = explain(kind, host), left = RETRY_S;
    msg.style.whiteSpace = 'pre-line';
    function paint() { msg.textContent = base + '\n\nNova tentativa em ' + left + ' s (tentativa ' + attempts + '). Aperte qualquer tecla para parar.'; }
    paint();
    retryTick = setInterval(function () { left--; if (left > 0) paint(); }, 1000);
    retryTimer = setTimeout(function () { cancelRetry(); pending = { host: host, pin: pin }; msg.textContent = 'Conectando...'; openSocket(host, pin); }, RETRY_S * 1000);
  }
  function connect() {
    cancelAuto();
    var host = hostIn.value.replace(/^\s+|\s+$/g, ''), pin = pinIn.value.replace(/\s/g, '');
    if (!host) { msg.textContent = 'Informe o IP do PC'; return; }
    if (host.indexOf(':') < 0) host += ':8080';
    pending = { host: host, pin: pin }; // só é gravado depois de conectar com sucesso
    msg.textContent = 'Conectando...';
    openSocket(host, pin);
  }
  function saveCreds() {
    if (!pending) return;
    try { localStorage.setItem('tc.host', pending.host); localStorage.setItem('tc.pin', pending.pin); } catch (e) {}
    pending = null;
  }
  function forgetCreds() {
    try { localStorage.removeItem('tc.host'); localStorage.removeItem('tc.pin'); } catch (e) {}
    if (!isWeb) hostIn.value = '';
    pinIn.value = ''; pending = null;
  }

  /* ---------- WebSocket ---------- */
  function openSocket(host, pin) {
    teardown();
    try { ws = new WebSocket('ws://' + host); } catch (e) { msg.textContent = 'Endereço inválido'; return; }
    var sock = ws, t0 = Date.now(), opened = false, failed = false, authErr = false, connTimer = null;
    function fail(kind) { if (failed || sock !== ws) return; failed = true; clearTimeout(connTimer); giveUp(kind, host, pin); }
    connTimer = setTimeout(function () { fail('timeout'); }, 6000);
    sock.binaryType = 'arraybuffer';
    sock.onopen = function () { opened = true; clearTimeout(connTimer); attempts = 0; sock.send(JSON.stringify({ t: 'auth', pin: pin, q: QUALS[qi].k, mon: mon })); };
    // Recusa rápida = o PC respondeu mas nada escuta (app fechado). Sem resposta = PC desligado/suspenso/IP errado.
    sock.onerror = function () { if (!opened) fail(Date.now() - t0 < 2500 ? 'refused' : 'timeout'); };
    sock.onclose = function () {
      if (sock !== ws) return;
      if (!opened) { fail(Date.now() - t0 < 2500 ? 'refused' : 'timeout'); return; }
      if (authErr) { showConnect(); return; } // PIN errado etc.: mantém a mensagem, sem tentar de novo
      failed = true; giveUp('lost', host, pin);
    };
    sock.onmessage = function (ev) {
      if (typeof ev.data === 'string') {
        var m = JSON.parse(ev.data);
        if (m.t === 'init') {
          saveCreds();
          if (typeof m.mon === 'number') mon = m.mon;
          if (m.mons) mons = m.mons;
          for (var i = 0; i < QUALS.length; i++) if (QUALS[i].k === m.q) qi = i;
          rlog('init ' + m.mime + ' ' + m.w + 'x' + m.h + '@' + m.fps + ' q=' + m.q + ' ua=' + navigator.userAgent.replace(/.*Chrome\//, 'Chrome/').slice(0, 30));
          startMedia(m.mime, m.fps);
        }
        else if (m.t === 'err') {
          authErr = /PIN|tentativas|assumiu/.test(m.msg); // erro de PIN: não tenta de novo sozinho
          msg.style.whiteSpace = 'pre-line';
          msg.textContent = /PIN incorreto/.test(m.msg) ? 'PIN incorreto.\nO PIN aparece no app TizenCast do PC (botão Mostrar).' : m.msg;
        }
      } else {
        bytes += ev.data.byteLength;
        pkts++; var fc = frameCount(ev.data); frs += fc; if (!started) qframes += fc;
        queue.push(ev.data);
        pump();
      }
    };
  }
  // Número de quadros do fragmento (campo sample_count da caixa trun)
  function frameCount(buf) {
    try {
      var u = new Uint8Array(buf, 0, Math.min(buf.byteLength, 400));
      for (var i = 0; i + 16 < u.length; i++) {
        if (u[i] === 0x74 && u[i + 1] === 0x72 && u[i + 2] === 0x75 && u[i + 3] === 0x6e) return (u[i + 8] << 24 | u[i + 9] << 16 | u[i + 10] << 8 | u[i + 11]) >>> 0;
      }
    } catch (e) {}
    return 1;
  }
  function sendMsg(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }

  /* ---------- Vídeo (MSE) ---------- */
  var video = $('video');
  ['error', 'stalled', 'waiting', 'playing', 'loadedmetadata', 'canplay', 'ended', 'emptied'].forEach(function (n) {
    video.addEventListener(n, function () { rlog('ev:' + n + ' ' + diag()); });
  });
  function resetMedia() {
    sb = null; ms = null; queue = []; started = false; qframes = 0;
    try { video.removeAttribute('src'); video.load(); } catch (e) {}
  }
  function startMedia(mime, fps) {
    curFps = fps || 30; hist = [];
    if (!window.MediaSource || !MediaSource.isTypeSupported(mime)) {
      msg.textContent = 'Este navegador não suporta ' + mime; rlog('MIME nao suportado ' + mime); return;
    }
    resetMedia();
    var mine = new MediaSource();
    ms = mine;
    video.src = URL.createObjectURL(mine);
    mine.addEventListener('sourceopen', function () {
      if (ms !== mine || sb) return;
      try { sb = mine.addSourceBuffer(mime); }
      catch (e) { rlog('addSourceBuffer falhou ' + e); msg.textContent = 'Falha no decodificador: ' + e; return; }
      sb.addEventListener('updateend', pump);
      sb.addEventListener('error', function () { rlog('sb error ' + diag()); });
      pump();
    });
    $('connect').classList.add('hidden');
    $('stage').classList.remove('hidden');
    document.onkeydown = stageKeyDown; document.onkeyup = stageKeyUp;
    try { var p = video.play(); if (p && p.catch) p.catch(function (e) { rlog('play rejeitado ' + e); }); } catch (e) { rlog('play ' + e); }
    flash('Modo: ' + modeName());
  }
  // A TV falha ao decodificar se o primeiro append tiver poucos quadros: junta ~1 s no começo.
  var started = false, qframes = 0;
  function takeFirst() {
    var total = 0, i;
    for (i = 0; i < queue.length; i++) total += queue[i].byteLength;
    var all = new Uint8Array(total), off = 0;
    for (i = 0; i < queue.length; i++) { all.set(new Uint8Array(queue[i]), off); off += queue[i].byteLength; }
    queue = []; return all.buffer;
  }
  function pump() {
    if (!sb || sb.updating || !queue.length) return;
    var chunk;
    if (!started) { if (qframes < curFps) return; started = true; chunk = takeFirst(); rlog('primeiro bloco ' + chunk.byteLength + ' bytes, ' + qframes + ' quadros'); }
    else chunk = queue.shift();
    try { sb.appendBuffer(chunk); }
    catch (e) {
      if (e.name === 'QuotaExceededError') { trim(true); } else { rlog('append ' + e); }
    }
  }
  function trim(force) {
    if (!sb || sb.updating || !sb.buffered.length) return;
    var cur = video.currentTime, start = sb.buffered.start(0);
    if (cur - start > (force ? 1 : 8)) { try { sb.remove(start, cur - 0.5); } catch (e) {} }
  }
  // Ao esvaziar o buffer, pausa até juntar ~0.5 s de folga (a TV retoma com 1 quadro e parava de novo logo em seguida).
  // Perfis de latência: seek = pula para o vivo acima desta folga (s); to = folga após o pulo; hold = folga mínima para retomar após parar
  var LATS = [{ n: 'Mínima', seek: 0.6, to: 0.2, hold: 0.15 }, { n: 'Equilibrada', seek: 0.9, to: 0.3, hold: 0.25 }, { n: 'Estável', seek: 1.5, to: 0.6, hold: 0.5 }], li = 1;
  try { var lv = localStorage.getItem('tc.lat'); for (var lk = 0; lk < LATS.length; lk++) if (LATS[lk].n === lv) li = lk; } catch (e) {}
  function curLat() { return QUALS[qi].game ? LATS[0] : LATS[li]; } // modo Jogo sempre usa a latência mínima
  var holding = false, holdSince = 0;
  video.addEventListener('waiting', function () {
    if (!sb || holding || !started) return;
    holding = true; holdSince = Date.now(); try { video.pause(); } catch (e) {}
  });
  setInterval(function () {
    if (!holding) return;
    var lead = 0;
    try { if (sb && sb.buffered.length) lead = sb.buffered.end(sb.buffered.length - 1) - video.currentTime; } catch (e) {}
    if (lead >= curLat().hold || Date.now() - holdSince > 1500) { holding = false; try { video.play(); } catch (e) {} }
  }, 80);
  // Mantém o vídeo perto da borda "ao vivo", com uma pequena folga para suavizar a rede.
  setInterval(function () {
    if (!sb || !sb.buffered.length) return;
    var end = sb.buffered.end(sb.buffered.length - 1), lag = end - video.currentTime;
    // folga (jitter buffer) de ~0.6 s: evita o 'waiting' a cada oscilacao da rede
    if (lag > curLat().seek) { video.currentTime = end - curLat().to; }
    // (nao mexe na velocidade: a TV silencia o audio quando playbackRate != 1)
    if (video.playbackRate !== 1) { try { video.playbackRate = 1; } catch (e) {} }
    if (video.paused && !holding) { try { video.play(); } catch (e) {} }
    trim(false);
    // limita a fila se o decodificador não acompanhar
    if (queue.length > 120) queue = [];
  }, 150);

  function ranges() {
    var r = [];
    try { for (var i = 0; i < video.buffered.length; i++) r.push(video.buffered.start(i).toFixed(2) + '-' + video.buffered.end(i).toFixed(2)); } catch (e) {}
    return r.join(',');
  }
  function diag() {
    return 'rs=' + video.readyState + ' ns=' + video.networkState + ' err=' + (video.error ? video.error.code : 0) +
      ' t=' + video.currentTime.toFixed(2) + ' buf=[' + ranges() + '] vw=' + video.videoWidth + ' paused=' + video.paused +
      ' a=' + video.webkitAudioDecodedByteCount + ' vd=' + video.webkitVideoDecodedByteCount + ' mu=' + video.muted + ' vol=' + video.volume + ' rate=' + video.playbackRate + ' q=' + queue.length + ' upd=' + (sb ? sb.updating : 'nosb') + ' pk=' + pkts + ' fr=' + frs;
  }

  /* ---------- HUD e gráfico de desempenho ---------- */
  var hud = $('hud'), hudtxt = $('hudtxt'), cv = $('graph'), cx = cv.getContext('2d');
  function shownFrames() {
    var q = video.getVideoPlaybackQuality ? video.getVideoPlaybackQuality() : null;
    if (q && q.totalVideoFrames > 0) return { total: q.totalVideoFrames, dropped: q.droppedVideoFrames };
    if (video.webkitDecodedFrameCount > 0) return { total: video.webkitDecodedFrameCount, dropped: video.webkitDroppedFrameCount || 0 };
    return null; // a TV nao informa quadros exibidos
  }
  setInterval(function () {
    if ($('stage').classList.contains('hidden')) return;
    tick++;
    var sf = shownFrames();
    var net = frs - lastFrs; lastFrs = frs; lastPkts = pkts;
    var mbps = (bytes - lastBytes) * 8 / 1e6; lastBytes = bytes;
    var shown = null, dropped = 0;
    if (sf) { shown = sf.total - lastFrames; lastFrames = sf.total; dropped = sf.dropped; }
    var lag = (sb && sb.buffered.length) ? (sb.buffered.end(sb.buffered.length - 1) - video.currentTime) * 1000 : 0;
    hist.push({ net: net, shown: shown, mbps: mbps, lag: lag });
    if (hist.length > HN) hist.shift();
    if (tick <= 60 ? tick % 2 === 0 : tick % 10 === 0) rlog('diag ' + diag() + ' net=' + net + ' shown=' + shown + ' mbps=' + mbps.toFixed(1));
    if (!hud.classList.contains('hidden')) drawHud(net, shown, mbps, lag, dropped);
  }, 1000);

  function status(net, shown, lag) {
    if (net === 0) return { t: 'SEM DADOS (rede parada ou PC travado)', c: '#ff5252', tip: 'Reduza a qualidade' };
    if (net < curFps * 0.8) return { t: 'REDE LENTA: chegam ' + net + ' de ' + curFps + ' quadros/s', c: '#ff5252', tip: 'Reduza a qualidade (Menu > Qualidade)' };
    if (shown !== null && shown < net * 0.8) return { t: 'TV NÃO ACOMPANHA: exibe ' + shown + ' de ' + net, c: '#ffb300', tip: 'Reduza a qualidade (resolução/fps)' };
    if (lag > 700) return { t: 'ATRASO ALTO: ' + lag.toFixed(0) + ' ms', c: '#ffb300', tip: 'Rede instável; reduza a qualidade' };
    return { t: 'OK', c: '#69f0ae', tip: '' };
  }
  function line(arr, key, x0, y0, w, h, max, color) {
    cx.strokeStyle = color; cx.lineWidth = 2; cx.beginPath();
    var started = false;
    for (var i = 0; i < arr.length; i++) {
      var v = arr[i][key]; if (v === null || v === undefined) continue;
      var x = x0 + (w * i) / (HN - 1), y = y0 + h - Math.min(1, v / max) * h;
      if (!started) { cx.moveTo(x, y); started = true; } else cx.lineTo(x, y);
    }
    cx.stroke();
  }
  function panel(title, y0, h, max, series, unit, last) {
    var x0 = 8, w = cv.width - 16;
    cx.fillStyle = 'rgba(255,255,255,.07)'; cx.fillRect(x0, y0, w, h);
    cx.strokeStyle = 'rgba(255,255,255,.18)'; cx.lineWidth = 1;
    cx.beginPath(); cx.moveTo(x0, y0 + h / 2); cx.lineTo(x0 + w, y0 + h / 2); cx.stroke();
    for (var i = 0; i < series.length; i++) {
      if (series[i].ref) { // linha tracejada de referência
        var yr = y0 + h - Math.min(1, series[i].ref / max) * h;
        cx.strokeStyle = '#888'; cx.setLineDash && cx.setLineDash([6, 6]); cx.beginPath(); cx.moveTo(x0, yr); cx.lineTo(x0 + w, yr); cx.stroke(); cx.setLineDash && cx.setLineDash([]);
      } else line(hist, series[i].key, x0, y0, w, h, max, series[i].color);
    }
    cx.fillStyle = '#cfd8dc'; cx.font = '18px monospace'; cx.fillText(title + '  ' + last, x0 + 6, y0 + 20);
    cx.fillStyle = '#78909c'; cx.fillText(String(max) + unit, x0 + w - 70, y0 + 20);
  }
  function drawHud(net, shown, mbps, lag, dropped) {
    var s = status(net, shown, lag);
    hudtxt.innerHTML = '';
    hudtxt.style.color = s.c;
    hudtxt.textContent = 'Rede: ' + s.t + (s.tip ? '\n' + s.tip : '') + '\nDescartados: ' + dropped + '   Alvo: ' + curFps + ' fps   ' + QUALS[qi].n;
    cx.clearRect(0, 0, cv.width, cv.height);
    var maxFps = Math.max(curFps, 30) * 1.25, maxM = 2, maxL = 500, i;
    for (i = 0; i < hist.length; i++) { maxM = Math.max(maxM, hist[i].mbps * 1.2); maxL = Math.max(maxL, hist[i].lag * 1.2); }
    maxFps = Math.round(maxFps); maxM = Math.ceil(maxM); maxL = Math.ceil(maxL / 100) * 100;
    panel('FPS  rede(azul) tela(verde)', 8, 100, maxFps, [{ ref: curFps }, { key: 'net', color: '#4fc3f7' }, { key: 'shown', color: '#69f0ae' }], '', net + ' / ' + (shown === null ? 'n/d' : shown));
    panel('Mbps (consumo de rede)', 116, 100, maxM, [{ key: 'mbps', color: '#ffb74d' }], '', mbps.toFixed(1));
    panel('Atraso (ms)', 224, 100, maxL, [{ key: 'lag', color: '#f48fb1' }], '', lag.toFixed(0));
  }
  function toggleHud() { hud.classList.toggle('hidden'); }

  /* ---------- Entrada ---------- */
  function modeName() { return mode === 'mouse' ? 'MOUSE (setas movem o ponteiro)' : 'TECLADO (setas = teclas)'; }
  function flash(t) {
    var b = $('badge'); b.textContent = t; b.classList.add('on');
    clearTimeout(curBadge); curBadge = setTimeout(function () { b.classList.remove('on'); }, 2200);
  }
  function setMode() { mode = mode === 'mouse' ? 'kbd' : 'mouse'; flash('Modo: ' + modeName()); }
  function click(b, d) { sendMsg({ t: 'mb', b: b, d: d ? 1 : 0 }); }

  var reserved = {}; [K.BACK, K.RED, K.GREEN, K.YELLOW, K.BLUE, K.CHUP, K.CHDOWN, K.PLAY, K.PAUSE, K.STOP, K.FF, K.RW, K.F10].forEach(function (c) { reserved[c] = 1; });

  function stageKeyDown(e) {
    var c = e.keyCode;
    e.preventDefault();
    if (textOpen) { if (c === K.ENTER) { submitText(); } else if (c === K.BACK || c === K.F10) { closeText(); } return; }
    if (menuOpen) { menuKey(c); return; }
    if (c === K.BACK || c === K.F10) { if (!e.repeat) openMenu(); return; }
    if (c === K.YELLOW) { if (!e.repeat) setMode(); return; }
    if (c === K.BLUE) { if (!e.repeat) toggleHud(); return; }
    if (c === K.GREEN) { if (!e.repeat) openText(); return; }
    if (c === K.CHUP) { sendMsg({ t: 'wh', d: Math.round(240 * Math.max(0.5, SPEEDS[si])) }); return; }
    if (c === K.CHDOWN) { sendMsg({ t: 'wh', d: -Math.round(240 * Math.max(0.5, SPEEDS[si])) }); return; }
    if (mode === 'mouse') {
      if (c >= K.LEFT && c <= K.DOWN) {
        var n = hold[c] = (hold[c] || 0) + 1, s = Math.max(1, Math.round(Math.min(70, 5 + n * 2) * SPEEDS[si])), dx = 0, dy = 0;
        if (c === K.LEFT) dx = -s; if (c === K.RIGHT) dx = s; if (c === K.UP) dy = -s; if (c === K.DOWN) dy = s;
        sendMsg({ t: 'mm', dx: dx, dy: dy }); return;
      }
      if (c === K.ENTER) { if (!clickDown) { clickDown = true; click(0, true); } return; }
      if (c === K.RED) { return; }
    }
    if (c === K.RED && !e.repeat) { sendMsg({ t: 'mb', b: 1, d: 1 }); setTimeout(function () { sendMsg({ t: 'mb', b: 1, d: 0 }); }, 60); return; }
    if (reserved[c]) return;
    sendMsg({ t: 'k', vk: c, d: 1 });
  }
  function stageKeyUp(e) {
    var c = e.keyCode;
    e.preventDefault();
    if (textOpen || menuOpen || reserved[c]) return;
    if (mode === 'mouse') {
      if (c >= K.LEFT && c <= K.DOWN) { hold[c] = 0; return; }
      if (c === K.ENTER) { if (clickDown) { clickDown = false; click(0, false); } return; }
    }
    sendMsg({ t: 'k', vk: c, d: 0 });
  }

  // Quando o controle é solto durante uma tecla de clique, garante soltar o botão
  window.addEventListener('blur', function () { if (clickDown) { clickDown = false; click(0, false); } });

  /* ---------- Controle (gamepad) -> teclado + mouse no PC ---------- */
  // Esquerdo = WASD, direito = mouse, RT/LT = clique esq./dir., A=Espaço B=Ctrl X=R Y=E LB=Q RB=F L3=Shift R3=V Start=Esc Back=Tab, D-pad=setas
  var gpOn = true, gpDown = {}, gpAx = 0, gpAy = 0, gpName = '';
  try { gpOn = localStorage.getItem('tc.gp') !== '0'; } catch (e) {}
  var GP_BTN = { 0: 32, 1: 17, 2: 82, 3: 69, 4: 81, 5: 70, 10: 16, 11: 86, 9: 27, 8: 9, 12: 38, 13: 40, 14: 37, 15: 39 };
  function gpList() { var f = navigator.getGamepads || navigator.webkitGetGamepads; if (!f) return []; try { return f.call(navigator) || []; } catch (e) { return []; } }
  function gpFirst() { var l = gpList(); for (var i = 0; i < l.length; i++) if (l[i] && l[i].connected) return l[i]; return null; }
  function gpKey(vk, on) { if (!!gpDown[vk] === on) return; gpDown[vk] = on; sendMsg({ t: 'k', vk: vk, d: on ? 1 : 0 }); }
  function gpMouse(b, on) { var k = 'm' + b; if (!!gpDown[k] === on) return; gpDown[k] = on; sendMsg({ t: 'mb', b: b, d: on ? 1 : 0 }); }
  function gpReleaseAll() {
    for (var k in gpDown) if (gpDown[k]) { if (k.charAt(0) === 'm') sendMsg({ t: 'mb', b: +k.slice(1), d: 0 }); else sendMsg({ t: 'k', vk: +k, d: 0 }); }
    gpDown = {}; gpAx = gpAy = 0;
  }
  function gpDead(v, dz) { var a = Math.abs(v); return a < dz ? 0 : (v < 0 ? -1 : 1) * (a - dz) / (1 - dz); }
  function gpPoll() {
    var g = gpFirst(); gpName = g ? String(g.id).slice(0, 40) : '';
    if (!g || !gpOn || menuOpen || textOpen || !ws || ws.readyState !== 1 || $('stage').classList.contains('hidden')) { if (hasDown()) gpReleaseAll(); return; }
    var ax = g.axes, b = g.buttons, i;
    function pr(n) { return b[n] && (b[n].pressed || b[n].value > 0.5); }
    var lx = ax[0] || 0, ly = ax[1] || 0;
    gpKey(65, lx < -0.4); gpKey(68, lx > 0.4); gpKey(87, ly < -0.4); gpKey(83, ly > 0.4);
    for (i in GP_BTN) gpKey(GP_BTN[i], !!pr(+i));
    gpMouse(0, !!(b[7] && (b[7].value > 0.4 || b[7].pressed)));
    gpMouse(1, !!(b[6] && (b[6].value > 0.4 || b[6].pressed)));
    var rx = gpDead(ax[2] || 0, 0.15), ry = gpDead(ax[3] || 0, 0.15);
    if (rx || ry) {
      var k = 26 * SPEEDS[si]; gpAx += rx * Math.abs(rx) * k; gpAy += ry * Math.abs(ry) * k;
      var dx = Math.round(gpAx), dy = Math.round(gpAy);
      if (dx || dy) { gpAx -= dx; gpAy -= dy; sendMsg({ t: 'mm', dx: dx, dy: dy }); }
    } else { gpAx = gpAy = 0; }
  }
  function hasDown() { for (var k in gpDown) if (gpDown[k]) return true; return false; }
  setInterval(gpPoll, 8);
  window.addEventListener('gamepadconnected', function (e) { flash('Controle conectado: ' + String(e.gamepad.id).slice(0, 30)); rlog('gamepad ' + e.gamepad.id + ' buttons=' + e.gamepad.buttons.length + ' axes=' + e.gamepad.axes.length + ' map=' + e.gamepad.mapping); });
  window.addEventListener('gamepaddisconnected', function () { gpReleaseAll(); flash('Controle desconectado'); });
  function gpLabel() { return 'Controle (gamepad): ' + (gpOn ? 'LIGADO' : 'desligado') + (gpName ? ' — ' + gpName : ' — nenhum detectado') + '   ◀ ▶ / OK'; }
  function setGp() { gpOn = !gpOn; if (!gpOn) gpReleaseAll(); try { localStorage.setItem('tc.gp', gpOn ? '1' : '0'); } catch (e) {} $('gplabel').textContent = gpLabel(); flash('Controle ' + (gpOn ? 'ligado' : 'desligado')); }

  /* ---------- Menu ---------- */
  var menuItems = [], menuSel = 0;
  // Velocidade do ponteiro (multiplicador). 1.0 = como era antes.
  var SPEEDS = [0.3, 0.5, 0.75, 1, 1.5, 2, 3, 4], si = 3;
  try { var sp = parseFloat(localStorage.getItem('tc.speed')); for (var k = 0; k < SPEEDS.length; k++) if (SPEEDS[k] === sp) si = k; } catch (e) {}
  function latLabel() { return 'Latência: ' + LATS[li].n + '   ◀ ▶'; }
  function setLat(d) {
    li = (li + d + LATS.length) % LATS.length;
    try { localStorage.setItem('tc.lat', LATS[li].n); } catch (e) {}
    $('llabel').textContent = latLabel(); flash('Latência: ' + LATS[li].n);
  }
  function speedLabel() { return 'Velocidade do mouse: ' + SPEEDS[si] + 'x   ◀ ▶'; }
  function setSpeed(d) {
    si = Math.max(0, Math.min(SPEEDS.length - 1, si + d));
    try { localStorage.setItem('tc.speed', String(SPEEDS[si])); } catch (e) {}
    $('slabel').textContent = speedLabel(); flash('Velocidade do mouse: ' + SPEEDS[si] + 'x');
  }
  function monLabel() {
    if (!mons.length) return 'Monitor: (indisponível)';
    var x = mons[mon] || mons[0];
    return 'Monitor: ' + (mon + 1) + ' de ' + mons.length + (x.primary ? ' (principal)' : '') + ' ' + x.w + 'x' + x.h + '   ◀ ▶';
  }
  function setMon(d) {
    if (mons.length < 2) { flash('Só há um monitor no PC'); return; }
    mon = (mon + d + mons.length) % mons.length;
    try { localStorage.setItem('tc.mon', String(mon)); } catch (e) {}
    $('mlabel').textContent = monLabel(); sendMsg({ t: 'cfg', mon: mon }); flash('Monitor ' + (mon + 1));
  }
  function qIndex(k) { for (var i = 0; i < QUALS.length; i++) if (QUALS[i].k === k) return i; return 3; }
  function gameLabel() { return 'Modo jogo (baixa latência): ' + (QUALS[qi].game ? 'LIGADO — ' + (QUALS[qi].k === 'jogohd' ? '1080p' : '720p') : 'desligado') + '   ◀ ▶ / OK'; }
  function setGame(d) {
    var on = QUALS[qi].game;
    if (!on) { try { localStorage.setItem('tc.qprev', QUALS[qi].k); } catch (e) {} qi = qIndex('jogo'); }
    else if (d !== 0) { qi = qIndex(QUALS[qi].k === 'jogo' ? 'jogohd' : 'jogo'); } // ◀▶ alterna 720p/1080p
    else { var pv = 'alta'; try { pv = localStorage.getItem('tc.qprev') || 'alta'; } catch (e) {} qi = qIndex(pv); if (QUALS[qi].game) qi = qIndex('alta'); }
    try { localStorage.setItem('tc.q', QUALS[qi].k); } catch (e) {}
    $('qlabel').textContent = qualityLabel(); $('gamelabel').textContent = gameLabel();
    sendMsg({ t: 'cfg', q: QUALS[qi].k }); flash(QUALS[qi].game ? 'Modo jogo ligado' : 'Modo jogo desligado');
  }
  function qualityLabel() { return 'Qualidade: ' + QUALS[qi].n + '   ◀ ▶'; }
  function openMenu() {
    menuOpen = true; $('menu').classList.remove('hidden');
    menuItems = [].slice.call(document.querySelectorAll('#menu li')); menuSel = 0;
    $('qlabel').textContent = qualityLabel(); $('slabel').textContent = speedLabel(); $('llabel').textContent = latLabel(); $('mlabel').textContent = monLabel(); $('gamelabel').textContent = gameLabel(); $('gplabel').textContent = gpLabel(); $('ver').textContent = 'TizenCast v' + VERSION; renderMenu();
  }
  function closeMenu() { menuOpen = false; $('menu').classList.add('hidden'); }
  function renderMenu() { menuItems.forEach(function (li, i) { li.className = i === menuSel ? 'sel' : ''; }); }
  function setQuality(d) {
    qi = (qi + d + QUALS.length) % QUALS.length;
    try { localStorage.setItem('tc.q', QUALS[qi].k); } catch (e) {}
    $('qlabel').textContent = qualityLabel(); $('gamelabel').textContent = gameLabel();
    sendMsg({ t: 'cfg', q: QUALS[qi].k });
    flash('Qualidade: ' + QUALS[qi].n);
  }
  function menuKey(c) {
    var a = menuItems[menuSel].getAttribute('data-a');
    if (a === 'lat' && (c === K.LEFT || c === K.RIGHT || c === K.ENTER)) { setLat(c === K.LEFT ? -1 : 1); return; }
    if (a === 'gp' && (c === K.LEFT || c === K.RIGHT || c === K.ENTER)) { setGp(); return; }
    if (a === 'game' && (c === K.LEFT || c === K.RIGHT || c === K.ENTER)) { setGame(c === K.ENTER ? 0 : 1); return; }
    if (a === 'mon' && (c === K.LEFT || c === K.RIGHT || c === K.ENTER)) { setMon(c === K.LEFT ? -1 : 1); return; }
    if (a === 'speed' && (c === K.LEFT || c === K.RIGHT || c === K.ENTER)) { setSpeed(c === K.LEFT ? -1 : 1); return; }
    if (a === 'quality' && (c === K.LEFT || c === K.RIGHT || c === K.ENTER)) { setQuality(c === K.LEFT ? -1 : 1); return; }
    if (c === K.UP) { menuSel = (menuSel + menuItems.length - 1) % menuItems.length; renderMenu(); }
    else if (c === K.DOWN) { menuSel = (menuSel + 1) % menuItems.length; renderMenu(); }
    else if (c === K.BACK || c === K.F10) { closeMenu(); }
    else if (c === K.ENTER) {
      closeMenu();
      if (a === 'mode') setMode();
      else if (a === 'text') openText();
      else if (a === 'hud') toggleHud();
      else if (a === 'disconnect') { teardown(); showConnect(); msg.textContent = 'Desconectado'; }
      else if (a === 'forget') { forgetCreds(); teardown(); showConnect(); msg.textContent = 'Dados salvos apagados'; }
      else if (a === 'exit') exitApp();
    }
  }

  /* ---------- Texto ---------- */
  var textin = $('textin');
  function openText() { textOpen = true; $('textbox').classList.remove('hidden'); textin.value = ''; textin.focus(); }
  function closeText() { textOpen = false; $('textbox').classList.add('hidden'); textin.blur(); }
  function submitText() { if (textin.value) sendMsg({ t: 'text', s: textin.value }); closeText(); }

  /* ---------- Ciclo de vida ---------- */
  function teardown() {
    var s = ws; ws = null;
    if (s) { try { s.close(); } catch (e) {} }
    resetMedia(); bytes = 0; lastBytes = 0; lastFrames = 0; pkts = 0; lastPkts = 0; frs = 0; lastFrs = 0; tick = 0; hist = [];
  }
  try { document.getElementById('ver0').textContent = 'Versão ' + VERSION; } catch (e) {}
  function showConnect() {
    teardown();
    closeMenu(); closeText();
    $('stage').classList.add('hidden'); $('connect').classList.remove('hidden');
    document.onkeydown = connectKeys; document.onkeyup = null;
    (hostIn.value ? goBtn : hostIn).focus();
  }
  document.onkeydown = connectKeys;

  // Conecta sozinho ao abrir se já houver IP e PIN salvos (qualquer tecla cancela).
  if (hostIn.value && pinIn.value) {
    msg.textContent = 'Conectando em 3 s... (qualquer tecla cancela)';
    autoTimer = setTimeout(function () { autoTimer = null; connect(); }, 3000);
  }
})();
