# TizenCast para Windows

Aplicativo que replica a tela do PC numa TV Samsung Tizen (testado numa UN55MU6400, Tizen 3.0) e deixa
controlar o PC pelo controle remoto. Este projeto empacota tudo num instalador MSI.

## O que o instalador traz
- **Ponte** (`bridge/`): captura a tela (ffmpeg), codifica H.264 e envia à TV por WebSocket. Injeta mouse/teclado.
- **ffmpeg** (`vendor/ffmpeg`): build completa da Gyan (GPL). Veja `THIRD-PARTY.txt`.
- **sdb** (`vendor/sdb`): ponte de depuração do Tizen, usada para instalar o app na TV (sem Tizen Studio).
- **App da TV** (`vendor/wgt/TizenCast.wgt`): já assinado. Também serve no navegador da TV (`tv/`).
- **Assistente** (Electron): acha a TV na rede, guia o Modo Desenvolvedor passo a passo, instala o app e
  mostra IP/PIN. Fica na bandeja do sistema e inicia com o Windows.

## Como o usuário usa
1. Instalar o MSI (pede permissão de administrador).
2. O assistente abre sozinho: Preparar › Achar a TV › Modo Desenvolvedor › Instalar › Pronto.
3. Na TV, abrir o app **TizenCast** em Apps e digitar o IP do PC e o PIN uma vez.

## Desenvolvimento
```powershell
npm install
node node_modules\electron\install.js   # baixa o binário do Electron
npm start                               # roda o app (modo desenvolvimento)
npm run dist                            # gera dist\TizenCast-<versão>.msi
```
Dados do usuário (PIN, configurações): `%APPDATA%\TizenCast`.

## Regenerar o app da TV (`vendor/wgt/TizenCast.wgt`)
O pacote precisa de assinatura. A TV (modo desenvolvedor) aceita os certificados de teste padrão do Tizen,
não os certificados Samsung com DUID. Com o Tizen Studio instalado:
```powershell
tizen certificate -a tcauthor -p <senha> -c BR -s SP -ct SP -o TizenCast -n TizenCast -e a@a.com -f tcauthor
tizen security-profiles add -n tcprofile -a <keystore>\tcauthor.p12 -p <senha> `
  -d <sdk>\tools\certificate-generator\certificates\distributor\tizen-distributor-signer.p12 -dp tizenpkcs12passfordsigner
tizen package -t wgt -s tcprofile -o vendor\wgt -- <cópia da pasta tv>
```
Importante: a TV só decodifica o vídeo se cada fragmento MP4 começar num quadro-chave (a ponte faz isso).
