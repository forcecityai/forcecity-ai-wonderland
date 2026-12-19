@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>&1
if not errorlevel 1 (
    py -3 -c "import sys" >nul 2>&1
    if not errorlevel 1 (
        py -3 serve.py
        exit /b
    )
)
where python >nul 2>&1
if not errorlevel 1 (
    python -c "import sys" >nul 2>&1
    if not errorlevel 1 (
        python serve.py
        exit /b
    )
)
echo Python 3 not found. Opening the offline HTML preview.
echo Camera and microphone permissions may depend on the browser.
echo For exhibit deployment, install Python 3 and run this launcher again.
start "" "%~dp0index.html"
pause
