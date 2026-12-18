@echo off
title Batch Memories: Our Happily Ever After
cd /d "%~dp0"
echo Starting local website at http://127.0.0.1:8080/ ...
start "" http://127.0.0.1:8080/
if exist "C:\Users\123\AppData\Local\Programs\Python\Python314\python.exe" (
  "C:\Users\123\AppData\Local\Programs\Python\Python314\python.exe" server.py --port 8080
) else (
  py server.py --port 8080
)
pause
