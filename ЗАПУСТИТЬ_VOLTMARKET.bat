@echo off
chcp 65001 >nul
cd /d "%~dp0"
set PORT=8000
netstat -ano | findstr /R /C:":%PORT% .*LISTENING" >nul
if %errorlevel%==0 (
  echo Порт 8000 уже занят. Закройте предыдущий сервер VoltMarket в окне терминала и запустите файл снова.
  pause
  exit /b 1
)
start "VoltMarket server" /min cmd /c "py -m http.server %PORT% --bind 127.0.0.1"
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:%PORT%/index.html"
echo Сайт запущен: http://127.0.0.1:%PORT%/index.html
echo Не открывайте HTML-файлы двойным щелчком — используйте этот сервер.
pause
