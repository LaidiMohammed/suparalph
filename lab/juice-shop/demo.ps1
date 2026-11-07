#requires -Version 5.1
<#
.SYNOPSIS
    Verifie le lab OWASP Juice Shop et capture des preuves HTTP en lecture seule.

.DESCRIPTION
    - Controle que le conteneur suparalph-juice-shop est healthy.
    - Capture la version exposee, les en-tetes HTTP et une recherche produit.
    - Option -IncludeSqlInjection : preuve SQLi read-only (SELECT), lab uniquement.
    - Ecrit tout dans lab/juice-shop/evidence/<horodatage>/.

.EXAMPLE
    .\demo.ps1
    .\demo.ps1 -IncludeSqlInjection
#>
[CmdletBinding()]
param(
    [string]$BaseUrl = "http://127.0.0.1:3000",
    [switch]$IncludeSqlInjection
)

$ErrorActionPreference = "Stop"
$composeFile = Join-Path $PSScriptRoot "docker-compose.yml"
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$evidenceDir = Join-Path $PSScriptRoot "evidence\$stamp"
New-Item -ItemType Directory -Force -Path $evidenceDir | Out-Null

function Write-Evidence {
    param([string]$Name, [string]$Content)
    $path = Join-Path $evidenceDir $Name
    Set-Content -Path $path -Value $Content -Encoding UTF8
    Write-Host "  -> $Name"
}

function Get-CurlText {
    param([string[]]$CurlArgs)
    $output = & curl.exe @CurlArgs 2>$null
    if ($LASTEXITCODE -ne 0) {
        throw "curl.exe a echoue (code $LASTEXITCODE) pour : $($CurlArgs -join ' ')"
    }
    return ($output -join "`n")
}

Write-Host ""
Write-Host "SupaRalph - verification du lab Juice Shop" -ForegroundColor Cyan
Write-Host "Base URL : $BaseUrl"
Write-Host "Preuves  : $evidenceDir"
Write-Host ""

# 1) Docker + conteneur
Write-Host "[1/5] Etat du conteneur..."
$health = & docker inspect --format "{{.State.Health.Status}}" suparalph-juice-shop 2>$null
if ($LASTEXITCODE -ne 0) {
    throw "Conteneur 'suparalph-juice-shop' introuvable. Lancez : docker compose -f `"$composeFile`" up -d"
}
$health = ($health | Select-Object -First 1).Trim()
if ($health -eq "starting") {
    Write-Host "  conteneur en demarrage, attente (max 60 s)..."
    for ($i = 0; $i -lt 12; $i++) {
        Start-Sleep -Seconds 5
        $health = (& docker inspect --format "{{.State.Health.Status}}" suparalph-juice-shop 2>$null | Select-Object -First 1).Trim()
        if ($health -ne "starting") { break }
    }
}
Write-Host "  health = $health"
Write-Evidence -Name "container-health.txt" -Content @"
docker inspect suparalph-juice-shop
health: $health
compose: $composeFile
date: $(Get-Date -Format "yyyy-MM-dd HH:mm:ss K")
"@
if ($health -eq "unhealthy") {
    throw "Conteneur unhealthy. Verifiez : docker logs suparalph-juice-shop"
}

# 2) Disponibilite HTTP
Write-Host "[2/5] Disponibilite HTTP..."
$httpCode = Get-CurlText -CurlArgs @("-s", "-o", "NUL", "-w", "%{http_code}", "$BaseUrl/")
if ($httpCode.Trim() -ne "200") {
    throw "Le lab repond $($httpCode.Trim()) au lieu de 200. Attendez le demarrage ou verifiez le port 3000."
}
Write-Host "  HTTP 200 OK"

# 3) Version exposee
Write-Host "[3/5] Version applicative exposee..."
$version = Get-CurlText -CurlArgs @("-s", "$BaseUrl/rest/admin/application-version")
Write-Evidence -Name "version.json" -Content $version
Write-Host "  $version"

# 4) En-tetes de securite
Write-Host "[4/5] En-tetes de securite..."
$headers = Get-CurlText -CurlArgs @("-s", "-D", "-", "-o", "NUL", "$BaseUrl/")
Write-Evidence -Name "headers.txt" -Content $headers

$expected = @(
    "content-security-policy",
    "x-content-type-options",
    "x-frame-options",
    "referrer-policy",
    "permissions-policy"
)
$missing = @()
foreach ($name in $expected) {
    if ($headers -notmatch "(?im)^\s*$([regex]::Escape($name))\s*:") {
        $missing += $name
    }
}
if ($missing.Count -gt 0) {
    Write-Evidence -Name "missing-headers.txt" -Content ($missing -join "`n")
    Write-Host "  absents : $($missing -join ', ')" -ForegroundColor Yellow
} else {
    Write-Evidence -Name "missing-headers.txt" -Content "aucun en-tete attendu manquant"
    Write-Host "  tous les en-tetes attendus sont presents" -ForegroundColor Green
}

# 5) Recherche produit (normale, puis SQLi read-only optionnelle)
Write-Host "[5/5] Recherche produit..."
$search = Get-CurlText -CurlArgs @("-s", "$BaseUrl/rest/products/search?q=apple")
Write-Evidence -Name "search-apple.json" -Content $search
try {
    $normalCount = ($search | ConvertFrom-Json).data.Count
    Write-Host "  recherche 'apple' : $normalCount resultat(s)"
} catch {
    Write-Host "  recherche 'apple' : reponse non JSON (voir fichier)" -ForegroundColor Yellow
    $normalCount = $null
}

if ($IncludeSqlInjection) {
    Write-Host "  preuve SQLi read-only (SELECT)..." -ForegroundColor Yellow
    $payload = "%27%29%29%20OR%201%3D1--"
    $sqli = Get-CurlText -CurlArgs @("-s", "$BaseUrl/rest/products/search?q=$payload")
    Write-Evidence -Name "search-sqli.json" -Content $sqli
    try {
        $sqliCount = ($sqli | ConvertFrom-Json).data.Count
        Write-Host "  recherche injectee : $sqliCount resultat(s) (contre $normalCount sans injection)"
    } catch {
        Write-Host "  recherche injectee : reponse non JSON (voir fichier)" -ForegroundColor Yellow
    }
}

# Note de synthese
Write-Evidence -Name "README.txt" -Content @"
SupaRalph - preuves lab OWASP Juice Shop
Date        : $(Get-Date -Format "yyyy-MM-dd HH:mm:ss K")
Base URL    : $BaseUrl
Conteneur   : suparalph-juice-shop ($health)

Fichiers :
- container-health.txt : etat Docker
- version.json         : version applicative exposee
- headers.txt          : en-tetes HTTP de la page d'accueil
- missing-headers.txt  : en-tetes de securite absents
- search-apple.json    : recherche produit normale
- search-sqli.json     : preuve SQLi read-only (si -IncludeSqlInjection)

Rappels :
- Lab local uniquement (127.0.0.1), aucune cible externe.
- La preuve SQLi est un SELECT en lecture seule : aucune donnee modifiee.
- Juice Shop n'est pas Supabase : il ne prouve ni JWT Supabase ni RLS.
- Reinitialisation : docker compose down puis docker compose up -d.
"@

Write-Host ""
Write-Host "Termine. Preuves dans : $evidenceDir" -ForegroundColor Green
