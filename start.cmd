@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js 22.13 or newer is required. https://nodejs.org/
  pause
  exit /b 1
)
echo FenFen - open http://127.0.0.1:8787 in your browser
node server.mjs
pause
