@echo off
setlocal
cd /d "%~dp0"
title Piston - Yerel HTTPS
echo Once ISLETME.bat ile kurulum yapin ve o pencereyi kapatin.
echo Bu mod ozel agda gecerli bir PKCS12 sunucu sertifikasi gerektirir.
set /p "PISTON_LAN_IP=Sunucunun ozel IPv4 adresi "
set /p "PISTON_TLS_STORE=PKCS12 dosyasinin tam yolu (tirnaksiz) "
java -Dfile.encoding=UTF-8 -jar "Piston.jar" --live --lan
if errorlevel 1 pause
endlocal
