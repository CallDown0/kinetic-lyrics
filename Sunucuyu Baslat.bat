@echo off
rem Kinetic Lyrics sunucusunu pencere acmadan arka planda baslatir (kapatmak icin: Sunucuyu Kapat.bat).
chcp 65001 >nul
cd /d "%~dp0"
if not exist ".venv\Scripts\pythonw.exe" (
  echo Once kurulum gerekli: install.ps1 dosyasina sag tiklayip "PowerShell ile calistir" de.
  pause
  exit /b 1
)
start "" ".venv\Scripts\pythonw.exe" server\kinetic_server.py
echo Sunucu arka planda baslatildi: http://127.0.0.1:8778/   (izleme paneli: /panel)
timeout /t 3 >nul
