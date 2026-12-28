@echo off
setlocal
chcp 65001 >nul
python -X utf8 "%~dp0..\tools\build_config.py" %*
set "result=%errorlevel%"
if "%~1"=="" pause
exit /b %result%
