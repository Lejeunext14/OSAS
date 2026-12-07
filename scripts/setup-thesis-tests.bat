@echo off
REM ==========================================================================
REM  One-time setup for scripts\thesis-tests.bat
REM    1. Installs PostgreSQL 16 (if missing)  - user postgres / password postgres
REM    2. Creates the empty test database omsc_test
REM    3. Writes .env.test pointing to omsc_test (never production)
REM    4. Installs k6
REM    5. Runs npm install
REM  Run from the OSAS folder:  scripts\setup-thesis-tests.bat
REM ==========================================================================
setlocal EnableExtensions EnableDelayedExpansion
title OSAS test setup
cd /d "%~dp0.."
echo.
echo  OSAS - one-time setup for the Chapter IV test runs
echo  --------------------------------------------------
echo.

REM ---------- 1. PostgreSQL ----------
call :find_pg
if not defined PGBIN (
  echo  [1/5] PostgreSQL not found. Installing PostgreSQL 16 - approve the Windows prompt if asked...
  winget install -e --id PostgreSQL.PostgreSQL.16 --accept-package-agreements --accept-source-agreements --override "--mode unattended --unattendedmodeui minimal --superpassword postgres --servicepassword postgres --serverport 5432"
  call :find_pg
)
if not defined PGBIN (
  echo.
  echo  [!] PostgreSQL could not be installed automatically.
  echo      Install it from https://www.postgresql.org/download/windows/
  echo      using password: postgres   then run this script again.
  pause
  exit /b 1
)
echo  [1/5] PostgreSQL found: !PGBIN!

REM ---------- 2. Test database ----------
set "PGPASS=postgres"
"!PGBIN!\psql.exe" -U postgres -h localhost -p 5432 -w -c "SELECT 1" >nul 2>nul
if errorlevel 1 (
  set "PGPASSWORD=postgres"
  "!PGBIN!\psql.exe" -U postgres -h localhost -p 5432 -c "SELECT 1" >nul 2>nul
  if errorlevel 1 (
    echo.
    echo  The postgres password is not "postgres" on this PC.
    set /p "PGPASS=  Enter your PostgreSQL password for user postgres: "
  )
)
set "PGPASSWORD=!PGPASS!"
"!PGBIN!\psql.exe" -U postgres -h localhost -p 5432 -c "SELECT 1" >nul 2>nul
if errorlevel 1 (
  echo  [!] Could not connect to PostgreSQL with that password. Check that the
  echo      postgresql service is running in services.msc, then try again.
  pause
  exit /b 1
)
"!PGBIN!\psql.exe" -U postgres -h localhost -p 5432 -tAc "SELECT 1 FROM pg_database WHERE datname='omsc_test'" | findstr "1" >nul
if errorlevel 1 (
  "!PGBIN!\psql.exe" -U postgres -h localhost -p 5432 -c "CREATE DATABASE omsc_test;" >nul
  echo  [2/5] Created database omsc_test
) else (
  echo  [2/5] Database omsc_test already exists
)

REM ---------- 3. .env.test ----------
if exist ".env.test" (
  echo  [3/5] .env.test already exists - kept as is. Delete it and rerun to recreate.
) else (
  > ".env.test" echo NEON_BRANCH=local
  >>".env.test" echo DATABASE_URL="postgresql://postgres:!PGPASS!@localhost:5432/omsc_test?sslmode=disable"
  >>".env.test" echo DATABASE_URL_UNPOOLED="postgresql://postgres:!PGPASS!@localhost:5432/omsc_test?sslmode=disable"
  >>".env.test" echo JWT_SECRET=test_only_jwt_secret_key
  >>".env.test" echo PORT=5100
  echo  [3/5] Wrote .env.test -^> local database omsc_test
)

REM ---------- 4. k6 ----------
where k6 >nul 2>nul
if errorlevel 1 (
  echo  [4/5] Installing k6...
  winget install -e --id k6.k6 --accept-package-agreements --accept-source-agreements
) else (
  echo  [4/5] k6 already installed
)

REM ---------- 5. npm install ----------
echo  [5/5] Installing project packages - close VS Code and any running dev server first...
call npm install --replace-registry-host=always --registry=https://registry.npmjs.org/

echo.
echo  --------------------------------------------------
echo  Setup done. Close this window, open a NEW Command Prompt so k6 is found,
echo  then run:
echo.
echo      cd /d "%CD%"
echo      scripts\thesis-tests.bat
echo.
pause
exit /b 0

:find_pg
set "PGBIN="
for /d %%d in ("C:\Program Files\PostgreSQL\*") do (
  if exist "%%d\bin\psql.exe" set "PGBIN=%%d\bin"
)
exit /b 0
