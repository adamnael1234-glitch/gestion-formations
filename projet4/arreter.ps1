#Requires -Version 5.1
<#
.SYNOPSIS
    Arrete UNIQUEMENT les serveurs du projet (backend Django port 8000,
    frontend Vite port 5173). Ne touche jamais aux autres processus.
#>
$ErrorActionPreference = 'Continue'
$projectRoot = $PSScriptRoot
$backendDir  = Join-Path $projectRoot 'backend'
$frontendDir = Join-Path $projectRoot 'frontend'

function Get-PortProcessId([int]$port) {
    $line = netstat -ano | Select-String -Pattern "LISTENING" |
            Where-Object { $_.Line -match ":$port\s" } | Select-Object -First 1
    if ($line -and ($line.Line -split '\s+')[-1] -match '^\d+$') {
        return [int]($line.Line -split '\s+')[-1]
    }
    return $null
}

function Test-ProjectProcess($procId) {
    try {
        $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$procId" -ErrorAction Stop
        $cl = "$($proc.CommandLine) $($proc.ExecutablePath)"
        return ($cl -like "*$backendDir*" -or $cl -like "*$frontendDir*" -or
                $cl -like '*manage.py*runserver*' -or $cl -like '*vite*')
    } catch { return $false }
}

function Stop-PortIfOurs([int]$port, [string]$nom) {
    $pid_ = Get-PortProcessId $port
    if (-not $pid_) {
        Write-Host "  Port $port : rien a arreter." -ForegroundColor DarkGray
        return
    }
    if (Test-ProjectProcess $pid_) {
        Stop-Process -Id $pid_ -Force -ErrorAction SilentlyContinue
        Write-Host "  Port $port : processus du projet (PID $pid_) arrete." -ForegroundColor Green
    } else {
        Write-Host "  Port $port : utilise par un AUTRE programme (PID $pid_) - conserve." -ForegroundColor Yellow
    }
}

Write-Host "=== Arret de l'application ===" -ForegroundColor Cyan
Stop-PortIfOurs 8000 'backend'
Stop-PortIfOurs 5173 'frontend'
Start-Sleep -Milliseconds 500
Write-Host "Termine." -ForegroundColor Green
