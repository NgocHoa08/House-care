@echo off
cd /d "%~dp0"
title House Care
if not exist "node_modules\nodemailer\package.json" (
  call npm ci --ignore-scripts
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
echo Trang chu    http://127.0.0.1:3010/
echo Quan tri     http://127.0.0.1:3010/admin
echo Giu cua so nay mo khi su dung website. Nhan Ctrl+C de dung.
node server.mjs
if errorlevel 1 pause
