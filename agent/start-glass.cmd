@echo off
setlocal
cd /d "%~dp0.."
set "GLASS_ROOT=%CD%"
set "GIT_EXE="
set "NODE_EXE="
for /f "delims=" %%G in ('where git.exe 2^>nul') do if not defined GIT_EXE set "GIT_EXE=%%G"
for /f "delims=" %%N in ('where node.exe 2^>nul') do if not defined NODE_EXE set "NODE_EXE=%%N"
if not defined GIT_EXE (echo Git no encontrado en PATH. & exit /b 1)
if not defined NODE_EXE (echo Node no encontrado en PATH. & exit /b 1)
for %%N in ("%NODE_EXE%") do set "NPM_CLI=%%~dpNnode_modules\npm\bin\npm-cli.js"
if not exist "%NPM_CLI%" (echo npm-cli.js no encontrado. Usa --npm-cli con su ruta absoluta. & exit /b 1)
if not exist "%GLASS_ROOT%\managed-backups" mkdir "%GLASS_ROOT%\managed-backups"
"%NODE_EXE%" agent\local-agent.mjs --managed-dir "%GLASS_ROOT%\repositories" --backup-dir "%GLASS_ROOT%\managed-backups" --git-executable "%GIT_EXE%" --git-write yes --npm-cli "%NPM_CLI%" --origin http://localhost:5173 --origin http://127.0.0.1:5173 --origin http://localhost:5174 --origin http://127.0.0.1:5174
endlocal
