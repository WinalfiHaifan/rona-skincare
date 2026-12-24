@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0bin\stop.ps1"
if errorlevel 1 (
    echo Rona belum berhasil dihentikan. Periksa pesan di atas.
    pause
    exit /b 1
)
