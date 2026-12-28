'use strict';
// Gráfico de desempenho: contas e desenho. Os números vêm do motor a cada segundo.
var TcStats = (function () {
  var SAMPLES = 60; // um minuto de histórico
  var fpsHistory = [], delayHistory = [];

  function parse(json) {
    try { return JSON.parse(json); } catch (e) { return null; }
  }
  // Atraso estimado: tempo no PC + ida pela rede + decodificação. Não inclui a tela da TV.
  function delay(s) {
    if (s.rtt < 0) return null;
    return Math.round(s.host + s.rtt / 2 + s.dec);
  }
  // Linha das opções de teste; "tv" diz se o reprodutor da TV está em uso ou em que passo falhou
  function testLine(s) {
    var tv = s.tv === 'on' ? tr('ligado (quadros na tela e decodificação não são medidos)')
      : s.tv ? tr('falhou em "{0}", usando o normal', s.tv) : tr('desligado');
    return tr('Rápido: {0} · Reprodutor: {1} · Tela direta: {2}', tr(s.fast ? 'sim' : 'não'), tv, tr(s.screen ? 'sim' : 'não'));
  }
  function lines(s) {
    var d = delay(s), total = s.recv + s.lost;
    var loss = total ? (100 * s.lost / total) : 0;
    return {
      fps: Math.round(s.fps) + ' FPS',
      test: testLine(s),
      keys: tr('Vídeo refeito por inteiro: {0} vezes · a última há {1} s', s.keys || 0, s.keyage || 0) + ' · ' +
        tr('Perdidos: {0} · Recusados pela TV: {1} (erro {2})', s.lostall || 0, s.refused || 0, s.refcode || 0),
      frames: tr('Quadros: chegam {0} · prontos {1} · aparecem {2} · desenho {3} ms', Math.round(s.rfps), Math.round(s.dfps), Math.round(s.fps), Math.round(s.draw)),
      delay: (d === null ? '--' : d) + ' ms',
      detail: tr('Rede {0} ms · {1} Mb/s · perda {2}% · decodificação {3} ms',
        s.rtt < 0 ? '--' : s.rtt, s.mbps.toFixed(1), loss.toFixed(1), Math.round(s.dec))
    };
  }
  // Em que ponto do caminho o som para (contagens do último segundo)
  function audio(s) {
    if (s.aRecv === undefined) return '';
    if (!s.aRecv) return tr('Som: nada chega do computador');
    if (!s.aOut) return tr('Som: a TV não abriu a saída de áudio');
    if (!s.aCb) return tr('Som: a saída de áudio da TV não está tocando');
    if (!s.aDec) return tr('Som: chega, mas não decodifica (erro {0})', s.aErr);
    if (s.aPeak < 50) return tr('Som: o computador está mandando silêncio');
    return tr('Som: tocando na TV (pico {0}%)', Math.round(s.aPeak / 327.68));
  }
  function push(history, value, max) {
    history.push(value);
    while (history.length > max) history.shift();
  }
  function points(history, width, height, maxY, slots) {
    var stepX = width / (slots - 1), first = slots - history.length;
    return history.map(function (v, i) {
      var y = height - Math.min(v, maxY) / maxY * height;
      return { x: Math.round((first + i) * stepX), y: Math.round(y) };
    });
  }

  function line(canvas, history, maxY) {
    var ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, h - 0.5); ctx.lineTo(w, h - 0.5); ctx.stroke();
    ctx.strokeStyle = '#3987e5';
    ctx.lineWidth = 2;
    ctx.beginPath();
    points(history, w, h - 2, maxY, SAMPLES).forEach(function (p, i) {
      if (i) ctx.lineTo(p.x, p.y + 1); else ctx.moveTo(p.x, p.y + 1);
    });
    ctx.stroke();
  }
  // Escala arredondada para cima, para o eixo não ficar pulando
  function ceiling(history, step) {
    return Math.max(step, Math.ceil(Math.max.apply(null, history.concat(0)) / step) * step);
  }
  function add(s) {
    var t = lines(s), d = delay(s);
    push(fpsHistory, s.fps, SAMPLES);
    if (d !== null) push(delayHistory, d, SAMPLES);
    var fpsTop = ceiling(fpsHistory, 30), delayTop = ceiling(delayHistory, 20);
    $('#tcFps').text(t.fps);
    $('#tcDelay').text(t.delay);
    $('#tcRecv').text(t.frames);
    $('#tcTest').text(t.test);
    $('#tcKeys').text(t.keys);
    $('#tcDetail').text(t.detail);
    $('#tcAudio').text(audio(s));
    $('#tcFpsTop').text(tr('topo {0}', fpsTop));
    $('#tcDelayTop').text(tr('topo {0} ms', delayTop));
    line(document.getElementById('tcFpsChart'), fpsHistory, fpsTop);
    line(document.getElementById('tcDelayChart'), delayHistory, delayTop);
  }
  function clear() {
    fpsHistory.length = 0; delayHistory.length = 0;
    if (typeof $ === 'undefined') return;
    $('#tcFps, #tcDelay, #tcRecv, #tcTest, #tcKeys, #tcDetail, #tcAudio, #tcFpsTop, #tcDelayTop').text('');
    $('#tcStats canvas').each(function () { this.getContext('2d').clearRect(0, 0, this.width, this.height); });
  }

  return { parse: parse, delay: delay, lines: lines, audio: audio, push: push, points: points, add: add, clear: clear };
})();
if (typeof module !== 'undefined') module.exports = TcStats;
