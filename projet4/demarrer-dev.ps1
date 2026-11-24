#Requires -Version 5.1
<#
.SYNOPSIS
    Mode DEVELOPPEUR : Django :8000 + Vite :5173 (hot reload).
    Usage normal = demarrer.bat (build statique sur :8000).
#>
param([switch]$NoBrowser)
$ErrorActionPreference = 'Stop'
$projectRoot = $PSScriptRoot
$backendDir  = Join-Path $projectRoot 'backend'
$frontendDir = Join-Path $projectRoot 'frontend'
$logDir      = Join-Path $projectRoot 'logs'
$pythonExe   = Join-Path $backendDir 'venv\Scripts\python.exe'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null

function Fail([string]$msg) {
    try {
        Add-Type -AssemblyName System.Windows.Forms
        [System.Windows.Forms.MessageBox]::Show($msg, 'Erreur de demarrage (dev)', 'OK', 'Error') | Out-Null
    } catch { Write-Host "ERREUR: $msg" }
    exit 1
}
function Test-Url([string]$url) {
    try {
        $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 2
        return ($r.StatusCode -ge 200 -and $r.StatusCode -lt 500)
    } catch { return $false }
}
function Get-PortProcessId([int]$port) {
    $line = netstat -ano | Select-String "LISTENING" | Where-Object { $_.Line -match ":$port\s" } | Select-Object -First 1
    if ($line -and ($line.Line -split '\s+')[-1] -match '^\d+$') { return [int]($line.Line -split '\s+')[-1] }
    return $null
}
function Stop-PortIfOurs([int]$port) {
    $procId = Get-PortProcessId $port
    if (-not $procId) { return }
    try {
        $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$procId" -ErrorAction Stop
        $cl = "$($proc.CommandLine) $($proc.ExecutablePath)"
        if ($cl -like "*$backendDir*" -or $cl -like "*$frontendDir*" -or $cl -like '*manage.py*runserver*' -or $cl -like '*vite*') {
            Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
            Start-Sleep -Milliseconds 500
        } else {
            Fail "Le port $port est utilise par un autre programme (PID $procId)."
        }
    } catch { }
}

try {
    if (-not (Get-Command python -ErrorAction SilentlyContinue) -and -not (Get-Command py -ErrorAction SilentlyContinue)) {
        Fail "Python introuvable."
    }
    if (-not (Test-Path $pythonExe)) {
        if ($pythonCmd = (Get-Command py -ErrorAction SilentlyContinue)) { & py -3 -m venv (Join-Path $backendDir 'venv') }
        else { & python -m venv (Join-Path $backendDir 'venv') }
        if ($LASTEXITCODE -ne 0) { Fail "Creation du venv echouee." }
    }
    & $env:ComSpec /c "`"$pythonExe`" -m pip install -r `"$backendDir\requirements.txt`" --quiet --disable-pip-version-check 1>>`"$logDir\pip-install.log`" 2>&1"
    if ($LASTEXITCODE -ne 0) { Fail "pip install a echoue." }
    Push-Location $backendDir
    try {
        & $env:ComSpec /c "`"$pythonExe`" manage.py migrate --noinput 1>>`"$logDir\backend-migrate.log`" 2>&1"
        if ($LASTEXITCODE -ne 0) { Fail "migrate a echoue." }
    } finally { Pop-Location }

    Stop-PortIfOurs 8000
    Stop-PortIfOurs 5173

    $backendLog = Join-Path $logDir 'backend.log'
    $frontendLog = Join-Path $logDir 'frontend.log'
    $cmdB = "title Backend Django && cd /d `"$backendDir`" && `"$pythonExe`" manage.py runserver 127.0.0.1:8000 --noreload --skip-checks 1>>`"$backendLog`" 2>&1"
    Start-Process $env:ComSpec -ArgumentList '/k', $cmdB | Out-Null
    $cmdF = "title Frontend Vite && cd /d `"$frontendDir`" && npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort 1>>`"$frontendLog`" 2>&1"
    Start-Process $env:ComSpec -ArgumentList '/k', $cmdF | Out-Null

    $deadline = (Get-Date).AddSeconds(90)
    $okB = $false; $okF = $false
    while ((Get-Date) -lt $deadline -and -not ($okB -and $okF)) {
        if (-not $okB) { $okB = Test-Url 'http://127.0.0.1:8000/api/formations/' }
        if (-not $okF) { $okF = Test-Url 'http://127.0.0.1:5173/' }
        if (-not ($okB -and $okF)) { Start-Sleep -Milliseconds 300 }
    }
    if (-not ($okB -and $okF)) { Fail "Les serveurs n'ont pas repondu en 90s. Voir logs\." }
    if (-not $NoBrowser) { Start-Process 'http://127.0.0.1:5173/' }
    exit 0
}
catch { Fail $_.Exception.Message }
