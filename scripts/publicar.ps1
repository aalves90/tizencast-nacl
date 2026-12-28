# Entrega uma versao nova do TizenCast: sobe o numero, compila o app da TV, instala nas TVs e gera o .msi.
# Uso: publicar.ps1                  sobe o ultimo numero (2.1.0 vira 2.1.1)
#      publicar.ps1 -Versao 2.2.0    usa o numero informado
param([string]$Versao, [string[]]$Tvs = @('192.168.0.4', '192.168.0.5'))
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$app = Join-Path $root 'app'
$utf8 = New-Object Text.UTF8Encoding($false)

# nao sobe o numero de uma versao que nao passa nos testes
Set-Location $app
node --test test/*.test.js | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Os testes falharam: rode "node --test test/*.test.js" em app' }

$pkg = Join-Path $app 'package.json'
$atual = (Get-Content -Raw $pkg | ConvertFrom-Json).version
if (-not $Versao) {
  $n = $atual.Split('.')
  $Versao = '{0}.{1}.{2}' -f $n[0], $n[1], ([int]$n[2] + 1)
}
if ($Versao -notmatch '^\d+\.\d+\.\d+$') { throw "Versao invalida: $Versao" }

# O numero fica no package.json; aqui ele e copiado para os outros lugares
function Set-Version($arquivo, $padrao, $vezes) {
  $texto = [IO.File]::ReadAllText($arquivo)
  $novo = ([regex]$padrao).Replace($texto, ('${1}' + $Versao), $vezes)
  [IO.File]::WriteAllText($arquivo, $novo, $utf8)
}
Set-Version $pkg '("version"\s*:\s*")\d+\.\d+\.\d+' 1
Set-Version (Join-Path $app 'package-lock.json') '("name"\s*:\s*"[^"]*tizencast[^"]*",\s*"version"\s*:\s*")\d+\.\d+\.\d+' 2
Set-Version (Join-Path $root 'tv-app\config.xml') '(<widget[^>]*\sversion=")\d+\.\d+\.\d+' 1
"Versao: $atual -> $Versao"

powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'build-tv.ps1')
if ($LASTEXITCODE -ne 0) { throw 'Falha ao compilar o app da TV' }

$ErrorActionPreference = 'Continue'
$sdb = Join-Path $app 'vendor\sdb\sdb.exe'
$wgt = Join-Path $app 'vendor\wgt\TizenCast.wgt'
$dst = '/home/owner/share/tmp/sdk_tools/tmp/TizenCast.wgt'
$faltou = @()
foreach ($ip in $Tvs) {
  "=== TV $ip"
  & $sdb connect $ip
  $s = "${ip}:26101"
  & $sdb -s $s push $wgt $dst | Select-String 'file\(s\)|error'
  $saida = & $sdb -s $s shell 0 vd_appinstall TzCast0001 $dst
  $saida | Select-String 'completed|fail|error'
  if (-not ($saida -match 'install completed')) { $faltou += $ip; continue }
  & $sdb -s $s shell 0 was_execute TzCast0001.TizenCast | Select-String 'launched|fail|error'
}

Set-Location $app
$env:ELECTRON_BUILDER_CACHE = Join-Path $root 'cache\builder'
$env:ELECTRON_CACHE = Join-Path $root 'cache\electron'
$env:npm_config_cache = Join-Path $root 'cache\npm'
npm run dist 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Falha ao gerar o .msi' }
"Instalador: " + (Join-Path $app "dist\TizenCast NaCl $Versao.msi")
if ($faltou) {
  "ATENCAO: nao instalou em: $($faltou -join ', ') (TV desligada?)"
  exit 1
}
