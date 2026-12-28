'use strict';
// Controle (gamepad) virando teclado e mouse no PC, para jogos e programas que não aceitam controle.
// Esquerdo = WASD, direito = mouse, RT/LT = clique esq./dir., A=Espaço B=Ctrl X=R Y=E LB=Q RB=F L3=Shift R3=V Start=Esc Back=Tab, direcional=setas
function createTcPad(send) {
  var BUTTONS = { 0: 32, 1: 162, 2: 82, 3: 69, 4: 81, 5: 70, 10: 160, 11: 86, 9: 27, 8: 9, 12: 38, 13: 40, 14: 37, 15: 39 };
  var down = {}, restX = 0, restY = 0;

  function key(vk, on) { if (!!down['k' + vk] === on) return; down['k' + vk] = on; send('key', [vk, on]); }
  function mouse(button, on) { if (!!down['m' + button] === on) return; down['m' + button] = on; send('mouseButton', [button, on]); }
  function dead(v) { var a = Math.abs(v); return a < 0.15 ? 0 : (v < 0 ? -1 : 1) * (a - 0.15) / 0.85; }

  function update(pad, speed) {
    var ax = pad.axes, b = pad.buttons, i;
    function pressed(n) { return !!(b[n] && (b[n].pressed || b[n].value > 0.5)); }
    var lx = ax[0] || 0, ly = ax[1] || 0;
    key(65, lx < -0.4); key(68, lx > 0.4); key(87, ly < -0.4); key(83, ly > 0.4);
    for (i in BUTTONS) key(BUTTONS[i], pressed(+i));
    mouse(1, pressed(7));
    mouse(3, pressed(6));
    var rx = dead(ax[2] || 0), ry = dead(ax[3] || 0);
    if (!rx && !ry) { restX = restY = 0; return; }
    restX += rx * Math.abs(rx) * 32 * speed;
    restY += ry * Math.abs(ry) * 32 * speed;
    var dx = Math.round(restX), dy = Math.round(restY);
    if (dx || dy) { restX -= dx; restY -= dy; send('mouseMove', [dx, dy]); }
  }
  function release() {
    for (var k in down) {
      if (down[k]) send(k.charAt(0) === 'm' ? 'mouseButton' : 'key', [+k.slice(1), false]);
    }
    down = {}; restX = restY = 0;
  }
  return { update: update, release: release };
}
if (typeof module !== 'undefined') module.exports = createTcPad;
