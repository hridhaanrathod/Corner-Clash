@echo off
title Corner Clash - 3D Wrestling Arena
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed or not in PATH.
  echo Please install Node.js from https://nodejs.org/ and try again.
  pause
  exit /b 1
)

if not exist "node_modules\ws" (
  echo Installing dependencies for first run...
  call npm install
)

powershell -NoProfile -Command "try { $c = New-Object System.Net.Sockets.TcpClient('127.0.0.1', 3080); $c.Close(); exit 0 } catch { exit 1 }"
if errorlevel 1 (
  echo Starting Corner Clash server on http://localhost:3080 ...
  start "Corner Clash Server" /min cmd /c "node server.js"
  timeout /t 2 /nobreak >nul
) else (
  echo Corner Clash server is already running on http://localhost:3080
)

start "" "http://localhost:3080"
exit /b 0
