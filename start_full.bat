@echo off
title FraudNetZW - Launch Full Stack
cd /d "%~dp0"
if exist "start.bat" (
    echo Launching FraudNetZW Full Stack...
    call start.bat 1
) else (
    echo Error: start.bat not found.
    pause
)
