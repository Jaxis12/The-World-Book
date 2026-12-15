@echo off
rem The World Book: rate finished chunks of generated minis in the browser (this PC only).
rem Leave this window open while you review. Close it when you're done.
cd /d "%~dp0"
python .claude\skills\world-book\scripts\wb.py review %*
pause
