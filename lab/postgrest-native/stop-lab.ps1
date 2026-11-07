#requires -Version 5.1
<#
.SYNOPSIS
    Arrete le lab PostgreSQL + PostgREST natif de SupaRalph.
#>
[CmdletBinding()]
param(
    [string]$PgBin = $env:SUPARALPH_PGBIN,
    [switch]$Quiet
)

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$dataDir = Join-Path $root ".data"
$runDir = Join-Path $root ".run"

foreach ($target in @(
    @{ File = "proxy.pid"; Label = "Proxy /rest/v1" },
    @{ File = "postgrest.pid"; Label = "PostgREST" }
)) {
    $pidFile = Join-Path $runDir $target.File
    if (Test-Path $pidFile) {
        $procId = (Get-Content $pidFile | Select-Object -First 1).Trim()
        $proc = Get-Process -Id $procId -ErrorAction SilentlyContinue
        if ($proc) {
            # Le python du venv est un lanceur : tuer l'arbre, sinon l'enfant
            # garde le port et le prochain demarrage echoue.
            & taskkill.exe /PID $procId /T /F 2>$null | Out-Null
            if (-not $Quiet) { Write-Host "$($target.Label) arrete (PID $procId, arbre)." }
        }
        Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
    }
}

if ($PgBin -and (Test-Path (Join-Path $PgBin "pg_ctl.exe")) -and (Test-Path (Join-Path $dataDir "PG_VERSION"))) {
    $ctlOut = Join-Path $runDir "pgctl-stop.out.log"
    $ctl = Start-Process -FilePath (Join-Path $PgBin "pg_ctl.exe") `
        -ArgumentList @("-D", "`"$dataDir`"", "stop", "-m", "fast", "-w") `
        -RedirectStandardOutput $ctlOut `
        -RedirectStandardError (Join-Path $runDir "pgctl-stop.err.log") `
        -PassThru -WindowStyle Hidden
    $null = Wait-Process -Id $ctl.Id -Timeout 15 -ErrorAction SilentlyContinue
    if (-not $ctl.HasExited) { Stop-Process -Id $ctl.Id -Force -ErrorAction SilentlyContinue }
    if (-not $Quiet) { Write-Host "PostgreSQL arrete." }
} elseif (-not $Quiet) {
    Write-Host "PostgreSQL non arrete (PgBin absent ou cluster inexistant)." -ForegroundColor Yellow
}
Remove-Item (Join-Path $runDir "postgres.pid") -Force -ErrorAction SilentlyContinue
