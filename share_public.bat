@echo off
title FactoryPulse AI - Public Internet Sharing
cls
echo ======================================================================
echo   FACTORYPULSE AI - PUBLIC INTERNET SHARING (CLOUDFLARE TUNNEL)
echo   "Connecting physical production with trusted enterprise records"
echo ======================================================================
echo.

REM 1. Check if backend is running on port 8000
netstat -ano | findstr :8000 | findstr LISTENING >nul
if %errorlevel% neq 0 (
    echo [i] Backend not detected on port 8000. Launching unified server...
    start "FactoryPulse Server" python run.py
    timeout /t 3 /nobreak >nul
) else (
    echo [OK] Backend server is already running on port 8000.
)

REM 2. Check for cloudflared executable
if not exist "cloudflared.exe" (
    echo [!] Downloading cloudflared executable...
    curl.exe -Lo cloudflared.exe https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe
)

echo.
echo ======================================================================
echo  STARTING SECURE PUBLIC HTTPS TUNNEL...
echo  Look for the link below ending in: .trycloudflare.com
echo  Anyone in the world can open that link in their browser!
echo ======================================================================
echo.

.\cloudflared.exe tunnel --url http://localhost:8000
pause

