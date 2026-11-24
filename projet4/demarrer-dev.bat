@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0demarrer-dev.ps1"
if errorlevel 1 pause
