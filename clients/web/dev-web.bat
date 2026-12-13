@echo off
setlocal
cd /d "%~dp0"
node scripts/check-env.mjs
if errorlevel 1 exit /b 1
call bun run build
if errorlevel 1 exit /b 1
node --env-file-if-exists=.env "%~dp0scripts\dev-web.mjs"
exit /b %errorlevel%
