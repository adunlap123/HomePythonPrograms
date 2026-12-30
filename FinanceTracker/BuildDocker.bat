powershell -ExecutionPolicy Bypass -File .\deploy_to_qnap.ps1 -Apply

REM cd .\frontend
REM call npm run build
REM cd ..
REM timeout /t 2
REM robocopy ".\frontend\dist" "\\192.168.2.20\Documents\FinanceTrackerDocker\backend\static" /MIR /Z /R:3 /W:5
REM in putty: cd /share/CACHEDEV1_DATA/Documents/FinanceTrackerDocker
REM in putty: docker compose up -d --build
REM to stop docker use : docker compose stop