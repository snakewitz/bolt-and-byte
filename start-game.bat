@echo off
rem Double-click to start Bolt & Byte locally. Installs packages on first run.
cd /d "%~dp0"
if not exist node_modules (
  echo Installing packages, this only happens once...
  call npm install
)
echo Starting the game - your browser will open. Close this window to stop the game.
call npm run dev -- --open
