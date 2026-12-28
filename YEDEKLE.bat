@echo off
setlocal
title Piston - PostgreSQL yedekleme
cd /d "%~dp0"
set "PGDUMP="
for %%V in (19 18 17 16 15 14) do if not defined PGDUMP if exist "%ProgramFiles%\PostgreSQL\%%V\bin\pg_dump.exe" set "PGDUMP=%ProgramFiles%\PostgreSQL\%%V\bin\pg_dump.exe"
if not defined PGDUMP for %%D in (pg_dump.exe) do set "PGDUMP=%%~$PATH:D"
if not defined PGDUMP (
 echo pg_dump.exe bulunamadi. PostgreSQL bin klasorunu PATH'e ekleyin.
 pause
 exit /b 1
)
choice /C DI /M "Demo icin D, isletme icin I"
if errorlevel 3 exit /b 1
if errorlevel 2 (set "DB=piston_servis") else (set "DB=piston_demo")
set "PGPORT=5432"
set "PGUSER=postgres"
set /p "PGUSER=PostgreSQL kullanicisi [postgres] "
set /p "PGPORT=Port [5432] "
if not exist "yedek" mkdir "yedek"
for /f %%i in ('powershell.exe -NoProfile -Command "Get-Date -Format yyyyMMdd_HHmmss"') do set "TS=%%i"
set "FILE=yedek\%DB%_%TS%_%RANDOM%.backup"
"%PGDUMP%" -h 127.0.0.1 -W -Fc --no-owner --no-acl -f "%FILE%.tmp" "%DB%"
if errorlevel 1 (
 echo Yedek alinamadi. Eksik tmp dosyasini kullanmayin.
 pause
 exit /b 1
)
move /-Y "%FILE%.tmp" "%FILE%"
if errorlevel 1 exit /b 1
echo Yedek hazir. %FILE%
echo Bu dosya ozel veri icerir. Guvenli bir konuma tasiyin.
pause
endlocal
