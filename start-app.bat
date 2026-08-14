@echo off

cd /d "C:\Users\Dell\Documents\abuqelemsis"

start cmd /k "pnpm dev"

timeout /t 5 /nobreak > nul

start http://localhost:5173