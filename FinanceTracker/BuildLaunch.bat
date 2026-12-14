cd .\frontend
call npm run build
cd ..
timeout /t 2
robocopy ".\frontend\dist" ".\backend\static" /MIR /Z /R:3 /W:5
cd .\backend
timeout /t 2
REM Manually run this in the python terminal to run correct version
REM python -m PyInstaller --onefile --add-data "static;static" launch.py