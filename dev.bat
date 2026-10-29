@echo off
title FactoryPulse AI Dev Mode
echo Starting Backend API and Frontend Vite Dev Server concurrently...
start "FactoryPulse Backend" python run.py
start "FactoryPulse Frontend Dev" npm run dev -- --host
echo Servers started.
echo Local:   http://localhost:8000
echo Network: Open ipconfig to get your IP (e.g. http://10.10.112.100:8000)
pause

