@echo off
cd /d "%~dp0"
echo Starting NikS Cosmetics site...
echo It will open at http://localhost:8000
echo Keep this window open. Press Ctrl+C here to stop the server.
start "" cmd /c "timeout /t 2 >nul & start http://localhost:8000/index.html"
where python >nul 2>nul
if %errorlevel%==0 (
  python serve.py
) else (
  python3 serve.py
)
pause
