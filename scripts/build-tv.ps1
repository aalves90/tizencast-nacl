# Compila o app da TV (Docker), assina com o perfil tcprofile e, se -Install, envia para a TV.
param([switch]$Install, [string]$Tv = '192.168.0.132')
$root = Split-Path $PSScriptRoot -Parent
$work = Join-Path $root 'build_tmp\tv'
$src = Join-Path $work 'src'
$out = Join-Path $root 'app\vendor\wgt'
$sdb = Join-Path $root 'app\vendor\sdb\sdb.exe'
if (Test-Path $work) { [IO.Directory]::Delete($work, $true) }
New-Item -ItemType Directory -Force $src | Out-Null

$versao = (Get-Content -Raw (Join-Path $root 'app\package.json') | ConvertFrom-Json).version
Set-Location (Join-Path $root 'moonlight-src')
docker build -f Dockerfile -t tizencast-build:dev --build-arg "BUILD_VERSION=tizencast-$versao" . *> (Join-Path $work 'build.log')
if ($LASTEXITCODE -ne 0) { throw "Falha na compilacao (veja $work\build.log)" }
$cid = docker create tizencast-build:dev
docker cp "${cid}:/home/moonlight/MoonlightNaCl.wgt" (Join-Path $work 'unsigned.wgt')
docker rm $cid | Out-Null

Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::ExtractToDirectory((Join-Path $work 'unsigned.wgt'), $src)
foreach ($f in Get-ChildItem -LiteralPath $src -File -Force) {
  if ($f.Name -match '^(author-signature\.xml|signature\d*\.xml|\.manifest\.tmp)$') { [IO.File]::Delete($f.FullName) }
}
& (Join-Path $root 'dl\tizen-studio\tools\ide\bin\tizen.bat') package -t wgt -s tcprofile -o $work -- $src
$signed = Get-ChildItem -LiteralPath $work -Filter *.wgt | Where-Object Name -ne 'unsigned.wgt' | Select-Object -First 1
if (-not $signed) { throw 'Assinatura falhou' }
Copy-Item -LiteralPath $signed.FullName (Join-Path $out 'TizenCast.wgt') -Force
"Pacote: $out\TizenCast.wgt"

if ($Install) {
  & $sdb connect $Tv
  & $sdb -s "${Tv}:26101" push (Join-Path $out 'TizenCast.wgt') /home/owner/share/tmp/sdk_tools/tmp/TizenCast.wgt
  & $sdb -s "${Tv}:26101" shell 0 vd_appinstall TzCast0001 /home/owner/share/tmp/sdk_tools/tmp/TizenCast.wgt
}
