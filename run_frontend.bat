@echo off
title FraudNetZW - Frontend Service
cd /d "%~dp0frontend"
if not exist "node_modules" (
    echo [INFO] node_modules missing. Installing npm packages...
    call npm install
)
echo Starting React Vite Frontend on http://localhost:5173 ...
start http://localhost:5173
call npm run dev -- --host 0.0.0.0
pause
