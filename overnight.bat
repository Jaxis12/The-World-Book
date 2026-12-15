@echo off
rem The World Book: draw the art queue overnight with ComfyUI on this PC (see LOCAL-GENERATION.md).
rem Extra options are passed on, e.g.  overnight.bat --profile sdxl   or   overnight.bat --limit 20
cd /d "%~dp0"
git pull --ff-only
python .claude\skills\world-book\scripts\wb.py generate --chunk 25 %*
echo.
echo Finished. Rate the new minis with review.bat
pause
