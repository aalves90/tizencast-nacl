'use strict';
// Parte própria do TizenCast: conversa com o TizenCast do PC (porta 47995).
var TizenCast = (function () {
  var deviceId = null;
  function withDeviceId(done) {
    if (deviceId) { done(deviceId); return; }
    getData('tcDeviceId', function (saved) {
      deviceId = saved && saved.tcDeviceId;
      if (!deviceId) {
        var bytes = new Uint8Array(16), hex = '', i;
        window.crypto.getRandomValues(bytes);
        for (i = 0; i < bytes.length; i++) hex += (bytes[i] + 256).toString(16).slice(1);
        deviceId = hex;
        storeData('tcDeviceId', deviceId, null);
      }
      done(deviceId);
    });
  }

  // Sempre chama done(true|false): sem o app do PC a TV continua funcionando no modo manual.
  function post(host, path, body, done) {
    withDeviceId(function (id) {
      var xhr = new XMLHttpRequest(), finished = false;
      function end(ok) { if (!finished) { finished = true; if (done) done(ok); } }
      body.deviceId = id;
      try {
        xhr.open('POST', 'http://' + host.address + ':47995' + path, true);
        xhr.setRequestHeader('Content-Type', 'text/plain'); // evita preflight
        xhr.timeout = 3000;
        xhr.onload = function () { end(xhr.status >= 200 && xhr.status < 300); };
        xhr.onerror = xhr.ontimeout = function () { end(false); };
        xhr.send(JSON.stringify(body));
      } catch (e) { end(false); }
    });
  }

  return {
    pair: function (host, pin) { post(host, '/pair', { pin: pin, name: 'TV Samsung' }); },
    release: function (host, done) { post(host, '/release', {}, done); },
    // done(true) quando o clique caiu num campo de texto do computador
    textFocus: function (host, done) {
      withDeviceId(function (id) {
        var xhr = new XMLHttpRequest(), finished = false;
        function end(yes) { if (!finished) { finished = true; done(yes); } }
        try {
          xhr.open('GET', 'http://' + host.address + ':47995/focus?deviceId=' + id, true);
          xhr.timeout = 3000;
          xhr.onload = function () {
            var yes = false;
            try { yes = xhr.status === 200 && JSON.parse(xhr.responseText).text === true; } catch (e) {}
            end(yes);
          };
          xhr.onerror = xhr.ontimeout = function () { end(false); };
          xhr.send();
        } catch (e) { end(false); }
      });
    },
    // done(true) se o programa da frente no computador está com um vídeo ou uma música
    mediaActive: function (host, done) {
      withDeviceId(function (id) {
        var xhr = new XMLHttpRequest(), finished = false;
        function end(media, ok) { if (!finished) { finished = true; done(media, ok); } }
        try {
          xhr.open('GET', 'http://' + host.address + ':47995/media?deviceId=' + id, true);
          xhr.timeout = 3000;
          xhr.onload = function () {
            var media = true, ok = false;
            try {
              if (xhr.status === 200) { var r = JSON.parse(xhr.responseText); media = r.media !== false; ok = r.done === true; }
              else ok = true;
            } catch (e) { ok = true; }
            end(media, ok);
          };
          // sem resposta: não manda tecla nenhuma
          xhr.onerror = xhr.ontimeout = function () { end(true, true); };
          xhr.send();
        } catch (e) { end(true, true); }
      });
    },
    // done(lista) ou done(null) se o computador não responder
    monitors: function (host, done) {
      withDeviceId(function (id) {
        var xhr = new XMLHttpRequest(), finished = false;
        function end(list) { if (!finished) { finished = true; done(list); } }
        try {
          xhr.open('GET', 'http://' + host.address + ':47995/monitors?deviceId=' + id, true);
          xhr.timeout = 3000;
          xhr.onload = function () {
            var list = null;
            try { if (xhr.status === 200) list = JSON.parse(xhr.responseText).monitors; } catch (e) {}
            end(list);
          };
          xhr.onerror = xhr.ontimeout = function () { end(null); };
          xhr.send();
        } catch (e) { end(null); }
      });
    }
  };
})();
