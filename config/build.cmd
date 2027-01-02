@echo off
setlocal
chcp 65001 >nul
set "runner=python"
set "bundled=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"
python -c "import openpyxl, PIL" >nul 2>&1
if errorlevel 1 if exist "%bundled%" set "runner=%bundled%"
if exist "%~dp0..\.venv\Scripts\python.exe" set "runner=%~dp0..\.venv\Scripts\python.exe"
"%runner%" -X utf8 "%~dp0..\tools\build_config.py" %*
set "result=%errorlevel%"
if not "%result%"=="0" echo Please check the error above and config/README.md.
if "%~1"=="" pause
exit /b %result%
