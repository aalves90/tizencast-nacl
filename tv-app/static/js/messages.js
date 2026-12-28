var callbacks = {}
var callbacks_ids = 1;

/**
 * var sendMessage - Sends a message with arguments to the NaCl module
 *
 * @param  {String} method A named method
 * @param  {(String|Array)} params An array of options or a signle string
 * @return {void}        The NaCl module calls back trought the handleMessage method
 */
var sendMessage = function(method, params) {
  return new Promise(function(resolve, reject) {
    var id = callbacks_ids++;
    callbacks[id] = {
      'resolve': resolve,
      'reject': reject
    };

    common.naclModule.postMessage({
      'callbackId': id,
      'method': method,
      'params': params
    });
  });
}

/**
 * handleMessage - Handles messages from the NaCl module
 *
 * @param  {Object} msg An object given by the NaCl module
 * @return {void}
 */
function handleMessage(msg) {
  if (msg.data.callbackId && callbacks[msg.data.callbackId]) { // if it's a callback, treat it as such
    callbacks[msg.data.callbackId][msg.data.type](msg.data.ret);
    delete callbacks[msg.data.callbackId]
    } else { // else, it's just info, or an event
    if (typeof msg.data === 'string' && msg.data.indexOf('stats: ') === 0) { // chega a cada segundo
      TcGame.stats(msg.data.slice(7));
      return;
    }
    if (typeof msg.data === 'string' && msg.data.indexOf('tccaps: ') === 0) { // o que esta TV suporta
      TcGame.capabilities(msg.data.slice(8));
      return;
    }
    console.log('%c[messages.js, handleMessage]', 'color:gray;', 'Message data: ', msg.data)
    if (msg.data.indexOf('streamTerminated: ') === 0) { // if it's a recognized event, notify the appropriate function
      if (window.remotePadDebugLog) {
        window.remotePadDebugLog('EVENT', msg.data);
      }
      // Release our keep awake request
      // if (runningOnChrome) {
      //   chrome.power.releaseKeepAwake();
      // }

      // Show a termination snackbar message if the termination was unexpected
      var errorCode = parseInt(msg.data.replace('streamTerminated: ', ''));
      switch (errorCode) {
        case 0: // ML_ERROR_GRACEFUL_TERMINATION
          break;

        case -100: // ML_ERROR_NO_VIDEO_TRAFFIC
          snackbarLogLong(tr('O vídeo não chegou. Confira o firewall no computador.'));
          break;

        case -101: // ML_ERROR_NO_VIDEO_FRAME
          snackbarLogLong(tr('A rede está fraca. Escolha um modo mais leve.'));
          break;

        default:
          snackbarLogLong(tr('A conexão com o computador terminou.'));
          break;
      }

      // Restore menu controller navigation that playGameMode() stopped.
      isInGame = false;
      if (typeof Controller !== 'undefined') {
        Controller.startWatching();
      }

      if (TcGame.streamEnded(api, errorCode)) return;

      showHostsAndSettingsMode(); // volta para a tela inicial
    } else if (msg.data === 'Connection Established') {
      if (window.remotePadDebugLog) {
        window.remotePadDebugLog('EVENT', msg.data);
      }
      $('#loadingSpinner').css('display', 'none');
      $('body').css('backgroundColor', 'black');
      TcHome.wait(false); // a imagem vai aparecer

      // Keep the display awake while streaming
      // if (runningOnChrome) {
      //   chrome.power.requestKeepAwake("display");
      // }
    } else if (msg.data.indexOf('ProgressMsg: ') === 0) {
      if (window.remotePadDebugLog) {
        window.remotePadDebugLog('EVENT', msg.data);
      }
      $('#loadingMessage').text(msg.data.replace('ProgressMsg: ', ''));
    } else if (msg.data.indexOf('TransientMsg: ') === 0) {
      if (window.remotePadDebugLog) {
        window.remotePadDebugLog('EVENT', msg.data);
      }
      snackbarLog(tr('A conexão está instável.'));
    } else if (msg.data.indexOf('DialogMsg: ') === 0) {
      if (window.remotePadDebugLog) {
        window.remotePadDebugLog('EVENT', msg.data);
      }
      // o motor manda o texto em inglês; mostramos só o número do erro
      var code = /error (-?\d+)/.exec(msg.data);
      snackbarLogLong(code ? tr('Não consegui iniciar a conexão (erro {0}).', code[1]) : tr('Não consegui iniciar a conexão.'));
    } else if (msg.data === 'displayVideo') {
      if (window.remotePadDebugLog) {
        window.remotePadDebugLog('EVENT', msg.data);
      }
      // Show the video stream now
      $("#nacl_module")[0].style.opacity = 1.0;
    } else if (msg.data.indexOf('controllerRumble: ' ) === 0) {
      var eventData = msg.data.split( ' ' )[1].split(',');
      var gamepadIdx = parseInt(eventData[0]);
      var weakMagnitude = parseFloat(eventData[1]);
      var strongMagnitude = parseFloat(eventData[2]);
      console.log("Playing rumble on gamepad " + gamepadIdx + " with weakMagnitude " + weakMagnitude + " and strongMagnitude " + strongMagnitude);

      // We may not actually have a gamepad at this index.
      // Even if we do have a gamepad, it may not have a vibrationActuator associated with it.
	    gamepad.vibrationActuator.playEffect('dual-rumble', {
        startDelay: 0,
        duration: 5000, // Moonlight should be sending another rumble event when stopping.
        weakMagnitude: weakMagnitude,
        strongMagnitude: strongMagnitude,
      });
    } else if (msg.data.indexOf('padDebug: ') === 0) {
      var padText = msg.data.replace('padDebug: ', '');
      console.log('%c[messages.js, padDebug]', 'color: orange;', padText);

      if (window.remotePadDebugLog) {
        window.remotePadDebugLog('NACL', padText, padText);
      }
    }
  }
}
