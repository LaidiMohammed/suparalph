#requires -Version 5.1
<#
.SYNOPSIS
    Capture les preuves HTTP du lab PostgreSQL + PostgREST natif.

.DESCRIPTION
    Envoie des GET lecture seule avec le JWT anon du lab et enregistre
    requete + reponse dans evidence/<horodatage>/.
    -IncludeCanary ajoute un INSERT canari borne (seule ecriture du lab).

.EXAMPLE
    .\capture-evidence.ps1
    .\capture-evidence.ps1 -IncludeCanary
#>
[CmdletBinding()]
param(
    [string]$BaseUrl = "http://127.0.0.1:54321",
    [switch]$IncludeCanary
)

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$jwtFile = Join-Path $root ".run\anon.jwt"
if (-not (Test-Path $jwtFile)) {
    throw "JWT anon absent. Lancez d'abord : .\start-lab.ps1"
}
$jwt = (Get-Content $jwtFile -Raw).Trim()
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$evidenceDir = Join-Path $root "evidence\$stamp"
New-Item -ItemType Directory -Force -Path $evidenceDir | Out-Null

function Write-Request([string]$Name, [string]$Method, [string]$Path, [string]$Body = "") {
    $lines = @(
        "$Method $BaseUrl$Path",
        "Authorization: Bearer <anon JWT>",
        "Accept: application/json"
    )
    if ($Body) {
        $lines += "Content-Type: application/json"
        $lines += ""
        $lines += $Body
    }
    [System.IO.File]::WriteAllText((Join-Path $evidenceDir "$Name.request.txt"), ($lines -join "`n"), (New-Object System.Text.UTF8Encoding($false)))
}

function Invoke-Probe {
    param(
        [string]$Name,
        [string]$Path,
        [string]$Method = "GET",
        [string]$Body = ""
    )
    Write-Request -Name $Name -Method $Method -Path $Path -Body $Body
    $headersFile = Join-Path $evidenceDir "$Name.headers.txt"
    $bodyFile = Join-Path $evidenceDir "$Name.body.json"
    $curlArgs = @("-s", "-D", $headersFile, "-o", $bodyFile, "-w", "%{http_code}",
        "-H", "Authorization: Bearer $jwt", "-H", "Accept: application/json",
        "-X", $Method)
    if ($Body) {
        # Fichier temporaire : evite le mangling des guillemets JSON par cmd/curl.
        $payloadFile = Join-Path $evidenceDir "$Name.request.json"
        [System.IO.File]::WriteAllText($payloadFile, $Body, (New-Object System.Text.UTF8Encoding($false)))
        $curlArgs += @("-H", "Content-Type: application/json", "-H", "Prefer: return=representation", "--data-binary", "@$payloadFile")
    }
    $curlArgs += "$BaseUrl$Path"
    $code = (& curl.exe @curlArgs).Trim()
    if ($LASTEXITCODE -ne 0) { throw "curl.exe a echoue pour $Name (code $LASTEXITCODE)" }

    $headers = [System.IO.File]::ReadAllText($headersFile)
    $body = if (Test-Path $bodyFile) { [System.IO.File]::ReadAllText($bodyFile) } else { "" }
    $combined = $headers.TrimEnd() + "`n`n" + $body.TrimEnd() + "`n"
    [System.IO.File]::WriteAllText((Join-Path $evidenceDir "$Name.response.http"), $combined, (New-Object System.Text.UTF8Encoding($false)))

    $rowCount = $null
    if ([int]$code -ge 200 -and [int]$code -lt 300) {
        try {
            $parsed = $body | ConvertFrom-Json
            if ($parsed -is [System.Array]) { $rowCount = $parsed.Count }
            elseif ($null -ne $parsed) { $rowCount = 1 }
        } catch { $rowCount = $null }
    }

    [pscustomobject]@{
        Name     = $Name
        Http     = [int]$code
        Rows     = $rowCount
        BodyFile = "$Name.body.json"
    }
}

Write-Host ""
Write-Host "SupaRalph - preuves RLS (PostgreSQL + PostgREST natif)" -ForegroundColor Cyan
Write-Host "Base URL : $BaseUrl"
Write-Host "Preuves  : $evidenceDir"
Write-Host ""

$results = @()
$results += Invoke-Probe -Name "secrets"        -Path "/rest/v1/secrets?select=*&limit=3"
$results += Invoke-Probe -Name "internal_notes" -Path "/rest/v1/internal_notes?select=*&limit=10"
$results += Invoke-Probe -Name "admin_vault"    -Path "/rest/v1/admin_vault?select=*&limit=3"
$results += Invoke-Probe -Name "profiles"       -Path "/rest/v1/profiles?select=*&limit=3"

if ($IncludeCanary) {
    $marker = "CANARY-RLS-MANUAL-$stamp"
    $payload = "{`"marker`":`"$marker`",`"note`":`"manual bounded lab canary`"}"
    $results += Invoke-Probe -Name "canary_insert" -Path "/rest/v1/scan_canaries" -Method "POST" -Body $payload
    $results += Invoke-Probe -Name "canary_read"   -Path "/rest/v1/scan_canaries?select=marker,note&limit=5"
}

# Resume lisible
$lines = @(
    "# Preuves RLS - lab natif SupaRalph",
    "",
    "- Date : $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss K')",
    "- Base : $BaseUrl",
    "- JWT : anon (role=anon, HS256, secret de lab)",
    "",
    "| Sonde | HTTP | Lignes | Fichiers |",
    "|---|---:|---:|---|"
)
foreach ($r in $results) {
    $rows = if ($null -eq $r.Rows) { "-" } else { $r.Rows }
    $lines += "| $($r.Name) | $($r.Http) | $rows | $($r.BodyFile) |"
}
$lines += @(
    "",
    "Lecture :",
    "- secrets 200 + lignes => RLS desactivee : critique.",
    "- internal_notes 200 + lignes => policy using(true) : eleve.",
    "- admin_vault 401/403 => refus anon correct.",
    "- profiles 200 => lecture publique volontaire du lab, pas un finding.",
    "- canary_insert 201 => ecriture bornee prouvee (option -IncludeCanary)."
)
[System.IO.File]::WriteAllText((Join-Path $evidenceDir "SUMMARY.md"), ($lines -join "`n") + "`n", (New-Object System.Text.UTF8Encoding($false)))

$results | Format-Table Name, Http, Rows -AutoSize

# Verification des attentes
$failures = @()
$secrets = $results | Where-Object Name -eq "secrets"
$notes = $results | Where-Object Name -eq "internal_notes"
$vault = $results | Where-Object Name -eq "admin_vault"
if ($secrets.Http -ne 200 -or -not $secrets.Rows) { $failures += "secrets: attendu 200 + lignes" }
if ($notes.Http -ne 200 -or -not $notes.Rows) { $failures += "internal_notes: attendu 200 + lignes" }
if ($vault.Http -notin 401, 403) { $failures += "admin_vault: attendu 401/403, recu $($vault.Http)" }

if ($failures.Count -gt 0) {
    Write-Host ""
    Write-Host "Attentes non satisfaites :" -ForegroundColor Red
    $failures | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red }
    exit 1
}

Write-Host ""
Write-Host "Toutes les attentes RLS sont satisfaites." -ForegroundColor Green
Write-Host "Preuves dans : $evidenceDir"
