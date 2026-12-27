'use strict';
// Idioma da janela do computador (e dos avisos do programa). A frase em português é a chave.
(function (root) {
  const LANGS = ['pt', 'en', 'es'];
  const WORDS = {
    // cabeçalho e painel
    'by aalves90': ['by aalves90', 'by aalves90'],
    'Joga e usa o PC na sua TV Samsung, com vídeo em tempo real · somente TVs com NaCl (2017 a 2021)': ['Play and use your PC on your Samsung TV, with real-time video · only TVs with NaCl (2017 to 2021)', 'Juega y usa el PC en tu TV Samsung, con video en tiempo real · solo TV con NaCl (2017 a 2021)'],
    'Iniciando...': ['Starting...', 'Iniciando...'],
    'Pedido de pareamento': ['Pairing request', 'Solicitud de emparejamiento'],
    'Permitir': ['Allow', 'Permitir'],
    'Recusar': ['Deny', 'Rechazar'],
    'Dados para a TV': ['Data for the TV', 'Datos para la TV'],
    'IP do PC': ['PC IP', 'IP del PC'],
    'Copiar': ['Copy', 'Copiar'],
    'Copiado': ['Copied', 'Copiado'],
    'Na primeira vez a TV pede pareamento e aparece aqui um botão': ['The first time, the TV asks to pair and a button shows up here:', 'La primera vez la TV pide emparejar y aquí aparece un botón'],
    '. Depois ela conecta sozinha.': ['. After that it connects by itself.', '. Después se conecta sola.'],
    'Monitor mostrado na TV': ['Monitor shown on the TV', 'Monitor que se ve en la TV'],
    'Sistema': ['System', 'Sistema'],
    'Motor de vídeo': ['Video engine', 'Motor de video'],
    'iniciando...': ['starting...', 'iniciando...'],
    'Rede / firewall': ['Network / firewall', 'Red / firewall'],
    'verificando...': ['checking...', 'comprobando...'],
    'Liberar': ['Allow', 'Permitir'],
    'Mudar a rede para Privada': ['Set the network to Private', 'Cambiar la red a Privada'],
    'Iniciar junto com o Windows': ['Start with Windows', 'Iniciar con Windows'],
    'Manter o PC acordado (sem suspensão)': ['Keep the PC awake (no sleep)', 'Mantener el PC activo (sin suspensión)'],
    'A TV não consegue acordar o PC.': ['The TV cannot wake the PC.', 'La TV no puede despertar el PC.'],
    'Instalar o app em uma TV': ['Install the app on a TV', 'Instalar la app en una TV'],
    'Ver registros': ['Show logs', 'Ver registros'],
    'Minimizar para a bandeja': ['Minimize to tray', 'Minimizar a la bandeja'],
    'Como usar no dia a dia': ['Everyday use', 'Uso diario'],
    'Deixe este programa aberto ou na bandeja (ele inicia com o Windows).': ['Keep this program open or in the tray (it starts with Windows).', 'Deja este programa abierto o en la bandeja (se inicia con Windows).'],
    'Na TV, abra o app': ['On the TV, open the', 'En la TV, abre la app'],
    'em Apps. Ele conecta sozinho.': ['app in Apps. It connects by itself.', 'en Apps. Se conecta sola.'],
    'Na TV, escolha o PC e abra': ['On the TV, choose the PC and open', 'En la TV, elige el PC y abre'],
    // assistente
    'Preparar': ['Prepare', 'Preparar'],
    'Achar a TV': ['Find the TV', 'Buscar la TV'],
    'Modo Desenvolvedor': ['Developer Mode', 'Modo Desarrollador'],
    'Instalar': ['Install', 'Instalar'],
    'Pronto': ['Done', 'Listo'],
    '1. Preparar este PC': ['1. Prepare this PC', '1. Preparar este PC'],
    'Vou conferir se está tudo pronto para a TV conseguir falar com este computador.': ['I will check that everything is ready for the TV to reach this computer.', 'Voy a comprobar que todo esté listo para que la TV pueda hablar con este equipo.'],
    'Motor de vídeo em execução': ['Video engine running', 'Motor de video en ejecución'],
    'Firewall liberado para a TV': ['Firewall open for the TV', 'Firewall abierto para la TV'],
    'Liberar agora': ['Allow now', 'Permitir ahora'],
    'Rede configurada como Privada': ['Network set as Private', 'Red configurada como Privada'],
    'Mudar para Privada': ['Set to Private', 'Cambiar a Privada'],
    'Dica: o PC e a TV precisam estar na': ['Tip: the PC and the TV must be on the', 'Consejo: el PC y la TV deben estar en la'],
    'mesma rede': ['same network', 'misma red'],
    '(de preferência o PC no cabo e a TV no Wi-Fi 5 GHz). Rede de convidados costuma bloquear.': ['(ideally the PC on cable and the TV on 5 GHz Wi-Fi). Guest networks usually block it.', '(de preferencia el PC por cable y la TV en Wi-Fi 5 GHz). Las redes de invitados suelen bloquear.'],
    'Voltar ao painel': ['Back to the panel', 'Volver al panel'],
    'Continuar': ['Continue', 'Continuar'],
    '2. Achar a sua TV': ['2. Find your TV', '2. Buscar tu TV'],
    'Ligue a TV e deixe-a na mesma rede. Depois clique em': ['Turn on the TV and keep it on the same network. Then click', 'Enciende la TV y déjala en la misma red. Luego haz clic en'],
    'Procurar TV': ['Find TV', 'Buscar TV'],
    'Procurar TV na rede': ['Find TV on the network', 'Buscar TV en la red'],
    'Não achou? Digite o IP da TV': ['Not found? Type the TV IP', '¿No apareció? Escribe la IP de la TV'],
    'Na TV: Configurações › Geral › Rede › Status da rede › Configurações de IP.': ['On the TV: Settings › General › Network › Network Status › IP Settings.', 'En la TV: Configuración › General › Red › Estado de red › Ajustes de IP.'],
    'ex.: 192.168.0.132': ['e.g. 192.168.0.132', 'ej.: 192.168.0.132'],
    'Usar este IP': ['Use this IP', 'Usar esta IP'],
    'Voltar': ['Back', 'Volver'],
    '3. Ligar o Modo Desenvolvedor na TV': ['3. Turn on Developer Mode on the TV', '3. Activar el Modo Desarrollador en la TV'],
    'É isso que permite instalar o app. Faça com o controle remoto da TV (': ['This is what allows installing the app. Do it with the TV remote (', 'Esto es lo que permite instalar la app. Hazlo con el control remoto de la TV ('],
    '):': ['):', '):'],
    'Aperte': ['Press', 'Pulsa'],
    'e abra': ['and open', 'y abre'],
    'Digite': ['Type', 'Escribe'],
    'com os números do controle (se não houver teclado numérico, use o botão': ['with the remote numbers (if there is no number pad, use the', 'con los números del control (si no hay teclado numérico, usa el botón'],
    '/ "Número" para abrir o teclado na tela).': ['/ "Number" button to open the on-screen keyboard).', '/ "Número" para abrir el teclado en pantalla).'],
    'Vai abrir a janela': ['The window', 'Se abrirá la ventana'],
    '. Coloque em': [' will open. Set it to', '. Ponla en'],
    'Em': ['In', 'En'],
    ', digite o IP deste computador:': [', type the IP of this computer:', ', escribe la IP de este equipo:'],
    'Confirme com': ['Confirm with', 'Confirma con'],
    '. Aparece um pedido para': ['. The TV asks you to', '. Aparece un pedido para'],
    'reiniciar a TV': ['restart the TV', 'reiniciar la TV'],
    'Desligue a TV pelo controle e tire da tomada por 30 segundos': ['Turn the TV off with the remote and unplug it for 30 seconds', 'Apaga la TV con el control y desenchúfala 30 segundos'],
    '. Ligue de novo e espere ela abrir.': ['. Turn it on again and wait for it to start.', '. Enciéndela de nuevo y espera a que arranque.'],
    'Aguardando o Modo Desenvolvedor da TV...': ['Waiting for the TV Developer Mode...', 'Esperando el Modo Desarrollador de la TV...'],
    'Verificar agora': ['Check now', 'Comprobar ahora'],
    '4. Instalar o app na TV': ['4. Install the app on the TV', '4. Instalar la app en la TV'],
    'Mantenha a TV ligada. Isso leva menos de um minuto.': ['Keep the TV on. This takes less than a minute.', 'Deja la TV encendida. Tarda menos de un minuto.'],
    'Pronto para instalar.': ['Ready to install.', 'Listo para instalar.'],
    'Instalar na TV': ['Install on TV', 'Instalar en la TV'],
    '5. Pronto! Agora é só abrir na TV': ['5. Done! Now just open it on the TV', '5. ¡Listo! Ahora solo ábrela en la TV'],
    'O app': ['The', 'La app'],
    'foi instalado. Na TV, vá em': ['app was installed. On the TV, go to', 'se instaló. En la TV, ve a'],
    ', abra o': [', open', ', abre'],
    ', adicione o PC com o IP abaixo e selecione-o.': [', add the PC with the IP below and select it.', ', añade el PC con la IP de abajo y selecciónalo.'],
    'Quando a TV pedir pareamento, clique em': ['When the TV asks to pair, click', 'Cuando la TV pida emparejar, haz clic en'],
    'no painel deste programa.': ['in this program panel.', 'en el panel de este programa.'],
    'Abrir o app na TV agora': ['Open the app on the TV now', 'Abrir la app en la TV ahora'],
    'Concluir': ['Finish', 'Terminar'],
    // textos que mudam
    'versão {0}': ['version {0}', 'versión {0}'],
    'Pronto para a TV': ['Ready for the TV', 'Listo para la TV'],
    'Abra o app TizenCast na TV.': ['Open the TizenCast app on the TV.', 'Abre la app TizenCast en la TV.'],
    'Outro programa está usando as portas de vídeo': ['Another program is using the video ports', 'Otro programa está usando los puertos de video'],
    'Se o Sunshine estiver instalado neste PC, feche-o e desinstale: o TizenCast já faz o trabalho dele.': ['If Sunshine is installed on this PC, close and uninstall it: TizenCast already does its job.', 'Si Sunshine está instalado en este PC, ciérralo y desinstálalo: TizenCast ya hace su trabajo.'],
    'O motor de vídeo parou': ['The video engine stopped', 'El motor de video se detuvo'],
    'Feche o TizenCast pelo ícone perto do relógio e abra de novo.': ['Quit TizenCast from the icon near the clock and open it again.', 'Cierra TizenCast desde el icono junto al reloj y ábrelo de nuevo.'],
    'Leva alguns segundos na primeira vez.': ['It takes a few seconds the first time.', 'La primera vez tarda unos segundos.'],
    'não encontrado': ['not found', 'no encontrado'],
    '(não encontrado)': ['(not found)', '(no encontrado)'],
    'Ligado': ['On', 'Encendido'],
    'Portas ocupadas': ['Ports busy', 'Puertos ocupados'],
    'Parado': ['Stopped', 'Detenido'],
    '{0} ({1}) quer se conectar a este PC.': ['{0} ({1}) wants to connect to this PC.', '{0} ({1}) quiere conectarse a este PC.'],
    '(principal)': ['(main)', '(principal)'],
    'Outros IPs deste PC, se o primeiro não funcionar: {0}': ['Other IPs of this PC, if the first one does not work: {0}', 'Otras IP de este PC, si la primera no funciona: {0}'],
    'Liberado': ['Allowed', 'Permitido'],
    'Bloqueado': ['Blocked', 'Bloqueado'],
    'Sua rede ({0}) está como "Pública", e o Windows bloqueia a TV nesse caso. Em Configurações › Rede e Internet, mude para "Privada".': ['Your network ({0}) is set to "Public", and Windows blocks the TV in that case. In Settings › Network & Internet, change it to "Private".', 'Tu red ({0}) está como "Pública", y Windows bloquea la TV en ese caso. En Configuración › Red e Internet, cámbiala a "Privada".'],
    'Aguardando permissão...': ['Waiting for permission...', 'Esperando permiso...'],
    'Não consegui parear. Confira o motor de vídeo e tente de novo na TV.': ['Could not pair. Check the video engine and try again on the TV.', 'No pude emparejar. Revisa el motor de video e inténtalo de nuevo en la TV.'],
    'Pronto para instalar em {0}.': ['Ready to install on {0}.', 'Listo para instalar en {0}.'],
    'Sua rede está como Pública: o Windows bloquearia a TV': ['Your network is Public: Windows would block the TV', 'Tu red está como Pública: Windows bloquearía la TV'],
    'Modo Desenvolvedor: ligado': ['Developer Mode: on', 'Modo Desarrollador: activado'],
    'Modo Desenvolvedor: desligado': ['Developer Mode: off', 'Modo Desarrollador: desactivado'],
    'Procurando TVs Samsung na rede (uns 10 segundos)...': ['Looking for Samsung TVs on the network (about 10 seconds)...', 'Buscando TV Samsung en la red (unos 10 segundos)...'],
    'Procurar de novo': ['Search again', 'Buscar de nuevo'],
    '{0} TV(s) encontrada(s). Escolha a sua:': ['{0} TV(s) found. Choose yours:', '{0} TV encontrada(s). Elige la tuya:'],
    'Nenhuma TV encontrada. Confira se a TV está ligada e na mesma rede deste PC, e tente de novo, ou digite o IP abaixo.': ['No TV found. Check that the TV is on and on the same network as this PC, and try again, or type the IP below.', 'No se encontró ninguna TV. Revisa que esté encendida y en la misma red que este PC, e inténtalo de nuevo, o escribe la IP abajo.'],
    'Digite um IP no formato 192.168.0.132.': ['Type an IP like 192.168.0.132.', 'Escribe una IP como 192.168.0.132.'],
    'Testando {0}...': ['Testing {0}...', 'Probando {0}...'],
    'TV encontrada.': ['TV found.', 'TV encontrada.'],
    'Dispositivo respondeu. Usando este IP.': ['The device answered. Using this IP.', 'El dispositivo respondió. Usando esta IP.'],
    'TV Samsung': ['Samsung TV', 'TV Samsung'],
    'Possível TV Samsung': ['Possible Samsung TV', 'Posible TV Samsung'],
    'Não consegui falar com {0}. Confira o IP e se a TV está ligada.': ['Could not reach {0}. Check the IP and that the TV is on.', 'No pude comunicarme con {0}. Revisa la IP y que la TV esté encendida.'],
    'Modo Desenvolvedor detectado na TV. Pode continuar.': ['Developer Mode detected on the TV. You can continue.', 'Modo Desarrollador detectado en la TV. Puedes continuar.'],
    'A instalação falhou.': ['The installation failed.', 'La instalación falló.'],
    'Tentar de novo': ['Try again', 'Intentar de nuevo'],
    'Abrindo o app na TV...': ['Opening the app on the TV...', 'Abriendo la app en la TV...'],
    'Comando enviado. Olhe a tela da TV.': ['Command sent. Look at the TV screen.', 'Comando enviado. Mira la pantalla de la TV.'],
    'Não consegui abrir. Abra manualmente: Apps › TizenCast.': ['Could not open it. Open it by hand: Apps › TizenCast.', 'No pude abrirla. Ábrela a mano: Apps › TizenCast.'],
    // bandeja e instalação (programa principal)
    'pronto': ['ready', 'listo'],
    'portas ocupadas': ['ports busy', 'puertos ocupados'],
    'motor de vídeo com problema': ['video engine problem', 'problema en el motor de video'],
    'iniciando': ['starting', 'iniciando'],
    'Abrir TizenCast': ['Open TizenCast', 'Abrir TizenCast'],
    'Sair': ['Quit', 'Salir'],
    'Pacote do app da TV não encontrado na instalação.': ['TV app package not found in the installation.', 'No se encontró el paquete de la app de TV en la instalación.'],
    'Conectando à TV {0}...': ['Connecting to TV {0}...', 'Conectando con la TV {0}...'],
    'Não consegui conectar na TV. O Modo Desenvolvedor precisa estar ligado com o IP deste PC e a TV reiniciada (desligue da tomada por 30 segundos).': ['Could not connect to the TV. Developer Mode must be on with this PC IP, and the TV restarted (unplug it for 30 seconds).', 'No pude conectar con la TV. El Modo Desarrollador debe estar activado con la IP de este PC y la TV reiniciada (desenchúfala 30 segundos).'],
    'Lendo informações da TV...': ['Reading TV information...', 'Leyendo información de la TV...'],
    'Enviando o app para a TV...': ['Sending the app to the TV...', 'Enviando la app a la TV...'],
    'Falha ao enviar o arquivo para a TV: {0}': ['Failed to send the file to the TV: {0}', 'No se pudo enviar el archivo a la TV: {0}'],
    'Instalando na TV...': ['Installing on the TV...', 'Instalando en la TV...'],
    'Instalando na TV... {0}%': ['Installing on the TV... {0}%', 'Instalando en la TV... {0}%'],
    'App instalado na TV.': ['App installed on the TV.', 'App instalada en la TV.'],
    'O instalador da TV não respondeu. Reinicie a TV (desligue da tomada por 30 segundos) e tente de novo.': ['The TV installer did not answer. Restart the TV (unplug it for 30 seconds) and try again.', 'El instalador de la TV no respondió. Reinicia la TV (desenchúfala 30 segundos) e inténtalo de nuevo.'],
    'A TV recusou o pacote (erro {0}). Reinicie a TV e tente de novo. Se persistir, confira se o Modo Desenvolvedor está ligado.': ['The TV refused the package (error {0}). Restart the TV and try again. If it keeps happening, check that Developer Mode is on.', 'La TV rechazó el paquete (error {0}). Reinicia la TV e inténtalo de nuevo. Si sigue, revisa que el Modo Desarrollador esté activado.'],
    'A instalação não terminou. Reinicie a TV e tente de novo.': ['The installation did not finish. Restart the TV and try again.', 'La instalación no terminó. Reinicia la TV e inténtalo de nuevo.'],
    'IP inválido': ['Invalid IP', 'IP no válida']
  };
  let lang = 'pt';

  function tr(text, ...args) {
    const found = lang !== 'pt' && WORDS[text];
    const out = found ? found[lang === 'en' ? 0 : 1] : text;
    return out.replace(/\{(\d)\}/g, (all, i) => (args.length > +i ? String(args[+i]) : all));
  }
  function set(next) { lang = LANGS.indexOf(next) >= 0 ? next : 'pt'; return lang; }

  // textos fixos da página: guarda o original em português na primeira passada
  let fixed = null;
  function collect(doc) {
    const out = [];
    const walker = doc.createTreeWalker(doc.body, 4 /* SHOW_TEXT */);
    let n;
    while ((n = walker.nextNode())) {
      const key = n.nodeValue.replace(/\s+/g, ' ').trim();
      if (WORDS[key]) out.push({ node: n, key: key, pre: /^\s*/.exec(n.nodeValue)[0], post: /\s*$/.exec(n.nodeValue)[0] });
    }
    doc.querySelectorAll('[title], [placeholder]').forEach((el) => {
      ['title', 'placeholder'].forEach((a) => { const v = el.getAttribute(a); if (WORDS[v]) out.push({ el: el, attr: a, key: v }); });
    });
    return out;
  }
  function apply(doc) {
    if (!fixed) fixed = collect(doc);
    doc.documentElement.lang = lang === 'pt' ? 'pt-BR' : lang;
    fixed.forEach((f) => {
      if (f.el) f.el.setAttribute(f.attr, tr(f.key));
      else f.node.nodeValue = f.pre + tr(f.key) + f.post;
    });
  }

  const api = { LANGS: LANGS, WORDS: WORDS, tr: tr, set: set, get: () => lang, apply: apply };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.i18n = api;
})(this);
