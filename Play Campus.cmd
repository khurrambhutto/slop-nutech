@echo off
cd /d "%~dp0"
if not exist "node_modules\vite\bin\vite.js" call npm ci --no-audit --no-fund
powershell -NoProfile -Command "try {if ((Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 http://127.0.0.1:5186/).Content.Contains('castTitle')) {exit 0}} catch {}; exit 1"
if not errorlevel 1 (
 start "" "http://127.0.0.1:5186/"
 exit /b
)
node node_modules\vite\bin\vite.js --host 127.0.0.1 --port 5186 --strictPort --open
