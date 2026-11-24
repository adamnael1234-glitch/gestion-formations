#Requires -Version 5.1
<#
.SYNOPSIS
    Cree un raccourci "Centre de Formation" sur le Bureau,
    sans fenetre console, pointant vers demarrer.vbs.
#>
$ErrorActionPreference = 'Stop'
$projectRoot = $PSScriptRoot
$vbs = Join-Path $projectRoot 'demarrer.vbs'
$wscript = "$env:SystemRoot\System32\wscript.exe"
$icon = Join-Path $projectRoot 'frontend\dist\favicon.ico'
if (-not (Test-Path $icon)) { $icon = Join-Path $projectRoot 'frontend\public\favicon.ico' }

$desktop = [Environment]::GetFolderPath('Desktop')
$lnkPath = Join-Path $desktop 'Centre de Formation.lnk'

$ws = New-Object -ComObject WScript.Shell
$sc = $ws.CreateShortcut($lnkPath)
$sc.TargetPath = $wscript
$sc.Arguments = '//nologo "' + $vbs + '"'
$sc.WorkingDirectory = $projectRoot
$sc.Description = 'Gestion des formations et des inscriptions'
if (Test-Path $icon) { $sc.IconLocation = $icon }
$sc.Save()

Write-Host "Raccourci cree : $lnkPath" -ForegroundColor Green
