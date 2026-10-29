@echo off
title Push FactoryPulse AI to GitHub
cls
echo ======================================================================
echo   PUSHING FACTORYPULSE AI TO GITHUB
echo   Target: https://github.com/sathvikgowda234-hub/factorypulse-ai
echo ======================================================================
echo.
echo Pushing code to GitHub (overwriting initial blank template)...
git push -u origin main --force
echo.
if %errorlevel% equ 0 (
    echo ======================================================================
    echo   [SUCCESS] Your project files are now LIVE on GitHub!
    echo   Open your browser and refresh:
    echo   https://github.com/sathvikgowda234-hub/factorypulse-ai
    echo ======================================================================
) else (
    echo.
    echo [!] If prompted by Git Credential Manager, please sign in to GitHub.
)
echo.
pause
