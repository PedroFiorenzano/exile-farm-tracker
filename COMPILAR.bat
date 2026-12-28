@echo off
cd /d "%~dp0"
call npm install || goto erro
call npm test || goto erro
call npm run build || goto erro
echo Instalador esperado em src-tauri\target\release\bundle\nsis
pause
exit /b 0
:erro
echo Falha. Confira os requisitos no README.md.
pause
exit /b 1
