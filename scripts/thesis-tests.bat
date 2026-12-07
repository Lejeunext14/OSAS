@echo off
REM ==========================================================================
REM  OSAS - Testing results for Chapter IV (run in Command Prompt)
REM
REM  Runs each test suite in this window, one figure at a time:
REM    clears the screen -> prints the figure title -> runs the real test ->
REM    pauses so you can screenshot it (Win+Shift+S) -> next figure.
REM
REM  Needs:
REM    - .env.test in the project folder pointing to a TEST database
REM      (never production). See docs\THESIS_TESTS.md.
REM    - k6 installed for the last figures (winget install k6 --source winget)
REM
REM  Usage (from the OSAS folder):
REM    scripts\thesis-tests.bat          run every figure
REM    scripts\thesis-tests.bat 5        start from figure step 5
REM ==========================================================================
setlocal EnableExtensions
title Command Prompt
mode con: cols=130 lines=45
color 07
cd /d "%~dp0.."

if not exist ".env.test" (
  echo.
  echo  [!] .env.test was not found - the one-time setup has not been run yet.
  echo.
  choice /c YN /m "  Run the setup now (scripts\setup-thesis-tests.bat)"
  if errorlevel 2 exit /b 1
  call "%~dp0setup-thesis-tests.bat"
  if not exist ".env.test" exit /b 1
  echo.
  echo  Setup finished. Open a NEW Command Prompt and run scripts\thesis-tests.bat again.
  pause
  exit /b 0
)

set "START=%~1"
if "%START%"=="" set "START=1"
set "STEP=0"

call :suite "Unit testing of the login, authentication, and security module." "server/src/__tests__/security.test.ts server/src/__tests__/password-hashing.test.ts"
call :suite "Unit testing of the data integration module (Excel, CSV, and Google Sheets import)." "server/src/__tests__/data-integration.test.ts server/src/__tests__/settings-import.test.ts"
call :suite "Unit testing of the rule-based validation engine and Good Moral eligibility rules." "server/src/__tests__/unit.test.ts server/src/__tests__/good-moral-rules.test.ts server/src/__tests__/clearance-violation-blocking.test.ts"
call :suite "Unit testing of requirement scope and organization requirement assignment." "server/src/__tests__/requirement-scope.test.ts server/src/__tests__/p0-org-scoping.test.ts"
call :suite "Unit testing of the office hold module." "server/src/__tests__/office-holds.test.ts"
call :suite "Unit testing of semester enrollment and academic term scheduling." "server/src/__tests__/enrollment.test.ts server/src/__tests__/term-scheduler.test.ts"
call :suite "Unit testing of document upload, verification, and download." "server/src/__tests__/documents.test.ts"
call :suite "Unit testing of report generation and analytics." "server/src/__tests__/analytics-briefing.test.ts server/src/__tests__/report-ledgers-delete.test.ts"
call :suite "Integration testing of the OSAS API and end-to-end clearance workflow." "server/src/__tests__/unit-and-integration.test.ts server/src/__tests__/journey.test.ts server/src/__tests__/functionality.test.ts"
call :suite "Testing of OSAS based on the ISO/IEC 25010 quality characteristics." "server/src/__tests__/iso25010.test.ts"
call :suite "Concurrent load testing of the OSAS API with 50 simultaneous requests." "server/src/__tests__/load.test.ts"
call :all   "Summary of the complete automated test suite of OSAS."
call :k6    "Load testing of OSAS using Grafana k6."

cls
echo.
echo  All figures done. Screenshots: one per figure, in the order shown.
echo.
pause
exit /b 0

REM --------------------------------------------------------------------------
:header
cls
echo.
echo  OSAS - OMSU Student Affairs and Services      Testing Results (Chapter IV)
echo  ----------------------------------------------------------------------------
echo  Step %STEP%: %~1
echo  ----------------------------------------------------------------------------
echo.
exit /b 0

:done
echo.
echo  ----------------------------------------------------------------------------
echo  Take the screenshot now (Win+Shift+S), then press any key for the next figure.
pause >nul
exit /b 0

:suite
set /a STEP+=1
if %STEP% LSS %START% exit /b 0
call :header %1
echo %CD%^>npx vitest run %~2
call npx dotenv -e .env.test -- vitest run %~2 --reporter=verbose
call :done
exit /b 0

:all
set /a STEP+=1
if %STEP% LSS %START% exit /b 0
call :header %1
echo %CD%^>npm test
call npm test
call :done
exit /b 0

:k6
set /a STEP+=1
if %STEP% LSS %START% exit /b 0
where k6 >nul 2>nul
if errorlevel 1 (
  call :header %1
  echo  [!] k6 is not installed. Install it with:  winget install k6 --source winget
  echo      then run:  scripts\thesis-tests.bat %STEP%
  call :done
  exit /b 0
)
REM Start the API against the TEST database in a separate window (port from .env.test).
set "TPORT=5100"
for /f "tokens=2 delims==" %%a in ('findstr /b "PORT=" .env.test') do set "TPORT=%%a"
start "OSAS API (test database)" cmd /k "npx dotenv -e .env.test -- npx tsx server/src/index.ts"
echo  Starting the OSAS API on http://localhost:%TPORT% (test database)...
timeout /t 25 /nobreak >nul
call :header %1
echo %CD%^>k6 run server/src/__tests__/k6-load.js
k6 run -e BASE_URL=http://localhost:%TPORT%/api/v1 server/src/__tests__/k6-load.js
call :done
exit /b 0
