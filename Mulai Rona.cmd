@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0bin\start.ps1" %*
if errorlevel 1 (
    echo Rona belum berjalan. Periksa pesan di atas dan bagian pemecahan masalah pada README.md.
    pause
    exit /b 1
)
