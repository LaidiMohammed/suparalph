#requires -Version 5.1
<#
.SYNOPSIS
    Demarre le lab PostgreSQL + PostgREST natif de SupaRalph (sans Docker).

.DESCRIPTION
    - initdb (une seule fois) dans lab/postgrest-native/.data
    - demarre PostgreSQL sur 127.0.0.1:55432
    - applique bootstrap.sql (roles, RLS, seed)
    - demarre PostgREST (interne) sur 127.0.0.1:54322
    - demarre un proxy /rest/v1 sur 127.0.0.1:54321 (comme Kong)
    - genere un JWT anon de lab dans .run/anon.jwt

    Binaires requis (portables, hors repo) :
      $env:SUPARALPH_PGBIN      = dossier contenant initdb.exe, pg_ctl.exe, psql.exe
      $env:SUPARALPH_POSTGREST  = chemin complet de postgrest.exe

.EXAMPLE
    $env:SUPARALPH_PGBIN = "C:\tools\pgsql\bin"
    $env:SUPARALPH_POSTGREST = "C:\tools\postgrest\postgrest.exe"
    .\start-lab.ps1 -Reset
#>
[CmdletBinding()]
param(
    [string]$PgBin = $env:SUPARALPH_PGBIN,
    [string]$PostgrestExe = $env:SUPARALPH_POSTGREST,
    [int]$DbPort = 55432,
    [int]$RestPort = 54321,
    [int]$UpstreamPort = 54322,
    [switch]$Reset
)

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$dataDir = Join-Path $root ".data"
$runDir = Join-Path $root ".run"
$pgLog = Join-Path $runDir "postgres.log"
$jwtSecret = "suparalph-native-lab-jwt-secret-2026-rotate-me"

function Require-File([string]$Path, [string]$Label) {
    if (-not $Path -or -not (Test-Path $Path)) {
        throw "$Label introuvable. Definir la variable d'environnement ou passer le parametre. Recu : '$Path'"
    }
}

if (-not $PgBin) { throw "PgBin manquant : definir `$env:SUPARALPH_PGBIN (dossier des binaires PostgreSQL)." }
if (-not $PostgrestExe) { throw "PostgrestExe manquant : definir `$env:SUPARALPH_POSTGREST (chemin de postgrest.exe)." }
Require-File (Join-Path $PgBin "initdb.exe") "initdb.exe"
Require-File (Join-Path $PgBin "pg_ctl.exe") "pg_ctl.exe"
Require-File (Join-Path $PgBin "psql.exe") "psql.exe"
Require-File $PostgrestExe "postgrest.exe"

# PostgREST (Windows) est lie dynamiquement a libpq/OpenSSL : exposer le bin PG.
$env:PATH = "$PgBin;$env:PATH"

New-Item -ItemType Directory -Force -Path $dataDir, $runDir | Out-Null

if ($Reset) {
    Write-Host "Reset demande : arret et suppression des donnees de lab..." -ForegroundColor Yellow
    & (Join-Path $root "stop-lab.ps1") -PgBin $PgBin -Quiet
    if (Test-Path $dataDir) { Remove-Item -Recurse -Force $dataDir }
    if (Test-Path $runDir) { Remove-Item -Recurse -Force $runDir }
    New-Item -ItemType Directory -Force -Path $dataDir, $runDir | Out-Null
}

# 1) Initialisation du cluster
if (-not (Test-Path (Join-Path $dataDir "PG_VERSION"))) {
    Write-Host "[1/5] initdb..." -ForegroundColor Cyan
    & (Join-Path $PgBin "initdb.exe") -D $dataDir -U postgres -A trust -E UTF8 --locale=C | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "initdb a echoue (code $LASTEXITCODE)." }
} else {
    Write-Host "[1/5] cluster existant conserve." -ForegroundColor DarkGray
}

# 2) Demarrage PostgreSQL
Write-Host "[2/5] PostgreSQL 127.0.0.1:$DbPort..." -ForegroundColor Cyan
$pgPidFile = Join-Path $runDir "postgres.pid"
$pgOut = Join-Path $runDir "postgres.out.log"
& (Join-Path $PgBin "pg_isready.exe") -h 127.0.0.1 -p $DbPort -q
$alreadyRunning = $LASTEXITCODE -eq 0
if (-not $alreadyRunning) {
    if (Test-Path $pgPidFile) { Remove-Item $pgPidFile -Force -ErrorAction SilentlyContinue }
    $pgProc = Start-Process -FilePath (Join-Path $PgBin "postgres.exe") `
        -ArgumentList @("-D", "`"$dataDir`"", "-p", "$DbPort", "-c", "listen_addresses=127.0.0.1") `
        -RedirectStandardOutput $pgOut `
        -RedirectStandardError $pgLog `
        -PassThru -WindowStyle Hidden
    Set-Content -Path $pgPidFile -Value $pgProc.Id -Encoding ASCII
} else {
    Write-Host "  deja demarre." -ForegroundColor DarkGray
}

$ready = $false
for ($i = 0; $i -lt 30; $i++) {
    & (Join-Path $PgBin "pg_isready.exe") -h 127.0.0.1 -p $DbPort -q
    if ($LASTEXITCODE -eq 0) { $ready = $true; break }
    Start-Sleep -Milliseconds 500
}
if (-not $ready) { throw "PostgreSQL ne repond pas sur 127.0.0.1:$DbPort. Voir $pgLog" }

