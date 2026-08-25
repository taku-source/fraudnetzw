@echo off
title FraudNetZW - Backend Service
cd /d "%~dp0backend"
if not exist "venv\Scripts\python.exe" (
    echo [INFO] Virtual environment missing. Creating venv and installing dependencies...
    python -m venv venv
    venv\Scripts\pip.exe install -r requirements.txt
)
if not exist ".env" (
    if exist ".env.example" copy ".env.example" ".env" >nul
)
echo Starting FastAPI Backend on http://localhost:8000 ...
start http://localhost:8000/docs
venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
pause
