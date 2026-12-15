@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
title Rift Ops LAN
python -V >nul 2>nul
if errorlevel 1 goto launcher
python -B -S -X utf8 server.py --open
goto done
:launcher
py -3 -V >nul 2>nul
if errorlevel 1 goto missing
py -3 -B -S -X utf8 server.py --open
goto done
:missing
echo 未找到 Python。请安装 Python 3.11 或更高版本，勾选 Add Python to PATH 后再试。
:done
echo.
echo 若提示端口被占用，请检查是否已开启其他服务器窗口。
pause
