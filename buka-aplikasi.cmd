@echo off
setlocal
cd /d "%~dp0"
where.exe node.exe >nul 2>nul
if errorlevel 1 goto node
if exist "dist\sw.js" goto app
if exist "node_modules\.bin\vite.cmd" goto build
if exist "node_modules" goto failed
call npm ci --no-fund --no-audit
if errorlevel 1 goto failed
:build
call npm run build
if errorlevel 1 goto failed
:app
node scripts\local.mjs --open
if errorlevel 1 goto failed
exit /b 0
:node
echo GAGAL - Pasang Node.js versi 24 LTS lalu buka lagi.
pause
exit /b 1
:failed
echo GAGAL - Periksa petunjuk di README.md. Jangan hapus data peramban.
pause
exit /b 1
