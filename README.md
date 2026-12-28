# TizenCast

**Seu computador Windows na TV Samsung, controlado pelo controle remoto.** by aalves90

O TizenCast transmite a tela e o som do PC para a TV pela rede local. Dá para assistir vídeos, usar o Windows e jogar.

## Sobre o projeto

O TizenCast nasceu do [Sunshine](https://github.com/LizardByte/Sunshine), que transmite a partir do PC, e do [Moonlight](https://github.com/moonlight-stream), que recebe na TV. Em versões antigas das TVs Samsung eles não funcionavam como estavam, e o projeto precisou de ajustes por causa dessas incompatibilidades.

## Telas

Imagens geradas a partir do próprio código, no computador, com dados de exemplo.

### Na TV

![Tela inicial na TV, com os modos de uso](docs/prints/tv-inicio.png)

| Ajustes | Menu durante a transmissão |
|---|---|
| ![Tela de ajustes](docs/prints/tv-ajustes.png) | ![Menu durante a transmissão](docs/prints/tv-menu.png) |

### No Windows

| Painel | Assistente de instalação na TV |
|---|---|
| ![Painel do programa no Windows](docs/prints/pc-painel.png) | ![Passo do Modo Desenvolvedor](docs/prints/pc-instalacao.png) |

## Compatibilidade

- **TVs:** Samsung com suporte a NaCl (modelos de 2017 a 2021). Testado na UN55MU6400 (2017, Tizen 3.0) e na QN55Q80A (2021, Tizen 6.0).
- **PC:** Windows. Desenvolvido e testado com placa NVIDIA.
- **Rede:** PC e TV na mesma rede local. PC no cabo é o recomendado.

Algumas opções dependem da TV. As que ela não suporta aparecem apagadas no menu.

## Como usar

1. Instale o `.msi` no PC (pede permissão de administrador).
2. No programa, clique em **Instalar o app em uma TV** e siga o passo a passo. Ele explica como ligar o **Modo Desenvolvedor** na TV.
3. Na TV, abra o app **TizenCast** e informe o IP do PC.
4. No PC, clique em **Permitir**. Nenhum aparelho conecta sem essa autorização.

Se o programa mostrar o firewall como **Bloqueado**, clique em **Liberar**. A liberação vale só para redes privadas.

O instalador não fica neste repositório: ele é gerado a partir do código (veja abaixo).

## Controle remoto durante a transmissão

| Botão | Ação |
|---|---|
| Setas | Movem o mouse (toque curto para ajustes finos, segurar para acelerar) |
| OK | Clique; segurar 3 segundos faz o clique direito |
| OK + setas | Arrastar |
| Voltar | Abre o menu (vídeo, teclado e mouse) |
| Play/Pause | Pausa o vídeo no PC; em jogos, funciona como Esc |
| Canal +/- | Rolagem |
| Vermelho | Clique direito |
| Verde | Teclado |
| Amarelo | Alterna as setas entre mouse e teclado |
| Azul | Gráfico de desempenho |

O modo **Super jogo** prioriza a resposta: segue transmitindo mesmo com perda de pacotes, aceitando pequenas falhas na imagem.

## Como é feito

| Pasta | Conteúdo |
|---|---|
| `app/` | Programa do PC (Electron): pareamento, instalação na TV e motor de vídeo |
| `tv-app/` | App da TV (C++ com NaCl e JavaScript) |
| `scripts/` | Compilação e entrega |

O vídeo é codificado no PC pelo [Sunshine](https://github.com/LizardByte/Sunshine), que vai embutido no instalador. Não é preciso instalá-lo à parte.

## Para desenvolver

Não estão no repositório, e precisam ser providenciados:

- **`app/vendor/`**: Sunshine (`sunshine/`), `sdb/` e o pacote da TV (`wgt/`, gerado pela compilação).
- **Node.js** e **Docker**.
- **Tizen Studio** em `dl/tizen-studio`, com um perfil de assinatura chamado `tcprofile`. Cada pessoa cria o seu certificado.

Programa do PC, dentro de `app/`:

```powershell
npm install
npm start
node --test test/*.test.js
```

Imagem base do app da TV (uma vez só), dentro de `tv-app/`:

```powershell
docker build -t moonlight-tizen-nacl-sdk:5.6 -f Dockerfile.sdk .
```

Compilar e assinar o app da TV:

```powershell
.\scripts\build-tv.ps1
```

Versão nova completa (testes, número da versão, compilação, instalação nas TVs e `.msi`):

```powershell
.\scripts\publicar.ps1 -Tvs IP_DA_TV
```

Não use o `tv-app/build-install.sh`, que veio do projeto original: ele para o Tailscale e desinstala o app da TV.

## Créditos e licença

- TizenCast by aalves90.
- `tv-app/` é baseado em [moonlight-tizen-nacl](https://github.com/parsawhh/moonlight-tizen-nacl), derivado do [Moonlight](https://github.com/moonlight-stream), sob GPL-3.0 (veja `tv-app/LICENSE`).
- Sunshine, da LizardByte, sob GPL-3.0.
- Outros componentes de terceiros: `app/THIRD-PARTY.txt`.
