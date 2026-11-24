#Requires -Version 5.1
<#
.SYNOPSIS
    Ajoute le site dans le dossier Demarrage de Windows (opt-in).
    Le site sera deja lance a l'ouverture de session.
#>
$ErrorActionPreference = 'Stop'
$projectRoot = $PSScriptRoot
$vbs = Join-Path $projectRoot 'demarrer.vbs'
$wscript = "$env:SystemRoot\System32\wscript.exe"
$startup = [Environment]::GetFolderPath('Startup')
$lnkPath = Join-Path $startup 'Centre de Formation.lnk'

$ws = New-Object -ComObject WScript.Shell
$sc = $ws.CreateShortcut($lnkPath)
$sc.TargetPath = $wscript
$sc.Arguments = '//nologo "' + $vbs + '"'
$sc.WorkingDirectory = $projectRoot
$sc.Description = 'Gestion des formations et des inscriptions (demarrage auto)'
$sc.Save()

Write-Host "Demarrage automatique active : $lnkPath" -ForegroundColor Green
