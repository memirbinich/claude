@echo off
REM Windows: baslat.bat dosyasina cift tikla
cd /d "%~dp0"
if not exist .venv (
  echo Ilk kurulum yapiliyor...
  py -3 -m venv .venv 2>nul || python -m venv .venv
  .venv\Scripts\python -m pip install -q -r requirements.txt
)
if not exist .env (
  copy .env.example .env >nul
  echo .env olusturuldu. APP_PIN ve ANTHROPIC_API_KEY degerlerini duzenleyip tekrar calistir.
  pause
  exit /b 1
)
.venv\Scripts\python run.py
pause
