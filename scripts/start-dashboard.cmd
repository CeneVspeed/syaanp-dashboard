@echo off
rem CeneBOARD - local launcher for Windows.
rem Double-click this file (or run it from a terminal) to build and start the
rem dashboard at http://localhost:5173. Close the window or press Ctrl+C to stop.
rem It only touches this project folder. It does not install global software
rem or change startup settings.

cd /d "%~dp0.."

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install Node.js 18.18 or newer from https://nodejs.org and try again.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installing project dependencies - first run only...
  call npm ci
  if errorlevel 1 (
    echo Dependency installation failed. See the messages above.
    pause
    exit /b 1
  )
)

echo Building CeneBOARD...
call npm run build
if errorlevel 1 (
  echo.
  echo Build failed. See the messages above.
  pause
  exit /b 1
)

echo.
echo Starting CeneBOARD. Open http://localhost:5173 in your usual browser.
echo Use the same browser profile and this exact address each time, or your data will not appear.
echo Press Ctrl+C in this window to stop.
echo.
start "" /b cmd /c "timeout /t 2 /nobreak >nul && start "" "http://localhost:5173""
call npm run preview
if errorlevel 1 (
  echo.
  echo The dashboard did not start. If it says port 5173 is already in use,
  echo the dashboard is probably already running in another window.
  pause
)
