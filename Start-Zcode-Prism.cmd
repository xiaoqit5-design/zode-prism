@echo off
cd /d "%~dp0"
node bin\zcode-prism.mjs launch
if errorlevel 1 pause
