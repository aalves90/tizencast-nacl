# TizenCast

Mostra e controla um computador Windows em TVs Samsung com Tizen. by aalves90

- `app/` programa do computador (Electron)
- `moonlight-src/` app da TV, baseado em https://github.com/parsawhh/moonlight-tizen-nacl (GPL-3, ver `moonlight-src/LICENSE`)
- `scripts/publicar.ps1` sobe a versão, compila, instala nas TVs e gera o .msi

## O que não está aqui

- `app/vendor/` (sunshine, sdb, ffmpeg): programas de terceiros, ver `app/THIRD-PARTY.txt`
- Tizen Studio e o certificado de assinatura (cada pessoa cria o seu)
- Docker é usado para compilar o app da TV (`moonlight-src/Dockerfile.sdk` e `Dockerfile`)
