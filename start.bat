@echo off
setlocal enabledelayedexpansion
title FraudNetZW - Application Launcher

:: Set working directory to script location
cd /d "%~dp0"

:menu
cls
echo ===============================================================================
echo                           FRAUDNET ZW LAUNCHER
echo                 Fraud Detection Platform for Zimbabwe
echo ===============================================================================
echo.
echo  [1] Start Full Stack  (Backend on :8000 + Frontend on :5173 in 2 Windows)
echo  [2] Start Full Stack  (Combined Terminal via npm start)
echo  [3] Start Backend Only (FastAPI Uvicorn @ http://localhost:8000/docs)
echo  [4] Start Frontend Only (React Vite @ http://localhost:5173)
echo  [5] Seed / Reset Database (Populate initial admin & sample data)
echo  [6] Setup / Check Dependencies (Venv, Pip requirements, NPM install)
echo  [7] Open App & Docs in Browser
echo  [0] Exit
echo.
echo ===============================================================================
set /p choice="Select an option [0-7]: "

if "%choice%"=="1" goto launch_dual
if "%choice%"=="2" goto launch_combined
if "%choice%"=="3" goto launch_backend
if "%choice%"=="4" goto launch_frontend
if "%choice%"=="5" goto seed_db
if "%choice%"=="6" goto check_deps
if "%choice%"=="7" goto open_browser
if "%choice%"=="0" goto end_script

echo.
echo Invalid option, please try again.
timeout /t 2 >nul
goto menu

:check_deps
cls
echo ===============================================================================
echo                     Checking & Installing Dependencies
echo ===============================================================================
echo.

:: 1. Check Python
where python >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Python is not installed or not in PATH!
    echo Please install Python 3.10+ and add it to system PATH.
    pause
    goto menu
)
echo [OK] Python is installed.

:: 2. Check Node & NPM
where npm >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js / npm is not installed or not in PATH!
    echo Please install Node.js 18+ and add it to system PATH.
    pause
    goto menu
)
echo [OK] Node.js / NPM is installed.

:: 3. Check Backend Environment File (.env)
if not exist "backend\.env" (
    echo [INFO] Creating backend\.env from backend\.env.example...
    if exist "backend\.env.example" (
        copy "backend\.env.example" "backend\.env" >nul
        echo [OK] Created backend\.env
    ) else (
        echo [WARNING] backend\.env.example not found! Creating default .env...
        echo DATABASE_URL=sqlite:///./fraudnetzw.db > "backend\.env"
        echo SECRET_KEY=dev-secret-key-fraudnetzw-2026 >> "backend\.env"
        echo ALGORITHM=HS256 >> "backend\.env"
        echo ACCESS_TOKEN_EXPIRE_MINUTES=60 >> "backend\.env"
        echo ENVIRONMENT=development >> "backend\.env"
        echo [OK] Created backend\.env with default configuration.
    )
) else (
    echo [OK] backend\.env exists.
)

:: 4. Check Backend Virtual Environment
if not exist "backend\venv\Scripts\python.exe" (
    echo.
    echo [INFO] Creating Python virtual environment in backend\venv...
    python -m venv "backend\venv"
    if %errorlevel% neq 0 (
        echo [ERROR] Failed to create virtual environment!
        pause
        goto menu
    )
    echo [OK] Virtual environment created.
    
    echo [INFO] Installing backend dependencies...
    backend\venv\Scripts\python.exe -m pip install --upgrade pip >nul 2>&1
    backend\venv\Scripts\pip.exe install -r "backend\requirements.txt"
    if %errorlevel% neq 0 (
        echo [ERROR] Failed to install backend Python requirements!
        pause
        goto menu
    )
    echo [OK] Backend dependencies installed.
) else (
    echo [OK] Backend virtual environment exists.
)

:: 5. Check Root & Frontend Node Modules
if not exist "node_modules" (
    echo.
    echo [INFO] Installing root node_modules...
    call npm install
)

if not exist "frontend\node_modules" (
    echo.
    echo [INFO] Installing frontend node_modules...
    cd frontend
    call npm install
    cd ..
) else (
    echo [OK] Frontend node_modules exists.
)

