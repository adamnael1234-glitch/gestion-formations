@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0demarrer.ps1"
if errorlevel 1 (
    echo.
    echo [ERREUR] Le demarrage a echoue. Lisez le message ci-dessus.
    pause
)
