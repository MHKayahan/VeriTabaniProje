@echo off
setlocal
cd /d "%~dp0"
where javac.exe >nul 2>&1
if errorlevel 1 (
 echo Derlemek icin JDK 21 gerekli.
 pause
 exit /b 1
)
if not exist "build" mkdir "build"
javac -encoding UTF-8 --release 21 -cp "lib\postgresql.jar" -d "build" src\*.java
if errorlevel 1 goto hata
jar cfm "Piston.jar" "src\MANIFEST.MF" -C "build" .
if errorlevel 1 goto hata
echo Piston.jar olusturuldu. BASLAT.bat ile acabilirsiniz.
pause
exit /b 0
:hata
echo Derleme tamamlanamadi.
pause
exit /b 1
