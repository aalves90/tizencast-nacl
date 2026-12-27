'use strict';
// Pergunta de tempos em tempos se cada computador está ligado, com no máximo uma repetição por computador.
function createTcPoll(setTimer, clearTimer) {
  var running = {}; // chave -> { timer }
  var EVERY_MS = 5000;

  function stop(key) {
    var r = running[key];
    if (!r) return;
    if (r.timer !== null) clearTimer(r.timer);
    delete running[key];
  }
  // ask(done) faz a pergunta; result() é chamado a cada resposta. online = já sabemos que está ligado.
  function start(key, online, ask, result) {
    stop(key);
    var me = running[key] = { timer: null };
    function round(then) {
      ask(function () {
        if (running[key] !== me) return; // foi parado enquanto esperava
        result();
        if (then) then();
      });
    }
    function repeat() { me.timer = setTimer(function () { round(); }, EVERY_MS); }
    if (online) repeat(); else round(repeat);
  }

  return { start: start, stop: stop };
}
if (typeof module !== 'undefined') module.exports = createTcPoll;
