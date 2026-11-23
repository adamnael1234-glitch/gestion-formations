#Requires -Version 5.1
<#
.SYNOPSIS
    Lanceur unique pour l'application "Gestion des formations et des inscriptions".
    Tue les ports zombies, démarre Django + Vite, attend qu'ils répondent, ouvre le navigateur.
#>
param(
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$projectRoot  = $PSScriptRoot
$backendDir   = Join-Path $projectRoot 'backend'
$frontendDir  = Join-Path $projectRoot 'frontend'
$pythonExe    = Join-Path $backendDir 'venv\Scripts\python.exe'
$frontendUrl  = 'http://127.0.0.1:5173/'
$apiUrl       = 'http://127.0.0.1:8000/api/formations/'
$logDir       = Join-Path $env:TEMP 'gestion-formations-app'
$errorLog     = Join-Path $projectRoot 'error_log.txt'

New-Item -ItemType Directory -Force -Path $logDir | Out-Null

function Write-Log([string]$msg) {
    $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')  $msg"
    Add-Content -Path $errorLog -Value $line -Encoding UTF8
}

function Fail([string]$msg) {
    Write-Log "ERREUR: $msg"
    Write-Host ""
    Write-Host "==================================================" -ForegroundColor Red
    Write-Host "  ERREUR DE DEMARRAGE" -ForegroundColor Red
    Write-Host "  $msg" -ForegroundColor Red
    Write-Host "  Detail : $errorLog" -ForegroundColor Red
    Write-Host "==================================================" -ForegroundColor Red
    Write-Host ""
    exit 1
}

function Stop-PortListeners([int]$port) {
    # Tue tout processus qui ecoute sur le port donne (zombies)
    $conns = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue
    foreach ($c in $conns) {
        $procId = $c.OwningProcess
        if ($procId -and $procId -ne 0 -and $procId -ne $PID) {
            try {
                Stop-Process -Id $procId -Force -ErrorAction Stop
                Write-Host "  Port $port : processus $procId termine." -ForegroundColor DarkYellow
            } catch { }
        }
    }
    Start-Sleep -Milliseconds 800
}

function Wait-ForUrl([string]$url, [string]$serviceName, $process, [int]$timeoutSec = 90) {
    for ($i = 0; $i -lt ($timeoutSec * 2); $i++) {
        if ($process -and $process.HasExited) {
            Fail "$serviceName s'est arrete prematurely. Voir $logDir"
        }
        try {
            $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 2
            if ($r.StatusCode -ge 200 -and $r.StatusCode -lt 500) { return $true }
        } catch { }
        Start-Sleep -Milliseconds 500
    }
    Fail "$serviceName n'a pas repondu apres ${timeoutSec}s sur $url. Voir $logDir"
}

try {
    Write-Host "=== Lancement de l'application ===" -ForegroundColor Cyan

    # ---------- 1. Ports zombies ----------
    Write-Host "[1/6] Nettoyage des ports 8000 et 5173..." -ForegroundColor Cyan
    Stop-PortListeners 8000
    Stop-PortListeners 5173

    # ---------- 2. Backend ----------
    Write-Host "[2/6] Preparation du backend (venv + dependances)..." -ForegroundColor Cyan
    if (-not (Test-Path $pythonExe)) {
        $pythonCmd = Get-Command python -ErrorAction SilentlyContinue
        if (-not $pythonCmd) { $pythonCmd = Get-Command py -ErrorAction SilentlyContinue }
        if (-not $pythonCmd) { Fail "Python introuvable. Installez Python 3.10+ puis relancez." }
        Write-Host "  Creation du venv..." -ForegroundColor DarkYellow
        if ($pythonCmd.Name -eq 'py.exe' -or $pythonCmd.Source -like '*py.exe') {
            & py -3 -m venv (Join-Path $backendDir 'venv')
        } else {
            & python -m venv (Join-Path $backendDir 'venv')
        }
        if ($LASTEXITCODE -ne 0) { Fail "Creation du venv echouee." }
    }
    if (-not (Test-Path $pythonExe)) { Fail "venv introuvable apres creation : $pythonExe" }

    # Dependances : install silencieuse (idempotent)
    & $pythonExe -m pip install -r (Join-Path $backendDir 'requirements.txt') --quiet --disable-pip-version-check
    if ($LASTEXITCODE -ne 0) { Fail "pip install a echoue. Voir $errorLog" }
    Write-Log "pip install OK"

    # Migrations
    Push-Location $backendDir
    try {
        & $pythonExe manage.py migrate --noinput 2>&1 | Out-File (Join-Path $logDir 'migrate.log') -Encoding UTF8
        if ($LASTEXITCODE -ne 0) { Fail "python manage.py migrate a echoue. Voir $logDir\migrate.log" }
    } finally { Pop-Location }
    Write-Log "migrate OK"

    # Demarrage Django (fenetre cachee, logs redirectes)
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    $backendProcess = Start-Process -PassThru -FilePath $pythonExe `
        -ArgumentList @('manage.py', 'runserver', '127.0.0.1:8000', '--noreload') `
        -WorkingDirectory $backendDir `
        -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $logDir "django-$stamp.log") `
        -RedirectStandardError  (Join-Path $logDir "django-error-$stamp.log")

    Write-Host "[3/6] Attente du backend Django..." -ForegroundColor Cyan
    Wait-ForUrl $apiUrl 'Le backend Django' $backendProcess 90
    Write-Host "  Backend pret." -ForegroundColor Green
    Write-Log "Backend OK sur $apiUrl"

    # ---------- 3. Frontend ----------
    Write-Host "[4/6] Preparation du frontend (node_modules)..." -ForegroundColor Cyan
    if (-not (Get-Command node.exe -ErrorAction SilentlyContinue)) {
        Fail "Node.js introuvable. Installez Node.js LTS puis relancez."
    }
    $viteEntry = Join-Path $frontendDir 'node_modules\vite\bin\vite.js'
    if (-not (Test-Path $viteEntry)) {
        Write-Host "  npm install en cours (peut prendre quelques minutes)..." -ForegroundColor DarkYellow
        Push-Location $frontendDir
        try {
            & npm.cmd install --no-audit --no-fund 2>&1 | Out-File (Join-Path $logDir 'npm-install.log') -Encoding UTF8
            if ($LASTEXITCODE -ne 0) { Fail "npm install a echoue. Voir $logDir\npm-install.log" }
        } finally { Pop-Location }
        Write-Log "npm install OK"
    }

    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    $frontendProcess = Start-Process -PassThru -FilePath $env:ComSpec `
        -ArgumentList @('/c', 'npm.cmd run dev -- --host 127.0.0.1') `
        -WorkingDirectory $frontendDir `
        -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $logDir "vite-$stamp.log") `
        -RedirectStandardError  (Join-Path $logDir "vite-error-$stamp.log")

    Write-Host "[5/6] Attente du frontend Vite..." -ForegroundColor Cyan
    Wait-ForUrl $frontendUrl 'Le frontend Vite' $frontendProcess 90
    Write-Host "  Frontend pret." -ForegroundColor Green
    Write-Log "Frontend OK sur $frontendUrl"

    # ---------- 4. Navigateur ----------
    Write-Host "[6/6] Ouverture du navigateur..." -ForegroundColor Cyan
    if (-not $NoBrowser) { Start-Process $frontendUrl }

    Write-Host ""
    Write-Host "============================================" -ForegroundColor Green
    Write-Host "  Application lancee avec succes !" -ForegroundColor Green
    Write-Host "  Frontend : $frontendUrl" -ForegroundColor Green
    Write-Host "  API     : http://127.0.0.1:8000/api/" -ForegroundColor Green
    Write-Host "============================================" -ForegroundColor Green
    Write-Log "Lancement reussi."
    exit 0
}
catch {
    Fail $_.Exception.Message
}
