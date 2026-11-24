#Requires -Version 5.1
<#
.SYNOPSIS
    Retire le demarrage automatique (script inverse de installer_demarrage_auto.ps1).
#>
$ErrorActionPreference = 'Continue'
$startup = [Environment]::GetFolderPath('Startup')
$lnkPath = Join-Path $startup 'Centre de Formation.lnk'
if (Test-Path $lnkPath) {
    Remove-Item $lnkPath -Force
    Write-Host "Demarrage automatique desactive." -ForegroundColor Green
} else {
    Write-Host "Aucun raccourci de demarrage trouve." -ForegroundColor Yellow
}
