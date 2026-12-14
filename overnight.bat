@echo off
rem The World Book: draw the art queue overnight with ComfyUI on this PC (see LOCAL-GENERATION.md).
rem Extra options are passed on, e.g.  overnight.bat --profile sdxl   or   overnight.bat --limit 20
cd /d "%~dp0"
git pull --ff-only
python .claude\skills\world-book\scripts\wb.py generate %*
echo.
echo Finished. Review the new minis in art\review\PENDING.md
pause
