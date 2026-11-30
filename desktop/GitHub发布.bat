@echo off
chcp 65001 >nul
cd /d "%~dp0"
start "" "%~dp0python\python.exe" "%~dp0github_login.py"

