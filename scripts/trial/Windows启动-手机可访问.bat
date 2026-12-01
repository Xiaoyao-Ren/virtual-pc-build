@echo off
cd /d "%~dp0"
py -3 serve.py --lan || python serve.py --lan
pause
