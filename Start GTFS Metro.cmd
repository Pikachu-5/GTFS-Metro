@echo off
setlocal
pushd "%~dp0web" || exit /b 1

set "METRO_URL=http://127.0.0.1:5173/"
curl.exe -fs --max-time 2 "%METRO_URL%" 2>nul | findstr.exe /L /C:"<title>GTFS Metro Visualizer</title>" >nul
if not errorlevel 1 (
  start "" "%METRO_URL%"
  popd
  exit /b 0
)

where node.exe >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 22.12 or later, then open this launcher again.
  goto :failed
)

if not exist "node_modules\vite\bin\vite.js" (
  echo Installing web dependencies...
  call npm.cmd ci
  if errorlevel 1 goto :failed
)

node "node_modules\vite\bin\vite.js" --host 127.0.0.1 --open
if errorlevel 1 goto :failed
popd
exit /b 0

:failed
echo The app could not start. Review the message above.
pause
popd
exit /b 1
