@echo off
setlocal
cd /d "%~dp0"
set "PGUSER=postgres"
set "PGPORT=5432"
echo Bu test yalnizca piston_demo icin calisir. Once BASLAT.bat ile ornek veriyi kurun.
set /p "PGUSER=PostgreSQL kullanicisi [postgres] "
set /p "PGPORT=Port [5432] "
java -Dfile.encoding=UTF-8 -cp "lib\postgresql.jar" tests\SqlTest.java
if errorlevel 1 (
 echo Test tamamlanamadi. Yukaridaki kaydi kontrol edin.
) else (
 echo Tum sinamalar basarili.
)
pause
endlocal
