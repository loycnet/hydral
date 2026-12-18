@echo off
rem Starts the HTML demo (npm run demo). Arguments go to Vite, e.g. Run-demo.cmd --port 5174
rem If it fails, it pauses so the console window stays open long enough to read the error.
cd /d "%~dp0"
call npm run demo -- %*
if errorlevel 1 pause
