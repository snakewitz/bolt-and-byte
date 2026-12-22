@echo off
rem Builds the standalone Windows game: app\release\BoltAndByte-<version>.exe (one file, no installer needed).
rem Needs Node.js (same as start-game.bat) and an internet connection the first time (~150 MB download).
cd /d "%~dp0"
if not exist node_modules (
  echo Installing game packages...
  call npm install || goto :fail
)
echo Building the game files...
set BOLT_TARGET=app
call npx vite build --outDir app/www --emptyOutDir || goto :fail
if not exist app\node_modules (
  echo Installing the app packager, this only happens once...
  call npm install --prefix app || goto :fail
)
echo Packing the Windows app...
cd app
call npx electron-builder --win portable || goto :fail
cd ..
echo.
echo Done! Your game is here: app\release\BoltAndByte-0.18.0.exe
echo Saves are kept in %%APPDATA%%\BoltAndByte
pause
exit /b 0
:fail
echo.
echo Something went wrong - see the messages above.
pause
exit /b 1
