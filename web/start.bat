@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"

set "NODE_EXE="
if exist "%ProgramFiles%\nodejs\node.exe" set "NODE_EXE=%ProgramFiles%\nodejs\node.exe"
if not defined NODE_EXE if exist "%ProgramFiles(x86)%\nodejs\node.exe" set "NODE_EXE=%ProgramFiles(x86)%\nodejs\node.exe"
if not defined NODE_EXE if exist "%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe" set "NODE_EXE=%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"

if defined NODE_EXE goto run

where node >nul 2>nul
if not errorlevel 1 (
  set "NODE_EXE=node"
  goto run
)

echo.
echo   Node.js was not found.
echo   Install Node.js LTS from https://nodejs.org and run this file again.
echo.
pause
exit /b 1

:run
echo.
echo   Starting CODE RUSH ...
echo.
"%NODE_EXE%" server.js
echo.
echo   Server stopped.
pause
