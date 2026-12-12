@echo off
rem Kinetic Lyrics sunucusunu kapatir (ekran karti ve bellek bosalir).
chcp 65001 >nul
set PORT=8778
if not "%KINETIC_PORT%"=="" set PORT=%KINETIC_PORT%
powershell -NoProfile -Command "try { Invoke-RestMethod -Method Post -Uri http://127.0.0.1:%PORT%/kapat -TimeoutSec 3 | Out-Null; exit 0 } catch { exit 1 }"
if errorlevel 1 (
  rem sunucu yanit vermiyorsa portu dinleyen islemi sonlandir
  for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":%PORT% " ^| findstr LISTENING') do taskkill /pid %%p /f >nul 2>&1
)
echo Sunucu kapatildi.
timeout /t 2 >nul
