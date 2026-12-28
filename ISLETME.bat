@echo off
setlocal
title Piston - Isletme
cd /d "%~dp0"
where java.exe >nul 2>&1
if errorlevel 1 (
 echo Java 21 bulunamadi. JDK 21 kurulumundan sonra bu pencereyi yeniden acin.
 pause
 exit /b 1
)
if not exist "Piston.jar" (
 echo Tum ZIP dosyasini klasore cikarin. Piston.jar bulunamadi.
 pause
 exit /b 1
)
java -Dfile.encoding=UTF-8 -jar "Piston.jar" --live
if errorlevel 1 pause
endlocal
