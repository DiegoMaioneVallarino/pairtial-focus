@echo off
setlocal
cd /d "%~dp0"
call npm run desktop
if errorlevel 1 (
  echo No se pudo iniciar Glass. Comprueba npm ci y npm run desktop:install.
  pause
  exit /b 1
)
endlocal