# 3) Schema + seed
Write-Host "[3/5] bootstrap.sql (roles, RLS, seed)..." -ForegroundColor Cyan
& (Join-Path $PgBin "psql.exe") -h 127.0.0.1 -p $DbPort -U postgres -d postgres `
    -v ON_ERROR_STOP=1 -q -f (Join-Path $root "bootstrap.sql")
if ($LASTEXITCODE -ne 0) { throw "bootstrap.sql a echoue (code $LASTEXITCODE)." }

# 4) Configuration + demarrage PostgREST (port interne) puis proxy /rest/v1
Write-Host "[4/5] PostgREST 127.0.0.1:$UpstreamPort (interne)..." -ForegroundColor Cyan
$conf = Get-Content (Join-Path $root "postgrest.conf") -Raw
$conf = $conf.Replace("55432", [string]$DbPort).Replace("54322", [string]$UpstreamPort).Replace("54321", [string]$RestPort)
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText((Join-Path $runDir "postgrest.conf"), $conf, $utf8NoBom)

$existingPid = Join-Path $runDir "postgrest.pid"
if (Test-Path $existingPid) {
    $oldPid = (Get-Content $existingPid | Select-Object -First 1).Trim()
    $old = Get-Process -Id $oldPid -ErrorAction SilentlyContinue
    if ($old) { & taskkill.exe /PID $oldPid /T /F 2>$null | Out-Null }
    Remove-Item $existingPid -Force
}

$p = Start-Process -FilePath $PostgrestExe `
    -ArgumentList "`"$(Join-Path $runDir 'postgrest.conf')`"" `
    -RedirectStandardOutput (Join-Path $runDir "postgrest.out.log") `
    -RedirectStandardError (Join-Path $runDir "postgrest.err.log") `
    -PassThru -WindowStyle Hidden
Set-Content -Path $existingPid -Value $p.Id -Encoding ASCII

$up = $false
for ($i = 0; $i -lt 40; $i++) {
    $code = (& curl.exe -s -o NUL -w "%{http_code}" --max-time 2 "http://127.0.0.1:$UpstreamPort/").Trim()
    if ($code -match '^[234]\d\d$') { $up = $true; break }
    Start-Sleep -Milliseconds 500
}
if (-not $up) {
    $err = Get-Content (Join-Path $runDir "postgrest.err.log") -ErrorAction SilentlyContinue
    throw "PostgREST ne repond pas sur 127.0.0.1:$UpstreamPort. Log : $err"
}

$python = Join-Path $root "..\..\backend\.venv\Scripts\python.exe"
if (-not (Test-Path $python)) { throw "Python du backend introuvable : $python" }

$proxyPidFile = Join-Path $runDir "proxy.pid"
if (Test-Path $proxyPidFile) {
    $oldProxyPid = (Get-Content $proxyPidFile | Select-Object -First 1).Trim()
    $oldProxy = Get-Process -Id $oldProxyPid -ErrorAction SilentlyContinue
    if ($oldProxy) { & taskkill.exe /PID $oldProxyPid /T /F 2>$null | Out-Null }
    Remove-Item $proxyPidFile -Force -ErrorAction SilentlyContinue
}
$proxy = Start-Process -FilePath $python `
    -ArgumentList @("`"$(Join-Path $root 'rest_proxy.py')`"", "--listen-port", "$RestPort", "--upstream-port", "$UpstreamPort") `
    -RedirectStandardOutput (Join-Path $runDir "proxy.out.log") `
    -RedirectStandardError (Join-Path $runDir "proxy.err.log") `
    -PassThru -WindowStyle Hidden
Set-Content -Path $proxyPidFile -Value $proxy.Id -Encoding ASCII

$proxyUp = $false
for ($i = 0; $i -lt 20; $i++) {
    $code = (& curl.exe -s -o NUL -w "%{http_code}" --max-time 2 "http://127.0.0.1:$RestPort/").Trim()
    if ($code -eq "200") { $proxyUp = $true; break }
    Start-Sleep -Milliseconds 500
}
if (-not $proxyUp) {
    $err = Get-Content (Join-Path $runDir "proxy.err.log") -ErrorAction SilentlyContinue
    throw "Proxy /rest/v1 ne repond pas sur 127.0.0.1:$RestPort. Log : $err"
}

# 5) JWT anon de lab
Write-Host "[5/5] generation du JWT anon..." -ForegroundColor Cyan
$jwt = (& $python (Join-Path $root "make-anon-jwt.py") $jwtSecret "anon").Trim()
if (-not $jwt) { throw "Generation du JWT echouee." }
Set-Content -Path (Join-Path $runDir "anon.jwt") -Value $jwt -Encoding ASCII -NoNewline

Write-Host ""
Write-Host "Lab pret." -ForegroundColor Green
Write-Host "  PostgreSQL : 127.0.0.1:$DbPort (base postgres, user postgres)"
Write-Host "  Proxy REST : http://127.0.0.1:$RestPort/rest/v1/ (PostgREST interne $UpstreamPort)"
Write-Host "  JWT anon   : $runDir\anon.jwt"
Write-Host ""
Write-Host "Preuve rapide :" -ForegroundColor Cyan
Write-Host "  `$jwt = Get-Content '$runDir\anon.jwt' -Raw"
Write-Host "  curl.exe -s -o NUL -w `"%{http_code}`" -H `"Authorization: Bearer `$jwt`" `"http://127.0.0.1:$RestPort/rest/v1/secrets?select=*&limit=3`""
Write-Host ""