echo.
echo ===============================================================================
echo [SUCCESS] All checks passed and dependencies are ready!
echo ===============================================================================
echo.
pause
goto menu

:verify_ready
if not exist "backend\venv\Scripts\python.exe" (
    echo.
    echo [WARNING] backend\venv is missing! Running automated setup first...
    echo.
    call :check_deps_silent
)
if not exist "backend\.env" (
    if exist "backend\.env.example" copy "backend\.env.example" "backend\.env" >nul
)
if not exist "frontend\node_modules" (
    echo.
    echo [WARNING] frontend\node_modules is missing! Installing dependencies...
    cd frontend
    call npm install
    cd ..
)
exit /b 0

:check_deps_silent
if not exist "backend\venv\Scripts\python.exe" (
    echo Creating Python virtual environment in backend\venv...
    python -m venv "backend\venv"
    backend\venv\Scripts\pip.exe install -r "backend\requirements.txt"
)
exit /b 0

:launch_dual
cls
call :verify_ready
echo ===============================================================================
echo               Launching FraudNetZW Full Stack (Dual Windows)
echo ===============================================================================
echo.
echo  - Starting FastAPI Backend on http://localhost:8000 ...
start "FraudNetZW - Backend" cmd /k "title FraudNetZW - Backend (Port 8000) && cd /d "%~dp0backend" && venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000"

echo  - Starting React Frontend on http://localhost:5173 ...
start "FraudNetZW - Frontend" cmd /k "title FraudNetZW - Frontend (Port 5173) && cd /d "%~dp0frontend" && npm run dev -- --host 0.0.0.0"

echo.
echo  Waiting 3 seconds for services to start...
timeout /t 3 >nul

echo  Opening browser...
start http://localhost:5173
start http://localhost:8000/docs

echo.
echo ===============================================================================
echo [SUCCESS] Backend and Frontend started in separate windows!
echo Keep those windows open while working. Press any key to return to menu.
echo ===============================================================================
pause
goto menu

:launch_combined
cls
call :verify_ready
echo ===============================================================================
echo            Launching FraudNetZW Full Stack (Combined Terminal)
echo ===============================================================================
echo.
echo Starting concurrent backend and frontend services...
echo Press Ctrl+C in this terminal to stop both servers.
echo.
if not exist "node_modules\concurrently" (
    echo Installing concurrently npm dependency...
    call npm install
)
start http://localhost:5173
start http://localhost:8000/docs
call npm start
pause
goto menu

:launch_backend
cls
call :verify_ready
echo ===============================================================================
echo                      Launching Backend Service Only
echo ===============================================================================
echo.
echo  - Backend running on http://localhost:8000
echo  - API Docs available at http://localhost:8000/docs
echo.
start http://localhost:8000/docs
cd /d "%~dp0backend"
venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
cd /d "%~dp0"
pause
goto menu

:launch_frontend
cls
call :verify_ready
echo ===============================================================================
echo                     Launching Frontend Service Only
echo ===============================================================================
echo.
echo  - Frontend running on http://localhost:5173
echo.
start http://localhost:5173
cd /d "%~dp0frontend"
npm run dev -- --host 0.0.0.0
cd /d "%~dp0"
pause
goto menu

:seed_db
cls
call :verify_ready
echo ===============================================================================
echo                        Seeding Database (seed.py)
echo ===============================================================================
echo.
cd /d "%~dp0backend"
venv\Scripts\python.exe seed.py
cd /d "%~dp0"
echo.
echo ===============================================================================
echo Default Admin Credentials:
echo   - Email:    admin@fraudnetzw.co.zw
echo   - Password:  ChangeMe123!
echo ===============================================================================
echo.
pause
goto menu

:open_browser
cls
echo ===============================================================================
echo                      Opening Dashboard & API Docs
echo ===============================================================================
echo.
echo Opening Frontend Dashboard: http://localhost:5173
start http://localhost:5173
echo Opening Backend API Docs:   http://localhost:8000/docs
start http://localhost:8000/docs
echo.
timeout /t 2 >nul
goto menu

:end_script
cls
echo Thank you for using FraudNetZW Launcher!
timeout /t 1 >nul
exit /b 0
