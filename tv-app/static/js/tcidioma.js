'use strict';
// Idioma das telas da TV. A frase em português é a chave: tr('Conectando ao {0}...', nome).
var TcLang = (function () {
  var LANGS = ['pt', 'en', 'es'];
  var NAMES = { pt: 'Português', en: 'English', es: 'Español' };
  var WORDS = {
    // tela inicial
    'Jogo': ['Game', 'Juego'],
    'Jogo HD': ['Game HD', 'Juego HD'],
    'Máxima': ['Maximum', 'Máxima'],
    'Econômica': ['Saver', 'Económico'],
    'Personalizar': ['Custom', 'Personalizar'],
    'você escolhe': ['your choice', 'tú eliges'],
    'Computadores': ['Computers', 'Equipos'],
    'Ajustes': ['Settings', 'Ajustes'],
    '{0} · ligado': ['{0} · on', '{0} · encendido'],
    '{0} · desligado': ['{0} · off', '{0} · apagado'],
    'Nenhum computador salvo': ['No saved computer', 'Ningún equipo guardado'],
    'Como você quer usar?': ['How do you want to use it?', '¿Cómo quieres usarlo?'],
    'OK abre o computador no modo escolhido': ['OK opens the computer in the chosen mode', 'OK abre el equipo en el modo elegido'],
    'somente TVs NaCl': ['NaCl TVs only', 'solo TV con NaCl'],
    'by aalves90 · somente TVs NaCl': ['by aalves90 · NaCl TVs only', 'by aalves90 · solo TV con NaCl'],
    'Abrindo...': ['Opening...', 'Abriendo...'],
    'Carregando o TizenCast...': ['Loading TizenCast...', 'Cargando TizenCast...'],
    'Conectando...': ['Connecting...', 'Conectando...'],
    'Conectando ao {0}...': ['Connecting to {0}...', 'Conectando a {0}...'],
    'Escolha "Adicionar" e digite o IP do computador.': ['Choose "Add" and type the computer IP.', 'Elige "Añadir" y escribe la IP del equipo.'],
    'Computador desligado ou fora da rede.': ['Computer is off or not on the network.', 'Equipo apagado o fuera de la red.'],
    'Não consegui abrir. Feche o app e abra de novo.': ['Could not open. Close the app and open it again.', 'No pude abrir. Cierra la app y ábrela de nuevo.'],
    // computadores e ajustes
    'OK usa o computador escolhido. Para baixo: remover.': ['OK uses the chosen computer. Down: remove.', 'OK usa el equipo elegido. Abajo: quitar.'],
    'OK muda a opção escolhida.': ['OK changes the chosen option.', 'OK cambia la opción elegida.'],
    'Ligado': ['On', 'Encendido'],
    'Desligado': ['Off', 'Apagado'],
    'EM USO': ['IN USE', 'EN USO'],
    '+ Adicionar': ['+ Add', '+ Añadir'],
    'novo computador': ['new computer', 'equipo nuevo'],
    'Voltar': ['Back', 'Volver'],
    'Remover {0}': ['Remove {0}', 'Quitar {0}'],
    'Qualidade': ['Quality', 'Calidad'],
    'Som também no computador': ['Sound on the computer too', 'Sonido también en el equipo'],
    'Prender o mouse USB na tela': ['Lock USB mouse to screen', 'Fijar el ratón USB en la pantalla'],
    'Controle (gamepad) no computador': ['Gamepad on the computer', 'Mando (gamepad) en el equipo'],
    'Idioma': ['Language', 'Idioma'],
    // qualidade
    'JOGO': ['GAME', 'JUEGO'],
    'JOGO HD': ['GAME HD', 'JUEGO HD'],
    'MÁXIMA': ['MAXIMUM', 'MÁXIMA'],
    'ECONÔMICA': ['SAVER', 'ECONÓMICO'],
    'PERSONALIZADA': ['CUSTOM', 'PERSONALIZADO'],
    'Perfil:  ◀ {0} ▶': ['Profile:  ◀ {0} ▶', 'Perfil:  ◀ {0} ▶'],
    'Resolução:  ◀ {0} ▶': ['Resolution:  ◀ {0} ▶', 'Resolución:  ◀ {0} ▶'],
    'Quadros por segundo:  ◀ {0} ▶': ['Frames per second:  ◀ {0} ▶', 'Cuadros por segundo:  ◀ {0} ▶'],
    'Velocidade:  ◀ {0} Mbps ▶': ['Bitrate:  ◀ {0} Mbps ▶', 'Velocidad:  ◀ {0} Mbps ▶'],
    'Iniciar': ['Start', 'Iniciar'],
    'Pronto': ['Done', 'Listo'],
    'QUALIDADE': ['QUALITY', 'CALIDAD'],
    'QUALIDADE: {0}': ['QUALITY: {0}', 'CALIDAD: {0}'],
    'Qualidade da transmissão': ['Stream quality', 'Calidad de la transmisión'],
    'Setas escolhem e mudam. Mais Mbps = imagem melhor, mas exige mais da rede.': ['Arrows choose and change. More Mbps = better picture, but needs a better network.', 'Las flechas eligen y cambian. Más Mbps = mejor imagen, pero exige más a la red.'],
    // menu do jogo
    'Voltar ao jogo': ['Back to the game', 'Volver al juego'],
    'Teclado': ['Keyboard', 'Teclado'],
    'Teclado automático: ligado': ['Automatic keyboard: on', 'Teclado automático: activado'],
    'Teclado automático: desligado': ['Automatic keyboard: off', 'Teclado automático: desactivado'],
    'Setas e OK: teclado': ['Arrows and OK: keyboard', 'Flechas y OK: teclado'],
    'Setas e OK: mouse': ['Arrows and OK: mouse', 'Flechas y OK: ratón'],
    'Tecla Enter': ['Enter key', 'Tecla Enter'],
    'Tecla Apagar': ['Backspace key', 'Tecla Borrar'],
    'Clique direito': ['Right click', 'Clic derecho'],
    'Velocidade do mouse: {0} de {1}': ['Mouse speed: {0} of {1}', 'Velocidad del ratón: {0} de {1}'],
    'Controle (gamepad): vira teclado e mouse': ['Gamepad: acts as keyboard and mouse', 'Mando: actúa como teclado y ratón'],
    'Controle (gamepad): normal': ['Gamepad: normal', 'Mando: normal'],
    'Mostrar monitor...': ['Show monitor...', 'Mostrar monitor...'],
    'Procurando os monitores...': ['Looking for monitors...', 'Buscando los monitores...'],
    'Não consegui ver os monitores': ['Could not list the monitors', 'No pude ver los monitores'],
    '(principal)': ['(main)', '(principal)'],
    'Qualidade: {0}': ['Quality: {0}', 'Calidad: {0}'],
    'Qualidade: {0} (aplica ao voltar)': ['Quality: {0} (applies when you go back)', 'Calidad: {0} (se aplica al volver)'],
    'Gráfico de desempenho: ligado': ['Performance graph: on', 'Gráfico de rendimiento: activado'],
    'Gráfico de desempenho: desligado': ['Performance graph: off', 'Gráfico de rendimiento: desactivado'],
    'Sair do jogo': ['Leave the game', 'Salir del juego'],
    'Vídeo: {0}...': ['Video: {0}...', 'Video: {0}...'],
    'Vídeo: {0} (aplica ao voltar)...': ['Video: {0} (applies when you go back)...', 'Video: {0} (se aplica al volver)...'],
    'Teclado, mouse e controle...': ['Keyboard, mouse and gamepad...', 'Teclado, ratón y mando...'],
    'Segurar OK ou vermelho: clique direito. Verde: teclado. Amarelo: setas mouse/teclado. Azul: gráfico. Canal: rolar. Voltar: este menu.': ['Hold OK or red: right click. Green: keyboard. Yellow: arrows mouse/keyboard. Blue: graph. Channel: scroll. Back: this menu.', 'Mantén OK o rojo: clic derecho. Verde: teclado. Amarillo: flechas ratón/teclado. Azul: gráfico. Canal: desplazar. Volver: este menú.'],
    'Digite e confirme para enviar ao PC': ['Type and confirm to send to the PC', 'Escribe y confirma para enviar al PC'],
    'Não consegui reconectar. Confira o computador.': ['Could not reconnect. Check the computer.', 'No pude reconectar. Revisa el equipo.'],
    'A conexão caiu. Reconectando... (qualquer botão cancela)': ['Connection lost. Reconnecting... (any button cancels)', 'Se perdió la conexión. Reconectando... (cualquier botón cancela)'],
    'Aplicando a nova qualidade...': ['Applying the new quality...', 'Aplicando la nueva calidad...'],
    // gráfico
    'Quadros por segundo': ['Frames per second', 'Cuadros por segundo'],
    'Atraso estimado': ['Estimated delay', 'Retraso estimado'],
    'topo {0}': ['top {0}', 'máx. {0}'],
    'topo {0} ms': ['top {0} ms', 'máx. {0} ms'],
    'Rápido: {0} · Reprodutor: {1} · Tela direta: {2}': ['Fast: {0} · Player: {1} · Direct screen: {2}', 'Rápido: {0} · Reproductor: {1} · Pantalla directa: {2}'],
    'ligado (quadros na tela e decodificação não são medidos)': ['on (frames on screen and decoding are not measured)', 'activado (no se miden cuadros en pantalla ni decodificación)'],
    'falhou em "{0}", usando o normal': ['failed at "{0}", using the normal one', 'falló en "{0}", usando el normal'],
    'desligado': ['off', 'desactivado'], 'sim': ['yes', 'sí'], 'não': ['no', 'no'],
    '(aplica ao voltar)': ['(applies on return)', '(se aplica al volver)'],
    'Decodificador rápido (teste): ligado': ['Fast decoder (test): on', 'Decodificador rápido (prueba): activado'],
    'Decodificador rápido (teste): desligado': ['Fast decoder (test): off', 'Decodificador rápido (prueba): desactivado'],
    'Reprodutor da TV (teste): ligado': ['TV player (test): on', 'Reproductor de la TV (prueba): activado'],
    'Reprodutor da TV (teste): desligado': ['TV player (test): off', 'Reproductor de la TV (prueba): desactivado'],
    'Decodificador rápido (teste): não compatível com esta TV': ['Fast decoder (test): not supported on this TV', 'Decodificador rápido (prueba): no compatible con esta TV'],
    'Reprodutor da TV (teste): não compatível com esta TV': ['TV player (test): not supported on this TV', 'Reproductor de la TV (prueba): no compatible con esta TV'],
    'Reprodutor da TV: ligado pelo Super jogo': ['TV player: on because of Super game', 'Reproductor de la TV: activado por Súper juego'],
    'Vídeo refeito por inteiro: {0} vezes · a última há {1} s': ['Full video refresh: {0} times · last one {1} s ago', 'Video rehecho por completo: {0} veces · la última hace {1} s'],
    'Perdidos: {0} · Recusados pela TV: {1} (erro {2})': ['Lost: {0} · Refused by TV: {1} (error {2})', 'Perdidos: {0} · Rechazados por la TV: {1} (error {2})'],
    'Super jogo (ignora falhas): ligado': ['Super game (ignores errors): on', 'Súper juego (ignora fallos): activado'],
    'Super jogo (ignora falhas): desligado': ['Super game (ignores errors): off', 'Súper juego (ignora fallos): desactivado'],
    'Super jogo': ['Super game', 'Súper juego'], 'SUPER JOGO': ['SUPER GAME', 'SÚPER JUEGO'],
    'Quadros: chegam {0} · prontos {1} · aparecem {2} · desenho {3} ms': ['Frames: {0} arrive · {1} decoded · {2} shown · drawing {3} ms', 'Cuadros: llegan {0} · listos {1} · se ven {2} · dibujo {3} ms'],
    'Rede {0} ms · {1} Mb/s · perda {2}% · decodificação {3} ms': ['Network {0} ms · {1} Mb/s · loss {2}% · decoding {3} ms', 'Red {0} ms · {1} Mb/s · pérdida {2}% · decodificación {3} ms'],
    'Som: nada chega do computador': ['Sound: nothing arrives from the computer', 'Sonido: no llega nada del equipo'],
    'Som: a TV não abriu a saída de áudio': ['Sound: the TV did not open the audio output', 'Sonido: la TV no abrió la salida de audio'],
    'Som: a saída de áudio da TV não está tocando': ['Sound: the TV audio output is not playing', 'Sonido: la salida de audio de la TV no suena'],
    'Som: chega, mas não decodifica (erro {0})': ['Sound: arrives but cannot be decoded (error {0})', 'Sonido: llega, pero no se decodifica (error {0})'],
    'Som: o computador está mandando silêncio': ['Sound: the computer is sending silence', 'Sonido: el equipo está enviando silencio'],
    'Som: tocando na TV (pico {0}%)': ['Sound: playing on the TV (peak {0}%)', 'Sonido: sonando en la TV (pico {0}%)'],
    // avisos e janelas
    'O vídeo não chegou. Confira o firewall no computador.': ['No video arrived. Check the firewall on the computer.', 'El video no llegó. Revisa el firewall del equipo.'],
    'A rede está fraca. Escolha um modo mais leve.': ['The network is weak. Choose a lighter mode.', 'La red está débil. Elige un modo más ligero.'],
    'A conexão com o computador terminou.': ['The connection to the computer ended.', 'La conexión con el equipo terminó.'],
    'A conexão está instável.': ['The connection is unstable.', 'La conexión es inestable.'],
    'Não consegui iniciar a conexão.': ['Could not start the connection.', 'No pude iniciar la conexión.'],
    'Não consegui iniciar a conexão (erro {0}).': ['Could not start the connection (error {0}).', 'No pude iniciar la conexión (error {0}).'],
    'O app ainda está abrindo. Tente de novo em instantes.': ['The app is still opening. Try again in a moment.', 'La app todavía se está abriendo. Inténtalo en un momento.'],
    'Não consegui conectar a {0}. Confira se o TizenCast está aberto nele.': ['Could not connect to {0}. Check that TizenCast is open on it.', 'No pude conectar con {0}. Revisa que TizenCast esté abierto allí.'],
    'Pareamento feito.': ['Paired.', 'Emparejamiento hecho.'],
    'Não consegui parear com {0}.': ['Could not pair with {0}.', 'No pude emparejar con {0}.'],
    'Não consegui conectar. Confira o IP e se o TizenCast está aberto no computador.': ['Could not connect. Check the IP and that TizenCast is open on the computer.', 'No pude conectar. Revisa la IP y que TizenCast esté abierto en el equipo.'],
    'O computador não informou o que abrir.': ['The computer did not say what to open.', 'El equipo no indicó qué abrir.'],
    'Não consegui falar com o computador.': ['Could not reach the computer.', 'No pude comunicarme con el equipo.'],
    'Não consegui falar com o computador. Confira se ele está ligado e na rede.': ['Could not reach the computer. Check that it is on and on the network.', 'No pude comunicarme con el equipo. Revisa que esté encendido y en la red.'],
    '{0} está aberto no computador. Fechar para continuar?': ['{0} is open on the computer. Close it to continue?', '{0} está abierto en el equipo. ¿Cerrarlo para continuar?'],
    'Fechar {0}? O que não foi salvo será perdido.': ['Close {0}? Anything not saved will be lost.', '¿Cerrar {0}? Lo que no se guardó se perderá.'],
    'Abrindo o computador...': ['Opening the computer...', 'Abriendo el equipo...'],
    'O computador recusou o pedido (código {0}).': ['The computer refused the request (code {0}).', 'El equipo rechazó la solicitud (código {0}).'],
    'Nada estava aberto.': ['Nothing was open.', 'No había nada abierto.'],
    'Fechando {0}': ['Closing {0}', 'Cerrando {0}'],
    'Remover {0} desta TV?': ['Remove {0} from this TV?', '¿Quitar {0} de esta TV?'],
    'No computador, clique em <b>Permitir</b> no TizenCast. Esta janela fecha sozinha.<br><br>Código: {0}': ['On the computer, click <b>Allow</b> in TizenCast. This window closes by itself.<br><br>Code: {0}', 'En el equipo, haz clic en <b>Permitir</b> en TizenCast. Esta ventana se cierra sola.<br><br>Código: {0}'],
    '{0} está ocupado. Encerre a transmissão para parear.': ['{0} is busy. Stop the stream to pair.', '{0} está ocupado. Termina la transmisión para emparejar.'],
    'Não foi possível parear com {0}.': ['Could not pair with {0}.', 'No fue posible emparejar con {0}.'],
    'Pareamento': ['Pairing', 'Emparejamiento'],
    'Cancelar': ['Cancel', 'Cancelar'],
    'Fechar o que está aberto?': ['Close what is open?', '¿Cerrar lo que está abierto?'],
    'Não': ['No', 'No'],
    'Sim': ['Yes', 'Sí'],
    'Remover computador': ['Remove computer', 'Quitar equipo'],
    'Adicionar computador': ['Add computer', 'Añadir equipo'],
    'Endereço IP do computador': ['Computer IP address', 'Dirección IP del equipo'],
    'Continuar': ['Continue', 'Continuar']
  };

  function saved() {
    try { return window.localStorage.getItem('tcLang'); } catch (e) { return null; }
  }
  var lang = LANGS.indexOf(saved()) >= 0 ? saved() : 'pt';

  function translate(text) {
    var args = arguments, found = lang !== 'pt' && WORDS[text];
    var out = found ? found[lang === 'en' ? 0 : 1] : text;
    return out.replace(/\{(\d)\}/g, function (all, i) { return args.length > +i + 1 ? String(args[+i + 1]) : all; });
  }
  // textos fixos do index.html: marcados com data-tr (texto) ou data-tr-placeholder
  function apply() {
    if (typeof document === 'undefined' || !document.querySelectorAll) return;
    var list = document.querySelectorAll('[data-tr]'), i, el;
    for (i = 0; i < list.length; i++) {
      el = list[i];
      if (el.tcText === undefined) el.tcText = el.textContent.replace(/\s+/g, ' ').trim();
      el.textContent = translate(el.tcText);
    }
    list = document.querySelectorAll('[data-tr-placeholder]');
    for (i = 0; i < list.length; i++) {
      el = list[i];
      if (el.tcText === undefined) el.tcText = el.getAttribute('placeholder');
      el.setAttribute('placeholder', translate(el.tcText));
    }
  }
  function set(next) {
    if (LANGS.indexOf(next) < 0) return;
    lang = next;
    try { window.localStorage.setItem('tcLang', next); } catch (e) {}
    apply();
  }
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('DOMContentLoaded', apply);

  return {
    LANGS: LANGS, WORDS: WORDS, tr: translate, apply: apply, set: set,
    get: function () { return lang; },
    name: function () { return NAMES[lang]; },
    next: function () { set(LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length]); }
  };
})();
var tr = TcLang.tr;
if (typeof module !== 'undefined') { module.exports = TcLang; global.tr = tr; }
