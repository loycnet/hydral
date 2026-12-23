@echo off
rem Starts the React Native demo on Android (npm run android), starting an emulator if no device is
rem connected. Arguments go to the script, e.g. Run-demo-Android.cmd --release (see
rem @loyc/hydral-native/demo/scripts/android.mts). If it fails, it pauses so the console window stays
rem open long enough to read the error.
cd /d "%~dp0"
call npm run android -- %*
if errorlevel 1 pause
