#Requires -Version 5.1
<#
.SYNOPSIS
    Arrete UNIQUEMENT les serveurs du projet : backend Django (:8000,
    mode normal ou dev) et frontend Vite (:5173, mode dev).
    Ne touche jamais aux autres processus. Silencieux si rien ne tourne.
#>
$ErrorActionPreference = 'Continue'
$projectRoot = $PSScriptRoot
$backendDir  = Join-Path $projectRoot 'backend'
$frontendDir = Join-Path $projectRoot 'frontend'
$pidFile     = Join-Path $projectRoot '.cache\backend.pid'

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
                $cl -like '*manage.py*runserver*' -or $cl -like '*vite*' -or
                $cl -like '*npm*run*dev*')
    } catch { return $false }
}

function Stop-IfProject($procId, [string]$label) {
    if (-not $procId) { return }
    if (Test-ProjectProcess $procId) {
        Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
        Write-Host "  $label arrete (PID $procId)." -ForegroundColor Green
    } else {
        Write-Host "  $label : port occupe par un autre programme (PID $procId) - conserve." -ForegroundColor Yellow
    }
}

Write-Host "=== Arret de l'application ===" -ForegroundColor Cyan

# 1. PID enregistre par demarrer.ps1 (processus python backend)
if (Test-Path $pidFile) {
    $saved = (Get-Content $pidFile -First 1 -ErrorAction SilentlyContinue)
    if ($saved -match '^\d+$') {
        Stop-IfProject ([int]$saved) 'Backend (pid-file)'
    }
    Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
}

# 2. Ports : backend (:8000) et frontend Vite (:5173, mode dev)
Stop-IfProject (Get-PortProcessId 8000) 'Backend (:8000)'
Stop-IfProject (Get-PortProcessId 5173) 'Frontend (:5173)'

Start-Sleep -Milliseconds 500
Write-Host "Termine." -ForegroundColor Green
