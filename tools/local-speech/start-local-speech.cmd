@echo off
rem Closer: start the laptop speech recognizer for Lens Studio testing (see LocalSpeech.ps1).
title Closer laptop speech
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0LocalSpeech.ps1"
pause
