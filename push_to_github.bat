@echo off
title Push FactoryPulse AI to GitHub
cls
echo ======================================================================
echo   FACTORYPULSE AI - PUSH TO GITHUB REPOSITORY
echo   Target: https://github.com/sathvikgowda234-hub/factorypulse-ai
echo ======================================================================
echo.
echo Choose your push method:
echo   [1] Automatic Push (Opens GitHub Browser Login)
echo   [2] Push with GitHub Personal Access Token (Instant 2-second push)
echo.
set /p choice="Enter 1 or 2: "

if "%choice%"=="2" (
    echo.
    echo 1. Open: https://github.com/settings/tokens/new
    echo 2. Check the box 'repo' (Full control of private repositories)
    echo 3. Click 'Generate token' at bottom and copy it (starts with ghp_...)
    echo.
    set /p token="Paste your token here: "
    git push https://sathvikgowda234-hub:%token%@github.com/sathvikgowda234-hub/factorypulse-ai.git main --force
) else (
    echo.
    echo Pushing code to GitHub... Please approve the browser window if it pops up.
    git push https://sathvikgowda234-hub@github.com/sathvikgowda234-hub/factorypulse-ai.git main --force
)

echo.
if %errorlevel% equ 0 (
    echo ======================================================================
    echo   [SUCCESS] All files and folders have been pushed to GitHub!
    echo   Refresh: https://github.com/sathvikgowda234-hub/factorypulse-ai
    echo ======================================================================
) else (
    echo.
    echo [!] Push encountered an error. If authentication failed, use Option [2].
)
echo.
pause
