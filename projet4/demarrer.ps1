param(
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$projectRoot = $PSScriptRoot
$backendDir = Join-Path $projectRoot 'backend'
$frontendDir = Join-Path $projectRoot 'frontend'
$pythonExe = Join-Path $backendDir 'venv\Scripts\python.exe'
$viteEntry = Join-Path $frontendDir 'node_modules\vite\bin\vite.js'
$frontendUrl = 'http://127.0.0.1:5173/'
$apiUrl = 'http://127.0.0.1:8000/api/formations/'
$logDir = Join-Path $env:TEMP 'gestion-formations-app'

if (-not (Test-Path $pythonExe)) {
    throw 'Python venv introuvable. Créez backend\venv puis installez backend\requirements.txt.'
}
if (-not (Test-Path $viteEntry)) {
    throw 'Vite introuvable. Dans frontend, lancez npm.cmd install.'
}
if (-not (Get-Command node.exe -ErrorAction SilentlyContinue)) {
    throw 'Node.js est introuvable. Installez Node.js puis relancez demarrer.bat.'
}
if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
    throw 'npm est introuvable. Réinstallez Node.js puis relancez demarrer.bat.'
}

New-Item -ItemType Directory -Force -Path $logDir | Out-Null

function Test-ListeningPort([int]$port) {
    return [bool](Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue | Select-Object -First 1)
}

function Test-Url([string]$url) {
    try {
        $null = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 2
        return $true
    }
    catch {
        return $false
    }
}

function Wait-ForUrl([string]$url, [string]$serviceName, $process) {
    for ($attempt = 0; $attempt -lt 60; $attempt++) {
        if (Test-Url $url) { return }
        if ($process.HasExited) {
            throw "$serviceName s'est arrêté. Consultez les journaux dans $logDir."
        }
        Start-Sleep -Milliseconds 500
    }
    throw "$serviceName n'a pas démarré. Consultez les journaux dans $logDir."
}

if (Test-ListeningPort 8000) {
    if (-not (Test-Url $apiUrl)) {
        throw 'Le port 8000 est déjà utilisé par un autre service.'
    }
}
else {
    Push-Location $backendDir
    try {
        & $pythonExe manage.py migrate --noinput --settings=config.settings_sqlite
        if ($LASTEXITCODE -ne 0) { throw 'La migration SQLite a échoué.' }
    }
    finally {
        Pop-Location
    }

    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    $backendProcess = Start-Process -PassThru -FilePath $pythonExe `
        -ArgumentList @('manage.py', 'runserver', '127.0.0.1:8000', '--settings=config.settings_sqlite') `
        -WorkingDirectory $backendDir `
        -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $logDir "django-$stamp.log") `
        -RedirectStandardError (Join-Path $logDir "django-error-$stamp.log")
    Wait-ForUrl $apiUrl 'Le serveur Django' $backendProcess
}

if (Test-ListeningPort 5173) {
    if (-not (Test-Url $frontendUrl)) {
        throw 'Le port 5173 est déjà utilisé par un autre service.'
    }
}
else {
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    $frontendProcess = Start-Process -PassThru -FilePath $env:ComSpec `
        -ArgumentList @('/c', 'npm.cmd run dev -- --host 127.0.0.1') `
        -WorkingDirectory $frontendDir `
        -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $logDir "vite-$stamp.log") `
        -RedirectStandardError (Join-Path $logDir "vite-error-$stamp.log")
    Wait-ForUrl $frontendUrl 'Le serveur Vite' $frontendProcess
}

Write-Host 'Application prête : http://127.0.0.1:5173/'
if (-not $NoBrowser) {
    Start-Process $frontendUrl
}
