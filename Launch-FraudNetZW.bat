@echo off
setlocal enabledelayedexpansion
title FraudNet ZW -- System Launcher

:: ============================================================
::  FraudNet ZW -- Full Stack Launcher
::  Starts backend (FastAPI) + frontend (Vite) and opens browser
:: ============================================================

set "ROOT=%~dp0"
set "BACKEND=%ROOT%backend"
set "FRONTEND=%ROOT%frontend"
set "VENV=%BACKEND%\venv"
set "VENV_PYTHON=%VENV%\Scripts\python.exe"
set "VENV_PIP=%VENV%\Scripts\pip.exe"
set "LOGS=%ROOT%logs"

:: Create logs folder
if not exist "%LOGS%" mkdir "%LOGS%"

cls
echo.
echo  ================================================================
echo    _____ ____   _    _   _ ____  _   _ _____ _____
echo   ^|  ___^|  _ \ / \  ^| \ ^| ^|  _ \^| \ ^| ^| ____|_   _^|
echo   ^| ^|_  ^| ^|_) / _ \ ^|  \^| ^| ^| ^| ^|  \^| ^|  _^|   ^| ^|
echo   ^|  _^| ^|  _ < ___ \^| ^\  ^| ^|_^| ^| ^|^\  ^| ^|___  ^| ^|
echo   ^|_^|   ^|_^| \_\_^|  ^|_^| \_^|____/^|_^| \_^|_____^| ^|_^|
echo.
echo     Intelligent Fraud Detection System -- Zimbabwe
echo  ================================================================
echo.

:: ----------------------------------------------------------
:: STEP 1: Python check
:: ----------------------------------------------------------
echo  [1/6] Checking Python...
python --version >nul 2>&1
if errorlevel 1 (
    echo  [ERROR] Python not found. Install Python 3.11+ from https://python.org
    pause & exit /b 1
)
echo  [OK] Python found
echo.

:: ----------------------------------------------------------
:: STEP 2: Setup backend virtual environment
:: ----------------------------------------------------------
echo  [2/6] Setting up backend virtual environment...
if not exist "%VENV_PYTHON%" (
    echo  [INFO] Creating venv (first run, may take a moment)...
    python -m venv "%VENV%"
    if errorlevel 1 (
        echo  [ERROR] Failed to create virtual environment
        pause & exit /b 1
    )
    echo  [INFO] Installing backend packages...
    "%VENV_PIP%" install -r "%BACKEND%\requirements.txt" --quiet
    if errorlevel 1 (
        echo  [WARN] Some packages may have had issues -- check manually if backend fails
    )
) else (
    echo  [OK] Virtual environment already exists
)
echo.

:: ----------------------------------------------------------
:: STEP 3: Frontend node_modules
:: ----------------------------------------------------------
echo  [3/6] Checking frontend packages...
node --version >nul 2>&1
if errorlevel 1 (
    echo  [ERROR] Node.js not found. Install from https://nodejs.org
    pause & exit /b 1
)
if not exist "%FRONTEND%\node_modules" (
    echo  [INFO] Installing frontend packages (first run)...
    pushd "%FRONTEND%"
    call npm install --silent
    popd
)
echo  [OK] Frontend packages ready
echo.

:: ----------------------------------------------------------
:: STEP 4: Seed the database
:: ----------------------------------------------------------
echo  [4/6] Seeding database...
pushd "%BACKEND%"
"%VENV_PYTHON%" seed.py >> "%LOGS%\seed.log" 2>&1
if errorlevel 1 (
    echo  [WARN] Seed had warnings -- system may still work. See logs\seed.log
) else (
    echo  [OK] Database ready
)
popd
echo.

:: ----------------------------------------------------------
:: STEP 5: Launch backend in a new window
:: ----------------------------------------------------------
echo  [5/6] Starting backend service (FastAPI on port 8000)...
start "FraudNet ZW -- Backend" /D "%BACKEND%" cmd /k "%VENV_PYTHON% -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000"
echo  [OK] Backend window opened
echo.

:: ----------------------------------------------------------
:: STEP 6: Launch frontend in a new window
:: ----------------------------------------------------------
echo  [6/6] Starting frontend service (Vite on port 5173)...
start "FraudNet ZW -- Frontend" /D "%FRONTEND%" cmd /k "npm run dev -- --host 0.0.0.0"
echo  [OK] Frontend window opened
echo.

:: ----------------------------------------------------------
:: Wait and open browser
:: ----------------------------------------------------------
echo  ================================================================
echo  Waiting 10 seconds for services to initialise...
echo  ================================================================
timeout /t 10 /nobreak >nul

echo  Opening FraudNet ZW in Brave browser...
set "BRAVE1=C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe"
set "BRAVE2=%LOCALAPPDATA%\BraveSoftware\Brave-Browser\Application\brave.exe"
if exist "%BRAVE1%" (
    start "" "%BRAVE1%" "http://localhost:5173"
) else if exist "%BRAVE2%" (
    start "" "%BRAVE2%" "http://localhost:5173"
) else (
    echo  [WARN] Brave not found at common paths, opening in default browser instead
    start "" "http://localhost:5173"
)

echo.
echo  ================================================================
echo    FraudNet ZW is running!
echo.
echo    App         : http://localhost:5173
echo    Backend API : http://localhost:8000
echo    API Docs    : http://localhost:8000/docs
echo.
echo    Admin login
echo      Email    : admin@fraudnetzw.co.zw
echo      Password : drowssap
echo.
echo    This window can be closed. The two service windows must
echo    be closed separately when you are done.
echo  ================================================================
echo.
pause
