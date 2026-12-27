# TizenCast com motor Moonlight — desenho

Data: 25/12/2026. Estado: aguardando aprovação.

## O que você quer e por quê

Um TizenCast só, no PC e na TV, com vídeo por UDP e latência do Moonlight, mais as funções
que você gosta no nosso app. Você não quer lidar com a tela do Sunshine.

**Deu errado se:** a latência ficar pior que a do Moonlight de hoje; você precisar abrir o
Sunshine para usar; ou a TV mostrar "computador em jogo" e travar.

## Caminhos considerados

| Caminho | A favor | Contra | Escolha |
|---|---|---|---|
| Sunshine escondido dentro do TizenCast | Latência e recursos já prontos e testados | Depende de um programa de terceiros | **Escolhido** |
| Servidor próprio com o mesmo protocolo | Tudo nosso | Muito mais trabalho e provável latência pior | Não |
| Manter o motor atual (vídeo pelo navegador da TV) | Já existe | Não chega na latência | Não |

## Já comprovado

- O código `parsawhh/moonlight-tizen-nacl` (GPL-3, commit de63437) compila neste PC com Docker.
  Precisou só liberar dois avisos tratados como erro.
- A versão compilada instalou, pareou com o Sunshine e conectou na sua TV (Tizen 3.0).
- **Ainda não confirmado:** se a latência da nossa compilação é igual à do pacote que você testou antes.

## Como fica

```
TV: app TizenCast (interface nossa + motor nativo Moonlight)
      │  vídeo, áudio e comandos por UDP
PC: Sunshine (serviço, sem tela)  ◄── API local ──  app TizenCast (o único que você vê)
```

### App do PC

```
[ TizenCast ]
  TV: Samsung 192.168.0.132        ● Conectada
  Monitor:    [1 - principal ▼]
  [ Instalar app na TV ]           Iniciar com o Windows [x]
  Pedido de pareamento da TV       [ Permitir ]
```

- Instala o Sunshine junto, se ainda não existir, e inicia o serviço.
- Escolha de monitor, pela configuração do Sunshine.
- Pareamento: a TV manda o PIN ao app do PC; você só clica em **Permitir** (só na primeira vez).
  Sem esse clique, nenhum aparelho da rede é aceito.
- Encerra a sessão antiga antes de a TV conectar, para não dar "computador em jogo".
- Mantém o que já temos: achar a TV, guiar o modo desenvolvedor, instalar o app, iniciar com o Windows.
- Se o Sunshine já estiver instalado (é o seu caso), usa o mesmo e **mantém os aparelhos pareados**
  (Celular e Switch). Pede sua senha do Sunshine uma vez.

### App da TV

- Nome e logo do TizenCast.
- IP do PC já salvo; abre direto no Desktop.
- Qualidades prontas: **Jogo** (720p 60), **Jogo HD** (1080p 60), **Máxima**, **Econômica**.
- Menu durante o jogo: velocidade do mouse, qualidade, gráfico, sair.
  Trocar a qualidade reconecta por alguns segundos.
- Controle remoto durante o jogo: setas movem o mouse, OK clica, e dá para alternar para teclado.
- Gráfico: FPS, rede e atraso estimado da rede.
- Controle (gamepad), mouse e teclado USB: como no Moonlight.

## Etapas

Cada uma termina com você testando na TV.

1. **Base:** nosso nome e logo; app do PC controlando o Sunshine (pareamento, encerrar sessão,
   monitor, IP salvo, qualidades prontas).
2. **Durante o jogo:** controle remoto como mouse e teclado, velocidade do mouse, menu.
   Mexe no código nativo.
3. **Acabamento:** gráfico de desempenho e o instalador MSI novo.

## Minhas decisões (corrija o que não quiser)

- O modo antigo de espelhar pelo navegador sai do produto. O código fica guardado.
- O app novo substitui o TizenCast atual na TV.
- Só a sua rede local; sem acesso pela internet.
- Distribuir para outras pessoas exige publicar o código (GPL-3). Para uso seu, nada muda.

## Riscos

- Não testei ainda as chamadas do Sunshine para PIN, encerrar sessão e trocar monitor.
  São o primeiro item da etapa 1. Se alguma não existir, volto a falar com você.
- O menu por cima do vídeo pode não aparecer na TV. Se não aparecer, o menu pausa o vídeo.
- O projeto base é pequeno e de terceiros; correções futuras podem ficar por nossa conta.

## Para quem for implementar

- Comandos da TV ao PC: `input.cpp` (mouse e teclado) e `gamepad.cpp`; vídeo: `viddec.cpp`;
  mensagens entre tela e motor: `main.cpp` e `static/js/messages.js`.
- Sunshine: API em `https://localhost:47990` (`/api/pin`, `/api/apps/close`, `/api/config`,
  `output_name`) — confirmar na versão instalada (2026.914).
- Compilar: `Dockerfile` do projeto; **não** usar `build-install.sh` (para o Tailscale e
  desinstala o app da TV). Assinar com o perfil `tcprofile`.
- Depurar a TV: `sdb shell 0 debug <appid>` e redirecionar a porta.

## Mudança aprovada em 2026-12-25

O usuário quer que o TizenCast substitua o Sunshine. O motor (cópia do Sunshine) vai dentro do TizenCast, com configuração e senha próprias geradas pelo app; o Sunshine instalado à parte deixa de ser usado.
