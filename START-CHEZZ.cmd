@echo off
cd /d "%~dp0"
if not exist "dist\index.html" (
  call npm.cmd ci || goto failed
  call npm.cmd run build || goto failed
)
node scripts\serve.mjs --open
if not errorlevel 1 exit /b 0
:failed
echo Could not start CHEZZ. See the message above.
pause
